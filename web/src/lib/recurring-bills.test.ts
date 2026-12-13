import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  BILL_CADENCES,
  BILL_CATEGORIES,
  BILL_HOUSES,
  BILL_STATUSES,
  BILLS_DISCLAIMER,
  BILLS_REDACTION,
  BILLS_STORAGE_KEY,
  BILLS_VERSION,
  DUE_SOON_DAYS,
  MAX_ENTERED_USD,
  RUNWAY_DAYS,
  addBill,
  applyBillTemplate,
  assessBill,
  billRunway,
  billTemplates,
  coveredDueIso,
  deleteBill,
  duePhrase,
  emptySchedule,
  escapeCsvCell,
  exportBillsCsv,
  exportBillsJson,
  formatEnteredUsd,
  listBills,
  loadBills,
  markBillPaid,
  monthlyBillBrief,
  monthlyEquivalentUsd,
  parseBillUsd,
  parseDueDay,
  parseDueMonth,
  resolveBillToday,
  saveBills,
  scrubBillNote,
  summarizeBills,
  updateBill,
  visibleBillHouses,
  type BillHouseId,
  type BillInput,
  type BillSchedule,
  type BillStore,
} from './recurring-bills.ts';

function memory(initial?: string): BillStore {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(BILLS_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
  };
}

function fields(overrides: Partial<BillInput> = {}): BillInput {
  return {
    house: 'river',
    title: 'Electric',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    autopay: false,
    amountUsd: null,
    lastPaidIso: null,
    notes: '',
    ...overrides,
  };
}

function mustAdd(state: BillSchedule, input: BillInput, opts?: { hideLindon?: boolean; todayIso?: string }): BillSchedule {
  const result = addBill(state, input, opts);
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved bill');
  return result.state;
}

function publishedBlob(house: BillHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
    stay.arrival,
    stay.parking,
  ]
    .join('\n')
    .toLowerCase();
}

test('visible houses, storage key, and the empty start', () => {
  assert.deepEqual(BILL_HOUSES, ['river', 'ranch', 'lindon']);
  assert.equal(BILLS_STORAGE_KEY, 'uml-recurring-bills-v1');
  assert.equal(BILLS_VERSION, 1);
  assert.equal(RUNWAY_DAYS, 30);
  assert.equal(DUE_SOON_DAYS, 7);
  assert.deepEqual(visibleBillHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleBillHouses(true), ['river', 'ranch']);
  const copy = visibleBillHouses(true);
  copy.push('lindon');
  assert.deepEqual(visibleBillHouses(true), ['river', 'ranch']);
  const first = emptySchedule();
  assert.deepEqual(first, { version: 1, bills: [] });
  first.bills.push({} as never);
  assert.equal(emptySchedule().bills.length, 0);
  assert.equal(resolveBillToday('2026-03-10'), '2026-03-10');
  assert.equal(resolveBillToday('2026-02-31', new Date('2026-06-15T18:00:00Z')), '2026-06-15');
  assert.equal(resolveBillToday('nope', new Date('2026-06-15T18:00:00Z')), '2026-06-15');
  assert.equal(resolveBillToday(undefined, new Date('2026-06-15T18:00:00Z')), '2026-06-15');
});

test('starter templates are house-accurate, grounded, and carry no prices', () => {
  assert.deepEqual(
    billTemplates({ house: 'river' }).map((template) => template.id),
    ['river-electric', 'river-propane', 'river-internet', 'river-hot-tub', 'river-septic', 'river-snow', 'river-tax', 'river-mortgage'],
  );
  assert.deepEqual(
    billTemplates({ house: 'ranch' }).map((template) => template.id),
    ['ranch-electric', 'ranch-gas', 'ranch-internet', 'ranch-hot-tub', 'ranch-snow', 'ranch-grounds', 'ranch-tax', 'ranch-mortgage'],
  );
  assert.deepEqual(
    billTemplates({ house: 'lindon' }).map((template) => template.id),
    ['lindon-water', 'lindon-electric', 'lindon-gas', 'lindon-internet', 'lindon-yard', 'lindon-tax', 'lindon-mortgage'],
  );
  assert.equal(billTemplates().length, 23);
  assert.equal(billTemplates({ hideLindon: true }).length, 16);
  assert.equal(billTemplates({ hideLindon: true, house: 'lindon' }).length, 0);
  assert.equal(new Set(billTemplates().map((template) => template.id)).size, 23);

  const templates = billTemplates();
  for (const category of BILL_CATEGORIES) assert.equal(templates.some((template) => template.category === category), true);
  for (const template of templates) {
    const blob = JSON.stringify(template);
    assert.equal(blob.includes('$'), false);
    assert.equal('amountUsd' in template, false);
    assert.equal(template.autopay, false);
    assert.equal(/partner contribution|\bTodd\b|door code|password/i.test(blob), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(blob), false);
    assert.equal(template.cadenceNote.trim().length > 0, true);
    const text = `${template.title} ${template.cadenceNote} ${template.grounds}`;
    if (template.house !== 'river') assert.equal(/\bsauna\b|\bev charger\b|\belectric vehicle charger\b|\bseptic\b/i.test(text), false);
    if (template.house === 'lindon') assert.equal(/\bhot[\s-]?tub\b/i.test(text), false);
    if (template.house === 'ranch') assert.equal(template.category === 'snow_septic', false);
    if (template.house === 'lindon') assert.equal(template.category === 'snow_septic', false);
    const published = publishedBlob(template.house);
    for (const phrase of template.grounds.split(' · ')) {
      assert.equal(published.includes(phrase.toLowerCase()), true, `${template.id} missing ${phrase}`);
    }
  }

  const river = billTemplates({ house: 'river' });
  const riverText = river.map((template) => `${template.title} ${template.cadenceNote} ${template.grounds}`).join('\n');
  assert.match(riverText, /barrel sauna/i);
  assert.match(riverText, /three EV chargers/i);
  assert.match(riverText, /\bseptic\b/i);
  assert.match(riverText, /hot tub/i);
  assert.match(riverText, /canyon/i);
  assert.equal(river.find((template) => template.id === 'river-electric')?.cadence, 'monthly');
  assert.equal(river.find((template) => template.id === 'river-septic')?.cadence, 'annual');
  assert.equal(river.find((template) => template.id === 'river-septic')?.category, 'snow_septic');
  assert.equal(river.find((template) => template.id === 'river-tax')?.dueMonth, 11);
  assert.equal(river.find((template) => template.id === 'river-tax')?.dueDay, 30);
  assert.equal(river.find((template) => template.id === 'river-snow')?.title, 'Snow plow retainer');

  const ranchText = billTemplates({ house: 'ranch' }).map((template) => `${template.title} ${template.cadenceNote}`).join('\n');
  assert.match(ranchText, /pergola/i);
  assert.match(ranchText, /hot tub/i);
  assert.match(ranchText, /lawn/i);
  assert.match(ranchText, /Canyon internet/);
  assert.equal(/\bsauna\b|\bev charger\b|\bseptic\b/i.test(ranchText), false);

  const lindon = billTemplates({ house: 'lindon' });
  const lindonText = lindon.map((template) => `${template.title} ${template.cadenceNote}`).join('\n');
  assert.match(lindonText, /Municipal water, sewer, and trash/);
  assert.match(lindonText, /Natural gas/);
  assert.match(lindonText, /Fiber internet/);
  assert.match(lindonText, /Yard and snow upkeep/);
  assert.equal(lindon.find((template) => template.id === 'lindon-mortgage')?.title, 'Mortgage payment');
  assert.equal(/\bhot[\s-]?tub\b|\bsauna\b|\bev charger\b|\bseptic\b/i.test(lindonText), false);
});

