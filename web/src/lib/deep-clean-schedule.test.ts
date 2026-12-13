import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DeepCleanScheduleDesk } from '../components/DeepCleanScheduleDesk.tsx';
import {
  DEEP_CLEAN_STORAGE_KEY,
  HOUSE_LABEL,
  applyDeepCleanPack,
  buildDeepCleanCrewBrief,
  deepCleanDeskLead,
  deepCleanStarterTasks,
  deepCleanTiming,
  emptyDeepCleanSchedule,
  escapeDeepCleanCsvCell,
  exportDeepCleanCsv,
  exportDeepCleanJson,
  listDeepCleanTasks,
  loadDeepCleanSchedule,
  markDeepCleanedToday,
  removeDeepCleanTask,
  resolveDeepCleanToday,
  saveDeepCleanSchedule,
  saveDeepCleanTask,
  scrubDeepCleanText,
  summarizeDeepClean,
  type DeepCleanStore,
  type DeepCleanWriteResult,
} from './deep-clean-schedule.ts';

const TODAY = '2026-12-12';

function shift(iso: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error('iso');
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return date.toISOString().slice(0, 10);
}

function must<T extends DeepCleanWriteResult>(result: T): Extract<T, { ok: true }> {
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  return result as Extract<T, { ok: true }>;
}

function labels(tasks: readonly { label: string }[]): string {
  return tasks.map((task) => task.label).join('\n');
}

function memoryStore(initial?: string): DeepCleanStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(DEEP_CLEAN_STORAGE_KEY, initial);
  return {
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    raw() {
      return data.has(DEEP_CLEAN_STORAGE_KEY) ? (data.get(DEEP_CLEAN_STORAGE_KEY) ?? null) : null;
    },
  };
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i] ?? '';
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ',') {
      row.push(cell);
      cell = '';
      continue;
    }
    if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    if (char !== '\r') cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.length > 1 || item[0] !== '');
}

test('the schedule starts empty', () => {
  assert.deepEqual(emptyDeepCleanSchedule(), []);
  const summary = summarizeDeepClean([], { todayIso: TODAY });
  assert.equal(summary.total, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.unrecorded, 0);
  assert.equal(summary.fresh, 0);
  assert.equal(summary.budgetUsd, 0);
  assert.equal(summary.priced, 0);
  assert.equal(summary.unpriced, 0);
  assert.deepEqual(summary.houses.map((house) => house.house), ['river', 'ranch', 'lindon']);
  assert.equal(summary.houses.every((house) => house.total === 0), true);
  assert.deepEqual(loadDeepCleanSchedule(memoryStore()), []);
});

