import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { WindowShadesDesk } from '../components/WindowShadesDesk.tsx';
import {
  BLACKOUT_CADENCE_DAYS,
  CORDLESS_CADENCE_DAYS,
  CORDLESS_CHILD_SAFETY_NOTICE,
  GLASS_CADENCE_DAYS,
  SCREEN_CADENCE_DAYS,
  SLIDER_CADENCE_DAYS,
  WINDOW_DUE_SOON_DAYS,
  WINDOW_SHADES_BRIEF_TITLE,
  WINDOW_SHADES_STARTERS,
  WINDOW_SHADES_STORAGE_KEY,
  addWindowCheckpoint,
  defaultWindowCadence,
  deleteWindowLog,
  escapeWindowCsvCell,
  evaluateWindowCheckpoint,
  exportWindowCsv,
  exportWindowJson,
  formatWindowBriefText,
  listWindowCheckpoints,
  listWindowLogs,
  loadWindowShades,
  recordWindowAudit,
  removeWindowCheckpoint,
  resetVisibleWindows,
  resolveWindowToday,
  saveWindowShades,
  scrubWindowText,
  setWindowNote,
  starterWindowState,
  windowAmenityForbidden,
  windowCategoryAllowed,
  windowKpis,
  windowNextDueIso,
  windowShadesDeskLead,
  type WindowHouseId,
  type WindowState,
  type WindowStore,
  type WindowWriteResult,
} from './window-shades-desk.ts';

