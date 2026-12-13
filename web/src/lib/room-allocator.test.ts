import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { houseFacts, houseProfile } from './house-catalog.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  assessRoomPlan,
  assignmentCeiling,
  blankRoomPlan,
  chartSafetyIssues,
  decodeRoomPlanHash,
  encodeRoomPlanHash,
  familyRoomChart,
  mainFloorBrief,
  publishedSleepCap,
  roomSlots,
  setRoomScope,
  withAssignment,
  type RoomPlan,
  type RoomScope,
} from './room-allocator.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const SCOPES = ['river', 'ranch', 'lindon', 'together'] as const satisfies readonly RoomScope[];
const SOURCE = readFileSync(new URL('./room-allocator.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/RoomAssignmentPlanner.tsx', import.meta.url), 'utf8');

function sleepingNames(house: Exclude<HouseId, 'river'>): string[] {
  return houseProfile(house)
    .rooms.filter((room) => !/^baths?$/i.test(room.name) && !/whole house/i.test(room.name))
    .map((room) => room.name);
}

function roomLines(chart: string): string[] {
  return chart.split('\n').filter((line) => line.startsWith('- '));
}

test('sleep caps are derived from SLEEPS, SLEEPS_TOGETHER, and RIVER_UNIT_DETAIL', () => {
  assert.match(SOURCE, /SLEEPS_TOGETHER/);
  assert.match(SOURCE, /RIVER_UNIT_DETAIL/);
  assert.match(SOURCE, /from '\.\/house-stay'/);
  assert.match(SOURCE, /from '\.\/house-catalog'/);
  assert.match(SOURCE, /from '\.\/river-units'/);
  assert.match(SOURCE, /houseProfile/);
  assert.doesNotMatch(SOURCE, /\b(12|20|22|42)\b/);
  assert.doesNotMatch(SOURCE, /sleeps\s*[:=]\s*\d+/i);
  assert.doesNotMatch(SOURCE, /\$\d/);
  assert.doesNotMatch(SOURCE, /airbnbListingId/);

  assert.equal(publishedSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(publishedSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(publishedSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);

  const wings = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  assert.equal(wings, SLEEPS.river);
  assert.equal(publishedSleepCap('river'), SLEEPS.river);
  assert.equal(publishedSleepCap('river'), wings);
  assert.equal(assignmentCeiling('river'), publishedSleepCap('river') + roomSlots('river').length);
  assert.ok(assignmentCeiling('ranch') > publishedSleepCap('ranch'));
});

test('river bedrooms stay inside the published wings', () => {
  const slots = roomSlots('river');
  const bedrooms = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0);
  assert.equal(slots.length, bedrooms);
  assert.equal(
    slots.reduce((sum, slot) => sum + slot.capacity, 0),
    SLEEPS.river,
  );
  assert.deepEqual(
    [...new Set(slots.map((slot) => slot.wingId))].sort(),
    [...RIVER_UNIT_DETAIL.map((unit) => unit.id)].sort(),
  );
  assert.ok(slots.every((slot) => slot.mainFloor === false));
  assert.equal(new Set(slots.map((slot) => slot.id)).size, slots.length);

  for (const unit of RIVER_UNIT_DETAIL) {
    const wing = slots.filter((slot) => slot.wingId === unit.id);
    assert.equal(wing.length, unit.bedrooms, unit.id);
    assert.equal(
      wing.reduce((sum, slot) => sum + slot.capacity, 0),
      unit.sleeps,
      unit.id,
    );
    assert.ok(wing.every((slot) => slot.wing === unit.name && slot.house === 'river'));
    const base = Math.min(...wing.map((slot) => slot.capacity));
    assert.ok(wing.slice(0, -1).every((slot) => slot.capacity === base));
    assert.equal(wing[wing.length - 1]?.capacity, unit.sleeps - base * (wing.length - 1));
    assert.ok(wing.every((slot) => slot.capacity >= 1 && slot.capacity <= unit.sleeps));
  }

  const garage = slots.filter((slot) => slot.wingId === 'garage-suite');
  const main = slots.filter((slot) => slot.wingId === 'main-lodge');
  const rec = slots.filter((slot) => slot.wingId === 'recreation-wing');
  assert.ok(garage.every((slot) => /garage/i.test(slot.where) && !/Main Lodge|Recreation Wing/.test(slot.name)));
  assert.ok(main.every((slot) => /main house/i.test(slot.where) && !/Garage Suite|Recreation Wing/.test(slot.name)));
  assert.ok(rec.every((slot) => /recreation wing/i.test(slot.where) && !/Main Lodge|Garage Suite/.test(slot.name)));

  const chart = familyRoomChart(blankRoomPlan('river', 'Canyon cousins'));
  for (const unit of RIVER_UNIT_DETAIL) assert.ok(chart.includes(unit.name), unit.name);
  assert.match(mainFloorBrief('river'), /does not publish a main-floor bedroom/i);
  assert.match(mainFloorBrief('river'), /main floor/i);
  assert.match(chart, /Wings stay separate/);
  assert.doesNotMatch(chart, /Lindon/);
  assert.equal(roomLines(chart).length, slots.length);
});

test('ranch slots follow the catalog, including the casita and the main bedroom', () => {
  const slots = roomSlots('ranch');
  const names = sleepingNames('ranch');
  assert.deepEqual(
    slots.map((slot) => slot.name),
    names,
  );
  assert.equal(slots.length, Number(houseFacts('ranch').find((fact) => fact.label === 'Bedrooms')?.value));
  assert.equal(
    slots.reduce((sum, slot) => sum + slot.capacity, 0),
    SLEEPS.ranch,
  );
  const casita = slots.find((slot) => slot.casita);
  const master = slots.find((slot) => slot.mainFloor && /master/i.test(slot.name));
  assert.ok(casita);
  assert.match(casita.where, /detached/i);
  assert.equal(casita.mainFloor, false);
  assert.ok(master);
  assert.match(master.where, /main level/i);
  assert.ok(slots.some((slot) => slot.bunks));
  assert.ok(slots.every((slot) => !/^baths?$/i.test(slot.name)));
  assert.match(mainFloorBrief('ranch'), /Master bedroom/);
  assert.match(mainFloorBrief('ranch'), /casita/i);

  const chart = familyRoomChart(blankRoomPlan('ranch'));
  assert.match(chart, /Casita/);
  assert.match(chart, /Master bedroom/);
  assert.match(chart, /Main floor/);
  assert.doesNotMatch(chart, /Main Lodge|Garage Suite|Recreation Wing/);
});

test('lindon slots follow the catalog and mark main-floor rooms', () => {
  const slots = roomSlots('lindon');
  assert.deepEqual(
    slots.map((slot) => slot.name),
    sleepingNames('lindon'),
  );
  assert.equal(
    slots.reduce((sum, slot) => sum + slot.capacity, 0),
    SLEEPS.lindon,
  );
  const main = slots.filter((slot) => slot.mainFloor);
  assert.ok(main.length >= 3);
  assert.ok(main.some((slot) => /living room/i.test(slot.name)));
  assert.ok(main.every((slot) => /main level|main floor/i.test(slot.where)));
  const suite = slots.find((slot) => /downstairs suite/i.test(slot.name));
  assert.ok(suite);
  assert.equal(suite.mainFloor, false);
  assert.match(suite.where, /lower/i);
  assert.match(mainFloorBrief('lindon'), /Bedroom 1/);
  assert.match(mainFloorBrief('lindon'), /Living room/);

  const chart = familyRoomChart(blankRoomPlan('lindon'));
  assert.match(chart, /Main floor/);
  assert.match(chart, /Bedroom 1/);
  assert.doesNotMatch(chart, /Main Lodge|Garage Suite|Recreation Wing/);
  assert.equal(roomLines(chart).length, slots.length);
});

test('together is River plus Ranch and leaves Lindon out', () => {
  const slots = roomSlots('together');
  assert.equal(slots.length, roomSlots('river').length + roomSlots('ranch').length);
  assert.ok(slots.every((slot) => slot.house !== 'lindon'));
  assert.equal(
    slots.reduce((sum, slot) => sum + slot.capacity, 0),
    SLEEPS_TOGETHER,
  );
  assert.equal(publishedSleepCap('together'), SLEEPS_TOGETHER);
  const chart = familyRoomChart(blankRoomPlan('together', 'Both houses'));
  assert.match(chart, new RegExp(`Published sleep cap: ${SLEEPS_TOGETHER}`));
  assert.match(chart, new RegExp(`${SLEEPS.lindon}`));
  assert.match(chart, /not in this chart/);
  assert.match(chart, /River Main Lodge/);
  assert.match(chart, /Casita/);
  for (const house of HOUSES) {
    if (house === 'lindon') continue;
    assert.ok(chart.includes(house === 'river' ? 'The River House' : 'The Ranch House'));
  }
});

test('an over-cap assignment warns and does not add a bed', () => {
  for (const scope of SCOPES) {
    const before = roomSlots(scope).map((slot) => slot.id);
    const slot = roomSlots(scope)[0];
    assert.ok(slot);
    const cap = publishedSleepCap(scope);
    const plan = withAssignment(blankRoomPlan(scope, 'Overflow'), slot.id, {
      label: 'Everyone',
      count: cap + 1,
      priority: 'open',
    });
    const report = assessRoomPlan(plan);
    assert.equal(report.over, true, scope);
    assert.equal(report.headcount, cap + 1, scope);
    assert.equal(report.overBy, 1, scope);
    assert.match(report.warning ?? '', /No extra bed is added/);
    assert.ok(report.roomNotes.some((note) => note.id === slot.id && note.tone === 'warn' && /does not add a bed/.test(note.message)));
    assert.deepEqual(
      roomSlots(scope).map((item) => item.id),
      before,
      scope,
    );
    const chart = familyRoomChart(plan);
    assert.equal(roomLines(chart).length, before.length, scope);
    assert.match(chart, /No extra bed is added/);
    assert.deepEqual(chartSafetyIssues(chart), []);
  }

  const ranch = roomSlots('ranch');
  const first = ranch[0];
  assert.ok(first);
  const ceiling = assignmentCeiling('ranch');
  const clamped = withAssignment(blankRoomPlan('ranch'), first.id, {
    label: 'Crowd',
    count: ceiling + 50,
    priority: 'open',
  });
  assert.equal(clamped.assignments[first.id]?.count, ceiling);
  assert.equal(assessRoomPlan(clamped).over, true);
  assert.equal(roomSlots('ranch').length, ranch.length);
});

test('grandparents on a stair room are flagged and a main-floor room is not', () => {
  const ranch = roomSlots('ranch');
  const master = ranch.find((slot) => slot.mainFloor && /master/i.test(slot.name));
  const upstairs = ranch.find((slot) => /upper/i.test(slot.where) && !slot.bunks && !slot.mainFloor);
  const casita = ranch.find((slot) => slot.casita);
  assert.ok(master && upstairs && casita);

  let plan = blankRoomPlan('ranch', 'Nana');
  plan = withAssignment(plan, master.id, { label: 'Nana', count: master.capacity, priority: 'grandparents' });
  plan = withAssignment(plan, upstairs.id, { label: 'Papa', count: upstairs.capacity, priority: 'grandparents' });
  plan = withAssignment(plan, casita.id, { label: 'Aunt', count: casita.capacity, priority: 'grandparents' });
  const report = assessRoomPlan(plan);
  assert.equal(report.over, false);
  assert.equal(
    report.roomNotes.some((note) => note.id === master.id),
    false,
  );
  const upperNote = report.roomNotes.find((note) => note.id === upstairs.id);
  const casitaNote = report.roomNotes.find((note) => note.id === casita.id);
  assert.equal(upperNote?.tone, 'warn');
  assert.match(upperNote?.message ?? '', /minimal stairs/i);
  assert.match(upperNote?.message ?? '', /main-floor/i);
  assert.match(casitaNote?.message ?? '', /detached casita/i);
  assert.match(casitaNote?.message ?? '', /not as a main-floor bedroom/i);

  const river = roomSlots('river')[0];
  assert.ok(river);
  const riverPlan = withAssignment(blankRoomPlan('river'), river.id, {
    label: 'Nana',
    count: 1,
    priority: 'grandparents',
  });
  const riverNote = assessRoomPlan(riverPlan).roomNotes.find((note) => note.id === river.id);
  assert.match(riverNote?.message ?? '', /does not publish a main-floor bedroom/i);
});

test('a bunk room keeps its published bunk note for kids and cousins', () => {
  const bunk = roomSlots('ranch').find((slot) => slot.bunks);
  assert.ok(bunk);
  const plan = withAssignment(blankRoomPlan('ranch', 'Cousins'), bunk.id, {
    label: 'Cousins',
    count: bunk.capacity,
    priority: 'kids',
  });
  const report = assessRoomPlan(plan);
  assert.equal(report.over, false);
  assert.ok(report.roomNotes.some((note) => note.id === bunk.id && note.tone === 'note' && /bunks/i.test(note.message)));
  assert.equal(roomSlots('ranch').filter((slot) => slot.bunks).length, 2);
  const chart = familyRoomChart(plan);
  assert.match(chart, /Kids \/ cousins/);
  assert.match(chart, /bunk/i);
  assert.equal(roomLines(chart).length, roomSlots('ranch').length);
});

test('the hash round-trips labels, priorities, and an over-cap count', () => {
  const river = roomSlots('together').find((slot) => slot.wingId === 'main-lodge');
  const casita = roomSlots('together').find((slot) => slot.casita);
  assert.ok(river && casita);
  let plan = blankRoomPlan('together', 'Pierce.clan');
  plan = withAssignment(plan, river.id, { label: 'St. James', count: 2, priority: 'couples' });
  plan = withAssignment(plan, casita.id, { label: 'Nana & Papa', count: 2, priority: 'grandparents' });
  const decoded = decodeRoomPlanHash(`#${encodeRoomPlanHash(plan)}`);
  assert.deepEqual(decoded, plan);

  const slot = roomSlots('ranch')[0];
  assert.ok(slot);
  const cap = publishedSleepCap('ranch');
  const over = withAssignment(blankRoomPlan('ranch', 'Overflow'), slot.id, {
    label: 'Everyone',
    count: cap + 1,
    priority: 'kids',
  });
  const again = decodeRoomPlanHash(encodeRoomPlanHash(over));
  assert.equal(again?.assignments[slot.id]?.count, cap + 1);
  assert.equal(again?.assignments[slot.id]?.priority, 'kids');
  assert.equal(assessRoomPlan(again ?? over).over, true);
  assert.equal(roomSlots('ranch').length, roomSlots('ranch').length);
});

test('corrupt hashes do not throw or invent rooms', () => {
  assert.equal(decodeRoomPlanHash(null), null);
  assert.equal(decodeRoomPlanHash(undefined), null);
  assert.equal(decodeRoomPlanHash(''), null);
  assert.equal(decodeRoomPlanHash('#'), null);
  assert.equal(decodeRoomPlanHash('ra1'), null);
  assert.equal(decodeRoomPlanHash('ra1.cabin..'), null);
  assert.equal(decodeRoomPlanHash('ra9.river...'), null);
  assert.equal(decodeRoomPlanHash('#ra1.together.'), null);

  const fragment = '#ra1.river.%E0%A4%A.%%%~nope~x~;ghost-room~g~2~Nope;main-lodge-1~g~2~Ok;%E0%A4%A';
  assert.doesNotThrow(() => decodeRoomPlanHash(fragment));
  const messy = decodeRoomPlanHash(fragment);
  assert.ok(messy);
  assert.equal(messy.scope, 'river');
  assert.equal(messy.reunion, '');
  assert.equal(messy.assignments['ghost-room'], undefined);
  assert.equal(messy.assignments['%%%'], undefined);
  assert.equal(messy.assignments['main-lodge-1']?.label, 'Ok');
  assert.equal(messy.assignments['main-lodge-1']?.priority, 'grandparents');
  assert.equal(messy.assignments['main-lodge-1']?.count, 2);
  assert.ok(Object.keys(messy.assignments).every((id) => roomSlots('river').some((slot) => slot.id === id)));
  assert.equal(roomSlots('river').length, RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0));

  const known = roomSlots('river')[0];
  assert.ok(known);
  const brokenLabel = decodeRoomPlanHash(`ra1.river.Family.${known.id}~c~1~%E0%A4%A`);
  assert.equal(brokenLabel?.assignments[known.id]?.label, '');
  assert.equal(brokenLabel?.assignments[known.id]?.count, 1);
  assert.equal(brokenLabel?.assignments[known.id]?.priority, 'couples');
});