test('starter packs follow the published houses and stay blank', () => {
  const river = deepCleanStarterTasks('river');
  const ranch = deepCleanStarterTasks('ranch');
  const lindon = deepCleanStarterTasks('lindon');
  const riverText = labels(river);
  const ranchText = labels(ranch);
  const lindonText = labels(lindon);
  assert.equal(river.length, 6);
  assert.equal(ranch.length, 6);
  assert.equal(lindon.length, 5);
  assert.match(riverText, /High canyon glass/);
  assert.match(riverText, /interior\/exterior window/);
  assert.match(riverText, /Main Lodge/);
  assert.match(riverText, /Recreation Wing/);
  assert.match(riverText, /oven/);
  assert.match(riverText, /coil/);
  assert.match(riverText, /hot-water extraction/);
  assert.match(riverText, /heated game garage/i);
  assert.match(riverText, /gear-rack/);
  assert.match(riverText, /barrel sauna/i);
  assert.match(riverText, /cedar/i);
  assert.match(riverText, /hot tub/i);
  assert.match(riverText, /line purge/i);
  assert.match(riverText, /cover condition/i);
  assert.doesNotMatch(riverText, /fenced yard|pool table|pool-table|arcade/i);
  assert.match(ranchText, /Exterior windows and screens/);
  assert.match(ranchText, /brick fireplace/i);
  assert.match(ranchText, /detached casita/i);
  assert.match(ranchText, /pool-table/);
  assert.match(ranchText, /arcade/);
  assert.match(ranchText, /theater seating/);
  assert.match(ranchText, /pergola/i);
  assert.match(ranchText, /hot tub/i);
  assert.match(ranchText, /Patio and porch wash/);
  assert.doesNotMatch(ranchText, /\bsauna\b|septic|ev charger|river ?front/i);
  assert.match(lindonText, /Exterior windows and screens/);
  assert.match(lindonText, /stone fireplace/i);
  assert.match(lindonText, /carpet and rug/i);
  assert.match(lindonText, /coffee station/i);
  assert.match(lindonText, /covered front porch/i);
  assert.match(lindonText, /barbecue grill/i);
  assert.match(lindonText, /baseboards/i);
  assert.match(lindonText, /vents/i);
  assert.match(lindonText, /blinds/i);
  assert.doesNotMatch(lindonText, /\bhot tub\b|\bsauna\b|septic|ev charger|game room/i);
  for (const task of [...river, ...ranch, ...lindon]) {
    assert.equal(task.lastCompletedIso, '');
    assert.equal(task.estimatedUsd, null);
    assert.equal(task.roomNote, '');
    assert.equal(task.crewNote, '');
    assert.equal(task.cadenceDays === 90 || task.cadenceDays === 180, true);
  }
  assert.equal(river.find((task) => /barrel sauna/i.test(task.label))?.cadenceDays, 90);
  assert.equal(river.find((task) => /high canyon glass/i.test(task.label))?.cadenceDays, 180);
  assert.equal(ranch.find((task) => /pergola/i.test(task.label))?.cadenceDays, 90);
  assert.equal(ranch.find((task) => /patio and porch/i.test(task.label))?.cadenceDays, 180);
  assert.equal(lindon.find((task) => /barbecue grill/i.test(task.label))?.cadenceDays, 90);
  assert.equal(lindon.find((task) => /baseboards/i.test(task.label))?.cadenceDays, 180);
  assert.equal(deepCleanStarterTasks('lindon', { hideLindon: true }).length, 0);
});

test('packs are idempotent and a partner cannot load Lindon', () => {
  const first = must(applyDeepCleanPack([], 'river', { todayIso: TODAY }));
  assert.equal(first.added, 6);
  assert.equal(first.state.length, 6);
  const marked = must(markDeepCleanedToday(first.state, 'river:barrel-sauna', TODAY));
  const priced = must(
    saveDeepCleanTask(marked.state, {
      id: 'river:barrel-sauna',
      house: 'river',
      category: 'spa_sauna_purge',
      label: 'Barrel sauna cedar scrub and bench refresh',
      cadenceDays: 90,
      lastCompletedIso: TODAY,
      estimatedUsd: 80,
      roomNote: 'Cedar oil only',
    }),
  );
  const again = must(applyDeepCleanPack(priced.state, 'river'));
  assert.equal(again.added, 0);
  assert.equal(again.state.length, 6);
  const kept = again.state.find((task) => task.id === 'river:barrel-sauna');
  assert.equal(kept?.lastCompletedIso, TODAY);
  assert.equal(kept?.estimatedUsd, 80);
  assert.equal(kept?.roomNote, 'Cedar oil only');
  const removed = must(removeDeepCleanTask(again.state, 'river:hot-tub'));
  const restored = must(applyDeepCleanPack(removed.state, 'river'));
  assert.equal(restored.added, 1);
  assert.equal(restored.state.find((task) => task.id === 'river:hot-tub')?.lastCompletedIso, '');
  assert.equal(restored.state.find((task) => task.id === 'river:hot-tub')?.estimatedUsd, null);
  const hidden = applyDeepCleanPack([], 'lindon', { hideLindon: true });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.deepEqual(hidden.state, []);
  const owner = must(applyDeepCleanPack([], 'lindon'));
  assert.equal(owner.added, 5);
  assert.equal(owner.state.every((task) => task.house === 'lindon'), true);
});