const LIB = readFileSync(new URL('./window-shades-desk.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/WindowShadesDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(initial?: string): WindowStore & { raw: () => string | null; writes: () => number } {
  let value = initial ?? null;
  let writes = 0;
  return {
    getItem(key) {
      return key === WINDOW_SHADES_STORAGE_KEY ? value : null;
    },
    setItem(key, next) {
      if (key === WINDOW_SHADES_STORAGE_KEY) {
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

function must(result: WindowWriteResult): WindowState {
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function houseText(house: WindowHouseId): string {
  return WINDOW_SHADES_STARTERS.filter((row) => row.house === house)
    .map((row) => `${row.category} ${row.zone} ${row.label}`)
    .join('\n');
}

function lindonRows(raw: string): { checkpoints: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon' || String(row.id ?? '').includes('lindon:')),
    logs: parsed.logs.filter((row) => row.house === 'lindon' || String(row.id ?? '').includes('lindon:')),
  };
}

test('starter checkpoints are unverified, the log is empty, and the CPSC notice is mandatory', () => {
  assert.equal(WINDOW_SHADES_STORAGE_KEY, 'uml-window-shades-v1');
  assert.equal(WINDOW_SHADES_BRIEF_TITLE, 'Window Treatments & Glazing Audit Brief');
  assert.equal(BLACKOUT_CADENCE_DAYS, 90);
  assert.equal(CORDLESS_CADENCE_DAYS, 30);
  assert.equal(SCREEN_CADENCE_DAYS, 90);
  assert.equal(SLIDER_CADENCE_DAYS, 30);
  assert.equal(GLASS_CADENCE_DAYS, 30);
  assert.equal(WINDOW_DUE_SOON_DAYS, 14);
  assert.equal(WINDOW_SHADES_STARTERS.length, 21);
  assert.match(CORDLESS_CHILD_SAFETY_NOTICE, /Cordless Window-Covering Child-Safety Notice/);
  assert.match(CORDLESS_CHILD_SAFETY_NOTICE, /dangling blind cords/);
  assert.match(CORDLESS_CHILD_SAFETY_NOTICE, /broken wand stops/);
  assert.match(CORDLESS_CHILD_SAFETY_NOTICE, /CPSC cordless standards/);
  assert.match(CORDLESS_CHILD_SAFETY_NOTICE, /patio-door secondary security latches/);
  assert.doesNotMatch(CORDLESS_CHILD_SAFETY_NOTICE, /lindon/i);

  const fresh = starterWindowState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, WINDOW_SHADES_STARTERS.length);
  for (const row of fresh.checkpoints) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.condition, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(evaluateWindowCheckpoint(row, TODAY).status, 'unverified');
    assert.equal(evaluateWindowCheckpoint(row, TODAY).nextDueIso, null);
    assert.equal(PHONE.test(`${row.zone} ${row.label} ${row.notes}`), false);
    assert.equal(PRICE.test(`${row.zone} ${row.label} ${row.notes}`), false);
    assert.equal(/\d/.test(`${row.zone} ${row.label}`), false);
    assert.equal(/@/.test(row.label), false);
    assert.equal(row.cadenceDays, defaultWindowCadence(row.category));
  }
  const kpis = windowKpis(fresh, { todayIso: TODAY });
  assert.equal(kpis.unverified, fresh.checkpoints.length);
  assert.equal(kpis.current, 0);
  assert.equal(kpis.dueSoon, 0);
  assert.equal(kpis.overdue, 0);
  assert.equal(kpis.needsRepair, 0);
  assert.equal(kpis.watch, 0);
  assert.equal(kpis.logCount, 0);
  assert.equal(loadWindowShades(memoryStore()).logs.length, 0);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  const brief = formatWindowBriefText(fresh, { todayIso: TODAY });
  assert.ok(brief.includes(CORDLESS_CHILD_SAFETY_NOTICE));
  assert.match(brief, /No window treatment or glazing audit logs yet/);
  assert.ok(windowShadesDeskLead(false).includes(CORDLESS_CHILD_SAFETY_NOTICE));
  assert.ok(windowShadesDeskLead(true).includes(CORDLESS_CHILD_SAFETY_NOTICE));
});

test('River checkpoints stay on the Main Lodge and Recreation Wing and off a fenced yard', () => {
  const river = houseText('river');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /panoramic canyon glazing/);
  assert.match(river, /bedroom blackout shades/);
  assert.match(river, /cordless and wand blind/);
  assert.match(river, /window-screen tear/);
  assert.match(river, /Exterior deck/);
  assert.match(river, /slider track and latch/);
  assert.match(river, /panoramic_glass_clean/);
  assert.equal(windowCategoryAllowed('river', 'panoramic_glass_clean'), true);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|hot tub|sauna|septic|ev charger|covered porch|game room/i);
  assert.equal(
    WINDOW_SHADES_STARTERS.filter((row) => row.house === 'river' && row.category === 'panoramic_glass_clean').length,
    1,
  );
  assert.match(windowShadesDeskLead(true), /No fenced yard, pool table, or arcade/);
  assert.match(windowShadesDeskLead(true), /Main Lodge/);
  assert.match(windowShadesDeskLead(true), /Recreation Wing/);
});

test('Ranch keeps the detached casita and fenced yard, and Lindon keeps the covered porch and fenced yard', () => {
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(ranch, /Main House bedroom blackout/);
  assert.match(ranch, /Detached casita/);
  assert.match(ranch, /entry-door screen and seal/);
  assert.match(ranch, /Fenced yard/);
  assert.match(ranch, /patio slider track cleanout and lock/);
  assert.match(ranch, /cordless blind child-safety/);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|hot tub|covered porch|main lodge|recreation wing|panoramic|arcade|pool table/i);
  assert.equal(windowCategoryAllowed('ranch', 'panoramic_glass_clean'), false);
  assert.match(lindon, /Primary bedroom/);
  assert.match(lindon, /Guest bedroom/);
  assert.match(lindon, /Covered porch/);
  assert.match(lindon, /window screens/);
  assert.match(lindon, /weatherstrip/);
  assert.match(lindon, /Fenced yard/);
  assert.match(lindon, /patio door track and lock/);
  assert.match(lindon, /cordless blind child-safety/);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|septic|ev charger|casita|main lodge|recreation wing|panoramic|arcade|pool table/i);
  assert.equal(windowCategoryAllowed('lindon', 'panoramic_glass_clean'), false);
  assert.match(windowShadesDeskLead(false), /Lindon House/);
  assert.match(windowShadesDeskLead(false), /No hot tub, barrel sauna, game room, septic, or EV charger/);
  assert.match(windowShadesDeskLead(false), /covered porch/i);
  assert.match(windowShadesDeskLead(true), /No barrel sauna, septic, or EV charger/);
  assert.match(windowShadesDeskLead(true), /detached casita/i);
  assert.doesNotMatch(windowShadesDeskLead(true), /lindon|hot tub|covered porch|game room/i);
});