test('applying a template adds an unpriced bill and refuses a hidden house', () => {
  const first = applyBillTemplate(emptySchedule(), 'river-electric', { todayIso: '2026-03-10' });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const bill = first.state.bills[0];
  assert.equal(bill?.id, 'bill-1');
  assert.equal(bill?.house, 'river');
  assert.equal(bill?.title, 'Electric');
  assert.equal(bill?.amountUsd, null);
  assert.equal(bill?.lastPaidIso, null);
  assert.equal(bill?.autopay, false);
  assert.equal(bill?.dueMonth, null);
  assert.equal(bill?.templateId, 'river-electric');
  assert.match(bill?.notes ?? '', /barrel sauna/i);
  assert.match(bill?.notes ?? '', /EV chargers/i);
  assert.equal(JSON.stringify(bill).includes('$'), false);
  const viewed = assessBill(bill!, '2026-03-10');
  assert.equal(viewed.status, 'due_7d');
  assert.equal(viewed.focusDueIso, '2026-03-15');
  assert.equal(viewed.daysUntilDue, 5);
  const second = applyBillTemplate(first.state, 'river-electric', { todayIso: '2026-03-10' });
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.deepEqual(second.state.bills.map((entry) => entry.id), ['bill-1', 'bill-2']);
  assert.equal(second.state.bills.every((entry) => entry.amountUsd == null), true);
  const missing = applyBillTemplate(emptySchedule(), 'not-a-template');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const hidden = applyBillTemplate(emptySchedule(), 'lindon-water', { hideLindon: true });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  const septic = applyBillTemplate(emptySchedule(), 'river-septic', { todayIso: '2026-12-12' });
  assert.equal(septic.ok, true);
  if (!septic.ok) return;
  const pumping = assessBill(septic.state.bills[0]!, '2026-12-12');
  assert.equal(pumping.status, 'scheduled');
  assert.equal(pumping.focusDueIso, '2027-05-01');
  assert.equal(pumping.amountUsd, null);
});

test('add, update, delete, and mark paid keep the original state on refusal', () => {
  const start = emptySchedule();
  const blank = addBill(start, fields({ title: '  ' }), { todayIso: '2026-03-10' });
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.reason, 'invalid');
  assert.equal(blank.state, start);
  const saved = mustAdd(start, fields({ title: 'Electric', id: 'power-1' }), { todayIso: '2026-03-10' });
  assert.equal(saved.bills[0]?.dueDay, 15);
  assert.equal(saved.bills[0]?.amountUsd, null);
  assert.equal(start.bills.length, 0);
  const duplicate = addBill(saved, fields({ id: 'power-1' }), { todayIso: '2026-03-10' });
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.reason, 'invalid');
  const missing = updateBill(saved, 'nope', fields(), { todayIso: '2026-03-10' });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const updated = updateBill(saved, 'power-1', fields({ title: 'Electric', amountUsd: 1250, autopay: true, notes: 'Spring check' }), { todayIso: '2026-03-10' });
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.state.bills[0]?.amountUsd, 1250);
  assert.equal(updated.state.bills[0]?.autopay, true);
  assert.equal(updated.state.bills[0]?.notes, 'Spring check');
  assert.equal(saved.bills[0]?.amountUsd, null);
  assert.equal(saved.bills[0]?.autopay, false);
  const paid = markBillPaid(saved, 'power-1', { todayIso: '2026-03-10' });
  assert.equal(paid.ok, true);
  if (!paid.ok) return;
  assert.equal(paid.state.bills[0]?.lastPaidIso, '2026-03-10');
  assert.equal(assessBill(paid.state.bills[0]!, '2026-03-10').status, 'paid_cycle');
  assert.equal(saved.bills[0]?.lastPaidIso, null);
  const removed = deleteBill(updated.state, 'power-1');
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  assert.equal(removed.state.bills.length, 0);
  const gone = deleteBill(removed.state, 'power-1');
  assert.equal(gone.ok, false);
  if (!gone.ok) assert.equal(gone.reason, 'not_found');
  const unpaid = markBillPaid(emptySchedule(), 'power-1', { todayIso: '2026-03-10' });
  assert.equal(unpaid.ok, false);
  if (!unpaid.ok) assert.equal(unpaid.reason, 'not_found');
});