test('cross-house spa amenities are refused', () => {
  const spa = saveDeepCleanTask([], {
    house: 'lindon',
    category: 'spa_sauna_purge',
    label: 'Line rinse',
    cadenceDays: 90,
  });
  assert.equal(spa.ok, false);
  if (!spa.ok) assert.equal(spa.reason, 'amenity');
  const tub = saveDeepCleanTask([], {
    house: 'lindon',
    category: 'exterior_patio',
    label: 'Hot tub cover check',
    cadenceDays: 90,
  });
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');
  const sauna = saveDeepCleanTask([], {
    house: 'ranch',
    category: 'detail_surfaces',
    label: 'Barrel sauna bench',
    cadenceDays: 90,
  });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');
  const ranchNote = saveDeepCleanTask([], {
    house: 'ranch',
    category: 'exterior_patio',
    label: 'Patio wash',
    cadenceDays: 180,
    crewNote: 'Skip the sauna.',
  });
  assert.equal(ranchNote.ok, false);
  if (!ranchNote.ok) assert.equal(ranchNote.reason, 'amenity');
  const river = must(
    saveDeepCleanTask([], {
      house: 'river',
      category: 'spa_sauna_purge',
      label: 'Barrel sauna cedar scrub',
      cadenceDays: 90,
    }),
  );
  assert.equal(river.task?.house, 'river');
  const ranchTub = must(
    saveDeepCleanTask([], {
      house: 'ranch',
      category: 'spa_sauna_purge',
      label: 'Pergola hot tub drain',
      cadenceDays: 90,
    }),
  );
  assert.equal(ranchTub.task?.house, 'ranch');
  const partner = saveDeepCleanTask([], {
    house: 'lindon',
    category: 'spa_sauna_purge',
    label: 'Hot tub purge',
    cadenceDays: 90,
  }, { hideLindon: true });
  assert.equal(partner.ok, false);
  if (!partner.ok) assert.equal(partner.reason, 'hidden');
});

test('UTC freshness boundaries are unrecorded, overdue, due soon, and fresh', () => {
  assert.equal(resolveDeepCleanToday(` ${TODAY} `), TODAY);
  assert.notEqual(resolveDeepCleanToday('2026-02-31'), '2026-02-31');
  assert.equal(resolveDeepCleanToday(undefined, new Date(Date.UTC(2026, 11, 13, 2, 30))), '2026-12-13');

  const open = must(
    saveDeepCleanTask([], {
      house: 'river',
      category: 'glass_windows',
      label: 'Canyon glass check',
      cadenceDays: 90,
      lastCompletedIso: '',
    }, { todayIso: TODAY }),
  );
  assert.equal(deepCleanTiming(open.task ?? open.state[0]!, TODAY).status, 'unrecorded');
  assert.equal(listDeepCleanTasks(open.state, { todayIso: TODAY })[0]?.status, 'unrecorded');

  function statusFor(cadenceDays: number, daysAgo: number | null) {
    const saved = must(
      saveDeepCleanTask(open.state, {
        id: open.task?.id,
        house: 'river',
        category: 'glass_windows',
        label: 'Canyon glass check',
        cadenceDays,
        lastCompletedIso: daysAgo == null ? '' : shift(TODAY, -daysAgo),
      }, { todayIso: TODAY }),
    );
    const row = listDeepCleanTasks(saved.state, { todayIso: TODAY })[0];
    return row?.status;
  }

  assert.equal(statusFor(90, null), 'unrecorded');
  assert.equal(statusFor(90, 0), 'fresh');
  assert.equal(statusFor(90, 68), 'fresh');
  assert.equal(statusFor(90, 69), 'due_soon');
  assert.equal(statusFor(90, 90), 'due_soon');
  assert.equal(statusFor(90, 91), 'overdue');
  assert.equal(statusFor(180, 158), 'fresh');
  assert.equal(statusFor(180, 159), 'due_soon');
  assert.equal(statusFor(180, 180), 'due_soon');
  assert.equal(statusFor(180, 181), 'overdue');
  assert.equal(statusFor(21, 0), 'due_soon');
  assert.equal(statusFor(22, 0), 'fresh');
  assert.equal(statusFor(21, 21), 'due_soon');
  assert.equal(statusFor(21, 22), 'overdue');

  const badDate = saveDeepCleanTask(open.state, {
    id: open.task?.id,
    house: 'river',
    category: 'glass_windows',
    label: 'Canyon glass check',
    cadenceDays: 90,
    lastCompletedIso: '2026-02-31',
  });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');

  const marked = must(markDeepCleanedToday(open.state, open.task?.id ?? '', TODAY));
  assert.equal(marked.task?.lastCompletedIso, TODAY);
  assert.equal(listDeepCleanTasks(marked.state, { todayIso: TODAY })[0]?.status, 'fresh');
  const missing = markDeepCleanedToday(open.state, 'river:missing', TODAY);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
});