test('the family room chart has no prices, secrets, phones, or booking claims', () => {
  for (const scope of SCOPES) {
    const chart = familyRoomChart(blankRoomPlan(scope, 'Reunion'));
    assert.deepEqual(chartSafetyIssues(chart), [], chart);
    assert.match(chart, /Family Room Chart/);
    assert.match(chart, new RegExp(`Published sleep cap: ${publishedSleepCap(scope)}`));
    assert.match(chart, /does not hold a date or confirm a stay/);
    assert.doesNotMatch(chart, /\$/);
    assert.doesNotMatch(chart, /book now|instantly book/i);
    assert.doesNotMatch(chart, /door\s*code|wi-?fi|password/i);
    assert.doesNotMatch(chart, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
  }

  const slot = roomSlots('lindon')[0];
  assert.ok(slot);
  const poisoned: RoomPlan = {
    scope: 'lindon',
    reunion: 'Door code 9999 wifi password $250 book now',
    assignments: {
      [slot.id]: {
        label: 'Call 801-555-1212 and instantly book at 15%',
        count: 1,
        priority: 'couples',
      },
      'invented-loft': { label: 'Extra bed', count: 4, priority: 'open' },
    },
  };
  const chart = familyRoomChart(poisoned);
  assert.deepEqual(chartSafetyIssues(chart), []);
  assert.doesNotMatch(chart, /\$|801|wi-?fi|door\s*code|password|book now|instantly book|%/i);
  assert.doesNotMatch(chart, /invented-loft|Extra bed/);
  assert.equal(roomLines(chart).length, roomSlots('lindon').length);
  assert.match(chart, new RegExp(`Published sleep cap: ${SLEEPS.lindon}`));
});

test('scope changes keep only rooms that exist in the next house', () => {
  const lindon = roomSlots('lindon')[0];
  const river = roomSlots('river')[0];
  assert.ok(lindon && river);
  let plan = withAssignment(blankRoomPlan('lindon', 'Move'), lindon.id, {
    label: 'A',
    count: 1,
    priority: 'open',
  });
  plan = setRoomScope(plan, 'river');
  assert.equal(plan.scope, 'river');
  assert.deepEqual(plan.assignments, {});

  plan = withAssignment(blankRoomPlan('together', 'Clan'), river.id, {
    label: 'A',
    count: 2,
    priority: 'couples',
  });
  plan = setRoomScope(plan, 'river');
  assert.equal(plan.assignments[river.id]?.label, 'A');
  plan = setRoomScope(plan, 'ranch');
  assert.equal(plan.assignments[river.id], undefined);
  assert.equal(plan.scope, 'ranch');
});

test('the studio is wired to the planner, the theme tokens, and no server write', () => {
  assert.match(UI, /data-bot="room-assignment-planner"/);
  assert.match(UI, /--uml-/);
  assert.match(UI, /data-theme="snow"/);
  assert.match(UI, /Alpine Pine/);
  assert.match(UI, /Fresh Snow/);
  assert.match(UI, /encodeRoomPlanHash/);
  assert.match(UI, /decodeRoomPlanHash/);
  assert.match(UI, /familyRoomChart/);
  assert.match(UI, /assessRoomPlan/);
  assert.match(UI, /room-chart-copy/);
  assert.match(UI, /room-share-copy/);
  assert.match(UI, /room-capacity-gauge/);
  assert.doesNotMatch(UI, /\b(12|20|22|42)\b/);
  assert.doesNotMatch(UI, /\$\d/);
  assert.doesNotMatch(UI, /fetch\(|localStorage|XMLHttpRequest/);
  assert.doesNotMatch(UI, /book now|instantly book/i);
  assert.doesNotMatch(UI, /door\s*code|wi-?fi|password/i);
  assert.doesNotMatch(SOURCE, /fetch\(|localStorage|XMLHttpRequest/);
});
