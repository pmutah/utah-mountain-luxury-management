import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  CAPEX_CATEGORIES,
  CAPEX_HOUSES,
  CAPEX_PRIORITIES,
  CAPEX_REDACTION,
  CAPEX_STATUSES,
  CAPEX_STORAGE_KEY,
  MAX_ENTERED_USD,
  TAX_BUCKETS,
  addProject,
  amenityFlags,
  applyCapExTemplate,
  capexTemplates,
  deleteProject,
  emptyPlanner,
  escapeCsvCell,
  exportCapExCsv,
  exportCapExJson,
  formatEnteredUsd,
  listProjects,
  loadPlanner,
  ownerReserveBrief,
  parseTargetQuarter,
  parseUsd,
  savePlanner,
  scrubCapExNote,
  summarizeCapEx,
  taxBucketLabel,
  updateProject,
  visibleCapExHouses,
  type CapExHouseId,
  type CapExPlannerState,
  type CapExStore,
  type ProjectInput,
} from './capex-planner.ts';

function memory(initial?: string): CapExStore {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(CAPEX_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
  };
}

function fields(overrides: Partial<ProjectInput> = {}): ProjectInput {
  return {
    house: 'river',
    title: 'Deck boards',
    category: 'exterior',
    priority: 'essential',
    status: 'planned',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring',
    targetQuarter: null,
    estimatedUsd: null,
    actualUsd: null,
    notes: '',
    ...overrides,
  };
}

function mustAdd(state: CapExPlannerState, input: ProjectInput, opts?: { hideLindon?: boolean }): CapExPlannerState {
  const result = addProject(state, input, opts);
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved project');
  return result.state;
}

function publishedBlob(house: CapExHouseId): string {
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
  assert.deepEqual(CAPEX_HOUSES, ['river', 'ranch', 'lindon']);
  assert.equal(CAPEX_STORAGE_KEY, 'uml-capex-planner-v1');
  assert.deepEqual(visibleCapExHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleCapExHouses(true), ['river', 'ranch']);
  const copy = visibleCapExHouses(true);
  copy.push('lindon');
  assert.deepEqual(visibleCapExHouses(true), ['river', 'ranch']);
  const first = emptyPlanner();
  assert.deepEqual(first, { version: 1, projects: [] });
  first.projects.push({} as never);
  assert.equal(emptyPlanner().projects.length, 0);
});

test('amenity flags come from the published house text', () => {
  assert.deepEqual(amenityFlags('river'), { hotTub: true, sauna: true, septic: true, evChargers: true });
  assert.deepEqual(amenityFlags('ranch'), { hotTub: true, sauna: false, septic: false, evChargers: false });
  assert.deepEqual(amenityFlags('lindon'), { hotTub: false, sauna: false, septic: false, evChargers: false });
});