test('budget math counts only entered whole dollars', () => {
  const first = must(
    saveDeepCleanTask([], {
      house: 'river',
      category: 'glass_windows',
      label: 'Canyon glass check',
      cadenceDays: 180,
      estimatedUsd: 125,
    }),
  );
  const second = must(
    saveDeepCleanTask(first.state, {
      house: 'ranch',
      category: 'kitchen_appliances',
      label: 'Casita kitchen deep-clean',
      cadenceDays: 90,
      estimatedUsd: null,
    }),
  );
  const third = must(
    saveDeepCleanTask(second.state, {
      house: 'ranch',
      category: 'exterior_patio',
      label: 'Patio wash',
      cadenceDays: 180,
      estimatedUsd: 40,
    }),
  );
  const summary = summarizeDeepClean(third.state, { todayIso: TODAY });
  assert.equal(summary.budgetUsd, 165);
  assert.equal(summary.priced, 2);
  assert.equal(summary.unpriced, 1);
  const zero = must(
    saveDeepCleanTask(third.state, {
      house: 'river',
      category: 'detail_surfaces',
      label: 'Gear rack wipe',
      cadenceDays: 90,
      estimatedUsd: 0,
    }),
  );
  const withZero = summarizeDeepClean(zero.state, { todayIso: TODAY });
  assert.equal(withZero.budgetUsd, 165);
  assert.equal(withZero.priced, 3);
  assert.equal(withZero.unpriced, 1);
  const fraction = saveDeepCleanTask(third.state, {
    house: 'river',
    category: 'detail_surfaces',
    label: 'Gear rack wipe',
    cadenceDays: 90,
    estimatedUsd: 12.5,
  });
  assert.equal(fraction.ok, false);
  if (!fraction.ok) assert.equal(fraction.reason, 'invalid');
  assert.equal(fraction.state.length, third.state.length);
  const pack = must(applyDeepCleanPack([], 'ranch', { todayIso: TODAY }));
  const blank = summarizeDeepClean(pack.state, { todayIso: TODAY });
  assert.equal(blank.priced, 0);
  assert.equal(blank.budgetUsd, 0);
  assert.equal(blank.unpriced, pack.state.length);
  const brief = buildDeepCleanCrewBrief(pack.state, { todayIso: TODAY });
  assert.match(brief, /Owner estimates entered: none/);
  assert.doesNotMatch(brief, /Owner estimate: \d/);
  assert.equal(brief.includes('$'), false);
  const pricedBrief = buildDeepCleanCrewBrief(first.state, { todayIso: TODAY });
  assert.match(pricedBrief, /Owner estimates entered: 125 USD/);
  assert.match(pricedBrief, /Owner estimate: 125 USD/);
  assert.equal(pricedBrief.includes('$'), false);
});

test('secrets, phones, and booking language are scrubbed', () => {
  const plain = 'Wash the high canyon glass every 180 days.';
  assert.equal(scrubDeepCleanText(plain), plain);
  const dirty =
    'Wash the glass. Door code 4451. Wi-Fi password river-guest. Call 801-555-0148 or email owner@example.com. SSN 123-45-6789. Card 4111 1111 1111 1111. Book now. Instantly book. pay now. we will charge.';
  const cleaned = scrubDeepCleanText(dirty);
  assert.match(cleaned, /Wash the glass/);
  assert.equal(cleaned.includes('4451'), false);
  assert.equal(cleaned.includes('river-guest'), false);
  assert.equal(cleaned.includes('801'), false);
  assert.equal(cleaned.includes('555-0148'), false);
  assert.equal(cleaned.includes('owner@example.com'), false);
  assert.equal(cleaned.includes('123-45-6789'), false);
  assert.equal(cleaned.includes('4111'), false);
  assert.doesNotMatch(cleaned, /book now|instantly book|pay now|we will charge/i);
  const saved = must(
    saveDeepCleanTask([], {
      house: 'river',
      category: 'glass_windows',
      label: 'High canyon glass',
      cadenceDays: 180,
      roomNote: 'Door code 4451. Book now.',
      crewNote: 'Call 801-555-0148. pay now. PIN 4499.',
    }),
  );
  const brief = buildDeepCleanCrewBrief(saved.state, { todayIso: TODAY });
  assert.match(brief, /High canyon glass/);
  assert.equal(brief.includes('4451'), false);
  assert.equal(brief.includes('801'), false);
  assert.equal(brief.includes('4499'), false);
  assert.doesNotMatch(brief, /book now|pay now/i);
  assert.equal(brief.includes('$'), false);
  const csv = exportDeepCleanCsv(saved.state, { todayIso: TODAY });
  assert.equal(csv.includes('4451'), false);
  assert.equal(csv.includes('801-'), false);
});

