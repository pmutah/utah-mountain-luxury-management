import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  PLOW_SNOW_THRESHOLD_IN,
  buildMaintenanceYear,
  coveredMonths,
  evaluatePlowDispatch,
  filterTasks,
  listOverdue,
  listUpcoming,
  maintenanceCatalogAudit,
  maintenanceTemplates,
  parseCompletionLog,
  plowReady,
  publishedHouseText,
  readSnow48In,
  seasonForMonth,
  snow48FromConditions,
  taskTiming,
  tasksToCsv,
  tasksToJson,
  withCompletion,
  withoutCompletion,
  type MaintenanceHouseId,
  type ScheduledTask,
} from './seasonal-maintenance.ts';

const SECRET = [/door\s*code/i, /wi-?fi/i, /password/i, /\$\s?\d/, /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/];
const ROAD_OPEN = [
  /road is open/i,
  /canyon is open/i,
  /roads? are open/i,
  /\bopen\b[^.\n]{0,40}\broad\b/i,
  /\broad\b[^.\n]{0,40}\bopen\b/i,
];

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function blob(house: MaintenanceHouseId): string {
  return maintenanceTemplates()
    .filter((template) => template.house === house)
    .map((template) => [template.title, template.detail, template.grounds, ...template.steps].join('\n'))
    .join('\n');
}

function assertClean(text: string, label: string) {
  for (const pattern of SECRET) assert.doesNotMatch(text, pattern, `${label} matches ${pattern}`);
  for (const pattern of ROAD_OPEN) assert.doesNotMatch(text, pattern, `${label} matches ${pattern}`);
}

test('seasonForMonth maps the maintenance year and rejects a bad month', () => {
  assert.equal(seasonForMonth(12), 'winter');
  assert.equal(seasonForMonth(1), 'winter');
  assert.equal(seasonForMonth(2), 'winter');
  assert.equal(seasonForMonth(3), 'spring');
  assert.equal(seasonForMonth(5), 'spring');
  assert.equal(seasonForMonth(6), 'summer');
  assert.equal(seasonForMonth(8), 'summer');
  assert.equal(seasonForMonth(9), 'fall');
  assert.equal(seasonForMonth(11), 'fall');
  assert.equal(seasonForMonth(0), null);
  assert.equal(seasonForMonth(13), null);
});

test('every catalog task cites a phrase the house actually publishes', () => {
  const audit = maintenanceCatalogAudit();
  assert.deepEqual(audit.dropped, []);
  const templates = maintenanceTemplates();
  assert.equal(templates.length, audit.kept.length);
  for (const template of templates) {
    const text = publishedHouseText(template.house);
    assert.ok(text.includes(template.grounds), `${template.id} grounds are not published: ${template.grounds}`);
    assert.ok(template.steps.length >= 2, `${template.id} needs steps`);
    if (template.house === 'river') assert.ok(template.wing);
    else assert.equal(template.wing, null);
  }
});

test('river tasks cover sauna, spring runoff, canyon walks, and every wing across 12 months', () => {
  const templates = maintenanceTemplates().filter((template) => template.house === 'river');
  const titles = templates.map((template) => template.title).join('\n');
  assert.match(titles, /Barrel sauna inspection/);
  assert.match(titles, /Provo River bank and spring runoff check/);
  assert.match(titles, /Canyon snow and ice walkway check/);
  assert.match(titles, /EV charger inspection/);
  assert.match(titles, /Septic and water-use check/);
  assert.match(titles, /Heated game garage inspection/);
  const wings = [...new Set(templates.map((template) => template.wing))].sort();
  assert.deepEqual(wings, ['garage', 'main', 'rec', 'whole']);
  assert.deepEqual(coveredMonths('river'), MONTHS);
  const runoff = templates.find((template) => template.id === 'river-bank-runoff');
  assert.deepEqual(runoff?.months, [3, 4, 5]);
  assert.equal(runoff?.wing, 'whole');
  const sauna = templates.find((template) => template.id === 'river-sauna-inspection');
  assert.equal(sauna?.wing, 'whole');
  assert.equal(templates.find((template) => template.id === 'river-main-kitchen')?.wing, 'main');
  assert.equal(templates.find((template) => template.id === 'river-rec-kitchen')?.wing, 'rec');
  assert.equal(templates.find((template) => template.id === 'river-garage-entry')?.wing, 'garage');
  const year = buildMaintenanceYear(2026).filter((task) => task.house === 'river');
  assert.equal(new Set(year.map((task) => task.id)).size, year.length);
  assert.ok(year.every((task) => task.dueOn.endsWith('-01')));
  assert.equal(year.find((task) => task.month === 12)?.season, 'winter');
});

