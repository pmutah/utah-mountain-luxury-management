import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SLEEPS } from './house-stay.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  CRITICAL_WEIGHT,
  HOT_TUB_TEMP_F,
  SAUNA_TEMP_F,
  STANDARD_WEIGHT,
  TURNOVER_STORAGE_KEY,
  addTicket,
  applyWaterLog,
  assessSpaLog,
  checklist,
  consumableCatalog,
  countsAtPar,
  createTicket,
  dispatchChecklist,
  emptyVault,
  exportVaultJson,
  groupByRoom,
  interpretWaterCheck,
  isHidden,
  loadVault,
  projectVault,
  readiness,
  reorderAlerts,
  saveVault,
  scopeResolution,
  setCheckStatus,
  sortTickets,
  spaAmenitiesFor,
  ticketReadyToClose,
  updateTicket,
  visibleScopes,
  type CheckMark,
  type KeyValueStore,
  type TurnoverHouseId,
  type TurnoverVaultState,
} from './turnover-vault.ts';

const AT = '2026-12-12T15:00:00.000Z';

function memory(initial?: string): KeyValueStore {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(TURNOVER_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
  };
}

function passAll(house: TurnoverHouseId, wing?: 'whole' | 'main' | 'rec' | 'garage'): CheckMark[] {
  return checklist(house, wing).map((item) => ({ itemId: item.id, status: 'pass' as const, at: AT, note: '' }));
}

function openReport(marks: readonly CheckMark[], house: TurnoverHouseId, wing?: 'whole' | 'main' | 'rec' | 'garage') {
  const report = readiness(marks, house, wing);
  assert.equal(isHidden(report), false);
  if (isHidden(report)) throw new Error('expected a visible report');
  return report;
}

test('readiness score starts at 0 and reaches 100 when every check passes', () => {
  const empty = openReport([], 'river', 'whole');
  assert.equal(empty.score, 0);
  assert.equal(empty.readyForCheckIn, false);
  assert.ok(empty.missingCritical.length > 0);
  const done = openReport(passAll('river', 'whole'), 'river', 'whole');
  assert.equal(done.score, 100);
  assert.equal(done.readyForCheckIn, true);
  assert.equal(done.missingCritical.length, 0);
  assert.equal(done.passed, done.total);
  assert.ok(done.score >= 0 && done.score <= 100);
});

test('critical checks outweigh room resets and gate check-in', () => {
  const items = checklist('ranch');
  const critical = items.filter((item) => item.critical);
  const standard = items.filter((item) => !item.critical);
  assert.ok(critical.length >= 4);
  assert.ok(standard.length >= 1);
  const marks = critical.map((item) => ({ itemId: item.id, status: 'pass' as const, at: AT, note: '' }));
  const report = openReport(marks, 'ranch');
  const possible = critical.length * CRITICAL_WEIGHT + standard.length * STANDARD_WEIGHT;
  const earned = critical.length * CRITICAL_WEIGHT;
  assert.equal(report.score, Math.round((earned / possible) * 100));
  assert.ok(report.score > 0 && report.score < 100);
  assert.equal(report.readyForCheckIn, true);
  assert.equal(report.missingCritical.length, 0);
  const failed = marks.map((mark) => (mark.itemId === 'ranch-lock' ? { ...mark, status: 'fail' as const } : mark));
  const blocked = openReport(failed, 'ranch');
  assert.equal(blocked.readyForCheckIn, false);
  assert.ok(blocked.missingCritical.some((item) => item.id === 'ranch-lock'));
  assert.equal(blocked.missingCritical.some((item) => item.kind === 'sauna_ready'), false);
});

test('the latest mark wins when the same item is recorded twice', () => {
  const marks: CheckMark[] = [
    { itemId: 'ranch-lock', status: 'fail', at: '2026-12-12T18:00:00.000Z', note: '' },
    { itemId: 'ranch-lock', status: 'pass', at: '2026-12-12T12:00:00.000Z', note: '' },
  ];
  const report = openReport(marks, 'ranch');
  assert.equal(report.items.find((item) => item.id === 'ranch-lock')?.status, 'fail');
  let state = setCheckStatus(emptyVault(), 'ranch-lock', 'pass', AT);
  state = setCheckStatus(state, 'ranch-lock', 'clear', '2026-12-12T16:00:00.000Z');
  assert.equal(state.checks.some((mark) => mark.itemId === 'ranch-lock'), false);
});