test('money, due days, and due months accept only blank or a real calendar value', () => {
  assert.equal(parseBillUsd(null), null);
  assert.equal(parseBillUsd(''), null);
  assert.equal(parseBillUsd('  '), null);
  assert.equal(parseBillUsd(0), 0);
  assert.equal(parseBillUsd('1250'), 1250);
  assert.equal(parseBillUsd('$1,250'), 1250);
  assert.equal(parseBillUsd(MAX_ENTERED_USD), MAX_ENTERED_USD);
  assert.equal(parseBillUsd(-1), 'invalid');
  assert.equal(parseBillUsd(12.5), 'invalid');
  assert.equal(parseBillUsd('12.5'), 'invalid');
  assert.equal(parseBillUsd('abc'), 'invalid');
  assert.equal(parseBillUsd(MAX_ENTERED_USD + 1), 'invalid');
  assert.equal(parseBillUsd('123456789012'), 'invalid');
  assert.equal(parseDueDay('15'), 15);
  assert.equal(parseDueDay(1), 1);
  assert.equal(parseDueDay(31), 31);
  assert.equal(parseDueDay(0), 'invalid');
  assert.equal(parseDueDay(32), 'invalid');
  assert.equal(parseDueDay(15.5), 'invalid');
  assert.equal(parseDueDay('15.5'), 'invalid');
  assert.equal(parseDueMonth(null), null);
  assert.equal(parseDueMonth(''), null);
  assert.equal(parseDueMonth('11'), 11);
  assert.equal(parseDueMonth(0), 'invalid');
  assert.equal(parseDueMonth(13), 'invalid');
  assert.equal(monthlyEquivalentUsd(120, 'annual'), 10);
  assert.equal(monthlyEquivalentUsd(100, 'quarterly'), 33.33);
  assert.equal(monthlyEquivalentUsd(100, 'semi_annual'), 16.67);
  assert.equal(monthlyEquivalentUsd(12, 'monthly'), 12);
  assert.equal(monthlyEquivalentUsd(0, 'monthly'), 0);
  assert.equal(formatEnteredUsd(null), 'Unpriced');
  assert.equal(formatEnteredUsd(0), 'USD 0');
  assert.equal(formatEnteredUsd(1250), 'USD 1,250');
  assert.equal(formatEnteredUsd(33.33), 'USD 33.33');
  const badMoney = addBill(emptySchedule(), fields({ amountUsd: -5 }), { todayIso: '2026-03-10' });
  assert.equal(badMoney.ok, false);
  if (!badMoney.ok) assert.equal(badMoney.reason, 'money');
  const badDay = addBill(emptySchedule(), fields({ dueDay: 32 }), { todayIso: '2026-03-10' });
  assert.equal(badDay.ok, false);
  if (!badDay.ok) assert.equal(badDay.reason, 'date');
  const badMonth = addBill(emptySchedule(), fields({ cadence: 'annual', dueMonth: 13 }), { todayIso: '2026-03-10' });
  assert.equal(badMonth.ok, false);
  if (!badMonth.ok) assert.equal(badMonth.reason, 'date');
  const future = addBill(emptySchedule(), fields({ lastPaidIso: '2026-12-31' }), { todayIso: '2026-12-12' });
  assert.equal(future.ok, false);
  if (!future.ok) assert.equal(future.reason, 'date');
  const impossible = addBill(emptySchedule(), fields({ lastPaidIso: '2026-02-31' }), { todayIso: '2026-12-12' });
  assert.equal(impossible.ok, false);
  if (!impossible.ok) assert.equal(impossible.reason, 'date');
  const monthly = mustAdd(emptySchedule(), fields({ dueMonth: 6, amountUsd: 0 }), { todayIso: '2026-03-10' });
  assert.equal(monthly.bills[0]?.dueMonth, null);
  assert.equal(monthly.bills[0]?.amountUsd, 0);
  const annual = mustAdd(emptySchedule(), fields({ cadence: 'annual', dueMonth: null, dueDay: 10 }), { todayIso: '2026-01-05' });
  assert.equal(assessBill(annual.bills[0]!, '2026-01-05').focusDueIso, '2026-01-10');
});

