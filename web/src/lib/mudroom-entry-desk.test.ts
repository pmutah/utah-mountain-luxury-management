import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { MudroomEntryDesk } from '../components/MudroomEntryDesk.tsx';
import { SLEEPS } from './house-stay.ts';
import { quietHoursSentence } from './house-rules.ts';
import {
  MUDROOM_CHECKPOINTS,
  MUDROOM_DUE_SOON_DAYS,
  MUDROOM_ENTRY_STORAGE_KEY,
  addMudroomCheckpoint,
  addUtcDays,
  computeEntryCadenceStatus,
  entryTiming,
  escapeMudroomCsvCell,
  exportMudroomCsv,
  exportMudroomJson,
  formatMudroomBriefText,
  listMudroomCheckpoints,
  loadMudroomEntryDesk,
  mudroomCategoryAllowed,
  mudroomDeskLead,
  mudroomHouseBlurb,
  recordMudroomInspection,
  removeMudroomCheckpoint,
  resetMudroomLedger,
  saveMudroomEntryDesk,
  scrubMudroomText,
  starterMudroomState,
  summarizeMudroom,
  type MudroomState,
  type MudroomStore,
  type MudroomWriteResult,
} from './mudroom-entry-desk.ts';

const LIB = readFileSync(new URL('./mudroom-entry-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/MudroomEntryDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const RIVER_MAT = 'river:entry_mats_runners:main-lodge';
const RIVER_BOOT = 'river:boot_trays_dryers:main-lodge';
const RIVER_COAT = 'river:coat_hooks_benches:main-lodge';
const RIVER_GARAGE = 'river:garage_gear_drop:game-garage';
const LINDON_PORCH = 'lindon:entry_mats_runners:porch';

function memoryStore(initial?: string, options?: { throwGet?: boolean; throwSet?: boolean }): MudroomStore & { raw: () => string | null; writes: () => number } {
  const data = new Map<string, string>();
  let writes = 0;
  if (initial != null) data.set(MUDROOM_ENTRY_STORAGE_KEY, initial);
  return {
    getItem(key) {
      if (options?.throwGet) throw new Error('get failed');
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      writes += 1;
      if (options?.throwSet) throw new Error('set failed');
      data.set(key, value);
    },
    raw() {
      return data.has(MUDROOM_ENTRY_STORAGE_KEY) ? (data.get(MUDROOM_ENTRY_STORAGE_KEY) ?? null) : null;
    },
    writes() {
      return writes;
    },
  };
}

function must(result: MudroomWriteResult): Extract<MudroomWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return [
    mudroomHouseBlurb(house, false),
    ...MUDROOM_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone} ${row.label}`),
  ].join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string; id?: string }>;
    logs: Array<{ house?: string; id?: string }>;
  };
  const byId = (a: { id?: string }, b: { id?: string }) => (a.id ?? '').localeCompare(b.id ?? '');
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon').sort(byId),
    logs: parsed.logs.filter((row) => row.house === 'lindon').sort(byId),
  };
}

test('starter checkpoints are unverified, the inspection log is empty, and the desk contract is honest', () => {
  assert.equal(MUDROOM_ENTRY_STORAGE_KEY, 'uml-mudroom-entry-v1');
  assert.equal(MUDROOM_CHECKPOINTS.length, 20);
  const fresh = starterMudroomState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, 20);
  for (const row of MUDROOM_CHECKPOINTS) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.condition, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(computeEntryCadenceStatus(row, TODAY), 'unverified');
    const blob = `${row.zone} ${row.label}`;
    assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
    assert.equal(/\$\s?\d/.test(blob), false);
    assert.equal(/@/.test(blob), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(blob), false);
  }
  assert.match(LIB, /Mudroom & Snow-Track Notice/);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(DESK, /\$\d/);
  assert.doesNotMatch(DESK, /50\s*\/\s*50/);
  assert.match(DESK, /data-bot="mudroom-entry-desk"/);
  assert.match(DESK, /export function MudroomEntryDesk\(\{ hideLindon = false, todayIso \}: MudroomEntryDeskProps\)/);
  assert.match(DESK, /export type MudroomEntryDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  const summary = summarizeMudroom(fresh, { todayIso: TODAY });
  assert.equal(summary.total, 20);
  assert.equal(summary.unverified, 20);
  assert.equal(summary.ready, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.needsAttention, 0);
  assert.equal(summary.logs, 0);
  const brief = formatMudroomBriefText(fresh, { todayIso: TODAY });
  assert.match(brief, /Entryway, Mudroom & Snow-Track Turnover Brief/);
  assert.match(brief, /Mudroom & Snow-Track Notice/);
  assert.match(brief, /No inspections recorded/);
  assert.match(brief, new RegExp(`sleeps ${SLEEPS.river}`));
  assert.match(brief, new RegExp(`sleeps ${SLEEPS.ranch}`));
  assert.match(brief, new RegExp(`sleeps ${SLEEPS.lindon}`));
  assert.match(brief, new RegExp(quietHoursSentence('river').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('house boundaries stay factual for River, Ranch, and Lindon', () => {
  assert.equal(mudroomCategoryAllowed('river', 'casita_secondary_entry'), false);
  assert.equal(mudroomCategoryAllowed('ranch', 'casita_secondary_entry'), true);
  assert.equal(mudroomCategoryAllowed('lindon', 'casita_secondary_entry'), false);
  assert.equal(mudroomCategoryAllowed('river', 'garage_gear_drop'), true);
  assert.equal(mudroomCategoryAllowed('ranch', 'garage_gear_drop'), true);
  assert.equal(mudroomCategoryAllowed('lindon', 'garage_gear_drop'), false);
  assert.equal(mudroomCategoryAllowed('river', 'spa_towel_hooks'), true);
  assert.equal(mudroomCategoryAllowed('ranch', 'spa_towel_hooks'), true);
  assert.equal(mudroomCategoryAllowed('lindon', 'spa_towel_hooks'), false);
  assert.equal(mudroomCategoryAllowed('river', 'game_room_entry'), false);
  assert.equal(mudroomCategoryAllowed('ranch', 'game_room_entry'), true);
  assert.equal(mudroomCategoryAllowed('lindon', 'game_room_entry'), false);
  assert.equal(mudroomCategoryAllowed('river', 'fenced_yard_entry'), false);
  assert.equal(mudroomCategoryAllowed('ranch', 'fenced_yard_entry'), false);
  assert.equal(mudroomCategoryAllowed('lindon', 'fenced_yard_entry'), true);
  assert.equal(mudroomCategoryAllowed('river', 'entry_mats_runners'), true);
  assert.equal(mudroomCategoryAllowed('lindon', 'boot_trays_dryers'), true);
  assert.equal(mudroomCategoryAllowed('ranch', 'snow_ice_staging'), true);
  assert.equal(mudroomCategoryAllowed('pool', 'entry_mats_runners'), false);
  assert.equal(mudroomCategoryAllowed('river', 'arcade'), false);

  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /wader/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /Provo River/);
  assert.match(river, new RegExp(`sleeps ${SLEEPS.river}`));
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita/i);
  assert.match(ranch, /entry foyer/i);
  assert.match(ranch, /garage mudroom/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, new RegExp(`sleeps ${SLEEPS.ranch}`));
  assert.match(ranch, /No glass/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|septic|ev charger|\bwaders?\b|riverfront/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /shoe bench/i);
  assert.match(lindon, /boot tray/i);
  assert.match(lindon, /fenced/i);
  assert.match(lindon, new RegExp(`sleeps ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(quietHoursSentence('lindon').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(lindon, /hot tub|sauna|ev charger|game room|casita|\bwaders?\b|riverfront|pergola/i);
  assert.equal(mudroomHouseBlurb('lindon', true), '');
  assert.doesNotMatch(mudroomHouseBlurb('ranch', true), /\blindon\b/i);
  assert.doesNotMatch(mudroomDeskLead(true), /\blindon\b/i);
  assert.match(mudroomDeskLead(false), /The Lindon House/);
  assert.match(mudroomDeskLead(true), new RegExp(`sleeps ${SLEEPS.river}`));
  assert.match(mudroomDeskLead(true), new RegExp(`sleeps ${SLEEPS.ranch}`));
});

test('cadence status uses UTC dates, including month-end and leap-day edges', () => {
  assert.equal(computeEntryCadenceStatus(null, TODAY), 'unverified');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: null, condition: 'unverified', cadenceDays: 14 }, TODAY), 'unverified');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: TODAY, condition: 'unverified', cadenceDays: 14 }, TODAY), 'unverified');
  assert.equal(addUtcDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addUtcDays('2026-01-31', 30), '2026-03-02');
  assert.equal(addUtcDays('2024-01-31', 30), '2024-03-01');
  assert.equal(addUtcDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addUtcDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addUtcDays('2025-02-28', 1), '2025-03-01');
  assert.equal(addUtcDays('2025-02-29', 1), null);
  assert.equal(addUtcDays('2026-02-31', 1), null);
  assert.equal(addUtcDays('2026-04-31', 1), null);
  assert.equal(addUtcDays('2026-07-15', 1.5), null);

  const sameDay = entryTiming({ lastCheckedIso: TODAY, condition: 'ready', cadenceDays: 14 }, TODAY);
  assert.equal(sameDay.status, 'ready');
  assert.equal(sameDay.daysSince, 0);
  assert.equal(sameDay.daysRemaining, 14);
  assert.equal(sameDay.nextDueIso, '2026-07-29');

  const dueSoon = entryTiming({ lastCheckedIso: '2026-07-08', condition: 'ready', cadenceDays: 14 }, TODAY);
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.daysSince, 7);
  assert.equal(dueSoon.daysRemaining, MUDROOM_DUE_SOON_DAYS);
  assert.equal(dueSoon.nextDueIso, '2026-07-22');

  const dueToday = entryTiming({ lastCheckedIso: '2026-07-01', condition: 'replaced_refreshed', cadenceDays: 14 }, TODAY);
  assert.equal(dueToday.status, 'due_soon');
  assert.equal(dueToday.daysRemaining, 0);
  assert.equal(dueToday.nextDueIso, TODAY);

  const overdue = entryTiming({ lastCheckedIso: '2026-06-30', condition: 'ready', cadenceDays: 14 }, TODAY);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysSince, 15);
  assert.equal(overdue.nextDueIso, '2026-07-14');

  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2026-01-31', condition: 'ready', cadenceDays: 14 }, '2026-02-06'), 'ready');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2026-01-31', condition: 'ready', cadenceDays: 14 }, '2026-02-07'), 'due_soon');
  assert.equal(entryTiming({ lastCheckedIso: '2026-01-31', condition: 'ready', cadenceDays: 14 }, '2026-02-14').nextDueIso, '2026-02-14');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2026-01-31', condition: 'ready', cadenceDays: 14 }, '2026-02-14'), 'due_soon');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2026-01-31', condition: 'ready', cadenceDays: 14 }, '2026-02-15'), 'overdue');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2024-02-28', condition: 'ready', cadenceDays: 1 }, '2024-02-29'), 'due_soon');
  assert.equal(entryTiming({ lastCheckedIso: '2024-02-28', condition: 'ready', cadenceDays: 1 }, '2024-02-29').nextDueIso, '2024-02-29');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2024-02-28', condition: 'ready', cadenceDays: 1 }, '2024-03-01'), 'overdue');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2025-02-28', condition: 'ready', cadenceDays: 1 }, '2025-03-01'), 'due_soon');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2025-02-28', condition: 'ready', cadenceDays: 1 }, '2025-03-02'), 'overdue');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2020-01-01', condition: 'needs_attention', cadenceDays: 14 }, TODAY), 'needs_attention');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2020-01-01', condition: 'replaced_refreshed', cadenceDays: 14 }, TODAY), 'overdue');
  assert.equal(computeEntryCadenceStatus({ lastCheckedIso: '2026-07-20', condition: 'ready', cadenceDays: 14 }, TODAY), 'ready');
});