test('River wings keep their own rooms, locks, walkways, and divider', () => {
  const whole = checklist('river', 'whole').map((item) => item.id);
  assert.ok(whole.includes('river-main-kitchen'));
  assert.ok(whole.includes('river-rec-kitchen'));
  assert.ok(whole.includes('river-garage-suite'));
  assert.equal(whole.filter((id) => id.startsWith('river-divider')).length, 1);
  assert.equal(checklist('river', 'whole').filter((item) => item.kind === 'lock_battery').length, 3);
  assert.equal(checklist('river', 'main').some((item) => item.id === 'river-rec-kitchen'), false);
  assert.equal(checklist('river', 'garage').some((item) => item.id === 'river-divider-garage'), true);
  assert.equal(checklist('river', 'garage').some((item) => item.id === 'river-main-kitchen'), false);
  for (const scope of visibleScopes()) {
    const items = checklist(scope.house, scope.wing);
    const ids = items.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length, `${scope.house}:${scope.wing}`);
    assert.ok(items.some((item) => item.kind === 'lock_battery'));
    assert.ok(items.some((item) => item.kind === 'walkway_clear'));
    const dividers = items.filter((item) => item.kind === 'wing_divider');
    assert.equal(dividers.length, scope.house === 'river' ? 1 : 0);
  }
});

test('sauna and hot tub checks follow published amenities', () => {
  const text = (house: TurnoverHouseId, wing?: 'whole' | 'main' | 'rec' | 'garage') =>
    checklist(house, wing)
      .map((item) => `${item.kind} ${item.room} ${item.label}`)
      .join('\n');
  assert.equal(/sauna/i.test(text('ranch')), false);
  assert.equal(/sauna|hot tub/i.test(text('lindon')), false);
  assert.equal(/sauna|hot tub/i.test(text('river', 'garage')), false);
  assert.equal(/sauna|hot tub/i.test(text('river', 'rec')), false);
  assert.match(text('river', 'whole'), /sauna/i);
  assert.match(text('river', 'main'), /hot tub/i);
  assert.match(text('ranch'), /hot tub/i);
  assert.equal(checklist('ranch').some((item) => item.kind === 'sauna_ready'), false);
  assert.equal(checklist('lindon').some((item) => item.kind === 'hot_tub_temp' || item.kind === 'hot_tub_balance'), false);
  assert.deepEqual(spaAmenitiesFor('lindon'), []);
  assert.deepEqual(spaAmenitiesFor('ranch'), ['hot_tub']);
  assert.deepEqual(spaAmenitiesFor('river', 'main'), ['hot_tub', 'sauna']);
  assert.deepEqual(spaAmenitiesFor('river', 'whole'), ['hot_tub', 'sauna']);
  assert.deepEqual(spaAmenitiesFor('river', 'garage'), []);
  assert.deepEqual(spaAmenitiesFor('river', 'rec'), []);
  const ranchCritical = checklist('ranch')
    .filter((item) => item.critical)
    .map((item) => item.kind)
    .sort();
  assert.deepEqual(ranchCritical, ['hot_tub_balance', 'hot_tub_temp', 'lock_battery', 'walkway_clear']);
  const lindonCritical = checklist('lindon')
    .filter((item) => item.critical)
    .map((item) => item.kind)
    .sort();
  assert.deepEqual(lindonCritical, ['lock_battery', 'walkway_clear']);
});

test('a Ranch or Lindon wing request folds back to the whole house', () => {
  assert.deepEqual(scopeResolution('ranch', 'garage'), { house: 'ranch', wing: 'whole', wingHonored: false });
  assert.deepEqual(scopeResolution('lindon', 'main'), { house: 'lindon', wing: 'whole', wingHonored: false });
  assert.deepEqual(scopeResolution('river', 'rec'), { house: 'river', wing: 'rec', wingHonored: true });
  assert.deepEqual(
    checklist('ranch', 'garage').map((item) => item.id),
    checklist('ranch', 'whole').map((item) => item.id),
  );
  assert.equal(
    checklist('ranch', 'garage').every((item) => item.wing === 'whole'),
    true,
  );
});