test('UTC cadence math is deterministic across leap day, the due day, and needs_repair', () => {
  assert.equal(windowNextDueIso('2024-02-01', 28), '2024-02-29');
  assert.equal(windowNextDueIso('2025-02-01', 28), '2025-03-01');
  assert.equal(windowNextDueIso('2026-01-31', 30), '2026-03-02');
  assert.equal(windowNextDueIso('2026-01-01', BLACKOUT_CADENCE_DAYS), '2026-04-01');
  assert.equal(windowNextDueIso('2026-06-01', CORDLESS_CADENCE_DAYS), '2026-07-01');
  assert.equal(windowNextDueIso(null, 90), null);
  assert.equal(windowNextDueIso('2026-01-01', 0), null);
  assert.notEqual(resolveWindowToday('2026-02-31'), '2026-02-31');
  assert.equal(resolveWindowToday('2026-06-15'), '2026-06-15');

  const onLeapDue = evaluateWindowCheckpoint(
    { lastCheckedIso: '2024-02-01', condition: 'pass', cadenceDays: 28, category: 'bedroom_blackout_shades' },
    '2024-02-29',
  );
  assert.equal(onLeapDue.status, 'due_soon');
  assert.equal(onLeapDue.nextDueIso, '2024-02-29');
  assert.equal(onLeapDue.daysRemaining, 0);
  const afterLeap = evaluateWindowCheckpoint(
    { lastCheckedIso: '2024-02-01', condition: 'pass', cadenceDays: 28, category: 'bedroom_blackout_shades' },
    '2024-03-01',
  );
  assert.equal(afterLeap.status, 'overdue');
  assert.equal(afterLeap.daysSince, 29);
  const nonLeap = evaluateWindowCheckpoint(
    { lastCheckedIso: '2025-02-01', condition: 'pass', cadenceDays: 28, category: 'window_screens_seals' },
    '2025-03-01',
  );
  assert.equal(nonLeap.status, 'due_soon');
  assert.equal(nonLeap.nextDueIso, '2025-03-01');

  const invalidToday = evaluateWindowCheckpoint(
    { lastCheckedIso: '2026-01-01', condition: 'pass', cadenceDays: 90, category: 'bedroom_blackout_shades' },
    '2026-02-31',
  );
  assert.equal(invalidToday.status, 'current');
  assert.equal(invalidToday.daysSince, null);
  assert.equal(invalidToday.nextDueIso, '2026-04-01');
  const invalidRepair = evaluateWindowCheckpoint(
    { lastCheckedIso: '2026-01-01', condition: 'needs_repair', cadenceDays: 90, category: 'bedroom_blackout_shades' },
    '2026-02-31',
  );
  assert.equal(invalidRepair.status, 'needs_repair');
  const future = evaluateWindowCheckpoint(
    { lastCheckedIso: '2026-08-01', condition: 'pass', cadenceDays: 90, category: 'panoramic_glass_clean' },
    '2026-06-15',
  );
  assert.equal(future.status, 'current');
  const blank = evaluateWindowCheckpoint(
    { lastCheckedIso: null, condition: 'pass', cadenceDays: 90, category: 'bedroom_blackout_shades' },
    TODAY,
  );
  assert.equal(blank.status, 'unverified');
  assert.equal(blank.nextDueIso, null);
  const badAudit = recordWindowAudit(starterWindowState(), 'ranch:main-blackout', 'pass', { todayIso: '2026-02-31' });
  assert.equal(badAudit.ok, false);
  if (!badAudit.ok) assert.equal(badAudit.reason, 'invalid');

  let state = starterWindowState();
  state = must(recordWindowAudit(state, 'ranch:main-blackout', 'pass', { todayIso: '2026-01-01' }));
  const beforeWindow = listWindowCheckpoints(state, { todayIso: '2026-03-17' }).find((row) => row.id === 'ranch:main-blackout');
  assert.equal(beforeWindow?.condition, 'pass');
  assert.equal(beforeWindow?.status, 'current');
  assert.equal(beforeWindow?.daysRemaining, 15);
  const dueSoonEdge = listWindowCheckpoints(state, { todayIso: '2026-03-18' }).find((row) => row.id === 'ranch:main-blackout');
  assert.equal(dueSoonEdge?.status, 'due_soon');
  assert.equal(dueSoonEdge?.daysRemaining, 14);
  const dueDay = listWindowCheckpoints(state, { todayIso: '2026-04-01' }).find((row) => row.id === 'ranch:main-blackout');
  assert.equal(dueDay?.status, 'due_soon');
  assert.equal(dueDay?.nextDueIso, '2026-04-01');
  assert.equal(dueDay?.daysRemaining, 0);
  assert.equal(windowKpis(state, { todayIso: '2026-04-01' }).dueSoon, 1);
  assert.equal(windowKpis(state, { todayIso: '2026-04-01' }).overdue, 0);
  const late = listWindowCheckpoints(state, { todayIso: '2026-04-02' }).find((row) => row.id === 'ranch:main-blackout');
  assert.equal(late?.status, 'overdue');
  assert.equal(late?.daysSince, 91);

  state = must(recordWindowAudit(state, 'ranch:yard-slider', 'needs_repair', { todayIso: '2026-01-01' }));
  const repair = listWindowCheckpoints(state, { todayIso: '2026-12-01' }).find((row) => row.id === 'ranch:yard-slider');
  assert.equal(repair?.condition, 'needs_repair');
  assert.equal(repair?.status, 'needs_repair');
  assert.equal(repair?.nextDueIso, '2026-01-31');
  const mixed = windowKpis(state, { todayIso: '2026-04-02' });
  assert.equal(mixed.overdue, 1);
  assert.equal(mixed.needsRepair, 1);
  assert.equal(mixed.unverified, WINDOW_SHADES_STARTERS.length - 2);
  assert.equal(mixed.logCount, 2);

  state = must(recordWindowAudit(state, 'river:lodge-cordless', 'watch', { todayIso: '2026-06-01' }));
  const watched = listWindowCheckpoints(state, { todayIso: '2026-06-15' }).find((row) => row.id === 'river:lodge-cordless');
  assert.equal(watched?.condition, 'watch');
  assert.equal(watched?.status, 'current');
  assert.equal(watched?.nextDueIso, '2026-07-01');
  assert.equal(watched?.daysRemaining, 16);
  const watchDue = listWindowCheckpoints(state, { todayIso: '2026-07-01' }).find((row) => row.id === 'river:lodge-cordless');
  assert.equal(watchDue?.status, 'due_soon');
  assert.equal(watchDue?.condition, 'watch');
  const watchLate = listWindowCheckpoints(state, { todayIso: '2026-07-02' }).find((row) => row.id === 'river:lodge-cordless');
  assert.equal(watchLate?.status, 'overdue');
  assert.equal(watchLate?.condition, 'watch');
});