test('recording an inspection updates condition, the log, and cadence', () => {
  const fresh = starterMudroomState();
  const ready = must(recordMudroomInspection(fresh, { checkpointId: RIVER_MAT, result: 'ready', loggedIso: TODAY, notes: 'Runners are dry' }, { todayIso: TODAY }));
  assert.equal(ready.checkpoint?.condition, 'ready');
  assert.equal(ready.checkpoint?.lastCheckedIso, TODAY);
  assert.equal(ready.log?.result, 'ready');
  assert.equal(ready.log?.checkpointId, RIVER_MAT);
  assert.equal(ready.state.logs.length, 1);
  assert.equal(computeEntryCadenceStatus(ready.checkpoint, TODAY), 'ready');

  const attention = must(
    recordMudroomInspection(fresh, { checkpointId: RIVER_BOOT, result: 'needs_attention', loggedIso: '2020-01-01', notes: 'Dryer is noisy' }, { todayIso: TODAY }),
  );
  assert.equal(attention.checkpoint?.condition, 'needs_attention');
  assert.equal(computeEntryCadenceStatus(attention.checkpoint, TODAY), 'needs_attention');
  assert.equal(attention.state.logs[0]?.result, 'needs_attention');

  const refreshed = must(
    recordMudroomInspection(fresh, { checkpointId: RIVER_COAT, result: 'replaced_refreshed', loggedIso: TODAY, notes: 'New hooks hung' }, { todayIso: TODAY }),
  );
  assert.equal(refreshed.checkpoint?.condition, 'replaced_refreshed');
  assert.equal(computeEntryCadenceStatus(refreshed.checkpoint, TODAY), 'ready');

  const again = must(recordMudroomInspection(ready.state, { checkpointId: RIVER_MAT, result: 'needs_attention', loggedIso: TODAY, notes: 'Edge curled' }, { todayIso: TODAY }));
  assert.equal(again.state.logs.length, 2);
  assert.equal(again.checkpoint?.condition, 'needs_attention');

  const bad = recordMudroomInspection(fresh, { checkpointId: RIVER_MAT, result: 'unverified', loggedIso: TODAY }, { todayIso: TODAY });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'invalid');
  const missing = recordMudroomInspection(fresh, { checkpointId: 'river:custom:missing', result: 'ready', loggedIso: TODAY }, { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
});

test('custom checkpoints can be added and removed, and starter rows stay protected', () => {
  const fresh = starterMudroomState();
  const casita = addMudroomCheckpoint(fresh, { house: 'river', category: 'casita_secondary_entry', zone: 'Side door', label: 'Side mat' });
  assert.equal(casita.ok, false);
  if (!casita.ok) assert.equal(casita.reason, 'house_rule');
  const garage = addMudroomCheckpoint(fresh, { house: 'lindon', category: 'garage_gear_drop', zone: 'Garage', label: 'Gear hooks' });
  assert.equal(garage.ok, false);
  if (!garage.ok) assert.equal(garage.reason, 'house_rule');
  const sauna = addMudroomCheckpoint(fresh, { house: 'ranch', category: 'spa_towel_hooks', zone: 'Pergola entry', label: 'Barrel sauna hook' });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');
  assert.equal(sauna.ok ? 0 : sauna.state.checkpoints.length, 20);

  const added = must(
    addMudroomCheckpoint(fresh, { house: 'ranch', category: 'casita_secondary_entry', zone: 'Casita porch', label: 'Extra casita mat', notes: 'Winter mud' }),
  );
  assert.equal(added.checkpoint?.custom, true);
  assert.equal(added.checkpoint?.condition, 'unverified');
  assert.equal(added.checkpoint?.lastCheckedIso, null);
  assert.equal(added.state.checkpoints.length, 21);
  const id = added.checkpoint?.id ?? '';
  const recorded = must(recordMudroomInspection(added.state, { checkpointId: id, result: 'ready', loggedIso: TODAY, notes: 'Mat replaced' }, { todayIso: TODAY }));
  assert.equal(recorded.state.logs.length, 1);
  const removed = must(removeMudroomCheckpoint(recorded.state, id));
  assert.equal(removed.state.checkpoints.some((row) => row.id === id), false);
  assert.equal(removed.state.logs.length, 0);
  assert.equal(removed.state.checkpoints.length, 20);

  const protectedRow = removeMudroomCheckpoint(fresh, RIVER_MAT);
  assert.equal(protectedRow.ok, false);
  if (!protectedRow.ok) assert.equal(protectedRow.reason, 'protected');
  assert.equal(protectedRow.ok ? 0 : protectedRow.state.checkpoints.some((row) => row.id === RIVER_MAT), true);

  const hidden = addMudroomCheckpoint(
    starterMudroomState({ hideLindon: true }),
    { house: 'lindon', category: 'entry_mats_runners', zone: 'Porch', label: 'Extra mat' },
    { hideLindon: true },
  );
  assert.equal(hidden.ok, false);
  if (!hidden.ok) {
    assert.equal(hidden.reason, 'hidden');
    assert.equal(hidden.state.checkpoints.some((row) => row.house === 'lindon'), false);
  }
});

test('scrubber strips door codes, Wi-Fi passwords, 801 phones, prices, booking pitches, and wrong-house amenities', () => {
  const dirty = 'Boot dryer works. Door code is 4455. Wifi password is hunter2. Call 801-555-0199. Book now for $250.';
  const clean = scrubMudroomText(dirty, 'river');
  assert.match(clean, /Boot dryer works/);
  assert.doesNotMatch(clean, /4455/);
  assert.doesNotMatch(clean, /hunter2/);
  assert.doesNotMatch(clean, /801/);
  assert.doesNotMatch(clean, /book now/i);
  assert.doesNotMatch(clean, /\$/);
  assert.doesNotMatch(clean, /250/);

  const ranchNote = scrubMudroomText('Hooks are straight. Skip the barrel sauna.', 'ranch');
  assert.match(ranchNote, /Hooks are straight/);
  assert.doesNotMatch(ranchNote, /sauna/i);
  const riverNote = scrubMudroomText('Mats are down. No casita runner.', 'river');
  assert.match(riverNote, /Mats are down/);
  assert.doesNotMatch(riverNote, /casita/i);
  const lindonNote = scrubMudroomText('Porch mat is flat. No hot tub towels.', 'lindon');
  assert.match(lindonNote, /Porch mat is flat/);
  assert.doesNotMatch(lindonNote, /hot tub/i);
  assert.equal(scrubMudroomText(12, 'river'), '');
  assert.equal(scrubMudroomText('   ', 'river'), '');

  const recorded = must(recordMudroomInspection(starterMudroomState(), { checkpointId: RIVER_MAT, result: 'ready', loggedIso: TODAY, notes: dirty }, { todayIso: TODAY }));
  assert.match(recorded.checkpoint?.notes ?? '', /Boot dryer works/);
  assert.doesNotMatch(recorded.checkpoint?.notes ?? '', /4455|hunter2|801-|\$250|book now/i);
  assert.doesNotMatch(recorded.log?.notes ?? '', /4455|hunter2|801-/);
  const phoneOnly = must(recordMudroomInspection(starterMudroomState(), { checkpointId: RIVER_BOOT, result: 'ready', loggedIso: TODAY, notes: '801-555-0199' }, { todayIso: TODAY }));
  assert.equal(phoneOnly.log?.notes, '');
  assert.doesNotMatch(JSON.stringify(phoneOnly.state), /801-555-0199/);
});

test('filters by house, status, category, and search drive the visible counts', () => {
  const fresh = starterMudroomState();
  const summary = summarizeMudroom(fresh, { todayIso: TODAY });
  assert.equal(summary.houseCounts.river, 7);
  assert.equal(summary.houseCounts.ranch, 8);
  assert.equal(summary.houseCounts.lindon, 5);
  assert.equal(summary.categoryCounts.entry_mats_runners, 4);
  assert.equal(summary.categoryCounts.casita_secondary_entry, 1);
  assert.equal(summary.categoryCounts.garage_gear_drop, 2);
  assert.equal(summary.categoryCounts.spa_towel_hooks, 2);
  assert.equal(summary.categoryCounts.game_room_entry, 1);
  assert.equal(summary.categoryCounts.fenced_yard_entry, 1);
  assert.equal(summary.statusCounts.unverified, 20);

  const ranch = listMudroomCheckpoints(fresh, { house: 'ranch', todayIso: TODAY });
  assert.equal(ranch.length, 8);
  assert.equal(ranch.every((row) => row.house === 'ranch'), true);
  const casita = listMudroomCheckpoints(fresh, { category: 'casita_secondary_entry', todayIso: TODAY });
  assert.equal(casita.length, 1);
  assert.equal(casita[0]?.house, 'ranch');
  const waders = listMudroomCheckpoints(fresh, { search: 'WADER', todayIso: TODAY });
  assert.deepEqual(waders.map((row) => row.id), [RIVER_GARAGE]);

  const marked = must(recordMudroomInspection(fresh, { checkpointId: RIVER_MAT, result: 'ready', loggedIso: TODAY }, { todayIso: TODAY }));
  const ready = listMudroomCheckpoints(marked.state, { status: 'ready', todayIso: TODAY });
  assert.deepEqual(ready.map((row) => row.id), [RIVER_MAT]);
  const unverified = listMudroomCheckpoints(marked.state, { status: 'unverified', todayIso: TODAY });
  assert.equal(unverified.length, 19);
  assert.equal(unverified.some((row) => row.id === RIVER_MAT), false);
  const after = summarizeMudroom(marked.state, { todayIso: TODAY });
  assert.equal(after.ready, 1);
  assert.equal(after.unverified, 19);
  assert.equal(after.logs, 1);

  const partner = summarizeMudroom(fresh, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.total, 15);
  assert.equal(partner.houseCounts.lindon, 0);
  assert.equal(partner.houseCounts.river + partner.houseCounts.ranch, 15);
  assert.equal(partner.categoryCounts.fenced_yard_entry, 0);
  assert.equal(partner.categoryCounts.garage_gear_drop, 2);
  assert.equal(listMudroomCheckpoints(fresh, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
  assert.equal(listMudroomCheckpoints(fresh, { hideLindon: true, search: 'fenced', todayIso: TODAY }).length, 0);
  assert.equal(listMudroomCheckpoints(fresh, { hideLindon: true, search: 'casita', todayIso: TODAY }).length, 1);
});

test('turnover brief, CSV, and JSON quote cells and neutralize formula injection', () => {
  assert.equal(escapeMudroomCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeMudroomCsvCell('+1'), "'+1");
  assert.equal(escapeMudroomCsvCell('-1'), "'-1");
  assert.equal(escapeMudroomCsvCell('@sum'), "'@sum");
  assert.equal(escapeMudroomCsvCell('\tcmd'), "'\tcmd");
  assert.equal(escapeMudroomCsvCell('\rfoo'), `"'\rfoo"`);
  assert.equal(escapeMudroomCsvCell('say "hi", there'), '"say ""hi"", there"');

  const added = must(
    addMudroomCheckpoint(starterMudroomState(), {
      house: 'river',
      category: 'entry_mats_runners',
      zone: '@gate',
      label: '=1+1',
      notes: 'Say "hi", there',
    }),
  );
  const csv = exportMudroomCsv(added.state, { todayIso: TODAY });
  const json = exportMudroomJson(added.state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'@gate/);
  assert.match(csv, /"Say ""hi"", there"/);
  assert.match(csv, /Mudroom & Snow-Track Notice/);
  const parsed = JSON.parse(json) as { checkpoints: Array<{ label?: string; notes?: string }>; logs: unknown[] };
  assert.equal(parsed.logs.length, 0);
  assert.equal(parsed.checkpoints.some((row) => row.label === '=1+1' && row.notes === 'Say "hi", there'), true);
  const brief = formatMudroomBriefText(starterMudroomState(), { todayIso: TODAY });
  assert.match(brief, /No inspections recorded/);
  assert.doesNotMatch(brief, /\$\d|801-/);
});

test('hideLindon refuses Lindon writes and omits Lindon from counts, the brief, CSV, and JSON', () => {
  const fresh = starterMudroomState();
  const refused = recordMudroomInspection(fresh, { checkpointId: LINDON_PORCH, result: 'ready', loggedIso: TODAY, notes: 'Porch mat' }, { hideLindon: true, todayIso: TODAY });
  assert.equal(refused.ok, false);
  if (!refused.ok) {
    assert.equal(refused.reason, 'hidden');
    assert.equal(refused.state.checkpoints.some((row) => row.house === 'lindon'), false);
    assert.equal(refused.state.logs.some((log) => log.house === 'lindon'), false);
  }
  const removed = removeMudroomCheckpoint(fresh, LINDON_PORCH, { hideLindon: true });
  assert.equal(removed.ok, false);
  if (!removed.ok) assert.equal(removed.reason, 'hidden');
  const reset = resetMudroomLedger(fresh, { hideLindon: true, todayIso: TODAY });
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.checkpoints.length, 15);
  const summary = summarizeMudroom(fresh, { hideLindon: true, todayIso: TODAY });
  assert.equal(summary.total, 15);
  assert.equal(summary.partnerView, true);
  assert.equal(summary.houseCounts.lindon, 0);
  const csv = exportMudroomCsv(fresh, { hideLindon: true, todayIso: TODAY });
  const json = exportMudroomJson(fresh, { hideLindon: true, todayIso: TODAY });
  const brief = formatMudroomBriefText(fresh, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(csv, /\blindon\b/i);
  assert.doesNotMatch(json, /\blindon\b/i);
  assert.doesNotMatch(brief, /\blindon\b/i);
  assert.match(csv, /river/);
  assert.match(csv, /ranch/);
  const parsed = JSON.parse(json) as { checkpoints: Array<{ house?: string }>; summary: { houseCounts: Record<string, number> } };
  assert.equal(parsed.checkpoints.length, 15);
  assert.equal(parsed.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(Object.hasOwn(parsed.summary.houseCounts, 'lindon'), false);
});

test('corrupt or throwing storage recovers without clobbering saved Lindon rows', () => {
  const marked = must(
    recordMudroomInspection(starterMudroomState(), { checkpointId: LINDON_PORCH, result: 'needs_attention', loggedIso: '2026-05-01', notes: 'Porch mat looked thin' }, { todayIso: TODAY }),
  );
  const added = must(
    addMudroomCheckpoint(marked.state, { house: 'lindon', category: 'fenced_yard_entry', zone: 'Back door', label: 'Extra yard mat', notes: 'Winter mud' }),
  );
  const store = memoryStore();
  saveMudroomEntryDesk(store, added.state);
  const before = lindonSlice(store.raw() ?? '');
  assert.equal(before.checkpoints.length >= 6, true);
  assert.equal(before.logs.length, 1);
  const writesBeforeLoad = store.writes();
  const partner = loadMudroomEntryDesk(store, { hideLindon: true });
  assert.equal(store.writes(), writesBeforeLoad);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.logs.some((log) => log.house === 'lindon'), false);
  const river = must(recordMudroomInspection(partner, { checkpointId: RIVER_MAT, result: 'ready', loggedIso: TODAY, notes: 'Dry' }, { hideLindon: true, todayIso: TODAY }));
  saveMudroomEntryDesk(store, river.state, { hideLindon: true });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), before);
  const ownerAfterRiver = loadMudroomEntryDesk(store);
  assert.equal(ownerAfterRiver.checkpoints.find((row) => row.id === RIVER_MAT)?.condition, 'ready');
  assert.equal(ownerAfterRiver.checkpoints.find((row) => row.id === LINDON_PORCH)?.condition, 'needs_attention');
  assert.equal(ownerAfterRiver.checkpoints.find((row) => row.id === LINDON_PORCH)?.lastCheckedIso, '2026-05-01');
  assert.equal(ownerAfterRiver.checkpoints.some((row) => row.custom && row.house === 'lindon' && row.label === 'Extra yard mat'), true);

  const reset = resetMudroomLedger(river.state, { hideLindon: true, todayIso: TODAY });
  saveMudroomEntryDesk(store, reset, { hideLindon: true });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), before);
  const ownerAfterReset = loadMudroomEntryDesk(store);
  assert.equal(ownerAfterReset.checkpoints.find((row) => row.id === RIVER_MAT)?.condition, 'unverified');
  assert.equal(ownerAfterReset.checkpoints.find((row) => row.id === LINDON_PORCH)?.condition, 'needs_attention');
  assert.equal(ownerAfterReset.checkpoints.find((row) => row.id === LINDON_PORCH)?.notes, 'Porch mat looked thin');

  const corrupt = memoryStore('{not json');
  const corruptRaw = corrupt.raw();
  const recovered = loadMudroomEntryDesk(corrupt, { hideLindon: true });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.every((row) => row.condition === 'unverified' && row.lastCheckedIso === null), true);
  assert.equal(recovered.checkpoints.some((row) => row.house === 'lindon'), false);
  saveMudroomEntryDesk(corrupt, recovered, { hideLindon: true });
  assert.equal(corrupt.raw(), corruptRaw);

  const wrongVersion = memoryStore(JSON.stringify({ version: 2, checkpoints: [{ house: 'lindon', id: 'keep' }], logs: [] }));
  const versionRaw = wrongVersion.raw();
  assert.equal(loadMudroomEntryDesk(wrongVersion, { hideLindon: true }).checkpoints.some((row) => row.house === 'lindon'), false);
  saveMudroomEntryDesk(wrongVersion, starterMudroomState({ hideLindon: true }), { hideLindon: true });
  assert.equal(wrongVersion.raw(), versionRaw);

  const exploding: MudroomStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.doesNotThrow(() => loadMudroomEntryDesk(exploding));
  assert.doesNotThrow(() => loadMudroomEntryDesk(exploding, { hideLindon: true }));
  assert.doesNotThrow(() => saveMudroomEntryDesk(exploding, starterMudroomState() as MudroomState));
  assert.doesNotThrow(() => saveMudroomEntryDesk(exploding, starterMudroomState(), { hideLindon: true }));

  const setBoom = memoryStore(store.raw() ?? '', { throwSet: true });
  const setBoomRaw = setBoom.raw();
  assert.doesNotThrow(() => saveMudroomEntryDesk(setBoom, starterMudroomState({ hideLindon: true }), { hideLindon: true }));
  assert.equal(setBoom.raw(), setBoomRaw);
});

