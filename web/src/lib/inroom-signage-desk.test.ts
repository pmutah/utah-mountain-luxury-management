import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { InRoomSignageDesk } from '../components/InRoomSignageDesk.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay } from './house-stay.ts';
import {
  AMENITY_CADENCE_DAYS,
  QR_CADENCE_DAYS,
  SIGNAGE_DUE_SOON_DAYS,
  SIGNAGE_SCAN_URL,
  SIGNAGE_STARTERS,
  SIGNAGE_STORAGE_KEY,
  TRASH_CADENCE_DAYS,
  addSignage,
  addSignageLog,
  defaultSignageCadence,
  escapeSignageCsvCell,
  evaluateSignage,
  exportSignageCsv,
  exportSignageJson,
  formatSignageBriefText,
  listSignage,
  listSignageLogs,
  loadSignageDesk,
  markSignage,
  publishedSignageClock,
  removeSignage,
  removeSignageLog,
  resetVisibleSignage,
  resolveSignageToday,
  saveSignageDesk,
  scrubSignageText,
  setSignageNote,
  setSignageQr,
  signageAmenityForbidden,
  signageCategoryAllowed,
  signageDeskLead,
  signageKpis,
  signageNextDueIso,
  signageScanTarget,
  starterSignageState,
  type SignageHouseId,
  type SignageState,
  type SignageStore,
  type SignageWriteResult,
} from './inroom-signage-desk.ts';