test('hideLindon omits Lindon from KPIs, the brief, CSV, and JSON', () => {
  let state = starterWindowState();
  state = must(recordWindowAudit(state, 'lindon:porch-screens', 'pass', { todayIso: TODAY }));
  state = must(setWindowNote(state, 'river:deck-slider', 'Spare from Lindon shelf', { todayIso: TODAY }));
  const ownerKpis = windowKpis(state, { hideLindon: false, todayIso: TODAY });
  const partnerKpis = windowKpis(state, { hideLindon: true, todayIso: TODAY });
  const lindonCount = WINDOW_SHADES_STARTERS.filter((row) => row.house === 'lindon').length;
  assert.equal(lindonCount, 7);
  assert.equal(ownerKpis.total, WINDOW_SHADES_STARTERS.length);
  assert.equal(partnerKpis.total, WINDOW_SHADES_STARTERS.length - lindonCount);
  assert.equal(partnerKpis.logCount, 0);
  assert.equal(ownerKpis.logCount, 1);
  assert.equal(listWindowCheckpoints(state, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);
  assert.equal(listWindowLogs(state, { hideLindon: true }).some((row) => row.house === 'lindon'), false);
  const partnerRows = listWindowCheckpoints(state, { hideLindon: true, todayIso: TODAY });
  assert.match(partnerRows.find((row) => row.id === 'river:deck-slider')?.notes ?? '', /Spare from shelf/);
  assert.doesNotMatch(partnerRows.find((row) => row.id === 'river:deck-slider')?.notes ?? '', /lindon/i);
  assert.match(state.checkpoints.find((row) => row.id === 'river:deck-slider')?.notes ?? '', /Lindon/);

  const text = formatWindowBriefText(state, { hideLindon: true, todayIso: TODAY });
  const csv = exportWindowCsv(state, { hideLindon: true, todayIso: TODAY });
  const json = exportWindowJson(state, { hideLindon: true, todayIso: TODAY });
  for (const body of [text, csv, json, windowShadesDeskLead(true)]) {
    assert.doesNotMatch(body, /lindon/i);
  }
  assert.ok(windowShadesDeskLead(true).includes('CPSC'));
  assert.ok(text.includes(CORDLESS_CHILD_SAFETY_NOTICE));
  assert.ok(json.includes(CORDLESS_CHILD_SAFETY_NOTICE));
  assert.match(text, /Spare from shelf/);
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Ranch House/);
  const ownerText = formatWindowBriefText(state, { hideLindon: false, todayIso: TODAY });
  const ownerJson = exportWindowJson(state, { hideLindon: false, todayIso: TODAY });
  assert.match(ownerText, /Lindon House/);
  assert.match(ownerText, /Covered porch window screens/);
  assert.match(ownerJson, /"house": "lindon"/);
  assert.match(windowShadesDeskLead(false), /Lindon House/);
  assert.equal(listWindowCheckpoints(state, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
});

test('hideLindon save and reset preserve Lindon rows and refuse mutations', () => {
  let owner = starterWindowState();
  owner = must(recordWindowAudit(owner, 'lindon:porch-screens', 'needs_repair', { todayIso: TODAY }));
  owner = must(setWindowNote(owner, 'lindon:porch-screens', 'Screen sits loose', { todayIso: TODAY }));
  owner = must(
    addWindowCheckpoint(
      owner,
      { house: 'lindon', category: 'bedroom_blackout_shades', zone: 'Guest bedrooms', label: 'Extra guest blackout shade' },
      { todayIso: TODAY },
    ),
  );
  const store = memoryStore();
  saveWindowShades(store, owner);
  const stamped = JSON.parse(store.raw() ?? '{}') as {
    checkpoints: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
  };
  for (const row of [...stamped.checkpoints, ...stamped.logs]) {
    if (row.house === 'lindon') row.seal = 'keep';
  }
  store.setItem(WINDOW_SHADES_STORAGE_KEY, JSON.stringify(stamped));
  const before = lindonRows(store.raw() ?? '{}');
  assert.equal(before.checkpoints.length, 8);
  assert.equal(before.logs.length, 1);
  assert.equal(before.checkpoints.every((row) => row.seal === 'keep'), true);
  assert.equal(before.logs.every((row) => row.seal === 'keep'), true);

  const partner = loadWindowShades(store, { hideLindon: true });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.logs.length, 0);
  const audited = must(recordWindowAudit(partner, 'river:deck-slider', 'pass', { hideLindon: true, todayIso: TODAY }));
  saveWindowShades(store, audited, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);

  const deniedAudit = recordWindowAudit(owner, 'lindon:porch-screens', 'pass', { hideLindon: true, todayIso: TODAY });
  const deniedNote = setWindowNote(owner, 'lindon:porch-screens', 'Changed by partner', { hideLindon: true, todayIso: TODAY });
  const deniedItem = addWindowCheckpoint(
    owner,
    { house: 'lindon', category: 'bedroom_blackout_shades', zone: 'Guest bedrooms', label: 'Another guest shade' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedRemove = removeWindowCheckpoint(owner, 'custom:lindon:1', { hideLindon: true, todayIso: TODAY });
  const deniedLog = deleteWindowLog(owner, 'log:lindon:1', { hideLindon: true, todayIso: TODAY });
  for (const denied of [deniedAudit, deniedNote, deniedItem, deniedRemove, deniedLog]) {
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, 'hidden');
    assert.equal(denied.state.checkpoints.some((row) => row.house === 'lindon'), false);
    assert.equal(denied.state.logs.some((row) => row.house === 'lindon'), false);
  }
  saveWindowShades(store, deniedAudit.state, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);

  const reset = resetVisibleWindows(loadWindowShades(store, { hideLindon: true }), { hideLindon: true });
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.checkpoints.find((row) => row.id === 'river:deck-slider')?.condition, 'unverified');
  assert.equal(reset.checkpoints.find((row) => row.id === 'river:deck-slider')?.lastCheckedIso, null);
  saveWindowShades(store, reset, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);
  const restored = loadWindowShades(store);
  assert.equal(restored.checkpoints.find((row) => row.id === 'lindon:porch-screens')?.condition, 'needs_repair');
  assert.equal(restored.checkpoints.find((row) => row.id === 'lindon:porch-screens')?.notes, 'Screen sits loose');
  assert.equal(restored.checkpoints.some((row) => row.id === 'custom:lindon:1'), true);
  assert.equal(restored.logs.some((row) => row.house === 'lindon' && row.result === 'needs_repair'), true);
  assert.equal(restored.checkpoints.find((row) => row.id === 'river:deck-slider')?.lastCheckedIso, null);
});

test('scrubber strips phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const phone = scrubWindowText('Call 801-555-0100 about the deck slider', 'river');
  assert.equal(PHONE.test(phone), false);
  assert.match(phone, /deck slider/);
  const mail = scrubWindowText('Note host@example.com left the wand', 'ranch');
  assert.equal(mail.includes('@'), false);
  assert.match(mail, /wand/);
  const price = scrubWindowText('Shade cloth $240 and USD 80 for the wand', 'ranch');
  assert.equal(PRICE.test(price), false);
  assert.doesNotMatch(price, /240|80/);
  const code = scrubWindowText('Door code is 4455 on the slider', 'river');
  assert.doesNotMatch(code, /4455/);
  const pin = scrubWindowText('lockbox 4481 beside the porch screen', 'lindon');
  assert.doesNotMatch(pin, /4481/);
  const wifi = scrubWindowText('wifi password is canyon-secret for guests', 'ranch');
  assert.doesNotMatch(wifi, /canyon-secret/);
  assert.equal(scrubWindowText('Wand stop is intact', 'river'), 'Wand stop is intact');

  assert.equal(windowAmenityForbidden('river', 'Fenced yard slider is dirty'), true);
  assert.equal(windowAmenityForbidden('river', 'Pool table blocks the shade'), true);
  assert.equal(windowAmenityForbidden('river', 'Arcade window screen'), true);
  assert.equal(windowAmenityForbidden('river', 'Casita entry screen'), true);
  assert.equal(windowAmenityForbidden('ranch', 'Barrel sauna window'), true);
  assert.equal(windowAmenityForbidden('ranch', 'Septic lid by the slider'), true);
  assert.equal(windowAmenityForbidden('ranch', 'EV charger cable by the patio'), true);
  assert.equal(windowAmenityForbidden('ranch', 'Main Lodge shade'), true);
  assert.equal(windowAmenityForbidden('lindon', 'Hot tub cover is missing'), true);
  assert.equal(windowAmenityForbidden('lindon', 'Barrel sauna stove check'), true);
  assert.equal(windowAmenityForbidden('lindon', 'Game room shade cord'), true);
  assert.equal(windowAmenityForbidden('lindon', 'Septic lid rattle'), true);
  assert.equal(windowAmenityForbidden('ranch', 'Slider track is clear'), false);
  assert.equal(windowAmenityForbidden('lindon', 'Weatherstrip sits tight'), false);
  const tub = scrubWindowText('Hot tub cover is missing', 'lindon');
  assert.doesNotMatch(tub, /hot[\s-]?tub/i);
  assert.match(tub, /cover is missing/);
  const sauna = scrubWindowText('Barrel sauna stove check', 'lindon');
  assert.doesNotMatch(sauna, /sauna/i);
  assert.match(sauna, /stove check/);
});