test('consumables below par raise a reorder alert', () => {
  const counts = countsAtPar().map((row) => (row.house === 'ranch' && row.kind === 'coffee' ? { ...row, onHand: 1 } : row));
  const alerts = reorderAlerts(counts, { house: 'ranch' });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0]?.kind, 'coffee');
  assert.equal(alerts[0]?.house, 'ranch');
  assert.equal(alerts[0]?.onHand, 1);
  assert.equal(alerts[0]?.shortfall, (alerts[0]?.par ?? 0) - 1);
  assert.equal(reorderAlerts(countsAtPar(), { house: 'river', wing: 'main' }).length, 0);
  const bromine = countsAtPar().map((row) => (row.house === 'ranch' && row.kind === 'spa_bromine' ? { ...row, onHand: 0 } : row));
  assert.deepEqual(
    reorderAlerts(bromine, { house: 'ranch' }).map((alert) => alert.kind),
    ['spa_bromine'],
  );
});

test('a missing count is treated as zero on hand', () => {
  const alerts = reorderAlerts([], { house: 'lindon', wing: 'whole' });
  const coffee = alerts.find((alert) => alert.kind === 'coffee');
  assert.ok(coffee);
  assert.equal(coffee.onHand, 0);
  assert.equal(coffee.shortfall, coffee.par);
  assert.equal(reorderAlerts([], { house: 'lindon', hideLindon: true }).length, 0);
});

test('firewood and spa chemicals stay off houses and wings that do not use them', () => {
  const catalog = consumableCatalog();
  assert.equal(
    catalog.some((row) => row.house === 'ranch' && row.kind === 'firewood'),
    false,
  );
  assert.equal(
    catalog.some((row) => row.house === 'lindon' && (row.kind === 'firewood' || row.kind === 'spa_bromine' || row.kind === 'spa_chlorine')),
    false,
  );
  assert.equal(
    catalog.some((row) => row.house === 'river' && row.wing === 'garage' && (row.kind === 'firewood' || row.kind === 'spa_bromine' || row.kind === 'spa_chlorine')),
    false,
  );
  assert.equal(
    catalog.some((row) => row.house === 'river' && row.wing === 'rec' && (row.kind === 'spa_bromine' || row.kind === 'spa_chlorine' || row.kind === 'firewood')),
    false,
  );
  assert.equal(catalog.some((row) => row.house === 'river' && row.wing === 'whole' && row.kind === 'firewood'), true);
  assert.equal(catalog.some((row) => row.house === 'river' && row.wing === 'main' && row.kind === 'spa_bromine'), true);
  assert.equal(catalog.some((row) => row.house === 'river' && row.wing === 'main' && row.kind === 'spa_chlorine'), true);
  assert.equal(catalog.some((row) => row.house === 'ranch' && row.kind === 'spa_chlorine'), true);
});

test('linen pars follow the published sleep counts', () => {
  const linen = (house: TurnoverHouseId, wing: 'whole' | 'main' | 'rec' | 'garage') =>
    consumableCatalog({ house, wing }).find((row) => row.kind === 'linens');
  assert.equal(linen('river', 'whole')?.par, SLEEPS.river);
  assert.equal(linen('ranch', 'whole')?.par, SLEEPS.ranch);
  assert.equal(linen('lindon', 'whole')?.par, SLEEPS.lindon);
  for (const unit of RIVER_UNIT_DETAIL) {
    const wing = unit.id === 'main-lodge' ? 'main' : unit.id === 'recreation-wing' ? 'rec' : 'garage';
    assert.equal(linen('river', wing)?.par, unit.sleeps, unit.id);
  }
});