const LIB = readFileSync(new URL('./inroom-signage-desk.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/InRoomSignageDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(initial?: string): SignageStore & { raw: () => string | null; writes: () => number } {
  let value = initial ?? null;
  let writes = 0;
  return {
    getItem(key) {
      return key === SIGNAGE_STORAGE_KEY ? value : null;
    },
    setItem(key, next) {
      if (key === SIGNAGE_STORAGE_KEY) {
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

function must(result: SignageWriteResult): SignageState {
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function houseText(house: SignageHouseId): string {
  return SIGNAGE_STARTERS.filter((item) => item.house === house)
    .map((item) => `${item.category} ${item.placement} ${item.label}`)
    .join('\n');
}

function lindonRows(raw: string): { items: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> } {
  const parsed = JSON.parse(raw) as { items: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> };
  return {
    items: parsed.items.filter((row) => row.house === 'lindon' || String(row.id ?? '').startsWith('lindon:') || String(row.id ?? '').startsWith('custom:lindon:')),
    logs: parsed.logs.filter((row) => row.house === 'lindon' || String(row.id ?? '').startsWith('lindon:')),
  };
}

test('starter signs are unverified and the reprint log is empty', () => {
  assert.equal(SIGNAGE_STORAGE_KEY, 'uml-inroom-signage-v1');
  assert.equal(QR_CADENCE_DAYS, 30);
  assert.equal(TRASH_CADENCE_DAYS, 60);
  assert.equal(AMENITY_CADENCE_DAYS, 90);
  assert.equal(SIGNAGE_DUE_SOON_DAYS, 7);
  assert.equal(SIGNAGE_STARTERS.length, 17);
  assert.match(LIB, /from '\.\/house-stay'/);
  assert.match(LIB, /from '\.\/house-rules'/);
  assert.match(LIB, /houseStay\(/);
  assert.match(LIB, /quietHoursSentence\(/);
  const fresh = starterSignageState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.items.length, SIGNAGE_STARTERS.length);
  for (const item of fresh.items) {
    assert.equal(item.lastAuditedIso, null);
    assert.equal(item.condition, 'unverified');
    assert.equal(item.notes, '');
    assert.equal(item.custom, false);
    assert.equal(item.qrScan, item.category === 'welcome_qr_card' ? 'untested' : 'not_a_qr');
    assert.equal(evaluateSignage(item, TODAY).status, 'unverified');
    assert.equal(evaluateSignage(item, TODAY).nextDueIso, null);
    assert.equal(PHONE.test(`${item.placement} ${item.label} ${item.notes}`), false);
    assert.equal(PRICE.test(`${item.placement} ${item.label} ${item.notes}`), false);
    assert.equal(/\d/.test(`${item.placement} ${item.label}`), false);
    assert.equal(/@/.test(item.label), false);
    assert.equal(item.cadenceDays, defaultSignageCadence(item.category));
  }
  const kpis = signageKpis(fresh, { todayIso: TODAY });
  assert.equal(kpis.unverified, fresh.items.length);
  assert.equal(kpis.current, 0);
  assert.equal(kpis.dueSoon, 0);
  assert.equal(kpis.overdue, 0);
  assert.equal(kpis.needsReprint, 0);
  assert.equal(kpis.logCount, 0);
  assert.equal(loadSignageDesk(memoryStore()).logs.length, 0);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.match(formatSignageBriefText(fresh, { todayIso: TODAY }), /In-Room Signage & Print Refresh Brief/);
  assert.match(formatSignageBriefText(fresh, { todayIso: TODAY }), /No reprint or audit logs yet/);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(house);
    const quiet = quietHoursSentence(house);
    assert.equal(publishedSignageClock(house), `Check-in ${stay.checkIn}. Check-out ${stay.checkOut}. ${quiet}`);
    assert.match(publishedSignageClock(house), /4:00 PM/);
    assert.match(publishedSignageClock(house), /11:00 AM/);
    assert.match(publishedSignageClock(house), /Quiet hours 10 PM to 6 AM/);
    assert.equal(/\blindon\b/i.test(publishedSignageClock(house)), false);
  }
  assert.equal(/\blindon\b/i.test(publishedSignageClock('ranch')), false);
  assert.equal(signageScanTarget('lindon', { hideLindon: true }), null);
  assert.equal(signageScanTarget('river'), SIGNAGE_SCAN_URL.river);
  assert.equal(SIGNAGE_SCAN_URL.river.includes('/properties/river-house/'), false);
});

test('signageCategoryAllowed keeps hot tub off Lindon, sauna septic and EV on River, and the casita on Ranch', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /hot_tub_rules/);
  assert.match(river, /barrel_sauna_card/);
  assert.match(river, /septic_bath_placard/);
  assert.match(river, /ev_charger_sign/);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /septic/i);
  assert.match(river, /EV charger/i);
  assert.doesNotMatch(river, /casita|pool table|arcade|game room|brick fireplace|stone fireplace|covered porch/i);
  assert.match(ranch, /casita_gameroom_sign/);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /hot tub/i);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|stone fireplace|covered porch/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /covered porch/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|casita|pool table|arcade|game room|brick fireplace/i);

  assert.equal(signageCategoryAllowed('lindon', 'hot_tub_rules'), false);
  assert.equal(signageCategoryAllowed('river', 'hot_tub_rules'), true);
  assert.equal(signageCategoryAllowed('ranch', 'hot_tub_rules'), true);
  for (const category of ['barrel_sauna_card', 'septic_bath_placard', 'ev_charger_sign'] as const) {
    assert.equal(signageCategoryAllowed('river', category), true, category);
    assert.equal(signageCategoryAllowed('ranch', category), false, category);
    assert.equal(signageCategoryAllowed('lindon', category), false, category);
  }
  assert.equal(signageCategoryAllowed('ranch', 'casita_gameroom_sign'), true);
  assert.equal(signageCategoryAllowed('river', 'casita_gameroom_sign'), false);
  assert.equal(signageCategoryAllowed('lindon', 'casita_gameroom_sign'), false);
  assert.equal(signageCategoryAllowed('ranch', 'fireplace_porch_card'), true);
  assert.equal(signageCategoryAllowed('lindon', 'fireplace_porch_card'), true);
  assert.equal(signageCategoryAllowed('river', 'fireplace_porch_card'), false);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    for (const category of ['welcome_qr_card', 'checkout_quiet_hours', 'trash_recycling_sign'] as const) {
      assert.equal(signageCategoryAllowed(house, category), true, `${house} ${category}`);
      assert.equal(
        SIGNAGE_STARTERS.some((item) => item.house === house && item.category === category),
        true,
        `${house} ${category}`,
      );
    }
  }
  assert.equal(SIGNAGE_STARTERS.some((item) => item.category === 'hot_tub_rules' && item.house === 'lindon'), false);
  assert.equal(SIGNAGE_STARTERS.some((item) => item.category === 'barrel_sauna_card' && item.house !== 'river'), false);
  assert.equal(SIGNAGE_STARTERS.some((item) => item.category === 'septic_bath_placard' && item.house !== 'river'), false);
  assert.equal(SIGNAGE_STARTERS.some((item) => item.category === 'ev_charger_sign' && item.house !== 'river'), false);
  assert.equal(SIGNAGE_STARTERS.some((item) => item.category === 'casita_gameroom_sign' && item.house !== 'ranch'), false);
  assert.equal(SIGNAGE_STARTERS.some((item) => item.category === 'fireplace_porch_card' && item.house === 'river'), false);
});