test('starter templates are house-accurate, grounded, and carry no prices', () => {
  assert.deepEqual(
    capexTemplates({ house: 'river' }).map((template) => template.id),
    [
      'river-hot-tub',
      'river-barrel-sauna',
      'river-ev-chargers',
      'river-septic',
      'river-frontage',
      'river-bank-safety',
      'river-furnishings',
      'river-hvac',
      'river-fire-pit',
    ],
  );
  assert.deepEqual(
    capexTemplates({ house: 'ranch' }).map((template) => template.id),
    [
      'ranch-hot-tub',
      'ranch-hot-tub-safety',
      'ranch-fire-pit',
      'ranch-yard',
      'ranch-furnishings',
      'ranch-hvac',
      'ranch-fireplace',
      'ranch-game-room',
    ],
  );
  assert.deepEqual(
    capexTemplates({ house: 'lindon' }).map((template) => template.id),
    ['lindon-yard', 'lindon-hvac', 'lindon-furnishings', 'lindon-valley', 'lindon-porch', 'lindon-fireplace', 'lindon-grill'],
  );
  assert.equal(capexTemplates().length, 24);
  assert.equal(capexTemplates({ hideLindon: true }).length, 17);
  assert.equal(capexTemplates({ hideLindon: true, house: 'lindon' }).length, 0);
  assert.equal(new Set(capexTemplates().map((template) => template.id)).size, 24);

  const templates = capexTemplates();
  for (const category of CAPEX_CATEGORIES) assert.equal(templates.some((template) => template.category === category), true);
  for (const priority of CAPEX_PRIORITIES) assert.equal(templates.some((template) => template.priority === priority), true);
  for (const bucket of TAX_BUCKETS) assert.equal(templates.some((template) => template.taxBucket === bucket), true);

  for (const template of templates) {
    const blob = JSON.stringify(template);
    assert.equal(blob.includes('$'), false);
    assert.equal('estimatedUsd' in template, false);
    assert.equal('actualUsd' in template, false);
    assert.equal(/partner contribution|\bTodd\b|door code|password/i.test(blob), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(blob), false);
    assert.match(taxBucketLabel(template.taxBucket), /Confirm with CPA/);
    assert.equal(template.timingNote.trim().length > 0, true);
    const text = `${template.title} ${template.timingNote} ${template.grounds}`;
    if (template.house !== 'river') assert.equal(/sauna|ev charger|electric vehicle charger|\bseptic\b/i.test(text), false);
    if (template.house === 'lindon') assert.equal(/hot[\s-]?tub/i.test(text), false);
    const published = publishedBlob(template.house);
    for (const phrase of template.grounds.split(' · ')) {
      assert.equal(published.includes(phrase.toLowerCase()), true, `${template.id} missing ${phrase}`);
    }
  }

  const riverText = capexTemplates({ house: 'river' }).map((template) => `${template.title} ${template.grounds}`).join('\n');
  assert.match(riverText, /sauna/i);
  assert.match(riverText, /ev charger/i);
  assert.match(riverText, /septic/i);
  assert.match(riverText, /hot tub/i);
  const lindonText = capexTemplates({ house: 'lindon' }).map((template) => `${template.title} ${template.timingNote}`).join('\n');
  assert.match(lindonText, /fenced yard/i);
  assert.match(lindonText, /air conditioning/i);
  assert.match(lindonText, /furnish/i);
  assert.match(lindonText, /valley/i);
});

test('applying a template adds an unpriced planned project', () => {
  const first = applyCapExTemplate(emptyPlanner(), 'river-barrel-sauna');
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const project = first.state.projects[0];
  assert.equal(project?.id, 'capex-1');
  assert.equal(project?.house, 'river');
  assert.equal(project?.title, 'Barrel sauna refresh');
  assert.equal(project?.status, 'planned');
  assert.equal(project?.estimatedUsd, null);
  assert.equal(project?.actualUsd, null);
  assert.equal(project?.targetQuarter, null);
  assert.equal(project?.notes, '');
  assert.equal(project?.templateId, 'river-barrel-sauna');
  assert.equal(JSON.stringify(project).includes('$'), false);
  const second = applyCapExTemplate(first.state, 'river-barrel-sauna');
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.deepEqual(second.state.projects.map((entry) => entry.id), ['capex-1', 'capex-2']);
  assert.equal(second.state.projects.every((entry) => entry.estimatedUsd == null && entry.actualUsd == null), true);
  const missing = applyCapExTemplate(emptyPlanner(), 'not-a-template');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const hidden = applyCapExTemplate(emptyPlanner(), 'lindon-yard', { hideLindon: true });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
});

test('add, update, and delete keep the original state on refusal', () => {
  const start = emptyPlanner();
  const blank = addProject(start, fields({ title: '  ' }));
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.reason, 'invalid');
  assert.equal(blank.state, start);
  const saved = mustAdd(start, fields({ title: 'Deck boards', id: 'deck-1', targetQuarter: '2027-q2' }));
  assert.equal(saved.projects[0]?.targetQuarter, '2027-Q2');
  assert.equal(saved.projects[0]?.estimatedUsd, null);
  assert.equal(start.projects.length, 0);
  const duplicate = addProject(saved, fields({ id: 'deck-1' }));
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.reason, 'invalid');
  const missing = updateProject(saved, 'nope', fields());
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const updated = updateProject(saved, 'deck-1', fields({ title: 'Deck boards', status: 'quoting', estimatedUsd: 1250, notes: 'Spring order' }));
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.state.projects[0]?.status, 'quoting');
  assert.equal(updated.state.projects[0]?.estimatedUsd, 1250);
  assert.equal(updated.state.projects[0]?.notes, 'Spring order');
  assert.equal(saved.projects[0]?.status, 'planned');
  const removed = deleteProject(updated.state, 'deck-1');
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  assert.equal(removed.state.projects.length, 0);
  const gone = deleteProject(removed.state, 'deck-1');
  assert.equal(gone.ok, false);
  if (!gone.ok) assert.equal(gone.reason, 'not_found');
});