test('ranch tasks cover the game room, hot tub drain and refill, large-group HVAC, water, and family gear', () => {
  const text = blob('ranch');
  assert.match(text, /Game room check/);
  assert.match(text, /Hot tub drain and refill/);
  assert.match(text, /Drain and refill/);
  assert.match(text, /Large-group HVAC check/);
  assert.match(text, /Large-group water check/);
  assert.match(text, /Family gear check/);
  assert.match(text, /high chair/i);
  assert.match(text, /Pack/);
  assert.match(text, /pergola/i);
  assert.deepEqual(coveredMonths('ranch'), MONTHS);
  const gear = maintenanceTemplates().find((template) => template.id === 'ranch-family-gear');
  assert.equal(gear?.house, 'ranch');
  assert.match(gear?.grounds ?? '', /Pack/);
  assert.ok(publishedHouseText('ranch').includes(gear?.grounds ?? 'missing'));
});

test('lindon tasks cover fenced-yard winterization and spring startup', () => {
  const templates = maintenanceTemplates().filter((template) => template.house === 'lindon');
  const titles = templates.map((template) => template.title);
  assert.ok(titles.includes('Fenced yard winterization'));
  assert.ok(titles.includes('Fenced yard spring startup'));
  assert.equal(titles.includes('EV charger inspection'), false);
  assert.equal(titles.includes('Family gear check'), false);
  assert.deepEqual(coveredMonths('lindon'), MONTHS);
  assert.equal(templates.some((template) => /large-group/i.test(template.title)), false);
  assert.ok(templates.some((template) => template.title === 'Air conditioning seasonal check'));
});

test('ranch maintenance does not claim river or lindon amenities', () => {
  const text = blob('ranch');
  assert.doesNotMatch(text, /sauna/i);
  assert.doesNotMatch(text, /septic/i);
  assert.doesNotMatch(text, /charger/i);
  assert.doesNotMatch(text, /provo river/i);
  assert.doesNotMatch(text, /vivian/i);
  assert.doesNotMatch(text, /recreation wing/i);
  assert.doesNotMatch(text, /game garage/i);
  assert.doesNotMatch(text, /walkway/i);
  assert.doesNotMatch(text, /sprinkler/i);
  assert.doesNotMatch(text, /stone fireplace/i);
  assert.doesNotMatch(text, /bistro/i);
  assert.doesNotMatch(text, /aquatics/i);
});

test('lindon maintenance does not claim river or ranch amenities', () => {
  const text = blob('lindon');
  assert.doesNotMatch(text, /sauna/i);
  assert.doesNotMatch(text, /hot tub/i);
  assert.doesNotMatch(text, /game room/i);
  assert.doesNotMatch(text, /septic/i);
  assert.doesNotMatch(text, /charger/i);
  assert.doesNotMatch(text, /provo river/i);
  assert.doesNotMatch(text, /pergola/i);
  assert.doesNotMatch(text, /pack/i);
  assert.doesNotMatch(text, /high chair/i);
  assert.doesNotMatch(text, /arcade/i);
  assert.doesNotMatch(text, /casita/i);
  assert.doesNotMatch(text, /sprinkler/i);
  assert.doesNotMatch(text, /walkway/i);
  assert.doesNotMatch(text, /canyon/i);
});

test('river maintenance does not claim ranch-only or lindon-only amenities', () => {
  const text = blob('river');
  assert.doesNotMatch(text, /pergola/i);
  assert.doesNotMatch(text, /game room/i);
  assert.doesNotMatch(text, /pack/i);
  assert.doesNotMatch(text, /high chair/i);
  assert.doesNotMatch(text, /casita/i);
  assert.doesNotMatch(text, /barbecue/i);
  assert.doesNotMatch(text, /bistro/i);
  assert.doesNotMatch(text, /stone fireplace/i);
  assert.doesNotMatch(text, /aquatics/i);
  assert.doesNotMatch(text, /sprinkler/i);
  assert.doesNotMatch(text, /stand-up arcade/i);
  const ev = maintenanceTemplates().filter((template) => /EV charger/i.test(template.title));
  assert.deepEqual(
    ev.map((template) => template.house),
    ['river'],
  );
  const septic = maintenanceTemplates().filter((template) => /septic/i.test(template.title));
  assert.deepEqual(
    septic.map((template) => template.house),
    ['river'],
  );
  const hvac = maintenanceTemplates().filter((template) => template.title === 'Large-group HVAC check');
  assert.deepEqual(
    hvac.map((template) => template.house).sort(),
    ['ranch', 'river'],
  );
});