test('corrupt localStorage recovers to starter defaults and a partner save does not overwrite it', () => {
  for (const raw of ['{', '{"version":1}', '{"version":2,"checkpoints":[],"logs":[]}', '[]', 'null']) {
    const loaded = loadWindowShades(memoryStore(raw));
    assert.equal(loaded.logs.length, 0);
    assert.equal(loaded.checkpoints.length, WINDOW_SHADES_STARTERS.length);
    assert.equal(loaded.checkpoints.every((row) => row.condition === 'unverified' && row.lastCheckedIso === null), true);
  }
  const corrupt = memoryStore('{');
  saveWindowShades(corrupt, starterWindowState({ hideLindon: true }), { hideLindon: true });
  assert.equal(corrupt.writes(), 0);
  assert.equal(corrupt.raw(), '{');
  let threw = false;
  const blocked: WindowStore = {
    getItem() {
      threw = true;
      throw new Error('blocked');
    },
    setItem() {
      threw = true;
    },
  };
  const recovered = loadWindowShades(blocked);
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.every((row) => row.condition === 'unverified'), true);
  saveWindowShades(blocked, starterWindowState({ hideLindon: true }), { hideLindon: true });
  assert.equal(threw, true);
  assert.doesNotThrow(() => saveWindowShades(blocked, starterWindowState()));
});