test('money and quarters accept only blank or a non-negative whole dollar amount', () => {
  assert.equal(parseUsd(null), null);
  assert.equal(parseUsd(''), null);
  assert.equal(parseUsd('  '), null);
  assert.equal(parseUsd(0), 0);
  assert.equal(parseUsd('1250'), 1250);
  assert.equal(parseUsd('$1,250'), 1250);
  assert.equal(parseUsd(MAX_ENTERED_USD), MAX_ENTERED_USD);
  assert.equal(parseUsd(-1), 'invalid');
  assert.equal(parseUsd(12.5), 'invalid');
  assert.equal(parseUsd('12.5'), 'invalid');
  assert.equal(parseUsd('abc'), 'invalid');
  assert.equal(parseUsd(MAX_ENTERED_USD + 1), 'invalid');
  assert.equal(parseUsd('123456789012'), 'invalid');
  assert.equal(parseTargetQuarter(null), null);
  assert.equal(parseTargetQuarter(''), null);
  assert.equal(parseTargetQuarter('2026-q4'), '2026-Q4');
  assert.equal(parseTargetQuarter('2026-Q5'), 'invalid');
  assert.equal(parseTargetQuarter('1999-Q1'), 'invalid');
  assert.equal(parseTargetQuarter(2026), 'invalid');
  const badMoney = addProject(emptyPlanner(), fields({ estimatedUsd: -5 }));
  assert.equal(badMoney.ok, false);
  if (!badMoney.ok) assert.equal(badMoney.reason, 'money');
  const badQuarter = addProject(emptyPlanner(), fields({ targetQuarter: '2026-Q5' }));
  assert.equal(badQuarter.ok, false);
  if (!badQuarter.ok) assert.equal(badQuarter.reason, 'quarter');
  const zero = mustAdd(emptyPlanner(), fields({ estimatedUsd: 0, actualUsd: 0 }));
  assert.equal(zero.projects[0]?.estimatedUsd, 0);
  assert.equal(zero.projects[0]?.actualUsd, 0);
  assert.equal(formatEnteredUsd(null), 'Unpriced');
  assert.equal(formatEnteredUsd(0), 'USD 0');
  assert.equal(formatEnteredUsd(1250), 'USD 1,250');
});

test('notes drop SSNs, account numbers, door codes, and Wi-Fi passwords', () => {
  const ssn = scrubCapExNote('Owner SSN 123-45-6789 on file');
  assert.equal(ssn.includes('123-45-6789'), false);
  assert.match(ssn, /\[removed\]/);
  const account = scrubCapExNote('routing 021000021 paid');
  assert.equal(account.includes('021000021'), false);
  const door = scrubCapExNote('door code is 48219 for tonight');
  assert.equal(door.includes('48219'), false);
  const wifi = scrubCapExNote('wifi password is canyon-guest tonight');
  assert.equal(wifi.includes('canyon-guest'), false);
  assert.equal(scrubCapExNote('Order the cover in spring.'), 'Order the cover in spring.');
  assert.equal(scrubCapExNote(42), '');
  assert.equal(scrubCapExNote(scrubCapExNote('SSN 123-45-6789')), scrubCapExNote('SSN 123-45-6789'));
  const saved = mustAdd(emptyPlanner(), fields({ notes: 'wifi password is canyon-guest and SSN 123-45-6789' }));
  const note = saved.projects[0]?.notes ?? '';
  assert.equal(note.includes('canyon-guest'), false);
  assert.equal(note.includes('123-45-6789'), false);
  assert.equal(ownerReserveBrief(saved).includes('canyon-guest'), false);
  assert.equal(CAPEX_REDACTION, '[removed]');
});