test('hideLindon removes Lindon from the schedule, filters, plow list, and export', () => {
  assert.equal(
    maintenanceTemplates({ hideLindon: true }).some((template) => template.house === 'lindon'),
    false,
  );
  assert.deepEqual(coveredMonths('lindon', { hideLindon: true }), []);
  const hiddenYear = buildMaintenanceYear(2026, { hideLindon: true });
  assert.equal(
    hiddenYear.some((task) => task.house === 'lindon'),
    false,
  );
  assert.doesNotMatch(tasksToJson(hiddenYear, {}, '2026-06-01'), /Lindon/);
  assert.doesNotMatch(tasksToCsv(hiddenYear, {}, '2026-06-01'), /lindon/i);
  const all = buildMaintenanceYear(2026);
  assert.ok(all.some((task) => task.house === 'lindon'));
  assert.equal(filterTasks(all, { hideLindon: true, house: 'lindon' }).length, 0);
  const dispatch = evaluatePlowDispatch({ snow48In: 4 }, { hideLindon: true });
  assert.equal(
    dispatch.checklist.some((item) => item.house === 'lindon'),
    false,
  );
  assert.doesNotMatch(JSON.stringify(dispatch), /Lindon/);
  const shown = evaluatePlowDispatch({ snow48In: 4 });
  assert.equal(
    shown.checklist.some((item) => item.house === 'lindon'),
    true,
  );
});

test('the plow trigger is 2 inches and a missing reading stays unread', () => {
  assert.equal(PLOW_SNOW_THRESHOLD_IN, 2);
  assert.equal(plowReady(2), true);
  assert.equal(plowReady(2.5), true);
  assert.equal(plowReady(1.99), false);
  assert.equal(plowReady(0), false);
  assert.equal(plowReady(-1), false);
  assert.equal(plowReady(null), false);
  assert.equal(plowReady(undefined), false);
  assert.equal(plowReady(Number.NaN), false);
  assert.equal(plowReady(Number.POSITIVE_INFINITY), false);
  const ready = evaluatePlowDispatch(2);
  assert.equal(ready.ready, true);
  assert.equal(ready.checklistMode, 'dispatch');
  assert.equal(ready.snow48In, 2);
  const under = evaluatePlowDispatch(1.99);
  assert.equal(under.ready, false);
  assert.equal(under.checklistMode, 'standby');
  assert.match(under.reason, /1\.99/);
  const missing = evaluatePlowDispatch(null);
  assert.equal(missing.ready, false);
  assert.equal(missing.snow48In, null);
  assert.match(missing.reason, /No live 48-hour snowfall reading/);
  assert.doesNotMatch(missing.reason, /\b0 in\b/);
});

test('snow48In wins over the public snow48 alias, and the conditions payload parses', () => {
  assert.equal(readSnow48In({ snow48: 2 }), 2);
  assert.equal(readSnow48In({ snow48In: 1, snow48: 9 }), 1);
  assert.equal(readSnow48In({ snow48In: null, snow48: 4 }), 4);
  assert.equal(readSnow48In({ snow48In: 0 }), 0);
  assert.equal(plowReady({ snow48: 2 }), true);
  assert.equal(plowReady({ snow48In: 1, snow48: 9 }), false);
  assert.equal(snow48FromConditions({ sundance: { snow48: 3, days: [] } }), 3);
  assert.equal(snow48FromConditions({ sundance: { snow48In: 2 } }), 2);
  assert.equal(snow48FromConditions({ sundance: { snow48: null } }), null);
  assert.equal(snow48FromConditions({ sundance: null }), null);
  assert.equal(snow48FromConditions({}), null);
  assert.equal(snow48FromConditions(null), null);
});

test('snowfall dispatch never reports a canyon road status', () => {
  for (const input of [null, 0, 1.99, 2, 8, { snow48: 5 }] as const) {
    const dispatch = evaluatePlowDispatch(input);
    assert.equal(dispatch.includesCanyonRoadStatus, false);
    assertClean(JSON.stringify(dispatch), `dispatch ${JSON.stringify(input)}`);
  }
  const tasks = buildMaintenanceYear(2026);
  assertClean(tasksToJson(tasks, {}, '2026-06-01'), 'year json');
  assertClean(blob('river') + blob('ranch') + blob('lindon'), 'task copy');
});

test('task timing marks overdue, due, upcoming, and completed without dropping a finished overdue item', () => {
  const year = buildMaintenanceYear(2026);
  const march = year.find((task) => task.id === 'river-bank-runoff:2026-03');
  assert.ok(march);
  assert.equal(taskTiming(march.dueOn, '2026-06-01', null), 'overdue');
  assert.equal(taskTiming(march.dueOn, '2026-03-20', null), 'due');
  assert.equal(taskTiming(march.dueOn, '2026-01-15', null), 'upcoming');
  const stamped = withCompletion({}, march.id, '2026-03-02T15:00:00.000Z');
  assert.equal(taskTiming(march.dueOn, '2026-06-01', stamped[march.id]), 'completed');
  assert.equal(listOverdue([march], '2026-06-01', stamped).length, 0);
  assert.equal(listUpcoming([march], '2026-01-15', {}).length, 1);
  assert.equal(listOverdue([march], '2026-06-01', {}).length, 1);
  const cleared = withoutCompletion(stamped, march.id);
  assert.equal(listOverdue([march], '2026-06-01', cleared).length, 1);
  assert.deepEqual(withCompletion({}, march.id, 'yesterday'), {});
});