test('owner server render shows every house checkpoint', () => {
  const html = renderToStaticMarkup(createElement(MudroomEntryDesk, { todayIso: TODAY }));
  assert.match(html, /data-bot="mudroom-entry-desk"/);
  assert.match(html, /data-storage-key="uml-mudroom-entry-v1"/);
  assert.match(html, /data-partner-view="no"/);
  assert.match(html, /data-today="2026-07-15"/);
  assert.match(html, /data-house="river"/);
  assert.match(html, /data-house="ranch"/);
  assert.match(html, /data-house="lindon"/);
  assert.match(html, /data-bot="mudroom-house-lindon"/);
  assert.match(html, /data-condition="unverified"/);
  assert.match(html, /data-status="unverified"/);
  assert.match(html, /Main Lodge mudroom runners and entry mats/);
  assert.match(html, /Recreation Wing entry mat/);
  assert.match(html, /Boot, wader, and ski gear drop/);
  assert.match(html, /Hot tub and barrel sauna towel hooks/);
  assert.match(html, /Casita entry mat and coat rack/);
  assert.match(html, /Pergola hot tub towel hooks/);
  assert.match(html, /Game room entry mat and coat hooks/);
  assert.match(html, /Covered porch welcome mat/);
  assert.match(html, /Shoe bench and boot tray/);
  assert.match(html, /Fenced-yard mud mat/);
  assert.match(html, /No inspections recorded yet/);
  assert.match(html, /Mudroom &amp; Snow-Track Notice|Mudroom & Snow-Track Notice/);
  assert.match(html, new RegExp(`sleeps ${SLEEPS.river}`));
  assert.match(html, new RegExp(`sleeps ${SLEEPS.ranch}`));
  assert.match(html, new RegExp(`sleeps ${SLEEPS.lindon}`));
  assert.match(html, /data-bot="mudroom-search"/);
  assert.match(html, /data-bot="mudroom-copy-brief"/);
  assert.match(html, /data-bot="mudroom-export-csv"/);
  assert.match(html, /data-bot="mudroom-export-json"/);
  assert.match(html, /data-bot="mudroom-reset"/);
});