test('forbidden amenities cannot be saved on the wrong house', () => {
  const cases: Array<{ house: CapExHouseId; title: string }> = [
    { house: 'ranch', title: 'Sauna refresh' },
    { house: 'ranch', title: 'EV charger refresh' },
    { house: 'ranch', title: 'Electric vehicle charger refresh' },
    { house: 'lindon', title: 'Septic refresh' },
    { house: 'lindon', title: 'Hot tub refresh' },
    { house: 'lindon', title: 'Barrel sauna refresh' },
  ];
  for (const entry of cases) {
    const result = addProject(emptyPlanner(), fields({ house: entry.house, title: entry.title }));
    assert.equal(result.ok, false, entry.title);
    if (!result.ok) assert.equal(result.reason, 'amenity');
  }
  const ranchTub = addProject(emptyPlanner(), fields({ house: 'ranch', title: 'Hot tub and pergola refresh' }));
  assert.equal(ranchTub.ok, true);
  const riverSauna = addProject(emptyPlanner(), fields({ house: 'river', title: 'Barrel sauna refresh' }));
  assert.equal(riverSauna.ok, true);
});

test('summary counts status, priority, house, entered dollars, and unpriced rows', () => {
  let state = emptyPlanner();
  state = mustAdd(state, fields({ id: 'r1', house: 'river', title: 'Deck boards', status: 'planned', priority: 'essential' }));
  state = mustAdd(state, fields({
    id: 'a1',
    house: 'ranch',
    title: 'Lawn edges',
    status: 'quoting',
    priority: 'guest_impact',
    estimatedUsd: 1250,
    actualUsd: 800,
  }));
  state = mustAdd(state, fields({
    id: 'l1',
    house: 'lindon',
    title: 'Fenced yard refresh',
    status: 'complete',
    priority: 'polish',
    estimatedUsd: 50,
  }));
  const all = summarizeCapEx(state);
  assert.equal(all.projectCount, 3);
  assert.equal(all.byStatus.planned, 1);
  assert.equal(all.byStatus.quoting, 1);
  assert.equal(all.byStatus.scheduled, 0);
  assert.equal(all.byStatus.complete, 1);
  assert.equal(all.byPriority.essential, 1);
  assert.equal(all.byPriority.guest_impact, 1);
  assert.equal(all.byPriority.polish, 1);
  assert.deepEqual(all.byHouse, { river: 1, ranch: 1, lindon: 1 });
  assert.equal(all.unpricedCount, 1);
  assert.equal(all.pricedCount, 2);
  assert.equal(all.plannedReserveUsd, 1300);
  assert.equal(all.actualSpendUsd, 800);
  assert.equal(all.actualCount, 1);
  const empty = summarizeCapEx(emptyPlanner());
  assert.equal(empty.plannedReserveUsd, null);
  assert.equal(empty.actualSpendUsd, null);
  assert.equal(empty.unpricedCount, 0);
  assert.equal(formatEnteredUsd(empty.plannedReserveUsd), 'Unpriced');
  const zero = summarizeCapEx(mustAdd(emptyPlanner(), fields({ estimatedUsd: 0 })));
  assert.equal(zero.pricedCount, 1);
  assert.equal(zero.unpricedCount, 0);
  assert.equal(zero.plannedReserveUsd, 0);
  const listed = listProjects(state);
  assert.deepEqual(listed.map((project) => project.id), ['r1', 'a1', 'l1']);
  assert.deepEqual(listProjects(state, { status: 'quoting' }).map((project) => project.id), ['a1']);
  assert.deepEqual(listProjects(state, { priority: 'polish' }).map((project) => project.id), ['l1']);
  assert.deepEqual(listProjects(state, { house: 'ranch' }).map((project) => project.id), ['a1']);
});

