import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { RecreationGearDesk } from '../components/RecreationGearDesk.tsx';
import {
  BOARD_GAME_CADENCE_DAYS,
  HARDWARE_CADENCE_DAYS,
  RECREATION_GEAR_STARTERS,
  RECREATION_GEAR_STORAGE_KEY,
  YARD_GAME_CADENCE_DAYS,
  addRecreationItem,
  addRecreationLog,
  auditRecreationItem,
  defaultRecreationCadence,
  escapeRecreationCsvCell,
  evaluateRecreationItem,
  exportRecreationCsv,
  exportRecreationJson,
  formatRecreationBriefText,
  listRecreationItems,
  listRecreationLogs,
  loadRecreationGear,
  recreationAmenityForbidden,
  recreationCategoryAllowed,
  recreationDeskLead,
  recreationKpis,
  recreationNextDueIso,
  removeRecreationItem,
  removeRecreationLog,
  resetVisibleRecreation,
  resolveRecreationToday,
  saveRecreationGear,
  scrubRecreationText,
  setRecreationNote,
  starterRecreationState,
  type RecreationHouseId,
  type RecreationState,
  type RecreationStore,
  type RecreationWriteResult,
} from './recreation-gear-desk.ts';

const LIB = readFileSync(new URL('./recreation-gear-desk.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/RecreationGearDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(initial?: string): RecreationStore & { raw: () => string | null; writes: () => number } {
  let value = initial ?? null;
  let writes = 0;
  return {
    getItem(key) {
      return key === RECREATION_GEAR_STORAGE_KEY ? value : null;
    },
    setItem(key, next) {
      if (key === RECREATION_GEAR_STORAGE_KEY) {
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

function must(result: RecreationWriteResult): RecreationState {
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function houseText(house: RecreationHouseId): string {
  return RECREATION_GEAR_STARTERS.filter((item) => item.house === house)
    .map((item) => `${item.category} ${item.zone} ${item.label}`)
    .join('\n');
}

function lindonRows(raw: string): { items: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> } {
  const parsed = JSON.parse(raw) as { items: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> };
  return {
    items: parsed.items.filter((row) => row.house === 'lindon' || String(row.id ?? '').startsWith('lindon:')),
    logs: parsed.logs.filter((row) => row.house === 'lindon' || String(row.id ?? '').startsWith('lindon:')),
  };
}

test('starter gear is unverified and the audit log is empty', () => {
  assert.equal(RECREATION_GEAR_STORAGE_KEY, 'uml-recreation-gear-v1');
  assert.equal(BOARD_GAME_CADENCE_DAYS, 30);
  assert.equal(YARD_GAME_CADENCE_DAYS, 60);
  assert.equal(HARDWARE_CADENCE_DAYS, 90);
  assert.ok(RECREATION_GEAR_STARTERS.length >= 12);
  const fresh = starterRecreationState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.items.length, RECREATION_GEAR_STARTERS.length);
  for (const item of fresh.items) {
    assert.equal(item.lastAuditedIso, null);
    assert.equal(item.status, 'unverified');
    assert.equal(item.notes, '');
    assert.equal(item.custom, false);
    assert.equal(evaluateRecreationItem(item, TODAY).status, 'unverified');
    assert.equal(evaluateRecreationItem(item, TODAY).nextDueIso, null);
    assert.equal(PHONE.test(`${item.zone} ${item.label} ${item.notes}`), false);
    assert.equal(PRICE.test(`${item.zone} ${item.label} ${item.notes}`), false);
    assert.equal(/\d/.test(`${item.zone} ${item.label}`), false);
    assert.equal(/@/.test(item.label), false);
    assert.equal(item.cadenceDays, defaultRecreationCadence(item.category));
  }
  const kpis = recreationKpis(fresh, { todayIso: TODAY });
  assert.equal(kpis.unverified, fresh.items.length);
  assert.equal(kpis.ready, 0);
  assert.equal(kpis.missingParts, 0);
  assert.equal(kpis.needsReplacement, 0);
  assert.equal(kpis.overdue, 0);
  assert.equal(kpis.logCount, 0);
  assert.equal(loadRecreationGear(memoryStore()).logs.length, 0);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.match(formatRecreationBriefText(fresh, { todayIso: TODAY }), /No missing-piece or replacement logs yet/);
});

test('house-truth catalog keeps pool and arcade on Ranch, the game garage on River, and a fenced yard off River', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /garage_rec_wing/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /gear-rack/);
  assert.match(river, /boot-staging/);
  assert.match(river, /outdoor deck/);
  assert.match(river, /umbrella/);
  assert.doesNotMatch(river, /pool table|arcade|fenced yard|hot tub|sauna/i);
  assert.match(ranch, /pool_table_arcade/);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /cues, tips, chalk, rack, ball-set completeness, and felt/);
  assert.match(ranch, /arcade joysticks, buttons, screen, and power/);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /brick-fireplace/i);
  assert.match(ranch, /puzzle shelf/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverbank|riverfront|hot tub/i);
  assert.match(lindon, /board_games/);
  assert.match(lindon, /family puzzle/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /stone fireplace/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room|pool table|arcade/i);

  assert.equal(recreationCategoryAllowed('ranch', 'pool_table_arcade'), true);
  assert.equal(recreationCategoryAllowed('river', 'pool_table_arcade'), false);
  assert.equal(recreationCategoryAllowed('lindon', 'pool_table_arcade'), false);
  assert.equal(recreationCategoryAllowed('river', 'garage_rec_wing'), true);
  assert.equal(recreationCategoryAllowed('ranch', 'garage_rec_wing'), false);
  assert.equal(recreationCategoryAllowed('lindon', 'garage_rec_wing'), false);
  assert.equal(recreationCategoryAllowed('river', 'fenced_yard_games'), false);
  assert.equal(recreationCategoryAllowed('ranch', 'fenced_yard_games'), true);
  assert.equal(recreationCategoryAllowed('lindon', 'fenced_yard_games'), true);
  assert.equal(
    RECREATION_GEAR_STARTERS.some((item) => item.category === 'pool_table_arcade' && item.house !== 'ranch'),
    false,
  );
  assert.equal(
    RECREATION_GEAR_STARTERS.some((item) => item.category === 'garage_rec_wing' && item.house !== 'river'),
    false,
  );
  assert.equal(
    RECREATION_GEAR_STARTERS.some((item) => item.category === 'fenced_yard_games' && item.house === 'river'),
    false,
  );
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(
      RECREATION_GEAR_STARTERS.some((item) => item.house === house && item.category === 'board_games'),
      true,
      house,
    );
    assert.equal(
      RECREATION_GEAR_STARTERS.some((item) => item.house === house && item.category === 'patio_hearth_gear'),
      true,
      house,
    );
  }
});