test('audits, custom checkpoints, and protected starters persist across reloads', () => {
  let state = starterWindowState();
  state = must(recordWindowAudit(state, 'river:lodge-blackout', 'pass', { todayIso: TODAY }));
  state = must(recordWindowAudit(state, 'ranch:yard-slider', 'needs_repair', { todayIso: TODAY, notes: 'Track is packed with grit' }));
  const added = addWindowCheckpoint(
    state,
    {
      house: 'river',
      category: 'bedroom_blackout_shades',
      zone: 'Main Lodge',
      label: 'Morning blackout shade',
      cadenceDays: 45,
      notes: 'Wand stop is intact',
    },
    { todayIso: TODAY },
  );
  state = must(added);
  const customId = added.ok ? added.id : '';
  assert.equal(customId, 'custom:river:1');
  const protectedRemove = removeWindowCheckpoint(state, 'river:lodge-blackout', { todayIso: TODAY });
  assert.equal(protectedRemove.ok, false);
  if (!protectedRemove.ok) assert.equal(protectedRemove.reason, 'protected');
  const store = memoryStore();
  saveWindowShades(store, state);
  const loaded = loadWindowShades(store);
  assert.equal(loaded.checkpoints.find((row) => row.id === 'river:lodge-blackout')?.condition, 'pass');
  assert.equal(loaded.checkpoints.find((row) => row.id === 'river:lodge-blackout')?.lastCheckedIso, TODAY);
  assert.equal(loaded.checkpoints.find((row) => row.id === 'ranch:yard-slider')?.condition, 'needs_repair');
  assert.match(loaded.logs.find((row) => row.checkpointId === 'ranch:yard-slider')?.notes ?? '', /grit/);
  const custom = loaded.checkpoints.find((row) => row.id === customId);
  assert.equal(custom?.custom, true);
  assert.equal(custom?.cadenceDays, 45);
  assert.equal(custom?.condition, 'unverified');
  assert.equal(custom?.lastCheckedIso, null);
  assert.equal(custom?.notes, 'Wand stop is intact');
  state = must(removeWindowCheckpoint(loaded, customId, { todayIso: TODAY }));
  assert.equal(state.checkpoints.some((row) => row.id === customId), false);
  assert.equal(state.checkpoints.filter((row) => !row.custom).length, WINDOW_SHADES_STARTERS.length);
  const logId = state.logs.find((row) => row.result === 'pass')?.id ?? '';
  state = must(deleteWindowLog(state, logId, { todayIso: TODAY }));
  assert.equal(state.logs.some((row) => row.id === logId), false);
  assert.equal(state.logs.some((row) => row.result === 'needs_repair'), true);
});