test('hideLindon strips Lindon scores, alerts, tickets, and export text', () => {
  let state: TurnoverVaultState = emptyVault();
  state = setCheckStatus(state, 'lindon-lock', 'fail', AT);
  const blocked = setCheckStatus(emptyVault(), 'lindon-lock', 'fail', AT, { hideLindon: true });
  assert.equal(blocked.checks.some((mark) => mark.itemId === 'lindon-lock'), false);
  const low = state.counts.map((row) => (row.house === 'lindon' ? { ...row, onHand: 0 } : row));
  state = { ...state, counts: low };
  const opened = createTicket({
    id: 'lindon-ticket',
    house: 'lindon',
    priority: 'P1_guest_impact',
    trade: 'plumbing',
    room: 'Bath',
    title: 'Slow drain',
    at: AT,
  });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  state = addTicket(state, opened.ticket);
  assert.equal(reorderAlerts(state.counts).some((alert) => alert.house === 'lindon'), true);
  assert.equal(reorderAlerts(state.counts, { hideLindon: true }).some((alert) => alert.house === 'lindon'), false);
  const visible = openReport(state.checks, 'lindon');
  assert.equal(visible.score < 100, true);
  assert.deepEqual(readiness(state.checks, 'lindon', 'whole', { hideLindon: true }), { hidden: true });
  assert.equal(checklist('lindon', 'whole', { hideLindon: true }).length, 0);
  const exported = exportVaultJson(state, { hideLindon: true });
  assert.equal(exported.toLowerCase().includes('lindon'), false);
  assert.equal(exported.includes('Slow drain'), false);
  assert.equal(projectVault(emptyVault(), { hideLindon: true }) && exportVaultJson(emptyVault(), { hideLindon: true }).toLowerCase().includes('lindon'), false);
});

test('a partner save keeps Lindon rows on disk without returning them', () => {
  const opened = createTicket({
    id: 'keep-lindon',
    house: 'lindon',
    priority: 'P1_guest_impact',
    trade: 'plumbing',
    room: 'Bath',
    title: 'Slow drain',
    at: AT,
  });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  const store = memory();
  saveVault(store, addTicket(emptyVault(), opened.ticket));
  const partner = loadVault(store, { hideLindon: true });
  assert.equal(JSON.stringify(partner).toLowerCase().includes('lindon'), false);
  assert.equal(partner.tickets.some((ticket) => ticket.id === 'keep-lindon'), false);
  const ranch = createTicket({
    id: 'ranch-touch',
    house: 'ranch',
    priority: 'P2_preventive',
    trade: 'general',
    room: 'Casita',
    title: 'Touch up',
    at: AT,
  });
  assert.equal(ranch.ok, true);
  if (!ranch.ok) return;
  saveVault(store, addTicket(partner, ranch.ticket, { hideLindon: true }), { hideLindon: true });
  const admin = loadVault(store);
  assert.equal(admin.tickets.some((ticket) => ticket.id === 'keep-lindon'), true);
  assert.equal(admin.tickets.some((ticket) => ticket.id === 'ranch-touch'), true);
  const again = loadVault(store, { hideLindon: true });
  assert.equal(again.tickets.some((ticket) => ticket.house === 'lindon'), false);
  assert.equal(JSON.stringify(again).includes('Slow drain'), false);
  assert.equal(store.getItem(TURNOVER_STORAGE_KEY)?.includes('keep-lindon'), true);
});

test('sauna and hot tub logs are refused where that amenity is not published', () => {
  assert.deepEqual(interpretWaterCheck({ house: 'ranch', amenity: 'sauna', tempF: SAUNA_TEMP_F.min, note: 'skip' }), {
    ok: false,
    reason: 'no_sauna',
  });
  assert.deepEqual(interpretWaterCheck({ house: 'lindon', amenity: 'hot_tub', tempF: HOT_TUB_TEMP_F.min }), {
    ok: false,
    reason: 'no_hot_tub',
  });
  assert.deepEqual(interpretWaterCheck({ house: 'river', wing: 'garage', amenity: 'sauna', tempF: 175 }), {
    ok: false,
    reason: 'no_sauna',
  });
  assert.deepEqual(interpretWaterCheck({ house: 'river', wing: 'rec', amenity: 'hot_tub', tempF: 102 }), {
    ok: false,
    reason: 'no_hot_tub',
  });
  const hidden = interpretWaterCheck(
    { house: 'lindon', amenity: 'hot_tub', tempF: 102, note: 'private-note' },
    { hideLindon: true },
  );
  assert.equal(hidden.ok, false);
  assert.equal(JSON.stringify(hidden).includes('private-note'), false);
  assert.equal(JSON.stringify(hidden).toLowerCase().includes('lindon'), false);
});