test('quarters sort inside a house and unpriced reserves are not guessed in the brief', () => {
  let state = emptyPlanner();
  state = mustAdd(state, fields({ id: 'late', house: 'river', title: 'Winter boards', targetQuarter: '2028-Q1' }));
  state = mustAdd(state, fields({ id: 'open', house: 'river', title: 'Open boards', targetQuarter: null }));
  state = mustAdd(state, fields({ id: 'ranch', house: 'ranch', title: 'Lawn edges', targetQuarter: '2026-Q1', estimatedUsd: 1250 }));
  assert.deepEqual(listProjects(state).map((project) => project.id), ['late', 'open', 'ranch']);
  const brief = ownerReserveBrief(state);
  assert.match(brief, /Planned reserve entered: USD 1,250/);
  assert.match(brief, /Unpriced: 2/);
  assert.match(brief, /Confirm with CPA/);
  assert.equal(brief.includes('USD 0'), false);
  const unpriced = ownerReserveBrief(mustAdd(emptyPlanner(), fields()));
  assert.equal(unpriced.includes('USD'), false);
  assert.match(unpriced, /Planned reserve entered: Unpriced/);
  assert.match(unpriced, /Unpriced: 1/);
});

test('hideLindon drops Lindon from counts, briefs, and exports', () => {
  let state = emptyPlanner();
  state = mustAdd(state, fields({ id: 'r1', house: 'river', title: 'Deck boards', estimatedUsd: 400 }));
  state = mustAdd(state, fields({ id: 'l1', house: 'lindon', title: 'Fenced yard refresh', estimatedUsd: 900, notes: 'Yard only' }));
  const summary = summarizeCapEx(state, { hideLindon: true });
  assert.equal(summary.partnerView, true);
  assert.equal(summary.projectCount, 1);
  assert.deepEqual(summary.houses, ['river', 'ranch']);
  assert.equal(Object.prototype.hasOwnProperty.call(summary.byHouse, 'lindon'), false);
  assert.equal(summary.byHouse.river, 1);
  assert.equal(summary.byHouse.ranch, 0);
  assert.equal(summary.plannedReserveUsd, 400);
  assert.equal(summary.unpricedCount, 0);
  assert.deepEqual(listProjects(state, { hideLindon: true }).map((project) => project.id), ['r1']);
  assert.deepEqual(listProjects(state, { hideLindon: true, house: 'lindon' }), []);
  const hiddenHouse = summarizeCapEx(state, { hideLindon: true, house: 'lindon' });
  assert.equal(hiddenHouse.house, 'none');
  assert.equal(hiddenHouse.projectCount, 0);
  const packet = `${ownerReserveBrief(state, { hideLindon: true })}${exportCapExCsv(state, { hideLindon: true })}${exportCapExJson(state, { hideLindon: true })}`;
  assert.equal(packet.toLowerCase().includes('lindon'), false);
  assert.equal(packet.includes('900'), false);
  assert.equal(packet.includes('Yard only'), false);
  assert.match(packet, /Deck boards/);
  const ownerBrief = ownerReserveBrief(state, { house: 'lindon' });
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /Fenced yard refresh/);
  const denied = addProject(state, fields({ house: 'lindon', title: 'Fenced yard refresh' }), { hideLindon: true });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, 'hidden');
  const edit = updateProject(state, 'l1', fields({ house: 'lindon', title: 'Fenced yard refresh', notes: 'changed' }), { hideLindon: true });
  assert.equal(edit.ok, false);
  if (!edit.ok) assert.equal(edit.reason, 'hidden');
  assert.equal(state.projects.find((project) => project.id === 'l1')?.notes, 'Yard only');
  const remove = deleteProject(state, 'l1', { hideLindon: true });
  assert.equal(remove.ok, false);
  if (!remove.ok) assert.equal(remove.reason, 'hidden');
  const moved = updateProject(state, 'r1', fields({ house: 'lindon', title: 'Deck boards' }), { hideLindon: true });
  assert.equal(moved.ok, false);
  if (!moved.ok) assert.equal(moved.reason, 'hidden');
});