test('writes refuse a sign the house does not have and keep starter rows', () => {
  const state = starterSignageState();
  const refused: Array<[SignageHouseId, 'hot_tub_rules' | 'barrel_sauna_card' | 'septic_bath_placard' | 'ev_charger_sign' | 'casita_gameroom_sign' | 'fireplace_porch_card']> = [
    ['lindon', 'hot_tub_rules'],
    ['ranch', 'barrel_sauna_card'],
    ['lindon', 'barrel_sauna_card'],
    ['ranch', 'septic_bath_placard'],
    ['lindon', 'septic_bath_placard'],
    ['ranch', 'ev_charger_sign'],
    ['lindon', 'ev_charger_sign'],
    ['river', 'casita_gameroom_sign'],
    ['lindon', 'casita_gameroom_sign'],
    ['river', 'fireplace_porch_card'],
  ];
  for (const [house, category] of refused) {
    const result = addSignage(
      state,
      { house, category, placement: 'Hall', label: 'Wrong house card' },
      { todayIso: TODAY },
    );
    assert.equal(result.ok, false, `${house} ${category}`);
    if (!result.ok) assert.equal(result.reason, 'house_rule');
    assert.equal(result.state.logs.length, 0);
  }
  const riverPool = addSignage(
    state,
    { house: 'river', category: 'welcome_qr_card', placement: 'Foyer', label: 'Spare pool table card' },
    { todayIso: TODAY },
  );
  assert.equal(riverPool.ok, false);
  if (!riverPool.ok) assert.equal(riverPool.reason, 'amenity');
  const ranchSauna = addSignage(
    state,
    { house: 'ranch', category: 'welcome_qr_card', placement: 'Foyer', label: 'Barrel sauna hours' },
    { todayIso: TODAY },
  );
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');
  const lindonTub = addSignage(
    state,
    { house: 'lindon', category: 'welcome_qr_card', placement: 'Foyer', label: 'Hot tub rules card' },
    { todayIso: TODAY },
  );
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'amenity');

  const casita = addSignage(
    state,
    { house: 'ranch', category: 'casita_gameroom_sign', placement: 'Detached casita', label: 'Spare casita card' },
    { todayIso: TODAY },
  );
  assert.equal(casita.ok, true);
  const sauna = addSignage(
    state,
    { house: 'river', category: 'barrel_sauna_card', placement: 'Barrel sauna', label: 'Spare sauna card' },
    { todayIso: TODAY },
  );
  assert.equal(sauna.ok, true);
  const porch = addSignage(
    state,
    { house: 'lindon', category: 'fireplace_porch_card', placement: 'Covered porch', label: 'Spare porch card' },
    { todayIso: TODAY },
  );
  assert.equal(porch.ok, true);
  const protectedRemove = removeSignage(state, 'river:welcome-qr', { todayIso: TODAY });
  assert.equal(protectedRemove.ok, false);
  if (!protectedRemove.ok) assert.equal(protectedRemove.reason, 'protected');
  const customId = casita.ok ? casita.id : '';
  const removed = removeSignage(must(casita), customId, { todayIso: TODAY });
  assert.equal(removed.ok, true);
  assert.equal(must(removed).items.some((item) => item.id === customId), false);
  assert.equal(must(removed).items.filter((item) => !item.custom).length, SIGNAGE_STARTERS.length);
  assert.equal(sauna.ok && porch.ok, true);
});