test('CSV quoting handles commas and quotes and neutralizes formula prefixes', () => {
  assert.equal(escapeWindowCsvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeWindowCsvCell('+1'), "'+1");
  assert.equal(escapeWindowCsvCell('-bolt'), "'-bolt");
  assert.equal(escapeWindowCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeWindowCsvCell('say "hi", then go'), '"say ""hi"", then go"');

  let state = starterWindowState();
  state = must(
    addWindowCheckpoint(
      state,
      { house: 'river', category: 'bedroom_blackout_shades', zone: '+Main, "east"', label: '=HYPERLINK("http://x")', notes: '@cmd' },
      { todayIso: TODAY },
    ),
  );
  state = must(
    addWindowCheckpoint(
      state,
      { house: 'ranch', category: 'bedroom_blackout_shades', zone: 'Main House bedrooms', label: '-bolt', notes: 'say "hi", then go' },
      { todayIso: TODAY },
    ),
  );
  const csv = exportWindowCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /^record,id,house,house_label,category,category_label,zone,label,/);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'+Main, ""east"""`));
  assert.ok(csv.includes("'@cmd"));
  assert.ok(csv.includes("'-bolt"));
  assert.ok(csv.includes('"say ""hi"", then go"'));
  assert.doesNotMatch(csv, /lindon/i);
  assert.equal(csv.split('\n').some((line) => /^[=+\-@]/.test(line)), false);
  assert.ok(csv.includes(CORDLESS_CHILD_SAFETY_NOTICE) === false);
});