test('a partner save preserves Lindon rows already in storage', () => {
  const lindon = {
    id: 'lin-keep',
    house: 'lindon',
    title: 'Fenced yard refresh',
    category: 'exterior',
    priority: 'essential',
    status: 'planned',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring',
    targetQuarter: '2027-Q2',
    estimatedUsd: 2400,
    actualUsd: null,
    notes: 'Owner note',
    templateId: 'lindon-yard',
    ownerMark: 'keep',
  };
  const river = {
    id: 'riv-old',
    house: 'river',
    title: 'Old river work',
    category: 'exterior',
    priority: 'essential',
    status: 'planned',
    taxBucket: 'repair_or_maintenance',
    timingNote: '',
    targetQuarter: null,
    estimatedUsd: null,
    actualUsd: null,
    notes: '',
    templateId: null,
  };
  const store = memory(JSON.stringify({ version: 1, projects: [river, lindon] }));
  const partner = loadPlanner(store, { hideLindon: true });
  assert.equal(partner.projects.some((project) => project.house === 'lindon'), false);
  assert.equal(partner.projects[0]?.title, 'Old river work');
  const added = mustAdd(emptyPlanner(), fields({ title: 'Deck boards' }), { hideLindon: true });
  savePlanner(store, added, { hideLindon: true });
  savePlanner(store, { version: 1, projects: [...added.projects, { ...lindon, notes: 'changed', estimatedUsd: 1, ownerMark: 'changed' }] }, { hideLindon: true });
  const disk = JSON.parse(store.getItem(CAPEX_STORAGE_KEY) ?? '{}') as { projects: Array<Record<string, unknown>> };
  const kept = disk.projects.filter((project) => project.house === 'lindon');
  assert.equal(kept.length, 1);
  assert.equal(kept[0]?.notes, 'Owner note');
  assert.equal(kept[0]?.ownerMark, 'keep');
  assert.equal(kept[0]?.estimatedUsd, 2400);
  assert.equal(disk.projects.some((project) => project.title === 'Deck boards'), true);
  assert.equal(disk.projects.some((project) => project.title === 'Old river work'), false);

  const wiped = memory(JSON.stringify({ version: 1, projects: [river, lindon] }));
  savePlanner(wiped, emptyPlanner(), { hideLindon: true });
  const onlyLindon = JSON.parse(wiped.getItem(CAPEX_STORAGE_KEY) ?? '{}') as { projects: Array<Record<string, unknown>> };
  assert.equal(onlyLindon.projects.length, 1);
  assert.equal(onlyLindon.projects[0]?.house, 'lindon');
  assert.equal(onlyLindon.projects[0]?.ownerMark, 'keep');

  const owner = loadPlanner(store);
  const edited = updateProject(owner, 'lin-keep', fields({ house: 'lindon', title: 'Fenced yard refresh', notes: 'New owner note', estimatedUsd: 2400 }));
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  savePlanner(store, edited.state);
  assert.equal(loadPlanner(store).projects.find((project) => project.id === 'lin-keep')?.notes, 'New owner note');
  const removed = deleteProject(loadPlanner(store), 'lin-keep');
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  savePlanner(store, removed.state);
  assert.equal(loadPlanner(store).projects.some((project) => project.house === 'lindon'), false);
});