test('notes drop SSNs, account numbers, cards, passwords, door codes, and phone numbers', () => {
  const ssn = scrubBillNote('Owner SSN 123-45-6789 on file');
  assert.equal(ssn.includes('123-45-6789'), false);
  assert.match(ssn, /\[removed\]/);
  const routing = scrubBillNote('routing 021000021 paid');
  assert.equal(routing.includes('021000021'), false);
  const account = scrubBillNote('account number 123456789 on the bill');
  assert.equal(account.includes('123456789'), false);
  const card = scrubBillNote('card 4111 1111 1111 1111 on file');
  assert.equal(card.includes('4111'), false);
  const continuous = scrubBillNote('paid 4111111111111111 yesterday');
  assert.equal(continuous.includes('4111111111111111'), false);
  const door = scrubBillNote('door code is 48219 for tonight');
  assert.equal(door.includes('48219'), false);
  const wifi = scrubBillNote('wifi password is canyon-guest tonight');
  assert.equal(wifi.includes('canyon-guest'), false);
  const phone = scrubBillNote('call 801-555-0199 after noon');
  assert.equal(phone.includes('801-555-0199'), false);
  assert.equal(scrubBillNote('Order the cover in spring.'), 'Order the cover in spring.');
  assert.equal(scrubBillNote(42), '');
  assert.equal(scrubBillNote(scrubBillNote('SSN 123-45-6789')), scrubBillNote('SSN 123-45-6789'));
  assert.equal(BILLS_REDACTION, '[removed]');
  const saved = mustAdd(emptySchedule(), fields({ notes: 'wifi password is canyon-guest and SSN 123-45-6789' }), { todayIso: '2026-03-10' });
  const note = saved.bills[0]?.notes ?? '';
  assert.equal(note.includes('canyon-guest'), false);
  assert.equal(note.includes('123-45-6789'), false);
  assert.equal(monthlyBillBrief(saved, { todayIso: '2026-03-10' }).includes('canyon-guest'), false);
});

test('forbidden amenities cannot be saved on the wrong house', () => {
  const cases: Array<{ house: BillHouseId; title: string }> = [
    { house: 'ranch', title: 'Sauna electric' },
    { house: 'ranch', title: 'EV charger load' },
    { house: 'ranch', title: 'Electric vehicle charger load' },
    { house: 'ranch', title: 'Septic pumping' },
    { house: 'lindon', title: 'Septic pumping' },
    { house: 'lindon', title: 'Hot tub service' },
    { house: 'lindon', title: 'Barrel sauna electric' },
  ];
  for (const entry of cases) {
    const result = addBill(emptySchedule(), fields({ house: entry.house, title: entry.title }), { todayIso: '2026-03-10' });
    assert.equal(result.ok, false, entry.title);
    if (!result.ok) assert.equal(result.reason, 'amenity');
  }
  const ranchTub = addBill(emptySchedule(), fields({ house: 'ranch', title: 'Pergola hot tub service' }), { todayIso: '2026-03-10' });
  assert.equal(ranchTub.ok, true);
  const riverSauna = addBill(emptySchedule(), fields({ house: 'river', title: 'Barrel sauna electric' }), { todayIso: '2026-03-10' });
  assert.equal(riverSauna.ok, true);
});