test('UTC cadence marks due soon inside seven days and overdue the next day', () => {
  assert.equal(signageNextDueIso('2024-02-28', 1), '2024-02-29');
  assert.equal(signageNextDueIso('2024-02-28', 2), '2024-03-01');
  assert.equal(signageNextDueIso('2023-02-28', 1), '2023-03-01');
  assert.equal(signageNextDueIso('2026-06-01', 30), '2026-07-01');
  assert.equal(signageNextDueIso(null, 30), null);
  assert.equal(signageNextDueIso('2026-02-31', 30), null);
  assert.equal(signageNextDueIso('2026-06-01', 0), null);
  assert.equal(resolveSignageToday(TODAY), TODAY);
  assert.notEqual(resolveSignageToday('2026-02-31'), '2026-02-31');

  const base = {
    lastAuditedIso: '2026-06-01',
    condition: 'clean_verified' as const,
    cadenceDays: 30,
    category: 'welcome_qr_card' as const,
  };
  assert.equal(evaluateSignage(base, '2026-06-23').status, 'current');
  assert.equal(evaluateSignage(base, '2026-06-23').daysRemaining, 8);
  const dueSoon = evaluateSignage(base, '2026-06-24');
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.daysRemaining, 7);
  assert.equal(dueSoon.nextDueIso, '2026-07-01');
  const dueDay = evaluateSignage(base, '2026-07-01');
  assert.equal(dueDay.status, 'due_soon');
  assert.equal(dueDay.daysRemaining, 0);
  const overdue = evaluateSignage(base, '2026-07-02');
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysPastDue, 1);
  const reprint = evaluateSignage({ ...base, condition: 'needs_reprint' }, '2026-07-02');
  assert.equal(reprint.status, 'needs_reprint');
  assert.equal(reprint.daysPastDue, null);
  assert.equal(evaluateSignage({ ...base, lastAuditedIso: null, condition: 'clean_verified' }, TODAY).status, 'unverified');
  const badDay = markSignage(starterSignageState(), 'river:welcome-qr', 'clean_verified', { todayIso: '2026-02-31' });
  assert.equal(badDay.ok, false);
  if (!badDay.ok) assert.equal(badDay.reason, 'invalid');
});

test('clean, reprint, and reprinted marks record the audit and survive a reload', () => {
  let state = starterSignageState();
  state = must(markSignage(state, 'river:welcome-qr', 'clean_verified', { todayIso: TODAY }));
  const welcome = state.items.find((item) => item.id === 'river:welcome-qr');
  assert.equal(welcome?.condition, 'clean_verified');
  assert.equal(welcome?.lastAuditedIso, TODAY);
  assert.equal(evaluateSignage(welcome!, TODAY).status, 'current');
  assert.equal(state.logs.length, 1);
  assert.equal(state.logs[0]?.kind, 'audit');
  assert.equal(state.logs[0]?.result, 'clean_verified');
  state = must(markSignage(state, 'river:hot-tub', 'needs_reprint', { todayIso: TODAY }));
  assert.equal(evaluateSignage(state.items.find((item) => item.id === 'river:hot-tub')!, TODAY).status, 'needs_reprint');
  state = must(markSignage(state, 'river:barrel-sauna', 'reprinted', { todayIso: TODAY }));
  const printed = state.logs.find((log) => log.signId === 'river:barrel-sauna');
  assert.equal(printed?.kind, 'reprint');
  assert.equal(printed?.result, 'reprinted');
  assert.equal(evaluateSignage(state.items.find((item) => item.id === 'river:barrel-sauna')!, TODAY).status, 'current');
  state = must(setSignageQr(state, 'river:welcome-qr', 'scans_live', { todayIso: TODAY }));
  assert.equal(state.items.find((item) => item.id === 'river:welcome-qr')?.qrScan, 'scans_live');
  const badQr = setSignageQr(state, 'river:welcome-qr', 'passed', { todayIso: TODAY });
  assert.equal(badQr.ok, false);
  const added = addSignage(
    state,
    { house: 'ranch', category: 'trash_recycling_sign', placement: 'Side gate', label: 'Extra recycling card', cadenceDays: 45 },
    { todayIso: TODAY },
  );
  state = must(added);
  const customId = added.ok ? added.id : '';
  assert.equal(state.items.find((item) => item.id === customId)?.condition, 'unverified');
  assert.equal(state.items.find((item) => item.id === customId)?.lastAuditedIso, null);
  assert.equal(state.items.find((item) => item.id === customId)?.cadenceDays, 45);
  const store = memoryStore();
  saveSignageDesk(store, state);
  const loaded = loadSignageDesk(store);
  assert.equal(loaded.items.find((item) => item.id === 'river:welcome-qr')?.qrScan, 'scans_live');
  assert.equal(loaded.items.find((item) => item.id === 'river:hot-tub')?.condition, 'needs_reprint');
  assert.equal(loaded.items.find((item) => item.id === 'river:barrel-sauna')?.condition, 'reprinted');
  assert.equal(loaded.items.find((item) => item.id === customId)?.custom, true);
  assert.equal(loaded.logs.some((log) => log.kind === 'reprint' && log.signId === 'river:barrel-sauna'), true);
  state = must(removeSignage(loaded, customId, { todayIso: TODAY }));
  assert.equal(state.items.some((item) => item.id === customId), false);
  const logId = state.logs.find((log) => log.signId === 'river:barrel-sauna')?.id ?? '';
  state = must(removeSignageLog(state, logId, { todayIso: TODAY }));
  assert.equal(state.logs.some((log) => log.id === logId), false);
});