test('a barrel sauna rejects water chemistry and a hot tub scores temp and balance apart', () => {
  assert.deepEqual(interpretWaterCheck({ house: 'river', wing: 'main', amenity: 'sauna', tempF: 175, ph: 7.4 }), {
    ok: false,
    reason: 'chemistry_not_applicable',
  });
  assert.deepEqual(interpretWaterCheck({ house: 'river', amenity: 'hot_tub', tempF: 20 }).reason, 'invalid_temp');
  const sauna = interpretWaterCheck({
    id: 'sauna-1',
    house: 'river',
    wing: 'main',
    amenity: 'sauna',
    tempF: 175,
    at: AT,
  });
  assert.equal(sauna.ok, true);
  if (!sauna.ok) return;
  assert.equal(sauna.log.ok, true);
  assert.equal(sauna.log.ph, null);
  assert.equal(sauna.log.sanitizer, null);
  assert.equal(sauna.log.sanitizerPpm, null);
  const coolSauna = interpretWaterCheck({ house: 'river', wing: 'whole', amenity: 'sauna', tempF: 140, at: AT });
  assert.equal(coolSauna.ok, true);
  if (coolSauna.ok) assert.equal(coolSauna.log.ok, false);
  const cold = interpretWaterCheck({
    id: 'tub-cold',
    house: 'river',
    wing: 'main',
    amenity: 'hot_tub',
    tempF: 98,
    ph: 7.4,
    sanitizer: 'bromine',
    sanitizerPpm: 4,
    at: AT,
  });
  assert.equal(cold.ok, true);
  if (!cold.ok) return;
  assert.equal(cold.log.ok, false);
  const assessed = assessSpaLog(cold.log);
  assert.equal(assessed.tempOk, false);
  assert.equal(assessed.balanceOk, true);
  const state = applyWaterLog(emptyVault(), cold.log);
  const main = openReport(state.checks, 'river', 'main');
  const whole = openReport(state.checks, 'river', 'whole');
  assert.equal(main.items.find((item) => item.kind === 'hot_tub_temp')?.status, 'fail');
  assert.equal(main.items.find((item) => item.kind === 'hot_tub_balance')?.status, 'pass');
  assert.equal(main.items.find((item) => item.kind === 'sauna_ready')?.status, 'pending');
  assert.equal(whole.items.find((item) => item.kind === 'hot_tub_temp')?.status, 'fail');
  assert.equal(whole.items.find((item) => item.id === 'river-sauna')?.status, 'pending');
  const sour = interpretWaterCheck({
    house: 'river',
    wing: 'whole',
    amenity: 'hot_tub',
    tempF: 102,
    ph: 6.8,
    sanitizer: 'chlorine',
    sanitizerPpm: 4,
    at: '2026-12-12T18:00:00.000Z',
  });
  assert.equal(sour.ok, true);
  if (!sour.ok) return;
  const split = assessSpaLog(sour.log);
  assert.equal(split.tempOk, true);
  assert.equal(split.balanceOk, false);
});

test('an in-range hot tub log clears the critical spa checks for that wing', () => {
  const ready = interpretWaterCheck({
    id: 'tub-ready',
    house: 'ranch',
    amenity: 'hot_tub',
    tempF: 102,
    ph: 7.4,
    sanitizer: 'chlorine',
    sanitizerPpm: 4,
    at: AT,
  });
  assert.equal(ready.ok, true);
  if (!ready.ok) return;
  assert.equal(ready.log.ok, true);
  assert.equal(ready.log.wing, 'whole');
  const state = applyWaterLog(emptyVault(), ready.log);
  const report = openReport(state.checks, 'ranch');
  assert.equal(report.items.find((item) => item.kind === 'hot_tub_temp')?.status, 'pass');
  assert.equal(report.items.find((item) => item.kind === 'hot_tub_balance')?.status, 'pass');
  assert.equal(report.items.some((item) => item.kind === 'sauna_ready'), false);
  assert.ok(report.missingCritical.some((item) => item.kind === 'lock_battery'));
  const river = interpretWaterCheck({
    house: 'river',
    wing: 'main',
    amenity: 'hot_tub',
    tempF: HOT_TUB_TEMP_F.max,
    ph: 7.2,
    sanitizer: 'bromine',
    sanitizerPpm: 3,
    at: AT,
  });
  assert.equal(river.ok, true);
  if (!river.ok) return;
  const next = applyWaterLog(emptyVault(), river.log);
  const main = openReport(next.checks, 'river', 'main');
  assert.equal(main.items.find((item) => item.kind === 'hot_tub_temp')?.status, 'pass');
  assert.equal(main.items.find((item) => item.kind === 'hot_tub_balance')?.status, 'pass');
  assert.equal(openReport(next.checks, 'river', 'garage').items.some((item) => item.kind === 'hot_tub_temp'), false);
});