test('storage drops corrupt rows and does not throw when it is blocked', () => {
  const loaded = loadPlanner(memory(JSON.stringify({
    version: 1,
    projects: [
      { ...fields({ house: 'ranch', title: 'Sauna refresh' }), id: 'bad-sauna', status: 'planned', timingNote: '', targetQuarter: null, estimatedUsd: null, actualUsd: null, notes: '', templateId: null },
      { ...fields({ house: 'ranch', title: 'Septic refresh' }), id: 'bad-septic', status: 'planned', timingNote: '', targetQuarter: null, estimatedUsd: null, actualUsd: null, notes: '', templateId: null },
      { ...fields({ house: 'lindon', title: 'Hot tub refresh' }), id: 'bad-tub', status: 'planned', timingNote: '', targetQuarter: null, estimatedUsd: null, actualUsd: null, notes: '', templateId: null },
      { ...fields({ house: 'lindon', title: 'EV charger refresh' }), id: 'bad-ev', status: 'planned', timingNote: '', targetQuarter: null, estimatedUsd: null, actualUsd: null, notes: '', templateId: null },
      { ...fields({ title: 'Deck boards' }), id: 'ok', status: 'planned', timingNote: 'Spring', targetQuarter: '2026-Q5', estimatedUsd: null, actualUsd: null, notes: '', templateId: null },
      { ...fields({ title: 'Good boards' }), id: 'good', status: 'planned', timingNote: '', targetQuarter: null, estimatedUsd: 12.5, actualUsd: null, notes: '', templateId: null },
      { ...fields({ title: 'Kept boards' }), id: 'kept', status: 'planned', timingNote: '', targetQuarter: null, estimatedUsd: null, actualUsd: null, notes: '', templateId: null },
    ],
  })));
  assert.deepEqual(loaded.projects.map((project) => project.id), ['kept']);
  assert.deepEqual(loadPlanner(memory('{"version":1,"projects":[]}')).projects, []);
  assert.deepEqual(loadPlanner(memory('not json')).projects, []);
  const junk = memory('{');
  savePlanner(junk, emptyPlanner(), { hideLindon: true });
  assert.equal(junk.getItem(CAPEX_STORAGE_KEY), '{');
  const blocked: CapExStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadPlanner(blocked).projects, []);
  assert.doesNotThrow(() => savePlanner(blocked, emptyPlanner(), { hideLindon: true }));
  assert.doesNotThrow(() => savePlanner(blocked, emptyPlanner()));
});

test('csv cells escape formulas, commas, quotes, and newlines, and leave unpriced money blank', () => {
  assert.equal(escapeCsvCell('plain'), 'plain');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeCsvCell('+1'), "'+1");
  assert.equal(escapeCsvCell('-1'), "'-1");
  assert.equal(escapeCsvCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('=a,b'), `"'=a,b"`);
  const state = mustAdd(emptyPlanner(), fields({ title: '=HYPERLINK("http://example.test")', notes: 'See a, b', estimatedUsd: null, actualUsd: null }));
  const csv = exportCapExCsv(state);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/example\.test""\)"/);
  assert.match(csv, /"See a, b"/);
  assert.match(csv, /,river,.*repair_or_maintenance,/);
  const line = csv.trim().split('\n')[1] ?? '';
  const cells = line.split(',');
  assert.equal(cells.includes('0'), false);
  assert.match(csv, /Confirm with CPA/);
  assert.match(exportCapExJson(state), /"estimatedUsd": null/);
  assert.match(exportCapExJson(state), /"actualUsd": null/);
  const entered = mustAdd(emptyPlanner(), fields({ estimatedUsd: 0, actualUsd: 40 }));
  const priced = exportCapExCsv(entered);
  assert.match(priced, /,0,40,/);
});

test('the engine and the desk invent no prices, secrets, or contribution tracking', () => {
  const engine = readFileSync(new URL('./capex-planner.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/CapExReserveDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution/i.test(source), false);
    assert.equal(/\bTodd\b/.test(source), false);
    assert.equal(/\$\d/.test(source), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(source), false);
  }
  assert.equal(/\bdocument\b|\bwindow\b|\blocalStorage\b/.test(engine), false);
  assert.match(desk, /data-bot="capex-reserve-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /data-bot="capex-copy-brief"/);
  assert.match(desk, /data-bot="capex-export-csv"/);
  assert.match(desk, /data-bot="capex-export-json"/);
  assert.match(desk, /data-bot="capex-brief"/);
  assert.match(desk, /data-bot="capex-save"/);
  assert.match(desk, /data-bot=\{`capex-template-\$\{template\.id\}`\}/);
  assert.match(desk, /data-bot=\{`capex-house-\$\{id\}`\}/);
  assert.match(desk, /data-bot=\{`capex-status-\$\{status\}`\}/);
  assert.match(desk, /data-bot=\{`capex-priority-\$\{priority\}`\}/);
  assert.match(desk, /visibleCapExHouses\(hideLindon\)/);
  assert.match(desk, /<textarea/);
  assert.match(desk, /readOnly/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /Confirm with CPA/);
  assert.equal(desk.includes('AgentsHub'), false);
  assert.equal(/from ['"].*App['"]/.test(desk), false);
  for (const status of CAPEX_STATUSES) assert.equal(engine.includes(`'${status}'`), true);
});