test('partner server render omits Lindon from the desk, counts, and brief', () => {
  const html = renderToStaticMarkup(createElement(MudroomEntryDesk, { hideLindon: true, todayIso: TODAY }));
  assert.match(html, /data-bot="mudroom-entry-desk"/);
  assert.match(html, /data-partner-view="yes"/);
  assert.match(html, /data-storage-key="uml-mudroom-entry-v1"/);
  assert.doesNotMatch(html, /\blindon\b/i);
  assert.doesNotMatch(html, /data-house="lindon"/);
  assert.doesNotMatch(html, /mudroom-house-lindon/);
  assert.doesNotMatch(html, /covered porch/i);
  assert.doesNotMatch(html, /shoe bench/i);
  assert.doesNotMatch(html, /fenced/i);
  assert.doesNotMatch(html, /mudroom-category-fenced_yard_entry/);
  assert.match(html, /data-house="river"/);
  assert.match(html, /data-house="ranch"/);
  assert.match(html, /barrel sauna/i);
  assert.match(html, /heated game garage/i);
  assert.match(html, /casita/i);
  assert.match(html, /game room/i);
  assert.match(html, /pergola/i);
  assert.match(html, /data-bot="mudroom-category-casita_secondary_entry"/);
  assert.match(html, /data-bot="mudroom-category-garage_gear_drop"/);
  assert.match(html, new RegExp(`sleeps ${SLEEPS.river}`));
  assert.match(html, new RegExp(`sleeps ${SLEEPS.ranch}`));
  assert.match(html, /No inspections recorded yet/);
  assert.match(html, /data-count="15"/);
});