test('maintenance priorities carry distinct vendor dispatch checklists', () => {
  const p0 = dispatchChecklist('P0_safety', 'spa');
  const p1 = dispatchChecklist('P1_guest_impact', 'spa');
  const p2 = dispatchChecklist('P2_preventive', 'locks');
  assert.notEqual(p0.map((step) => step.id).join(','), p1.map((step) => step.id).join(','));
  assert.notEqual(p1.map((step) => step.id).join(','), p2.map((step) => step.id).join(','));
  const text = [...p0, ...p1, ...p2].map((step) => step.label).join('\n');
  assert.match(text, /Block guest use/i);
  assert.match(text, /guest-facing/i);
  assert.match(text, /next turnover/i);
  assert.match(text, /water balance/i);
  assert.match(text, /battery/i);
  assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(text), false);
  assert.equal(p0.every((step) => step.done === false), true);
  const safety = createTicket({ id: 's', house: 'river', wing: 'main', priority: 'P0_safety', trade: 'spa', title: 'Cover hinge', at: '2026-12-02T00:00:00.000Z' });
  const guest = createTicket({ id: 'g', house: 'ranch', priority: 'P1_guest_impact', trade: 'plumbing', title: 'Drip', at: '2026-12-03T00:00:00.000Z' });
  const later = createTicket({ id: 'l', house: 'river', wing: 'garage', priority: 'P2_preventive', trade: 'general', title: 'Touch-up', at: '2026-12-01T00:00:00.000Z' });
  assert.equal(safety.ok && guest.ok && later.ok, true);
  if (!safety.ok || !guest.ok || !later.ok) return;
  assert.deepEqual(
    sortTickets([later.ticket, safety.ticket, guest.ticket]).map((ticket) => ticket.priority),
    ['P0_safety', 'P1_guest_impact', 'P2_preventive'],
  );
});

test('a safety ticket stays open until every dispatch step is done', () => {
  const opened = createTicket({
    id: 'p0-1',
    house: 'river',
    wing: 'main',
    priority: 'P0_safety',
    trade: 'spa',
    title: 'Cover hinge',
    at: AT,
  });
  const preventive = createTicket({
    id: 'p2-1',
    house: 'ranch',
    priority: 'P2_preventive',
    trade: 'general',
    title: 'Paint nick',
    at: AT,
  });
  assert.equal(opened.ok && preventive.ok, true);
  if (!opened.ok || !preventive.ok) return;
  assert.equal(ticketReadyToClose(opened.ticket), false);
  assert.equal(ticketReadyToClose(preventive.ticket), true);
  let state = addTicket(addTicket(emptyVault(), opened.ticket), preventive.ticket);
  state = updateTicket(state, 'p0-1', { status: 'closed' });
  assert.equal(state.tickets.find((ticket) => ticket.id === 'p0-1')?.status, 'open');
  state = updateTicket(state, 'p2-1', { status: 'closed' });
  assert.equal(state.tickets.find((ticket) => ticket.id === 'p2-1')?.status, 'closed');
  for (const step of opened.ticket.dispatch) state = updateTicket(state, 'p0-1', { stepId: step.id });
  const finished = state.tickets.find((ticket) => ticket.id === 'p0-1');
  assert.ok(finished);
  assert.equal(ticketReadyToClose(finished), true);
  state = updateTicket(state, 'p0-1', { status: 'closed' });
  assert.equal(state.tickets.find((ticket) => ticket.id === 'p0-1')?.status, 'closed');
});

test('Lindon tickets are refused while Lindon is hidden, and a Ranch wing is stored as the whole house', () => {
  const ranch = createTicket({
    house: 'ranch',
    wing: 'garage',
    priority: 'P2_preventive',
    trade: 'general',
    room: 'Yard',
    title: 'Gate latch',
    id: 'ranch-gate',
  });
  assert.equal(ranch.ok, true);
  if (ranch.ok) assert.equal(ranch.ticket.wing, 'whole');
  const blocked = createTicket(
    { house: 'lindon', priority: 'P1_guest_impact', trade: 'plumbing', room: 'Bath', title: 'Slow drain', id: 'nope' },
    { hideLindon: true },
  );
  assert.deepEqual(blocked, { ok: false, reason: 'hidden' });
  assert.equal(JSON.stringify(blocked).includes('Slow drain'), false);
  assert.deepEqual(createTicket({ house: 'river', priority: 'P2_preventive', trade: 'general', title: '   ' }), {
    ok: false,
    reason: 'empty_title',
  });
});