test('the runway is deterministic for paid, overdue, due soon, and scheduled bills', () => {
  const open = mustAdd(emptySchedule(), fields({ id: 'soon' }), { todayIso: '2026-03-10' });
  const soon = assessBill(open.bills[0]!, '2026-03-10');
  assert.equal(soon.status, 'due_7d');
  assert.equal(soon.daysUntilDue, 5);
  assert.equal(soon.focusDueIso, '2026-03-15');
  assert.equal(assessBill(open.bills[0]!, '2026-03-08').status, 'due_7d');
  assert.equal(assessBill(open.bills[0]!, '2026-03-08').daysUntilDue, 7);
  assert.equal(assessBill(open.bills[0]!, '2026-03-07').status, 'due_30d');
  assert.equal(assessBill(open.bills[0]!, '2026-03-07').daysUntilDue, 8);
  assert.equal(duePhrase('due_7d', 0), 'Due today');
  assert.equal(duePhrase('due_7d', 1), 'Due tomorrow');
  assert.equal(duePhrase('due_30d', 14), 'Due in 14 days');
  assert.equal(duePhrase('paid_cycle', 5), 'Paid this cycle');
  assert.equal(duePhrase('overdue', -1), 'Overdue by 1 day');
  assert.equal(duePhrase('overdue', -5), 'Overdue by 5 days');
  assert.equal(duePhrase('scheduled', 84), 'Scheduled in 84 days');

  const early = mustAdd(emptySchedule(), fields({ id: 'early', lastPaidIso: '2026-03-10' }), { todayIso: '2026-03-10' });
  const paid = assessBill(early.bills[0]!, '2026-03-10');
  assert.equal(coveredDueIso(early.bills[0]!, '2026-03-10'), '2026-03-15');
  assert.equal(paid.status, 'paid_cycle');
  assert.equal(paid.daysUntilDue, 5);
  assert.equal(billRunway(early, { todayIso: '2026-03-10' }).length, 0);

  const tie = mustAdd(emptySchedule(), fields({ id: 'tie', lastPaidIso: '2026-03-01' }), { todayIso: '2026-03-01' });
  assert.equal(coveredDueIso(tie.bills[0]!, '2026-03-01'), '2026-02-15');
  const tied = assessBill(tie.bills[0]!, '2026-03-01');
  assert.equal(tied.status, 'due_30d');
  assert.equal(tied.focusDueIso, '2026-03-15');
  assert.equal(tied.daysUntilDue, 14);

  const latePay = mustAdd(emptySchedule(), fields({ id: 'late', lastPaidIso: '2026-03-20' }), { todayIso: '2026-03-20' });
  const after = assessBill(latePay.bills[0]!, '2026-03-20');
  assert.equal(coveredDueIso(latePay.bills[0]!, '2026-03-20'), '2026-03-15');
  assert.equal(after.status, 'due_30d');
  assert.equal(after.focusDueIso, '2026-04-15');
  assert.equal(after.daysUntilDue, 26);

  const missed = mustAdd(emptySchedule(), fields({ id: 'missed', lastPaidIso: '2026-03-20' }), { todayIso: '2026-04-20' });
  const overdue = assessBill(missed.bills[0]!, '2026-04-20');
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.focusDueIso, '2026-04-15');
  assert.equal(overdue.daysUntilDue, -5);
  assert.equal(overdue.nextDueIso, '2026-05-15');
  const cleared = markBillPaid(missed, 'missed', { todayIso: '2026-04-20' });
  assert.equal(cleared.ok, true);
  if (!cleared.ok) return;
  const next = assessBill(cleared.state.bills[0]!, '2026-04-20');
  assert.equal(next.status, 'due_30d');
  assert.equal(next.focusDueIso, '2026-05-15');
  assert.notEqual(next.status, 'overdue');

  const fresh = assessBill(open.bills[0]!, '2026-03-20');
  assert.equal(fresh.status, 'due_30d');
  assert.equal(fresh.focusDueIso, '2026-04-15');
  assert.equal(fresh.lastPaidIso, null);

  const quarter = mustAdd(emptySchedule(), fields({ id: 'quarter', cadence: 'quarterly', dueMonth: 2, dueDay: 15 }), { todayIso: '2026-02-20' });
  const quarterView = assessBill(quarter.bills[0]!, '2026-02-20');
  assert.equal(quarterView.status, 'scheduled');
  assert.equal(quarterView.focusDueIso, '2026-05-15');
  assert.equal(quarterView.daysUntilDue > RUNWAY_DAYS, true);

  const tax = mustAdd(emptySchedule(), fields({ id: 'tax', cadence: 'annual', dueMonth: 11, dueDay: 30, category: 'property_tax', title: 'Property tax' }), { todayIso: '2026-01-20' });
  const taxView = assessBill(tax.bills[0]!, '2026-01-20');
  assert.equal(taxView.status, 'scheduled');
  assert.equal(taxView.focusDueIso, '2026-11-30');
  const taxSoon = assessBill(tax.bills[0]!, '2026-11-25');
  assert.equal(taxSoon.status, 'due_7d');
  assert.equal(taxSoon.daysUntilDue, 5);
  const taxPaid = mustAdd(emptySchedule(), fields({ cadence: 'annual', dueMonth: 11, dueDay: 30, title: 'Property tax', category: 'property_tax', lastPaidIso: '2025-11-30' }), { todayIso: '2026-01-20' });
  assert.equal(assessBill(taxPaid.bills[0]!, '2026-01-20').status, 'scheduled');
  const taxLate = assessBill(taxPaid.bills[0]!, '2026-12-12');
  assert.equal(taxLate.status, 'overdue');
  assert.equal(taxLate.focusDueIso, '2026-11-30');

  const semi = mustAdd(emptySchedule(), fields({ cadence: 'semi_annual', dueMonth: 11, dueDay: 30, title: 'Semi tax', category: 'property_tax' }), { todayIso: '2026-11-01' });
  assert.equal(assessBill(semi.bills[0]!, '2026-11-01').status, 'due_30d');
  assert.equal(assessBill(semi.bills[0]!, '2026-11-01').daysUntilDue, 29);
  assert.equal(assessBill(semi.bills[0]!, '2026-06-01').status, 'scheduled');

  const leap = mustAdd(emptySchedule(), fields({ dueDay: 31 }), { todayIso: '2024-02-01' });
  assert.equal(assessBill(leap.bills[0]!, '2024-02-01').focusDueIso, '2024-02-29');
  const common = mustAdd(emptySchedule(), fields({ dueDay: 31 }), { todayIso: '2025-02-01' });
  assert.equal(assessBill(common.bills[0]!, '2025-02-01').focusDueIso, '2025-02-28');
  assert.equal(assessBill(common.bills[0]!, '2025-03-01').focusDueIso, '2025-03-31');
  assert.equal(assessBill(common.bills[0]!, '2025-03-01').status, 'due_30d');

  const futurePaid = { ...open.bills[0]!, lastPaidIso: '2026-04-01' };
  assert.equal(assessBill(futurePaid, '2026-03-10').status, 'due_7d');
});