test('hideLindon omits Lindon everywhere and partner saves keep stored Lindon rows', () => {
  const lindon = must(applyDeepCleanPack([], 'lindon'));
  const mixed = must(applyDeepCleanPack(lindon.state, 'river'));
  assert.equal(mixed.state.length, 11);
  const partnerSummary = summarizeDeepClean(mixed.state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerSummary.total, 6);
  assert.equal(partnerSummary.houses.some((house) => house.house === 'lindon'), false);
  assert.deepEqual(partnerSummary.houses.map((house) => house.house), ['river', 'ranch']);
  const partnerList = listDeepCleanTasks(mixed.state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerList.some((task) => task.house === 'lindon'), false);
  const brief = buildDeepCleanCrewBrief(mixed.state, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Provo Canyon River House/);
  assert.doesNotMatch(brief, /Lindon House/);
  assert.equal(/\blindon\b/i.test(brief), false);
  const csv = exportDeepCleanCsv(mixed.state, { hideLindon: true, todayIso: TODAY });
  const rows = parseCsv(csv);
  const houseCol = rows[0]?.indexOf('house') ?? -1;
  assert.equal(rows.slice(1).some((row) => row[houseCol] === 'lindon'), false);
  const json = JSON.parse(exportDeepCleanJson(mixed.state, { hideLindon: true, todayIso: TODAY })) as {
    partnerView: boolean;
    tasks: { house: string }[];
  };
  assert.equal(json.partnerView, true);
  assert.equal(json.tasks.some((task) => task.house === 'lindon'), false);
  assert.match(deepCleanDeskLead(false), /Lindon House/);
  assert.doesNotMatch(deepCleanDeskLead(true), /Lindon House/);
  assert.equal(deepCleanDeskLead(true).includes('$'), false);

  const store = memoryStore();
  saveDeepCleanSchedule(store, lindon.state);
  const partnerView = loadDeepCleanSchedule(store, { hideLindon: true });
  assert.equal(partnerView.some((task) => task.house === 'lindon'), false);
  const withRiver = must(applyDeepCleanPack(partnerView, 'river', { hideLindon: true }));
  saveDeepCleanSchedule(store, withRiver.state, { hideLindon: true });
  const owner = loadDeepCleanSchedule(store);
  assert.deepEqual(
    owner.filter((task) => task.house === 'lindon').map((task) => task.id).sort(),
    lindon.state.map((task) => task.id).sort(),
  );
  assert.equal(owner.some((task) => task.house === 'river'), true);

  const keeper = memoryStore(
    JSON.stringify({
      version: 1,
      tasks: [
        {
          id: 'lindon:windows',
          house: 'lindon',
          category: 'glass_windows',
          label: 'Exterior windows and screens wash',
          cadenceDays: 180,
          lastCompletedIso: '',
          estimatedUsd: null,
          roomNote: 'Keep this note',
          crewNote: '',
          packId: 'lindon:windows',
          keeper: 'stay',
        },
      ],
    }),
  );
  saveDeepCleanSchedule(keeper, withRiver.state, { hideLindon: true });
  const keptRaw = JSON.parse(keeper.raw() ?? '{}') as { tasks: { house: string; keeper?: string; roomNote?: string }[] };
  const keptLindon = keptRaw.tasks.find((task) => task.house === 'lindon');
  assert.equal(keptLindon?.keeper, 'stay');
  assert.equal(keptLindon?.roomNote, 'Keep this note');
  const blocked = removeDeepCleanTask(owner, 'lindon:windows', { hideLindon: true });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'hidden');
});