test('completion storage keeps real timestamps and drops junk', () => {
  const raw = JSON.stringify({
    completed: {
      'river-sauna-inspection:2026-01': '2026-01-04T18:30:00.000Z',
      bad: 'yesterday',
      short: '2026-01-04',
    },
  });
  const log = parseCompletionLog(raw);
  assert.deepEqual(log, { 'river-sauna-inspection:2026-01': '2026-01-04T18:30:00.000Z' });
  assert.deepEqual(parseCompletionLog('not json'), {});
  assert.deepEqual(parseCompletionLog('[]'), {});
  assert.deepEqual(parseCompletionLog(null), {});
  const flat = parseCompletionLog(JSON.stringify({ 'ranch-game-room:2026-03': '2026-03-01T00:00:00Z' }));
  assert.equal(flat['ranch-game-room:2026-03'], '2026-03-01T00:00:00Z');
});

test('csv and json export the filtered view and quote commas', () => {
  const tasks = filterTasks(buildMaintenanceYear(2026), { house: 'ranch', season: 'spring' });
  assert.ok(tasks.length > 0);
  assert.ok(tasks.every((task) => task.house === 'ranch' && task.season === 'spring'));
  const csv = tasksToCsv(tasks, {}, '2026-04-15');
  assert.match(csv, /^house,house_label,wing,season,due_on,title,detail,status,completed_at,grounds/);
  assert.match(csv, /Hot tub drain and refill/);
  assert.match(csv, /"Check the four full baths, the kitchen, and the casita kitchenette ahead of a full house\."/);
  const poisoned: ScheduledTask = { ...tasks[0]!, title: '=cmd' };
  assert.match(tasksToCsv([poisoned], {}, '2026-04-15'), /'=cmd/);
  const json = JSON.parse(tasksToJson(tasks, { [tasks[0]!.id]: '2026-04-02T12:00:00.000Z' }, '2026-04-15')) as {
    includesCanyonRoadStatus: boolean;
    tasks: Array<{ status: string; completedAt: string | null }>;
  };
  assert.equal(json.includesCanyonRoadStatus, false);
  assert.equal(json.tasks[0]?.status, 'completed');
});

test('wing and season filters stay on the river wings and the selected season', () => {
  const all = buildMaintenanceYear(2026);
  const garage = filterTasks(all, { wing: 'garage' });
  assert.ok(garage.length > 0);
  assert.ok(garage.every((task) => task.house === 'river' && task.wing === 'garage'));
  const winter = filterTasks(all, { season: 'winter' });
  assert.ok(winter.every((task) => task.season === 'winter'));
  assert.ok(winter.some((task) => task.month === 12));
  assert.ok(winter.some((task) => task.month === 1));
  assert.equal(
    winter.some((task) => task.month === 7),
    false,
  );
});

test('scheduler source and the desk contain no codes, passwords, phone numbers, or prices', () => {
  const lib = readFileSync(new URL('./seasonal-maintenance.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/SeasonalMaintenanceDesk.tsx', import.meta.url), 'utf8');
  assertClean(lib, 'lib');
  assertClean(ui, 'desk');
  assert.match(ui, /data-bot="seasonal-maintenance-desk"/);
  assert.match(ui, /hideLindon/);
  assert.match(ui, /uml-seasonal-maintenance-v1|COMPLETION_STORAGE_KEY/);
  assert.match(ui, /localStorage/);
  assert.match(ui, /tasksToCsv/);
  assert.match(ui, /tasksToJson/);
  assert.match(ui, /evaluatePlowDispatch/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /data-bot="seasonal-plow-checklist"/);
  assert.match(ui, /data-bot="seasonal-snow-input"/);
  assert.match(ui, /data-bot="seasonal-export-csv"/);
  assert.match(ui, /data-bot="seasonal-export-json"/);
  assert.match(ui, /data-bot="seasonal-filter-house"/);
  assert.match(ui, /data-bot="seasonal-filter-wing"/);
  assert.match(ui, /data-bot="seasonal-filter-season"/);
  assert.match(ui, /winter/);
  assert.match(ui, /spring/);
  assert.match(ui, /summer/);
  assert.match(ui, /fall/);
});