test('summary counts entered monthly equivalents, unpriced rows, runway, and autopay', () => {
  let state = emptySchedule();
  state = mustAdd(state, fields({ id: 'r1', house: 'river', title: 'Electric', amountUsd: 120, autopay: true }), { todayIso: '2026-03-10' });
  state = mustAdd(state, fields({ id: 'a1', house: 'ranch', title: 'Gas or propane', cadence: 'quarterly', dueMonth: 1, amountUsd: 100, autopay: false }), { todayIso: '2026-03-10' });
  state = mustAdd(state, fields({ id: 'l1', house: 'lindon', title: 'Natural gas', cadence: 'annual', dueMonth: 11, dueDay: 30, category: 'utility' }), { todayIso: '2026-03-10' });
  const all = summarizeBills(state, { todayIso: '2026-03-10' });
  assert.equal(all.billCount, 3);
  assert.equal(all.pricedCount, 2);
  assert.equal(all.unpricedCount, 1);
  assert.equal(all.monthlyEquivalentUsd, 153.33);
  assert.equal(all.autopayCount, 1);
  assert.equal(all.manualCount, 2);
  assert.equal(all.dueWithin7Count, all.byStatus.due_7d);
  assert.equal(all.runwayCount, all.overdueCount + all.dueWithin7Count + all.dueWithin30Count);
  assert.deepEqual(all.byHouse, { river: 1, ranch: 1, lindon: 1 });
  const empty = summarizeBills(emptySchedule(), { todayIso: '2026-03-10' });
  assert.equal(empty.monthlyEquivalentUsd, null);
  assert.equal(empty.unpricedCount, 0);
  assert.equal(formatEnteredUsd(empty.monthlyEquivalentUsd), 'Unpriced');
  const zero = summarizeBills(mustAdd(emptySchedule(), fields({ amountUsd: 0 }), { todayIso: '2026-03-10' }), { todayIso: '2026-03-10' });
  assert.equal(zero.pricedCount, 1);
  assert.equal(zero.unpricedCount, 0);
  assert.equal(zero.monthlyEquivalentUsd, 0);
  const listed = listBills(state, { todayIso: '2026-03-10' });
  assert.deepEqual(listed.map((bill) => bill.id), ['r1', 'a1', 'l1']);
  assert.deepEqual(listBills(state, { todayIso: '2026-03-10', autopay: true }).map((bill) => bill.id), ['r1']);
  assert.deepEqual(listBills(state, { todayIso: '2026-03-10', autopay: false }).map((bill) => bill.id), ['a1', 'l1']);
  assert.deepEqual(listBills(state, { todayIso: '2026-03-10', cadence: 'quarterly' }).map((bill) => bill.id), ['a1']);
  assert.deepEqual(listBills(state, { todayIso: '2026-03-10', house: 'ranch' }).map((bill) => bill.id), ['a1']);
  assert.deepEqual(listBills(state, { todayIso: '2026-03-10', cadence: 'weekly' as never }), []);
  const hiddenHouse = summarizeBills(state, { hideLindon: true, todayIso: '2026-03-10', house: 'lindon' });
  assert.equal(hiddenHouse.house, 'none');
  assert.equal(hiddenHouse.billCount, 0);

  const overdue = mustAdd(emptySchedule(), fields({ id: 'late', lastPaidIso: '2026-03-20' }), { todayIso: '2026-04-20' });
  const soonState = mustAdd(overdue, fields({ id: 'soon', house: 'ranch', title: 'Gas or propane', dueDay: 25 }), { todayIso: '2026-04-20' });
  const runway = billRunway(soonState, { todayIso: '2026-04-20' });
  assert.deepEqual(runway.map((bill) => bill.id), ['late', 'soon']);
  assert.equal(runway[0]?.status, 'overdue');
  assert.equal(runway[1]?.status, 'due_7d');
  const paidOnly = mustAdd(emptySchedule(), fields({ lastPaidIso: '2026-03-10' }), { todayIso: '2026-03-10' });
  assert.deepEqual(billRunway(paidOnly, { todayIso: '2026-03-10' }), []);
});

test('the check-off brief does not invent dollars for unpriced bills', () => {
  const unpriced = monthlyBillBrief(mustAdd(emptySchedule(), fields(), { todayIso: '2026-03-10' }), { todayIso: '2026-03-10' });
  assert.equal(unpriced.includes('USD'), false);
  assert.match(unpriced, /Monthly equivalent entered: Unpriced/);
  assert.match(unpriced, /Unpriced bills: 1/);
  assert.match(unpriced, /\[ \]/);
  assert.match(unpriced, /Due within 7 days: 1/);
  assert.match(unpriced, /30-day runway/);
  assert.match(unpriced, new RegExp(BILLS_DISCLAIMER.replace(/[.]/g, '\\.')));
  let state = emptySchedule();
  state = mustAdd(state, fields({ id: 'open', title: 'Electric' }), { todayIso: '2026-03-10' });
  state = mustAdd(state, fields({ id: 'priced', house: 'ranch', title: 'Gas or propane', amountUsd: 120, autopay: true, lastPaidIso: '2026-03-10' }), { todayIso: '2026-03-10' });
  const brief = monthlyBillBrief(state, { todayIso: '2026-03-10' });
  assert.match(brief, /Monthly equivalent entered: USD 120/);
  assert.match(brief, /Unpriced bills: 1/);
  assert.match(brief, /\[x\]/);
  assert.match(brief, /Autopay: 1/);
  assert.match(brief, /Manual: 1/);
  assert.equal(brief.includes('USD 0'), false);
});