test('CSV is formula-safe and leaves unpriced budgets blank', () => {
  assert.equal(escapeDeepCleanCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeDeepCleanCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeDeepCleanCsvCell('-1+1'), "'-1+1");
  assert.equal(escapeDeepCleanCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeDeepCleanCsvCell('safe, value'), '"safe, value"');
  assert.equal(escapeDeepCleanCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeDeepCleanCsvCell('=1+1,2'), `"'=1+1,2"`);

  const formula = must(
    saveDeepCleanTask([], {
      house: 'river',
      category: 'glass_windows',
      label: '=HYPERLINK("http://example.test")',
      cadenceDays: 180,
      roomNote: '+cmd',
      crewNote: '@SUM(A1)',
      estimatedUsd: null,
    }),
  );
  const priced = must(
    saveDeepCleanTask(formula.state, {
      house: 'ranch',
      category: 'kitchen_appliances',
      label: 'Casita kitchen, oven detail',
      cadenceDays: 90,
      estimatedUsd: 40,
    }),
  );
  const csv = exportDeepCleanCsv(priced.state, { todayIso: TODAY });
  assert.equal(csv.includes('\n='), false);
  const table = parseCsv(csv);
  const header = table[0] ?? [];
  const labelCol = header.indexOf('label');
  const moneyCol = header.indexOf('estimated_usd');
  const noteCol = header.indexOf('room_note');
  const crewCol = header.indexOf('crew_note');
  const formulaRow = table.find((row) => (row[labelCol] ?? '').includes('HYPERLINK'));
  assert.equal(formulaRow?.[labelCol]?.startsWith("'="), true);
  assert.equal(formulaRow?.[noteCol]?.startsWith("'+"), true);
  assert.equal(formulaRow?.[crewCol]?.startsWith("'@"), true);
  assert.equal(formulaRow?.[moneyCol], '');
  const pricedRow = table.find((row) => (row[labelCol] ?? '').includes('Casita'));
  assert.equal(pricedRow?.[moneyCol], '40');
  assert.equal(pricedRow?.[labelCol], 'Casita kitchen, oven detail');
});

test('corrupt storage is ignored and a partner save does not wipe it', () => {
  const broken = memoryStore('{');
  assert.deepEqual(loadDeepCleanSchedule(broken), []);
  const river = must(applyDeepCleanPack([], 'river')).state;
  saveDeepCleanSchedule(broken, river, { hideLindon: true });
  assert.equal(broken.raw(), '{');
  saveDeepCleanSchedule(broken, [], { hideLindon: false });
  const repaired = JSON.parse(broken.raw() ?? '{}') as { version: number; tasks: unknown[] };
  assert.equal(repaired.version, 1);
  assert.deepEqual(repaired.tasks, []);

  const wrong = memoryStore(JSON.stringify({ version: 2, tasks: [] }));
  assert.deepEqual(loadDeepCleanSchedule(wrong), []);
  saveDeepCleanSchedule(wrong, river, { hideLindon: true });
  assert.equal(JSON.parse(wrong.raw() ?? '{}').version, 2);

  const throwing: DeepCleanStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadDeepCleanSchedule(throwing), []);
  assert.doesNotThrow(() => saveDeepCleanSchedule(throwing, river));

  const round = memoryStore();
  saveDeepCleanSchedule(round, river);
  const loaded = loadDeepCleanSchedule(round);
  assert.equal(loaded.length, river.length);
  assert.equal(loaded.every((task) => task.lastCompletedIso === '' && task.estimatedUsd === null), true);
});