test('the vault round-trips through storage and ignores a corrupt payload', () => {
  const store = memory();
  const state = emptyVault();
  saveVault(store, state);
  assert.deepEqual(loadVault(store), state);
  const broken = memory('{');
  assert.deepEqual(loadVault(broken), emptyVault());
  const stale = memory(
    JSON.stringify({
      version: 1,
      checks: [],
      counts: [],
      tickets: [],
      waterLogs: [
        {
          id: 'bad-sauna',
          house: 'lindon',
          wing: 'whole',
          amenity: 'sauna',
          at: AT,
          tempF: 170,
          ph: null,
          sanitizer: null,
          sanitizerPpm: null,
          ok: true,
          note: '',
        },
      ],
    }),
  );
  assert.equal(loadVault(stale).waterLogs.length, 0);
  assert.equal(loadVault(memory('{"version":2}')).version, 1);
});

test('house and River wing filters choose the inspection scopes', () => {
  assert.equal(
    visibleScopes({ hideLindon: true }).some((scope) => scope.house === 'lindon'),
    false,
  );
  assert.equal(visibleScopes({ hideLindon: true, house: 'lindon' }).length, 0);
  assert.deepEqual(visibleScopes({ house: 'all', wing: 'garage' }), [{ house: 'river', wing: 'garage' }]);
  assert.deepEqual(visibleScopes({ house: 'river', wing: 'rec' }), [{ house: 'river', wing: 'rec' }]);
  assert.deepEqual(
    visibleScopes({ wing: 'whole' }).map((scope) => `${scope.house}:${scope.wing}`),
    ['river:whole', 'ranch:whole', 'lindon:whole'],
  );
  assert.equal(visibleScopes({ house: 'river' }).length, 4);
});

test('room groups keep hot tub temperature and water balance together', () => {
  const tub = groupByRoom(checklist('river', 'main')).find((group) => group.room === 'Hot tub');
  assert.ok(tub);
  assert.deepEqual(
    tub.items.map((item) => item.kind),
    ['hot_tub_temp', 'hot_tub_balance'],
  );
  const ranch = groupByRoom(checklist('ranch')).map((group) => group.room);
  assert.ok(ranch.includes('Hot tub'));
  assert.equal(ranch.includes('Barrel sauna'), false);
});

test('source files contain no phone numbers, entry codes, or network logins', () => {
  const vault = readFileSync(new URL('./turnover-vault.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/TurnoverVaultDesk.tsx', import.meta.url), 'utf8');
  const source = `${vault}\n${desk}`;
  const patterns = [
    /\b\d{3}-\d{3}-\d{4}\b/,
    /\(\d{3}\)\s*\d{3}-\d{4}/,
    /\b\d{3}\.\d{3}\.\d{4}\b/,
    /\b801[-.\s]/,
    /(?:password|passcode|doorcode|wifiPassword|wi-fi)\s*[:=]/i,
    /\bsk-[A-Za-z0-9]/,
    /AKIA[0-9A-Z]{16}/,
    /-----BEGIN/,
  ];
  for (const pattern of patterns) assert.equal(pattern.test(source), false, String(pattern));
  const catalog = JSON.stringify(consumableCatalog());
  const steps = JSON.stringify([
    dispatchChecklist('P0_safety', 'spa'),
    dispatchChecklist('P1_guest_impact', 'locks'),
    dispatchChecklist('P2_preventive', 'snow'),
  ]);
  assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(`${catalog}\n${steps}`), false);
});

test('the desk exposes the turnover hook, theme tokens, and local export', () => {
  const desk = readFileSync(new URL('../components/TurnoverVaultDesk.tsx', import.meta.url), 'utf8');
  assert.match(desk, /data-bot="turnover-vault-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /localStorage/);
  assert.match(desk, /exportVaultJson/);
  for (const token of ['--uml-bg', '--uml-card', '--uml-line', '--uml-ink', '--uml-muted', '--uml-gold', '--uml-glacier']) {
    assert.equal(desk.includes(`var(${token})`), true, token);
  }
});