test('hideLindon drops Lindon from counts, briefs, templates, and exports', () => {
  let state = emptySchedule();
  state = mustAdd(state, fields({ id: 'r1', house: 'river', title: 'Electric', amountUsd: 400 }), { todayIso: '2026-03-10' });
  state = mustAdd(state, fields({ id: 'l1', house: 'lindon', title: 'Natural gas', amountUsd: 900, notes: 'Valley only', cadence: 'monthly' }), { todayIso: '2026-03-10' });
  const summary = summarizeBills(state, { hideLindon: true, todayIso: '2026-03-10' });
  assert.equal(summary.partnerView, true);
  assert.equal(summary.billCount, 1);
  assert.deepEqual(summary.houses, ['river', 'ranch']);
  assert.equal(Object.prototype.hasOwnProperty.call(summary.byHouse, 'lindon'), false);
  assert.equal(summary.byHouse.river, 1);
  assert.equal(summary.byHouse.ranch, 0);
  assert.equal(summary.monthlyEquivalentUsd, 400);
  assert.equal(summary.unpricedCount, 0);
  assert.deepEqual(listBills(state, { hideLindon: true, todayIso: '2026-03-10' }).map((bill) => bill.id), ['r1']);
  assert.deepEqual(listBills(state, { hideLindon: true, todayIso: '2026-03-10', house: 'lindon' }), []);
  assert.equal(billTemplates({ hideLindon: true }).some((template) => template.house === 'lindon'), false);
  const packet = `${monthlyBillBrief(state, { hideLindon: true, todayIso: '2026-03-10' })}${exportBillsCsv(state, { hideLindon: true, todayIso: '2026-03-10' })}${exportBillsJson(state, { hideLindon: true, todayIso: '2026-03-10' })}`;
  assert.equal(packet.toLowerCase().includes('lindon'), false);
  assert.equal(packet.includes('900'), false);
  assert.equal(packet.includes('Valley only'), false);
  assert.match(packet, /Electric/);
  const ownerBrief = monthlyBillBrief(state, { todayIso: '2026-03-10', house: 'lindon' });
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /Natural gas/);
  const denied = addBill(state, fields({ house: 'lindon', title: 'Natural gas' }), { hideLindon: true, todayIso: '2026-03-10' });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, 'hidden');
  const edit = updateBill(state, 'l1', fields({ house: 'lindon', title: 'Natural gas', notes: 'changed' }), { hideLindon: true, todayIso: '2026-03-10' });
  assert.equal(edit.ok, false);
  if (!edit.ok) assert.equal(edit.reason, 'hidden');
  assert.equal(state.bills.find((bill) => bill.id === 'l1')?.notes, 'Valley only');
  const remove = deleteBill(state, 'l1', { hideLindon: true });
  assert.equal(remove.ok, false);
  if (!remove.ok) assert.equal(remove.reason, 'hidden');
  const moved = updateBill(state, 'r1', fields({ house: 'lindon', title: 'Electric' }), { hideLindon: true, todayIso: '2026-03-10' });
  assert.equal(moved.ok, false);
  if (!moved.ok) assert.equal(moved.reason, 'hidden');
  const paid = markBillPaid(state, 'l1', { hideLindon: true, todayIso: '2026-03-10' });
  assert.equal(paid.ok, false);
  if (!paid.ok) assert.equal(paid.reason, 'hidden');
});

test('a partner save preserves Lindon rows already in storage', () => {
  const lindon = {
    id: 'lin-keep',
    house: 'lindon',
    title: 'Natural gas',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    autopay: false,
    amountUsd: 2400,
    lastPaidIso: null,
    notes: 'Owner note',
    templateId: 'lindon-gas',
    ownerMark: 'keep',
  };
  const river = {
    id: 'riv-old',
    house: 'river',
    title: 'Old electric',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    autopay: false,
    amountUsd: null,
    lastPaidIso: null,
    notes: '',
    templateId: null,
  };
  const store = memory(JSON.stringify({ version: 1, bills: [river, lindon] }));
  const partner = loadBills(store, { hideLindon: true });
  assert.equal(partner.bills.some((bill) => bill.house === 'lindon'), false);
  assert.equal(partner.bills[0]?.title, 'Old electric');
  const added = mustAdd(emptySchedule(), fields({ title: 'Electric' }), { hideLindon: true, todayIso: '2026-03-10' });
  saveBills(store, added, { hideLindon: true });
  saveBills(store, { version: 1, bills: [...added.bills, { ...lindon, notes: 'changed', amountUsd: 1, ownerMark: 'changed' }] }, { hideLindon: true });
  const disk = JSON.parse(store.getItem(BILLS_STORAGE_KEY) ?? '{}') as { bills: Array<Record<string, unknown>> };
  const kept = disk.bills.filter((bill) => bill.house === 'lindon');
  assert.equal(kept.length, 1);
  assert.equal(kept[0]?.notes, 'Owner note');
  assert.equal(kept[0]?.ownerMark, 'keep');
  assert.equal(kept[0]?.amountUsd, 2400);
  assert.equal(disk.bills.some((bill) => bill.title === 'Electric'), true);
  assert.equal(disk.bills.some((bill) => bill.title === 'Old electric'), false);

  const wiped = memory(JSON.stringify({ version: 1, bills: [river, lindon] }));
  saveBills(wiped, emptySchedule(), { hideLindon: true });
  const onlyLindon = JSON.parse(wiped.getItem(BILLS_STORAGE_KEY) ?? '{}') as { bills: Array<Record<string, unknown>> };
  assert.equal(onlyLindon.bills.length, 1);
  assert.equal(onlyLindon.bills[0]?.house, 'lindon');
  assert.equal(onlyLindon.bills[0]?.ownerMark, 'keep');

  const owner = loadBills(store);
  const edited = updateBill(owner, 'lin-keep', fields({ house: 'lindon', title: 'Natural gas', notes: 'New owner note', amountUsd: 2400 }), { todayIso: '2026-03-10' });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  saveBills(store, edited.state);
  assert.equal(loadBills(store).bills.find((bill) => bill.id === 'lin-keep')?.notes, 'New owner note');
  const removed = deleteBill(loadBills(store), 'lin-keep');
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  saveBills(store, removed.state);
  assert.equal(loadBills(store).bills.some((bill) => bill.house === 'lindon'), false);
});