test('SSR smoke render keeps the desk root and hides Lindon text in the partner view', () => {
  assert.match(UI, /export type WindowShadesDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function WindowShadesDesk\(\{ hideLindon = false, todayIso \}: WindowShadesDeskProps\)/);
  assert.match(UI, /data-bot="window-shades-desk"/);

  const owner = renderToStaticMarkup(createElement(WindowShadesDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(WindowShadesDesk, { hideLindon: true, todayIso: TODAY }));
  const ownerCount = String(WINDOW_SHADES_STARTERS.length);
  const partnerCount = String(WINDOW_SHADES_STARTERS.filter((row) => row.house !== 'lindon').length);
  for (const html of [owner, partner]) {
    assert.match(html, /data-bot="window-shades-desk"/);
    assert.match(html, /data-bot="window-shades-cpsc-notice"/);
    assert.match(html, /Cordless Window-Covering Child-Safety Notice/);
    assert.match(html, /dangling blind cords/);
    assert.match(html, /broken wand stops/);
    assert.match(html, /CPSC cordless standards/);
    assert.match(html, /patio-door secondary security latches/);
    assert.match(html, /Pass/);
    assert.match(html, /Watch/);
    assert.match(html, /Needs Repair/);
    assert.match(html, /Add Checkpoint/);
    assert.match(html, /Copy Brief/);
    assert.match(html, /Export CSV/);
    assert.match(html, /Export JSON/);
    assert.match(html, /Reset Visible/);
    assert.match(html, /Unverified/);
    assert.match(html, /No window treatment or glazing audit logs yet/);
    assert.match(html, /Main Lodge/);
    assert.match(html, /Recreation Wing/);
    assert.match(html, /panoramic canyon glazing/i);
    assert.match(html, /detached casita/i);
    assert.match(html, /fenced yard/i);
    assert.match(html, /window-screen/i);
    assert.match(html, /Glazing Audit Brief/);
  }
  assert.match(owner, new RegExp(`data-count="${ownerCount}"`));
  assert.match(partner, new RegExp(`data-count="${partnerCount}"`));
  assert.match(owner, /Lindon/);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /weatherstrip/i);
  assert.match(owner, /Primary bedroom/);
  assert.match(owner, /hot tub/i);
  assert.match(owner, /game room/i);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Ranch House/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /No fenced yard, pool table, or arcade/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /weatherstrip/i);
  assert.doesNotMatch(partner, /Primary bedroom/);
  assert.doesNotMatch(partner, /hot tub/i);
  assert.doesNotMatch(partner, /game room/i);
});

test('wrong-house amenity notes are rejected and a clean shade note is kept', () => {
  const state = starterWindowState();
  const riverYard = setWindowNote(state, 'river:deck-slider', 'Fenced yard slider is dirty', { todayIso: TODAY });
  assert.equal(riverYard.ok, false);
  if (!riverYard.ok) assert.equal(riverYard.reason, 'amenity');
  assert.equal(state.checkpoints.find((row) => row.id === 'river:deck-slider')?.notes, '');
  const riverPool = addWindowCheckpoint(
    state,
    { house: 'river', category: 'window_screens_seals', zone: 'Main Lodge', label: 'Pool table window screen' },
    { todayIso: TODAY },
  );
  assert.equal(riverPool.ok, false);
  if (!riverPool.ok) assert.equal(riverPool.reason, 'amenity');
  const ranchGlass = addWindowCheckpoint(
    state,
    { house: 'ranch', category: 'panoramic_glass_clean', zone: 'Main House bedrooms', label: 'North glass' },
    { todayIso: TODAY },
  );
  assert.equal(ranchGlass.ok, false);
  if (!ranchGlass.ok) assert.equal(ranchGlass.reason, 'house_rule');
  const lindonGlass = addWindowCheckpoint(
    state,
    { house: 'lindon', category: 'panoramic_glass_clean', zone: 'Primary bedrooms', label: 'North glass' },
    { todayIso: TODAY },
  );
  assert.equal(lindonGlass.ok, false);
  if (!lindonGlass.ok) assert.equal(lindonGlass.reason, 'house_rule');
  const lindonTub = setWindowNote(state, 'lindon:porch-screens', 'Hot tub cover is off', { todayIso: TODAY });
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'amenity');
  const lindonSauna = setWindowNote(state, 'lindon:porch-seal', 'Barrel sauna bench bolt', { todayIso: TODAY });
  assert.equal(lindonSauna.ok, false);
  if (!lindonSauna.ok) assert.equal(lindonSauna.reason, 'amenity');
  const ranchSauna = setWindowNote(state, 'ranch:main-blackout', 'Barrel sauna is warm', { todayIso: TODAY });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');
  const lindonGame = setWindowNote(state, 'lindon:guest-blackout', 'Game room shade cord', { todayIso: TODAY });
  assert.equal(lindonGame.ok, false);
  if (!lindonGame.ok) assert.equal(lindonGame.reason, 'amenity');
  const kept = must(setWindowNote(state, 'river:lodge-cordless', 'Wand stop is intact', { todayIso: TODAY }));
  assert.equal(kept.checkpoints.find((row) => row.id === 'river:lodge-cordless')?.notes, 'Wand stop is intact');
  const ranchKept = must(setWindowNote(state, 'ranch:yard-slider', 'Slider track is clear', { todayIso: TODAY }));
  assert.equal(ranchKept.checkpoints.find((row) => row.id === 'ranch:yard-slider')?.notes, 'Slider track is clear');
  assert.doesNotMatch(windowShadesDeskLead(true), /lindon/i);
  assert.match(windowShadesDeskLead(false), /Lindon/);
});