test('the desk renders, hides Lindon, and stays free of invented money and secrets', () => {
  const owner = renderToStaticMarkup(createElement(DeepCleanScheduleDesk, { todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(DeepCleanScheduleDesk, { hideLindon: true, todayIso: TODAY }));
  assert.match(owner, /data-bot="deep-clean-schedule-desk"/);
  assert.match(owner, /data-storage-key="uml-deep-clean-v1"/);
  assert.match(owner, /role="img"/);
  assert.match(owner, /<title>Per-house deep-clean status<\/title>/);
  assert.match(owner, /data-bot="deep-clean-pack-river"/);
  assert.match(owner, /data-bot="deep-clean-pack-ranch"/);
  assert.match(owner, /data-bot="deep-clean-pack-lindon"/);
  assert.match(owner, /data-bot="deep-clean-house-lindon"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Provo Canyon River House/);
  assert.match(owner, /Utah Mountain Ranch/);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, /pool-table/);
  assert.match(owner, /stone fireplace/i);
  assert.match(owner, /barbecue grill/i);
  assert.match(owner, /Due ≤21d/);
  assert.match(owner, /data-empty="yes"/);
  assert.doesNotMatch(owner, /Book now|Instantly book|pay now|we will charge/i);
  assert.doesNotMatch(owner, /801-/);
  assert.doesNotMatch(owner, /fenced yard|arcade cabinet/i);

  assert.match(partner, /data-bot="deep-clean-pack-river"/);
  assert.match(partner, /data-bot="deep-clean-pack-ranch"/);
  assert.doesNotMatch(partner, /data-bot="deep-clean-pack-lindon"/);
  assert.doesNotMatch(partner, /data-bot="deep-clean-house-lindon"/);
  assert.doesNotMatch(partner, /Lindon House/);
  assert.doesNotMatch(partner, /stone fireplace/i);
  assert.doesNotMatch(partner, /coffee station/i);
  assert.doesNotMatch(partner, /barbecue grill/i);
  assert.match(partner, /pergola/i);
  assert.match(partner, /barrel sauna/i);

  const engine = readFileSync(new URL('./deep-clean-schedule.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/DeepCleanScheduleDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution/i.test(source), false);
    assert.equal(/\bTodd\b/.test(source), false);
    assert.equal(/\$\d/.test(source), false);
    assert.equal(source.includes('801-'), false);
  }
  assert.doesNotMatch(engine, /\blocalStorage\b/);
  assert.doesNotMatch(engine, /\bwindow\./);
  assert.doesNotMatch(engine, /\bdocument\b/);
  assert.match(engine, /uml-deep-clean-v1/);
  assert.match(desk, /localStorage/);
  assert.match(desk, /data-bot="deep-clean-schedule-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /export function DeepCleanScheduleDesk/);
  assert.match(desk, /visibleDeepCleanHouses\(hideLindon\)/);
  assert.match(desk, /data-bot="deep-clean-copy-brief"/);
  assert.match(desk, /data-bot="deep-clean-export-csv"/);
  assert.match(desk, /<textarea/);
  assert.match(desk, /readOnly/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /--uml-gold/);
  assert.match(desk, /--uml-glacier/);
  assert.match(desk, /role="img"/);
  assert.equal(desk.includes('AgentsHub'), false);
  assert.equal(HOUSE_LABEL.river, 'Provo Canyon River House');
  assert.equal(HOUSE_LABEL.ranch, 'Utah Mountain Ranch');
  assert.equal(HOUSE_LABEL.lindon, 'Lindon House');
});

test('custom tasks, removal, and summary counts stay on the visible houses', () => {
  const custom = must(
    saveDeepCleanTask([], {
      house: 'ranch',
      category: 'detail_surfaces',
      label: 'Game room felt brush',
      cadenceDays: 90,
    }, { todayIso: TODAY }),
  );
  assert.equal(custom.added, 1);
  assert.equal(custom.task?.id, 'ranch:custom-1');
  assert.equal(custom.task?.estimatedUsd, null);
  assert.equal(custom.task?.lastCompletedIso, '');
  const summary = summarizeDeepClean(custom.state, { todayIso: TODAY, house: 'ranch' });
  assert.equal(summary.total, 1);
  assert.equal(summary.unrecorded, 1);
  assert.deepEqual(summary.houses.map((house) => house.house), ['ranch']);
  const overdue = must(
    saveDeepCleanTask(custom.state, {
      id: custom.task?.id,
      house: 'ranch',
      category: 'detail_surfaces',
      label: 'Game room felt brush',
      cadenceDays: 90,
      lastCompletedIso: shift(TODAY, -91),
    }, { todayIso: TODAY }),
  );
  const overdueSummary = summarizeDeepClean(overdue.state, { todayIso: TODAY });
  assert.equal(overdueSummary.overdue, 1);
  assert.equal(overdueSummary.fresh, 0);
  const filtered = listDeepCleanTasks(overdue.state, { todayIso: TODAY, status: 'overdue' });
  assert.equal(filtered.length, 1);
  const gone = must(removeDeepCleanTask(overdue.state, custom.task?.id ?? ''));
  assert.deepEqual(gone.state, []);
  const freshOnly = listDeepCleanTasks(overdue.state, { todayIso: TODAY, status: 'fresh' });
  assert.deepEqual(freshOnly, []);
});