test('storage drops corrupt rows and does not throw when it is blocked', () => {
  const loaded = loadBills(memory(JSON.stringify({
    version: 1,
    bills: [
      { ...fields({ house: 'ranch', title: 'Sauna electric' }), id: 'bad-sauna', autopay: false, dueMonth: null, amountUsd: null, lastPaidIso: null, notes: '', templateId: null },
      { ...fields({ house: 'lindon', title: 'Hot tub service' }), id: 'bad-tub', autopay: false, dueMonth: null, amountUsd: null, lastPaidIso: null, notes: '', templateId: null },
      { ...fields({ title: 'Electric' }), id: 'bad-money', autopay: false, dueMonth: null, amountUsd: 12.5, lastPaidIso: null, notes: '', templateId: null },
      { ...fields({ title: 'Electric' }), id: 'bad-day', autopay: false, dueDay: 0, dueMonth: null, amountUsd: null, lastPaidIso: null, notes: '', templateId: null },
      { ...fields({ title: 'Electric' }), id: 'kept', autopay: 'yes', dueMonth: 6, amountUsd: null, lastPaidIso: null, notes: '', templateId: null },
      { ...fields({ title: 'Electric' }), id: 'kept', autopay: false, dueMonth: null, amountUsd: 40, lastPaidIso: null, notes: 'second', templateId: null },
    ],
  })));
  assert.deepEqual(loaded.bills.map((bill) => bill.id), ['kept']);
  assert.equal(loaded.bills[0]?.autopay, false);
  assert.equal(loaded.bills[0]?.dueMonth, null);
  assert.equal(loaded.bills[0]?.amountUsd, null);
  assert.deepEqual(loadBills(memory('{"version":1,"bills":[]}')).bills, []);
  assert.deepEqual(loadBills(memory('not json')).bills, []);
  assert.deepEqual(loadBills(memory('{"version":2,"bills":[]}')).bills, []);
  const junk = memory('{');
  saveBills(junk, emptySchedule(), { hideLindon: true });
  assert.equal(junk.getItem(BILLS_STORAGE_KEY), '{');
  const blocked: BillStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadBills(blocked).bills, []);
  assert.doesNotThrow(() => saveBills(blocked, emptySchedule(), { hideLindon: true }));
  assert.doesNotThrow(() => saveBills(blocked, emptySchedule()));
});

test('csv cells escape formulas and leave unpriced amounts blank', () => {
  assert.equal(escapeCsvCell('plain'), 'plain');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeCsvCell('+1'), "'+1");
  assert.equal(escapeCsvCell('-1'), "'-1");
  assert.equal(escapeCsvCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('\tcmd'), "'\tcmd");
  assert.equal(escapeCsvCell('\rcmd'), '"\'\rcmd"');
  assert.equal(escapeCsvCell('=a,b'), `"'=a,b"`);
  const state = mustAdd(emptySchedule(), fields({ title: '=HYPERLINK("http://example.test")', notes: 'See a, b', amountUsd: null }), { todayIso: '2026-03-10' });
  const csv = exportBillsCsv(state, { todayIso: '2026-03-10' });
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/example\.test""\)"/);
  assert.match(csv, /"See a, b"/);
  assert.match(csv, /,no,,,,due_7d,/);
  assert.match(exportBillsJson(state, { todayIso: '2026-03-10' }), /"amountUsd": null/);
  const entered = mustAdd(emptySchedule(), fields({ amountUsd: 0, autopay: false }), { todayIso: '2026-03-10' });
  assert.match(exportBillsCsv(entered, { todayIso: '2026-03-10' }), /,no,0,0,/);
  const overdue = mustAdd(emptySchedule(), fields({ lastPaidIso: '2026-03-20' }), { todayIso: '2026-04-20' });
  assert.match(exportBillsCsv(overdue, { todayIso: '2026-04-20' }), /'-5/);
});

test('the engine and the desk invent no prices, secrets, or contribution tracking', () => {
  const engine = readFileSync(new URL('./recurring-bills.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/RecurringBillsDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution/i.test(source), false);
    assert.equal(/\bTodd\b/.test(source), false);
    assert.equal(/\$\d/.test(source), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(source), false);
  }
  assert.equal(/\bdocument\b|\bwindow\b|\blocalStorage\b/.test(engine), false);
  assert.match(desk, /data-bot="recurring-bills-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /data-bot="recurring-copy-brief"/);
  assert.match(desk, /data-bot="recurring-export-csv"/);
  assert.match(desk, /data-bot="recurring-export-json"/);
  assert.match(desk, /data-bot="recurring-brief"/);
  assert.match(desk, /data-bot="recurring-save"/);
  assert.match(desk, /data-bot=\{`recurring-template-\$\{template\.id\}`\}/);
  assert.match(desk, /data-bot=\{`recurring-house-\$\{id\}`\}/);
  assert.match(desk, /data-bot=\{`recurring-status-\$\{status\}`\}/);
  assert.match(desk, /data-bot=\{`recurring-cadence-\$\{cadence\}`\}/);
  assert.match(desk, /visibleBillHouses\(hideLindon\)/);
  assert.match(desk, /<textarea/);
  assert.match(desk, /readOnly/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /font-display/);
  assert.match(desk, /Mark paid today/);
  assert.equal(desk.includes('AgentsHub'), false);
  assert.equal(/from ['"].*App['"]/.test(desk), false);
  for (const status of BILL_STATUSES) assert.equal(engine.includes(`'${status}'`), true);
  for (const cadence of BILL_CADENCES) assert.equal(engine.includes(`'${cadence}'`), true);
});