test('hideLindon omits Lindon from KPIs, the brief, CSV, and JSON', () => {
  const state = starterSignageState();
  const ownerKpis = signageKpis(state, { hideLindon: false, todayIso: TODAY });
  const partnerKpis = signageKpis(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(ownerKpis.total, 17);
  assert.equal(partnerKpis.total, 13);
  assert.equal(partnerKpis.unverified, 13);
  assert.equal(listSignage(state, { hideLindon: true, todayIso: TODAY }).some((item) => item.house === 'lindon'), false);
  assert.equal(listSignageLogs(state, { hideLindon: true }).some((log) => log.house === 'lindon'), false);
  assert.equal(listSignage(state, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
  const text = formatSignageBriefText(state, { hideLindon: true, todayIso: TODAY });
  const csv = exportSignageCsv(state, { hideLindon: true, todayIso: TODAY });
  const json = exportSignageJson(state, { hideLindon: true, todayIso: TODAY });
  for (const body of [text, csv, json, signageDeskLead(true)]) {
    assert.equal(/\blindon\b/i.test(body), false);
    assert.equal(body.includes('/properties/lindon/'), false);
    assert.equal(body.includes('stone fireplace'), false);
    assert.equal(body.includes('covered porch'), false);
  }
  assert.match(text, /In-Room Signage & Print Refresh Brief/);
  assert.match(text, /Check-in 4:00 PM/);
  assert.match(text, /Quiet hours 10 PM to 6 AM/);
  assert.match(text, /\/properties\/river\//);
  assert.match(text, /\/properties\/ranch\//);
  assert.match(text, /barrel sauna/i);
  assert.match(text, /casita/i);
  assert.match(text, /No reprint or audit logs yet/);
  const ownerText = formatSignageBriefText(state, { hideLindon: false, todayIso: TODAY });
  const ownerJson = exportSignageJson(state, { hideLindon: false, todayIso: TODAY });
  assert.match(ownerText, /Lindon House/);
  assert.match(ownerText, /stone fireplace/i);
  assert.match(ownerText, /covered porch/i);
  assert.match(ownerText, /\/properties\/lindon\//);
  assert.equal(ownerJson.includes('/properties/lindon/'), true);
  const parsed = JSON.parse(json) as { partnerView: boolean; items: Array<{ house: string }> };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.items.some((item) => item.house === 'lindon'), false);
});

test('hideLindon save and reset preserve Lindon rows and refuse writes', () => {
  let owner = starterSignageState();
  owner = must(markSignage(owner, 'lindon:fireplace-porch', 'needs_reprint', { todayIso: TODAY }));
  owner = must(setSignageNote(owner, 'lindon:fireplace-porch', 'Hearth card is faded', { todayIso: TODAY }));
  owner = must(setSignageQr(owner, 'lindon:welcome-qr', 'scans_live', { todayIso: TODAY }));
  owner = must(
    addSignage(
      owner,
      { house: 'lindon', category: 'welcome_qr_card', placement: 'Foyer shelf', label: 'Extra foyer card' },
      { todayIso: TODAY },
    ),
  );
  owner = must(
    addSignageLog(
      owner,
      { house: 'lindon', category: 'trash_recycling_sign', result: 'clean_verified', label: 'Bin sign checked', signId: 'lindon:trash' },
      { todayIso: TODAY },
    ),
  );
  const store = memoryStore();
  saveSignageDesk(store, owner);
  const stamped = JSON.parse(store.raw() ?? '{}') as { items: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> };
  for (const row of [...stamped.items, ...stamped.logs]) {
    if (row.house === 'lindon') row.seal = 'keep';
  }
  store.setItem(SIGNAGE_STORAGE_KEY, JSON.stringify(stamped));
  const before = lindonRows(store.raw() ?? '{}');
  assert.ok(before.items.length >= 5);
  assert.equal(before.logs.length, 2);
  assert.equal(before.items.every((row) => row.seal === 'keep'), true);
  assert.equal(before.logs.every((row) => row.seal === 'keep'), true);

  const partner = loadSignageDesk(store, { hideLindon: true });
  assert.equal(partner.items.some((item) => item.house === 'lindon'), false);
  assert.equal(partner.logs.length, 0);
  const audited = must(markSignage(partner, 'river:welcome-qr', 'clean_verified', { hideLindon: true, todayIso: TODAY }));
  saveSignageDesk(store, audited, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);
  assert.equal(loadSignageDesk(store).items.find((item) => item.id === 'river:welcome-qr')?.lastAuditedIso, TODAY);

  const deniedMark = markSignage(owner, 'lindon:fireplace-porch', 'clean_verified', { hideLindon: true, todayIso: TODAY });
  const deniedItem = addSignage(
    owner,
    { house: 'lindon', category: 'welcome_qr_card', placement: 'Foyer shelf', label: 'Another foyer card' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedLog = addSignageLog(
    owner,
    { house: 'lindon', category: 'welcome_qr_card', result: 'reprinted', label: 'A hidden reprint' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedRemove = removeSignage(owner, 'custom:lindon:1', { hideLindon: true, todayIso: TODAY });
  const deniedQr = setSignageQr(owner, 'lindon:welcome-qr', 'stale_target', { hideLindon: true, todayIso: TODAY });
  const deniedNote = setSignageNote(owner, 'lindon:fireplace-porch', 'Changed', { hideLindon: true, todayIso: TODAY });
  const deniedLogRemove = removeSignageLog(owner, before.logs[0]?.id as string, { hideLindon: true, todayIso: TODAY });
  for (const denied of [deniedMark, deniedItem, deniedLog, deniedRemove, deniedQr, deniedNote, deniedLogRemove]) {
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, 'hidden');
    assert.equal(denied.state.items.some((item) => item.house === 'lindon'), false);
    assert.equal(/\blindon\b/i.test(JSON.stringify(denied.state)), false);
  }
  saveSignageDesk(store, deniedMark.state, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);

  const reset = resetVisibleSignage(loadSignageDesk(store, { hideLindon: true }), { hideLindon: true });
  assert.equal(reset.items.some((item) => item.house === 'lindon'), false);
  assert.equal(reset.items.find((item) => item.id === 'river:welcome-qr')?.condition, 'unverified');
  saveSignageDesk(store, reset, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw() ?? '{}'), before);
  const restored = loadSignageDesk(store);
  assert.equal(restored.items.find((item) => item.id === 'lindon:fireplace-porch')?.condition, 'needs_reprint');
  assert.equal(restored.items.find((item) => item.id === 'lindon:fireplace-porch')?.notes, 'Hearth card is faded');
  assert.equal(restored.items.find((item) => item.id === 'lindon:welcome-qr')?.qrScan, 'scans_live');
  assert.equal(restored.items.some((item) => item.id === 'custom:lindon:1'), true);
  assert.equal(restored.logs.some((log) => log.house === 'lindon' && log.label === 'Bin sign checked'), true);
  assert.equal(restored.items.find((item) => item.id === 'river:welcome-qr')?.lastAuditedIso, null);
});

test('scrubber strips phones, emails, prices, door codes, lockbox PINs, Wi-Fi passwords, and wrong-house amenities', () => {
  const phone = scrubSignageText('Call 801-555-0199 about the foyer card', 'river');
  assert.equal(PHONE.test(phone), false);
  assert.equal(phone.includes('801'), false);
  assert.match(phone, /foyer card/);
  const mail = scrubSignageText('Note host@example.com left the card', 'ranch');
  assert.equal(mail.includes('@'), false);
  assert.match(mail, /card/);
  const price = scrubSignageText('Reprint quote $40 and USD 12 for the card', 'ranch');
  assert.equal(PRICE.test(price), false);
  assert.doesNotMatch(price, /40|12/);
  assert.match(price, /card/);
  const coded = scrubSignageText('wifi password summit posted by the door code 4455 and lockbox PIN 4412', 'river');
  assert.doesNotMatch(coded, /summit|4455|4412|password|wifi|door code|lockbox/i);
  const tub = scrubSignageText('Hot tub cover note', 'lindon');
  assert.doesNotMatch(tub, /hot tub/i);
  const sauna = scrubSignageText('Barrel sauna stove check', 'ranch');
  assert.doesNotMatch(sauna, /sauna/i);
  assert.match(sauna, /stove check/);
  const porch = scrubSignageText('Covered porch card', 'river');
  assert.doesNotMatch(porch, /covered porch/i);
  assert.equal(signageAmenityForbidden('lindon', 'hot tub rules'), true);
  assert.equal(signageAmenityForbidden('river', 'hot tub rules'), false);
  assert.equal(signageAmenityForbidden('ranch', 'barrel sauna'), true);
  assert.equal(signageAmenityForbidden('river', 'barrel sauna'), false);
  assert.equal(signageAmenityForbidden('river', 'casita game room'), true);
  assert.equal(signageAmenityForbidden('ranch', 'casita game room'), false);
  assert.equal(signageAmenityForbidden('lindon', 'stone fireplace'), false);
  assert.equal(signageAmenityForbidden('ranch', 'covered porch'), true);
  assert.equal(signageAmenityForbidden('lindon', 'covered porch'), false);
  assert.equal(signageAmenityForbidden('ranch', 'EV charger'), true);
  assert.equal(signageAmenityForbidden('river', 'EV charger'), false);
  const noted = setSignageNote(
    starterSignageState(),
    'river:welcome-qr',
    'wifi password summit posted by the door code 4455 call 801-555-0199',
    { todayIso: TODAY },
  );
  assert.equal(noted.ok, true);
  const notes = must(noted).items.find((item) => item.id === 'river:welcome-qr')?.notes ?? '';
  assert.doesNotMatch(notes, /summit|4455|801|password/i);
  const amenity = setSignageNote(starterSignageState(), 'river:welcome-qr', 'Move the pool table', { todayIso: TODAY });
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');
});

test('CSV quoting neutralizes formula prefixes and the partner export omits Lindon', () => {
  assert.equal(escapeSignageCsvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeSignageCsvCell('+1'), "'+1");
  assert.equal(escapeSignageCsvCell('-bolt'), "'-bolt");
  assert.equal(escapeSignageCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeSignageCsvCell('say "hi", then go'), '"say ""hi"", then go"');

  let state = starterSignageState();
  state = must(
    addSignage(
      state,
      { house: 'river', category: 'welcome_qr_card', placement: '+Main, "east"', label: '=HYPERLINK("http://x")', notes: '@cmd' },
      { todayIso: TODAY },
    ),
  );
  state = must(
    addSignage(
      state,
      { house: 'ranch', category: 'welcome_qr_card', placement: 'Entry table', label: '-bolt', notes: 'say "hi", then go' },
      { todayIso: TODAY },
    ),
  );
  const csv = exportSignageCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /^record,id,house,house_label,category,category_label,placement,label,/);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'+Main, ""east"""`));
  assert.ok(csv.includes("'@cmd"));
  assert.ok(csv.includes("'-bolt"));
  assert.ok(csv.includes('"say ""hi"", then go"'));
  assert.doesNotMatch(csv, /lindon/i);
  assert.equal(csv.split('\n').some((line) => line.startsWith('=') || line.startsWith('+') || line.startsWith('-') || line.startsWith('@')), false);
});

test('corrupt localStorage recovers to starter defaults and a partner save does not overwrite it', () => {
  for (const raw of ['{', '{"version":1}', '{"version":2,"items":[],"logs":[]}', '[]', 'null', '{"version":1,"items":[],"logs":[]}']) {
    const loaded = loadSignageDesk(memoryStore(raw));
    assert.equal(loaded.logs.length, 0);
    assert.equal(loaded.items.length, SIGNAGE_STARTERS.length);
    assert.equal(loaded.items.every((item) => item.condition === 'unverified' && item.lastAuditedIso === null), true);
  }
  const corrupt = memoryStore('{');
  saveSignageDesk(corrupt, starterSignageState({ hideLindon: true }), { hideLindon: true });
  assert.equal(corrupt.writes(), 0);
  assert.equal(corrupt.raw(), '{');
  let threw = false;
  const blocked: SignageStore = {
    getItem() {
      threw = true;
      throw new Error('blocked');
    },
    setItem() {
      threw = true;
    },
  };
  const recovered = loadSignageDesk(blocked);
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.items.every((item) => item.condition === 'unverified'), true);
  saveSignageDesk(blocked, starterSignageState({ hideLindon: true }), { hideLindon: true });
  assert.equal(threw, true);
  assert.doesNotThrow(() => saveSignageDesk(blocked, starterSignageState()));
});

test('SSR owner render lists every house and the published stay clock', () => {
  assert.match(UI, /export type InRoomSignageDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function InRoomSignageDesk\(\{ hideLindon = false, todayIso \}: InRoomSignageDeskProps\)/);
  assert.match(UI, /data-bot="inroom-signage-desk"/);
  const owner = renderToStaticMarkup(createElement(InRoomSignageDesk, { hideLindon: false, todayIso: TODAY }));
  assert.match(owner, /data-bot="inroom-signage-desk"/);
  assert.match(owner, /data-count="17"/);
  assert.match(owner, /Lindon/);
  assert.match(owner, /stone fireplace/i);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /casita/i);
  assert.match(owner, /pool table/i);
  assert.match(owner, /\/properties\/lindon\//);
  assert.match(owner, /\/properties\/river\//);
  assert.match(owner, /Check-in 4:00 PM/);
  assert.match(owner, /Quiet hours 10 PM to 6 AM/);
  assert.match(owner, /Clean verified/);
  assert.match(owner, /Needs reprint/);
  assert.match(owner, /Reprinted/);
  assert.match(owner, /Scans live/);
  assert.match(owner, /Copy Brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Add Sign/);
  assert.match(owner, /Add Audit Note/);
  assert.match(owner, /No reprint or audit logs yet/);
  assert.match(owner, /Unverified/);
  assert.doesNotMatch(owner, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(owner, /\$\d/);
  assert.doesNotMatch(owner, /wifi password\s+\S/i);
  assert.doesNotMatch(owner, /door code\s+\d/i);
});

test('SSR partner render omits Lindon and still shows River and Ranch signs', () => {
  const partner = renderToStaticMarkup(createElement(InRoomSignageDesk, { hideLindon: true, todayIso: TODAY }));
  assert.match(partner, /data-bot="inroom-signage-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-count="13"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /stone fireplace/i);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /septic/i);
  assert.match(partner, /EV charger/i);
  assert.match(partner, /casita/i);
  assert.match(partner, /pool table/i);
  assert.match(partner, /brick fireplace/i);
  assert.match(partner, /hot tub/i);
  assert.match(partner, /\/properties\/river\//);
  assert.match(partner, /\/properties\/ranch\//);
  assert.match(partner, /Check-in 4:00 PM/);
  assert.match(partner, /Quiet hours 10 PM to 6 AM/);
  assert.match(partner, /Clean verified/);
  assert.match(partner, /Needs reprint/);
  assert.match(partner, /Reprinted/);
  assert.match(partner, /No reprint or audit logs yet/);
  assert.doesNotMatch(partner, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(partner, /\$\d/);
  assert.doesNotMatch(partner, /wifi password\s+\S/i);
  assert.doesNotMatch(partner, /door code\s+\d/i);
  assert.equal(listSignageLogs(starterSignageState(), { hideLindon: true, todayIso: TODAY }).length, 0);
});