test('writes reject pool and arcade off Ranch, the game garage off River, and fenced-yard gear on River', () => {
  const state = starterRecreationState();
  const riverPool = addRecreationItem(
    state,
    { house: 'river', category: 'pool_table_arcade', zone: 'Garage', label: 'Spare cues' },
    { todayIso: TODAY },
  );
  assert.equal(riverPool.ok, false);
  if (!riverPool.ok) assert.equal(riverPool.reason, 'house_rule');
  const lindonPool = addRecreationItem(
    state,
    { house: 'lindon', category: 'pool_table_arcade', zone: 'Hall', label: 'Spare cues' },
    { todayIso: TODAY },
  );
  assert.equal(lindonPool.ok, false);
  if (!lindonPool.ok) assert.equal(lindonPool.reason, 'house_rule');
  const riverYard = addRecreationLog(
    state,
    { house: 'river', category: 'fenced_yard_games', kind: 'missing_pieces', label: 'Ladder toss pins' },
    { todayIso: TODAY },
  );
  assert.equal(riverYard.ok, false);
  if (!riverYard.ok) assert.equal(riverYard.reason, 'house_rule');
  const ranchGarage = addRecreationItem(
    state,
    { house: 'ranch', category: 'garage_rec_wing', zone: 'Garage', label: 'Extra stools' },
    { todayIso: TODAY },
  );
  assert.equal(ranchGarage.ok, false);
  if (!ranchGarage.ok) assert.equal(ranchGarage.reason, 'house_rule');
  const lindonGarage = addRecreationLog(
    state,
    { house: 'lindon', category: 'garage_rec_wing', kind: 'replacement', label: 'Boot hooks' },
    { todayIso: TODAY },
  );
  assert.equal(lindonGarage.ok, false);
  if (!lindonGarage.ok) assert.equal(lindonGarage.reason, 'house_rule');

  const ranchPool = must(
    addRecreationItem(
      state,
      { house: 'ranch', category: 'pool_table_arcade', zone: 'Game room', label: 'Extra cue tip' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(ranchPool.items.some((item) => item.house === 'ranch' && item.label === 'Extra cue tip'), true);
  const riverWing = must(
    addRecreationItem(
      state,
      { house: 'river', category: 'garage_rec_wing', zone: 'Recreation Wing', label: 'Extra controllers' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(riverWing.items.some((item) => item.category === 'garage_rec_wing' && item.custom), true);
  const lindonYard = must(
    addRecreationLog(
      state,
      { house: 'lindon', category: 'fenced_yard_games', kind: 'missing_pieces', label: 'Lawn set bag' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(lindonYard.logs.some((log) => log.house === 'lindon' && log.category === 'fenced_yard_games'), true);

  const store = memoryStore(
    JSON.stringify({
      version: 1,
      items: [
        {
          id: 'custom:river:9',
          house: 'river',
          category: 'pool_table_arcade',
          zone: 'Garage',
          label: 'Spare cues',
          cadenceDays: 90,
          lastAuditedIso: null,
          status: 'unverified',
          notes: '',
          custom: true,
        },
      ],
      logs: [
        {
          id: 'river:log-9',
          house: 'river',
          category: 'fenced_yard_games',
          kind: 'missing_pieces',
          itemId: null,
          label: 'Ladder toss',
          loggedIso: TODAY,
          costUsd: null,
          notes: '',
        },
      ],
    }),
  );
  const loaded = loadRecreationGear(store);
  assert.equal(loaded.items.some((item) => item.id === 'custom:river:9'), false);
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.items.length, RECREATION_GEAR_STARTERS.length);
  assert.equal(loaded.items.every((item) => item.lastAuditedIso === null && item.status === 'unverified'), true);
});

test('UTC cadence math is deterministic across leap day, the due day, and open repair statuses', () => {
  assert.equal(recreationNextDueIso('2024-02-01', 28), '2024-02-29');
  assert.equal(recreationNextDueIso('2025-02-01', 28), '2025-03-01');
  assert.equal(recreationNextDueIso('2026-01-31', 30), '2026-03-02');
  assert.equal(recreationNextDueIso('2026-01-01', HARDWARE_CADENCE_DAYS), '2026-04-01');
  assert.equal(recreationNextDueIso(null, 90), null);
  assert.notEqual(resolveRecreationToday('2026-02-31'), '2026-02-31');
  assert.equal(resolveRecreationToday('2026-06-15'), '2026-06-15');

  const onLeapDue = evaluateRecreationItem(
    { lastAuditedIso: '2024-02-01', status: 'ready', cadenceDays: 28, category: 'board_games' },
    '2024-02-29',
  );
  assert.equal(onLeapDue.status, 'ready');
  assert.equal(onLeapDue.nextDueIso, '2024-02-29');
  assert.equal(onLeapDue.daysPastDue, 0);
  const afterLeap = evaluateRecreationItem(
    { lastAuditedIso: '2024-02-01', status: 'ready', cadenceDays: 28, category: 'board_games' },
    '2024-03-01',
  );
  assert.equal(afterLeap.status, 'overdue');
  assert.equal(afterLeap.daysPastDue, 1);
  const nonLeap = evaluateRecreationItem(
    { lastAuditedIso: '2025-02-01', status: 'ready', cadenceDays: 28, category: 'patio_hearth_gear' },
    '2025-03-01',
  );
  assert.equal(nonLeap.status, 'ready');
  assert.equal(nonLeap.nextDueIso, '2025-03-01');

  let state = starterRecreationState();
  state = must(auditRecreationItem(state, 'ranch:pool-table', 'ready', { todayIso: '2026-01-01' }));
  const dueDay = listRecreationItems(state, { todayIso: '2026-04-01' }).find((item) => item.id === 'ranch:pool-table');
  assert.equal(dueDay?.recordedStatus, 'ready');
  assert.equal(dueDay?.status, 'ready');
  assert.equal(dueDay?.nextDueIso, '2026-04-01');
  const late = listRecreationItems(state, { todayIso: '2026-04-02' }).find((item) => item.id === 'ranch:pool-table');
  assert.equal(late?.status, 'overdue');
  assert.equal(late?.daysPastDue, 1);
  assert.equal(late?.recordedStatus, 'ready');

  state = must(auditRecreationItem(state, 'ranch:pool-table', 'missing_parts', { todayIso: '2026-01-01' }));
  const missing = listRecreationItems(state, { todayIso: '2026-04-02' }).find((item) => item.id === 'ranch:pool-table');
  assert.equal(missing?.status, 'missing_parts');
  assert.equal(missing?.nextDueIso, '2026-04-01');
  state = must(auditRecreationItem(state, 'ranch:arcade', 'needs_replacement', { todayIso: '2026-01-01' }));
  const replacement = listRecreationItems(state, { todayIso: '2026-12-01' }).find((item) => item.id === 'ranch:arcade');
  assert.equal(replacement?.status, 'needs_replacement');
  const future = evaluateRecreationItem(
    { lastAuditedIso: '2026-08-01', status: 'ready', cadenceDays: 90, category: 'garage_rec_wing' },
    '2026-06-15',
  );
  assert.equal(future.status, 'ready');
  const blank = evaluateRecreationItem(
    { lastAuditedIso: null, status: 'ready', cadenceDays: 90, category: 'board_games' },
    TODAY,
  );
  assert.equal(blank.status, 'unverified');
  assert.equal(blank.nextDueIso, null);
});

test('hideLindon omits Lindon from KPIs, the brief, CSV, and JSON', () => {
  let state = starterRecreationState();
  state = must(auditRecreationItem(state, 'lindon:porch-seating', 'ready', { todayIso: TODAY }));
  state = must(setRecreationNote(state, 'river:deck-hardware', 'Spare from Lindon shelf', { todayIso: TODAY }));
  state = must(
    addRecreationLog(
      state,
      { house: 'lindon', category: 'board_games', kind: 'missing_pieces', label: 'Puzzle lid', notes: 'Lindon family shelf' },
      { todayIso: TODAY },
    ),
  );
  const ownerKpis = recreationKpis(state, { hideLindon: false, todayIso: TODAY });
  const partnerKpis = recreationKpis(state, { hideLindon: true, todayIso: TODAY });
  const lindonCount = RECREATION_GEAR_STARTERS.filter((item) => item.house === 'lindon').length;
  assert.equal(ownerKpis.total, RECREATION_GEAR_STARTERS.length);
  assert.equal(partnerKpis.total, RECREATION_GEAR_STARTERS.length - lindonCount);
  assert.equal(partnerKpis.logCount, 0);
  assert.equal(ownerKpis.logCount, 1);
  assert.equal(listRecreationItems(state, { hideLindon: true, todayIso: TODAY }).some((item) => item.house === 'lindon'), false);
  assert.equal(listRecreationLogs(state, { hideLindon: true }).some((log) => log.house === 'lindon'), false);
  const partnerItems = listRecreationItems(state, { hideLindon: true, todayIso: TODAY });
  assert.match(partnerItems.find((item) => item.id === 'river:deck-hardware')?.notes ?? '', /Spare from shelf/);
  assert.doesNotMatch(partnerItems.find((item) => item.id === 'river:deck-hardware')?.notes ?? '', /lindon/i);
  assert.match(state.items.find((item) => item.id === 'river:deck-hardware')?.notes ?? '', /Lindon/);

  const text = formatRecreationBriefText(state, { hideLindon: true, todayIso: TODAY });
  const csv = exportRecreationCsv(state, { hideLindon: true, todayIso: TODAY });
  const json = exportRecreationJson(state, { hideLindon: true, todayIso: TODAY });
  for (const body of [text, csv, json, recreationDeskLead(true)]) {
    assert.doesNotMatch(body, /lindon/i);
  }
  assert.match(text, /Spare from shelf/);
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Utah Mountain Ranch/);
  const ownerText = formatRecreationBriefText(state, { hideLindon: false, todayIso: TODAY });
  const ownerJson = exportRecreationJson(state, { hideLindon: false, todayIso: TODAY });
  assert.match(ownerText, /Lindon House/);
  assert.match(ownerText, /Puzzle lid/);
  assert.match(ownerJson, /"house": "lindon"/);
  assert.match(recreationDeskLead(false), /Lindon House/);
  assert.equal(listRecreationItems(state, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
});

test('hideLindon save and reset preserve Lindon rows and refuse mutations', () => {
  let owner = starterRecreationState();
  owner = must(auditRecreationItem(owner, 'lindon:stone-hearth', 'missing_parts', { todayIso: TODAY }));
  owner = must(setRecreationNote(owner, 'lindon:stone-hearth', 'Screen sits loose', { todayIso: TODAY }));
  owner = must(
    addRecreationItem(
      owner,
      { house: 'lindon', category: 'board_games', zone: 'Family shelf', label: 'Extra puzzle' },
      { todayIso: TODAY },
    ),
  );
  owner = must(
    addRecreationLog(
      owner,
      { house: 'lindon', category: 'patio_hearth_gear', kind: 'replacement', label: 'Hearth brush', costUsd: 18.5, itemId: 'lindon:stone-hearth' },
      { todayIso: TODAY },
    ),
  );
  const store = memoryStore();
  saveRecreationGear(store, owner);
  const stamped = JSON.parse(store.raw() ?? '{}') as { items: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> };
  for (const row of [...stamped.items, ...stamped.logs]) {
    if (row.house === 'lindon') row.seal = 'keep';
  }
  store.setItem(RECREATION_GEAR_STORAGE_KEY, JSON.stringify(stamped));
  const before = lindonRows(store.raw() ?? '{}');
  assert.ok(before.items.length >= 4);
  assert.equal(before.logs.length, 1);
  assert.equal(before.items.every((row) => row.seal === 'keep'), true);

  const partner = loadRecreationGear(store, { hideLindon: true });
  assert.equal(partner.items.some((item) => item.house === 'lindon'), false);
  assert.equal(partner.logs.length, 0);
  const audited = must(auditRecreationItem(partner, 'river:deck-hardware', 'ready', { hideLindon: true, todayIso: TODAY }));
  saveRecreationGear(store, audited, { hideLindon: true });
  const afterAudit = lindonRows(store.raw() ?? '{}');
  assert.deepEqual(afterAudit, before);

  const deniedAudit = auditRecreationItem(owner, 'lindon:stone-hearth', 'ready', { hideLindon: true, todayIso: TODAY });
  const deniedItem = addRecreationItem(
    owner,
    { house: 'lindon', category: 'board_games', zone: 'Family shelf', label: 'Another puzzle' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedLog = addRecreationLog(
    owner,
    { house: 'lindon', category: 'board_games', kind: 'missing_pieces', label: 'A missing card' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedRemove = removeRecreationItem(owner, 'custom:lindon:1', { hideLindon: true, todayIso: TODAY });
  const deniedLogRemove = removeRecreationLog(owner, before.logs[0]?.id as string, { hideLindon: true, todayIso: TODAY });
  for (const denied of [deniedAudit, deniedItem, deniedLog, deniedRemove, deniedLogRemove]) {
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, 'hidden');
    assert.equal(denied.state.items.some((item) => item.house === 'lindon'), false);
  }
  saveRecreationGear(store, deniedAudit.state, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);

  const reset = resetVisibleRecreation(loadRecreationGear(store, { hideLindon: true }), { hideLindon: true });
  assert.equal(reset.items.some((item) => item.house === 'lindon'), false);
  assert.equal(reset.items.find((item) => item.id === 'river:deck-hardware')?.status, 'unverified');
  saveRecreationGear(store, reset, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);
  const restored = loadRecreationGear(store);
  assert.equal(restored.items.find((item) => item.id === 'lindon:stone-hearth')?.status, 'missing_parts');
  assert.equal(restored.items.find((item) => item.id === 'lindon:stone-hearth')?.notes, 'Screen sits loose');
  assert.equal(restored.items.some((item) => item.id === 'custom:lindon:1'), true);
  assert.equal(restored.logs.some((log) => log.house === 'lindon' && log.costUsd === 18.5), true);
  assert.equal(restored.items.find((item) => item.id === 'river:deck-hardware')?.lastAuditedIso, null);
});

test('scrubber strips phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const phone = scrubRecreationText('Call 801-555-0100 about the deck', 'river');
  assert.equal(PHONE.test(phone), false);
  assert.match(phone, /deck/);
  const mail = scrubRecreationText('Note host@example.com left chalk', 'ranch');
  assert.equal(mail.includes('@'), false);
  assert.match(mail, /chalk/);
  const price = scrubRecreationText('Felt kit $240 and USD 80 for tips', 'ranch');
  assert.equal(PRICE.test(price), false);
  assert.doesNotMatch(price, /240|80/);
  const code = scrubRecreationText('Door code is 4455 on the garage', 'river');
  assert.doesNotMatch(code, /4455/);
  const wifi = scrubRecreationText('wifi password is canyon-secret for guests', 'ranch');
  assert.doesNotMatch(wifi, /canyon-secret/);
  assert.equal(scrubRecreationText('Chess set is complete', 'lindon'), 'Chess set is complete');

  assert.equal(recreationAmenityForbidden('river', 'Pool table felt is torn'), true);
  assert.equal(recreationAmenityForbidden('river', 'Fenced yard ladder toss'), true);
  assert.equal(recreationAmenityForbidden('ranch', 'Pool table felt is smooth'), false);
  assert.equal(recreationAmenityForbidden('ranch', 'Barrel sauna bench'), true);
  assert.equal(recreationAmenityForbidden('ranch', 'EV charger cable by the patio'), true);
  assert.equal(recreationAmenityForbidden('ranch', 'Direct riverbank access'), true);
  assert.equal(recreationAmenityForbidden('lindon', 'Hot tub cover is missing'), true);
  assert.equal(recreationAmenityForbidden('lindon', 'Barrel sauna stove check'), true);
  assert.equal(recreationAmenityForbidden('lindon', 'Septic lid rattle'), true);
  assert.equal(recreationAmenityForbidden('lindon', 'Game room arcade power'), true);
  const tub = scrubRecreationText('Hot tub cover is missing', 'lindon');
  assert.doesNotMatch(tub, /hot[\s-]?tub/i);
  assert.match(tub, /cover is missing/);
  const sauna = scrubRecreationText('Barrel sauna stove check', 'lindon');
  assert.doesNotMatch(sauna, /sauna/i);
  assert.match(sauna, /stove check/);
});

test('corrupt localStorage recovers to starter defaults and a partner save does not overwrite it', () => {
  for (const raw of ['{', '{"version":1}', '{"version":2,"items":[],"logs":[]}', '[]', 'null']) {
    const loaded = loadRecreationGear(memoryStore(raw));
    assert.equal(loaded.logs.length, 0);
    assert.equal(loaded.items.length, RECREATION_GEAR_STARTERS.length);
    assert.equal(loaded.items.every((item) => item.status === 'unverified' && item.lastAuditedIso === null), true);
  }
  const corrupt = memoryStore('{');
  saveRecreationGear(corrupt, starterRecreationState({ hideLindon: true }), { hideLindon: true });
  assert.equal(corrupt.writes(), 0);
  assert.equal(corrupt.raw(), '{');
  let threw = false;
  const blocked: RecreationStore = {
    getItem() {
      threw = true;
      throw new Error('blocked');
    },
    setItem() {
      threw = true;
    },
  };
  const recovered = loadRecreationGear(blocked);
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.items.every((item) => item.status === 'unverified'), true);
  saveRecreationGear(blocked, starterRecreationState({ hideLindon: true }), { hideLindon: true });
  assert.equal(threw, true);
  assert.doesNotThrow(() => saveRecreationGear(blocked, starterRecreationState()));
});

test('audits, custom gear, replacement cost, and protected starters persist across reloads', () => {
  let state = starterRecreationState();
  state = must(auditRecreationItem(state, 'river:lodge-board-games', 'ready', { todayIso: TODAY }));
  state = must(auditRecreationItem(state, 'ranch:yard-games', 'needs_replacement', { todayIso: TODAY }));
  const added = addRecreationItem(
    state,
    { house: 'river', category: 'board_games', zone: 'Main Lodge', label: 'Travel chess set', cadenceDays: 45, notes: 'Complete on arrival' },
    { todayIso: TODAY },
  );
  state = must(added);
  const customId = added.ok ? added.id : '';
  state = must(
    addRecreationLog(
      state,
      {
        house: 'ranch',
        category: 'fenced_yard_games',
        kind: 'replacement',
        label: 'Lawn set bag replaced',
        costUsd: 18.5,
        itemId: 'ranch:yard-games',
        notes: 'Bag seam split',
      },
      { todayIso: TODAY },
    ),
  );
  state = must(
    addRecreationLog(
      state,
      { house: 'river', category: 'board_games', kind: 'missing_pieces', label: 'One card sleeve', itemId: customId },
      { todayIso: TODAY },
    ),
  );
  const protectedRemove = removeRecreationItem(state, 'river:lodge-board-games', { todayIso: TODAY });
  assert.equal(protectedRemove.ok, false);
  if (!protectedRemove.ok) assert.equal(protectedRemove.reason, 'protected');
  const store = memoryStore();
  saveRecreationGear(store, state);
  const loaded = loadRecreationGear(store);
  assert.equal(loaded.items.find((item) => item.id === 'river:lodge-board-games')?.status, 'ready');
  assert.equal(loaded.items.find((item) => item.id === 'river:lodge-board-games')?.lastAuditedIso, TODAY);
  assert.equal(loaded.items.find((item) => item.id === 'ranch:yard-games')?.status, 'needs_replacement');
  const custom = loaded.items.find((item) => item.id === customId);
  assert.equal(custom?.custom, true);
  assert.equal(custom?.cadenceDays, 45);
  assert.equal(custom?.status, 'unverified');
  assert.equal(custom?.lastAuditedIso, null);
  const paid = loaded.logs.find((log) => log.label === 'Lawn set bag replaced');
  assert.equal(paid?.costUsd, 18.5);
  assert.equal(paid?.itemId, 'ranch:yard-games');
  assert.equal(paid?.kind, 'replacement');
  const linked = loaded.logs.find((log) => log.label === 'One card sleeve');
  assert.equal(linked?.itemId, customId);
  assert.equal(linked?.costUsd, null);
  state = must(removeRecreationItem(loaded, customId, { todayIso: TODAY }));
  assert.equal(state.items.some((item) => item.id === customId), false);
  assert.equal(state.logs.find((log) => log.label === 'One card sleeve')?.itemId, null);
  const logId = state.logs.find((log) => log.costUsd === 18.5)?.id ?? '';
  state = must(removeRecreationLog(state, logId, { todayIso: TODAY }));
  assert.equal(state.logs.some((log) => log.id === logId), false);
  assert.equal(state.items.filter((item) => !item.custom).length, RECREATION_GEAR_STARTERS.length);
});

test('CSV quoting handles commas and quotes and neutralizes formula prefixes', () => {
  assert.equal(escapeRecreationCsvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeRecreationCsvCell('+1'), "'+1");
  assert.equal(escapeRecreationCsvCell('-bolt'), "'-bolt");
  assert.equal(escapeRecreationCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeRecreationCsvCell('say "hi", then go'), '"say ""hi"", then go"');

  let state = starterRecreationState();
  state = must(
    addRecreationItem(
      state,
      { house: 'river', category: 'board_games', zone: '+Main, "east"', label: '=HYPERLINK("http://x")', notes: '@cmd' },
      { todayIso: TODAY },
    ),
  );
  state = must(
    addRecreationItem(
      state,
      { house: 'ranch', category: 'board_games', zone: 'Puzzle shelf', label: '-bolt', notes: 'say "hi", then go' },
      { todayIso: TODAY },
    ),
  );
  const csv = exportRecreationCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /^record,id,house,house_label,category,category_label,zone,label,/);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'+Main, ""east"""`));
  assert.ok(csv.includes("'@cmd"));
  assert.ok(csv.includes("'-bolt"));
  assert.ok(csv.includes('"say ""hi"", then go"'));
  assert.doesNotMatch(csv, /lindon/i);
  assert.equal(csv.split('\n').some((line) => line.startsWith('=') || line.startsWith('+') || line.startsWith('-') || line.startsWith('@')), false);
});

test('SSR smoke render keeps the desk root and hides Lindon text in the partner view', () => {
  assert.match(UI, /export type RecreationGearDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function RecreationGearDesk\(\{ hideLindon = false, todayIso \}: RecreationGearDeskProps\)/);
  assert.match(UI, /data-bot="recreation-gear-desk"/);

  const owner = renderToStaticMarkup(createElement(RecreationGearDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(RecreationGearDesk, { hideLindon: true, todayIso: TODAY }));
  const ownerCount = String(RECREATION_GEAR_STARTERS.length);
  const partnerCount = String(RECREATION_GEAR_STARTERS.filter((item) => item.house !== 'lindon').length);
  for (const html of [owner, partner]) {
    assert.match(html, /data-bot="recreation-gear-desk"/);
    assert.match(html, /Mark Ready/);
    assert.match(html, /Missing Parts/);
    assert.match(html, /Needs Replacement/);
    assert.match(html, /Add Gear Item/);
    assert.match(html, /Add Log/);
    assert.match(html, /Copy Brief/);
    assert.match(html, /Export CSV/);
    assert.match(html, /Export JSON/);
    assert.match(html, /Reset Visible/);
    assert.match(html, /Unverified/);
    assert.match(html, /No missing-piece or replacement logs yet/);
    assert.match(html, /heated game garage/i);
    assert.match(html, /pool table/i);
    assert.match(html, /fenced yard/i);
  }
  assert.match(owner, new RegExp(`data-count="${ownerCount}"`));
  assert.match(partner, new RegExp(`data-count="${partnerCount}"`));
  assert.match(owner, /Lindon/);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /stone fireplace/i);
  assert.match(owner, /hot tub/i);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /brick-fireplace/i);
  assert.match(partner, /data-partner-view="yes"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /stone fireplace/i);
  assert.doesNotMatch(partner, /hot tub/i);
});

test('wrong-house amenity notes are rejected and a clean Ranch pool note is kept', () => {
  const state = starterRecreationState();
  const riverPool = setRecreationNote(state, 'river:game-garage-gear', 'Pool table felt is torn', { todayIso: TODAY });
  assert.equal(riverPool.ok, false);
  if (!riverPool.ok) assert.equal(riverPool.reason, 'amenity');
  assert.equal(state.items.find((item) => item.id === 'river:game-garage-gear')?.notes, '');
  const riverYard = addRecreationItem(
    state,
    { house: 'river', category: 'patio_hearth_gear', zone: 'Outdoor deck', label: 'Fenced yard ladder toss' },
    { todayIso: TODAY },
  );
  assert.equal(riverYard.ok, false);
  if (!riverYard.ok) assert.equal(riverYard.reason, 'amenity');
  const lindonTub = setRecreationNote(state, 'lindon:porch-seating', 'Hot tub cover is off', { todayIso: TODAY });
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'amenity');
  const lindonSauna = setRecreationNote(state, 'lindon:stone-hearth', 'Barrel sauna bench bolt', { todayIso: TODAY });
  assert.equal(lindonSauna.ok, false);
  if (!lindonSauna.ok) assert.equal(lindonSauna.reason, 'amenity');
  const ranchSauna = setRecreationNote(state, 'ranch:pergola-seating', 'Barrel sauna is warm', { todayIso: TODAY });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');
  const ranchBank = addRecreationLog(
    state,
    { house: 'ranch', category: 'patio_hearth_gear', kind: 'missing_pieces', label: 'Direct riverbank hook' },
    { todayIso: TODAY },
  );
  assert.equal(ranchBank.ok, false);
  if (!ranchBank.ok) assert.equal(ranchBank.reason, 'amenity');
  const ranchPool = must(setRecreationNote(state, 'ranch:pool-table', 'Felt is smooth', { todayIso: TODAY }));
  assert.equal(ranchPool.items.find((item) => item.id === 'ranch:pool-table')?.notes, 'Felt is smooth');
  const riverGarage = must(setRecreationNote(state, 'river:game-garage-gear', 'Heated game garage door is tight.', { todayIso: TODAY }));
  assert.match(riverGarage.items.find((item) => item.id === 'river:game-garage-gear')?.notes ?? '', /Heated game garage door is tight/);
  assert.doesNotMatch(recreationDeskLead(true), /lindon/i);
  assert.doesNotMatch(recreationDeskLead(true), /hot tub/i);
  assert.match(recreationDeskLead(false), /Lindon/);
  assert.match(recreationDeskLead(false), /hot tub/i);
  const badCost = addRecreationLog(
    state,
    { house: 'ranch', category: 'pool_table_arcade', kind: 'replacement', label: 'Cue tip', costUsd: -5 },
    { todayIso: TODAY },
  );
  assert.equal(badCost.ok, false);
  if (!badCost.ok) assert.equal(badCost.reason, 'invalid');
});
