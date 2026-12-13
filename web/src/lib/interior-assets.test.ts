import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InteriorAssetsDesk } from '../components/InteriorAssetsDesk';
import {
  FRAME_HARDWARE_CADENCE_DAYS,
  INTERIOR_CHECKPOINTS,
  INTERIOR_DUE_SOON_DAYS,
  INTERIOR_STORAGE_KEY,
  MATTRESS_CADENCE_DAYS,
  addInteriorItem,
  defaultInteriorCadence,
  escapeInteriorCsvCell,
  evaluateInteriorItem,
  exportInteriorCsv,
  exportInteriorJson,
  formatInteriorBriefText,
  interiorAmenityForbidden,
  interiorKpis,
  listInteriorItems,
  loadInteriorState,
  markInteriorChecked,
  removeInteriorItem,
  resetVisibleInterior,
  saveInteriorState,
  scrubInteriorNote,
  setInteriorCondition,
  setInteriorNote,
  starterInteriorState,
  type InteriorCategory,
  type InteriorItem,
  type InteriorState,
  type InteriorStore,
  type InteriorWriteResult,
} from './interior-assets';

const TODAY = '2026-12-12';
const DIR = dirname(fileURLToPath(import.meta.url));
const UI = readFileSync(join(DIR, '../components/InteriorAssetsDesk.tsx'), 'utf8');

function memory(initial: string | null = null): InteriorStore & { snapshot(): string | null } {
  let raw = initial;
  return {
    getItem(key: string) {
      return key === INTERIOR_STORAGE_KEY ? raw : null;
    },
    setItem(key: string, value: string) {
      if (key === INTERIOR_STORAGE_KEY) raw = value;
    },
    snapshot() {
      return raw;
    },
  };
}

function shift(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function must(result: InteriorWriteResult): InteriorState {
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function sample(
  partial: Pick<InteriorItem, 'condition' | 'lastCheckedIso' | 'cadenceDays' | 'category'>,
): Pick<InteriorItem, 'condition' | 'lastCheckedIso' | 'cadenceDays' | 'category'> {
  return partial;
}

test('starter checkpoints are uninspected with no fabricated dates, costs, or phones', () => {
  assert.equal(INTERIOR_STORAGE_KEY, 'uml-interior-assets-v1');
  assert.equal(new Set(INTERIOR_CHECKPOINTS.map((item) => item.id)).size, INTERIOR_CHECKPOINTS.length);
  assert.equal(INTERIOR_CHECKPOINTS.length, 25);
  const catalog = JSON.stringify(INTERIOR_CHECKPOINTS);
  assert.equal(
    INTERIOR_CHECKPOINTS.every(
      (item) => item.lastCheckedIso === null && item.condition === 'uninspected' && item.notes === '' && item.custom === false,
    ),
    true,
  );
  assert.doesNotMatch(catalog, /\$\s?\d/);
  assert.doesNotMatch(catalog, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
  assert.doesNotMatch(catalog, /@/);
  assert.doesNotMatch(catalog, /\d{4}-\d{2}-\d{2}/);
  const fresh = starterInteriorState();
  assert.equal(fresh.items.length, INTERIOR_CHECKPOINTS.length);
  assert.equal(fresh.items.every((item) => item.lastCheckedIso === null && item.notes === ''), true);
  const loaded = loadInteriorState(memory());
  assert.equal(loaded.items.length, INTERIOR_CHECKPOINTS.length);
  assert.equal(loaded.items.every((item) => item.lastCheckedIso === null && item.condition === 'uninspected'), true);
});

test('house-true zones keep pool table and arcade on Ranch only', () => {
  const text = (house: InteriorItem['house']) =>
    INTERIOR_CHECKPOINTS.filter((item) => item.house === house)
      .map((item) => `${item.zone} ${item.label}`)
      .join('\n');
  const river = text('river');
  const ranch = text('ranch');
  const lindon = text('lindon');

  assert.match(river, /Main Lodge sleeping/);
  assert.match(river, /dining table and chairs/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /kitchenette/);
  assert.match(river, /Heated Game Garage/);
  assert.doesNotMatch(river, /fenced yard|pool[-\s]?table|arcade|casita|game room|septic|ev charger|barrel sauna|hot tub|stone-fireplace|brick-fireplace/i);

  assert.match(ranch, /brick-fireplace/);
  assert.match(ranch, /Detached Casita/);
  assert.match(ranch, /pool-table/);
  assert.match(ranch, /arcade/);
  assert.match(ranch, /Main dining/);
  assert.match(ranch, /Main living/);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|riverfront|hot tub|heated game garage|recreation wing|main lodge|stone-fireplace/i);

  assert.match(lindon, /mattress rotation/);
  assert.match(lindon, /waterproof mattress protector/);
  assert.match(lindon, /stone-fireplace/);
  assert.match(lindon, /kitchen cabinets/);
  assert.match(lindon, /Dining chairs/);
  assert.doesNotMatch(lindon, /hot tub|barrel sauna|septic|ev charger|game room|pool[-\s]?table|arcade|casita|riverfront|heated game garage/i);

  const games = INTERIOR_CHECKPOINTS.filter((item) => /pool[-\s]?table|\barcade\b/i.test(`${item.zone} ${item.label}`));
  assert.equal(games.length, 2);
  assert.equal(games.every((item) => item.house === 'ranch'), true);
  for (const item of INTERIOR_CHECKPOINTS) {
    assert.equal(interiorAmenityForbidden(item.house, `${item.zone}\n${item.label}`), false, item.id);
  }
});

test('UTC cadence math distinguishes uninspected, good, due soon, overdue, and needs repair', () => {
  assert.equal(INTERIOR_DUE_SOON_DAYS, 14);
  const blank = sample({
    condition: 'uninspected',
    lastCheckedIso: null,
    cadenceDays: MATTRESS_CADENCE_DAYS,
    category: 'mattress_rotation',
  });
  assert.equal(evaluateInteriorItem(blank, TODAY), 'uninspected');
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'needs_repair' }, TODAY),
    'uninspected',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: '2026-02-31' }, TODAY),
    'uninspected',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: TODAY }, TODAY),
    'good',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: shift(TODAY, 2) }, TODAY),
    'good',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: shift(TODAY, -165) }, TODAY),
    'good',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: shift(TODAY, -166) }, TODAY),
    'due_soon',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: shift(TODAY, -180) }, TODAY),
    'due_soon',
  );
  assert.equal(
    evaluateInteriorItem({ ...blank, condition: 'good', lastCheckedIso: shift(TODAY, -181) }, TODAY),
    'overdue',
  );

  const frame = sample({
    condition: 'good',
    lastCheckedIso: shift(TODAY, -75),
    cadenceDays: FRAME_HARDWARE_CADENCE_DAYS,
    category: 'bed_frame_bunk',
  });
  assert.equal(evaluateInteriorItem(frame, TODAY), 'good');
  assert.equal(evaluateInteriorItem({ ...frame, lastCheckedIso: shift(TODAY, -76) }, TODAY), 'due_soon');
  assert.equal(evaluateInteriorItem({ ...frame, lastCheckedIso: shift(TODAY, -90) }, TODAY), 'due_soon');
  assert.equal(evaluateInteriorItem({ ...frame, lastCheckedIso: shift(TODAY, -91) }, TODAY), 'overdue');
  assert.equal(
    evaluateInteriorItem({ ...frame, condition: 'needs_repair', lastCheckedIso: shift(TODAY, -400) }, TODAY),
    'needs_repair',
  );

  const base = starterInteriorState();
  const aged: InteriorState = {
    ...base,
    items: base.items.map((item) => {
      if (item.id === 'river:lodge-bed-bolts') return { ...item, lastCheckedIso: shift(TODAY, -91), condition: 'good' as const };
      if (item.id === 'ranch:bedroom-bolts') return { ...item, lastCheckedIso: shift(TODAY, -400), condition: 'needs_repair' as const };
      if (item.id === 'river:lodge-mattress-rotation') return { ...item, lastCheckedIso: shift(TODAY, -166), condition: 'good' as const };
      return item;
    }),
  };
  const kpis = interiorKpis(aged, { todayIso: TODAY, hideLindon: true });
  assert.equal(kpis.overdue, 1);
  assert.equal(kpis.dueSoon, 1);
  assert.equal(kpis.dueOrOverdue, 2);
  assert.equal(kpis.needsRepair, 1);
  assert.equal(kpis.good + kpis.needsRepair + kpis.dueOrOverdue + kpis.uninspected, kpis.total);
});

test('hideLindon filters checkpoints, KPIs, the brief, CSV, and JSON', () => {
  let state = starterInteriorState();
  state = must(setInteriorNote(state, 'river:lodge-dining', 'Lodge chairs are steady', { todayIso: TODAY }));
  state = must(setInteriorNote(state, 'ranch:dining', 'Ranch chairs are steady', { todayIso: TODAY }));
  state = must(setInteriorNote(state, 'lindon:dining-chairs', 'Stone hearth lintel is seated', { todayIso: TODAY }));
  state = must(markInteriorChecked(state, 'lindon:bedroom-mattress', { todayIso: TODAY }));

  const partnerRows = listInteriorItems(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerRows.length, 18);
  assert.equal(partnerRows.some((item) => item.house === 'lindon'), false);
  const partnerKpis = interiorKpis(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerKpis.total, 18);
  assert.equal(partnerKpis.good, 0);
  const ownerKpis = interiorKpis(state, { hideLindon: false, todayIso: TODAY });
  assert.equal(ownerKpis.total, 25);
  assert.equal(ownerKpis.good, 1);

  const text = formatInteriorBriefText(state, { hideLindon: true, todayIso: TODAY });
  const csv = exportInteriorCsv(state, { hideLindon: true, todayIso: TODAY });
  const json = exportInteriorJson(state, { hideLindon: true, todayIso: TODAY });
  for (const body of [text, csv, json]) {
    assert.doesNotMatch(body, /lindon/i);
    assert.doesNotMatch(body, /lintel|stone-fireplace/i);
    assert.match(body, /Lodge chairs are steady/);
    assert.match(body, /Ranch chairs are steady/);
    assert.match(body, /pool-table/i);
  }
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Utah Mountain Ranch/);
  assert.match(text, /Checkpoints stay uninspected/);
  assert.doesNotMatch(text, /Lindon House/);
  const parsed = JSON.parse(json) as { partnerView: boolean; items: Array<{ house: string }> };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.items.some((item) => item.house === 'lindon'), false);
  const ownerJson = exportInteriorJson(state, { hideLindon: false, todayIso: TODAY });
  assert.match(ownerJson, /"house": "lindon"/);
  assert.match(ownerJson, /Lindon House/);
  assert.match(ownerJson, /stone-fireplace/);
});

test('hideLindon save and reset preserve Lindon rows and refuse mutations', () => {
  const store = memory(
    JSON.stringify({
      version: 1,
      items: [
        {
          id: 'lindon:bedroom-mattress',
          house: 'lindon',
          category: 'mattress_rotation',
          zone: 'Bedrooms',
          label: 'Bedrooms mattress rotation and flip',
          cadenceDays: 180,
          lastCheckedIso: '2026-04-01',
          condition: 'good',
          notes: 'Spring rotation',
          custom: false,
          ownerMark: 'keep-date',
        },
        {
          id: 'lindon:custom-quilt',
          house: 'lindon',
          category: 'mattress_rotation',
          zone: 'Bedrooms',
          label: 'Guest room quilted topper',
          cadenceDays: 180,
          lastCheckedIso: '2026-03-02',
          condition: 'needs_repair',
          notes: 'Keep this custom row',
          custom: true,
          ownerMark: 'keep-custom',
        },
      ],
    }),
  );

  let writes = 0;
  const counting: InteriorStore = {
    getItem: (key) => store.getItem(key),
    setItem: (key, value) => {
      writes += 1;
      store.setItem(key, value);
    },
  };
  const partner = loadInteriorState(counting, { hideLindon: true });
  assert.equal(writes, 0);
  assert.equal(partner.items.some((item) => item.house === 'lindon'), false);

  const full = loadInteriorState(store);
  const beforeDate = full.items.find((item) => item.id === 'lindon:bedroom-mattress')?.lastCheckedIso;
  assert.equal(beforeDate, '2026-04-01');
  const deniedMark = markInteriorChecked(full, 'lindon:bedroom-mattress', { hideLindon: true, todayIso: TODAY });
  const deniedCondition = setInteriorCondition(full, 'lindon:bedroom-mattress', 'needs_repair', { hideLindon: true, todayIso: TODAY });
  const deniedNote = setInteriorNote(full, 'lindon:bedroom-mattress', 'Changed on the partner desk', { hideLindon: true, todayIso: TODAY });
  const deniedAdd = addInteriorItem(
    partner,
    { house: 'lindon', category: 'mattress_rotation', zone: 'Bedrooms', label: 'Guest room pillow' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedRemove = removeInteriorItem(full, 'lindon:custom-quilt', { hideLindon: true, todayIso: TODAY });
  for (const denied of [deniedMark, deniedCondition, deniedNote, deniedAdd, deniedRemove]) {
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, 'hidden');
  }
  assert.equal(full.items.find((item) => item.id === 'lindon:bedroom-mattress')?.lastCheckedIso, '2026-04-01');
  assert.equal(full.items.find((item) => item.id === 'lindon:custom-quilt')?.notes, 'Keep this custom row');

  const checked = must(markInteriorChecked(partner, 'river:lodge-mattress-rotation', { hideLindon: true, todayIso: TODAY }));
  saveInteriorState(store, checked, { hideLindon: true });
  const afterEdit = JSON.parse(store.snapshot() ?? '{}') as { items: Array<Record<string, unknown>> };
  const kept = afterEdit.items.find((item) => item.id === 'lindon:bedroom-mattress');
  const keptCustom = afterEdit.items.find((item) => item.id === 'lindon:custom-quilt');
  assert.ok(kept);
  assert.equal(kept.ownerMark, 'keep-date');
  assert.equal(kept.lastCheckedIso, '2026-04-01');
  assert.equal(kept.notes, 'Spring rotation');
  assert.ok(keptCustom);
  assert.equal(keptCustom.ownerMark, 'keep-custom');
  assert.equal(keptCustom.lastCheckedIso, '2026-03-02');
  assert.equal(keptCustom.notes, 'Keep this custom row');
  assert.equal(afterEdit.items.find((item) => item.id === 'river:lodge-mattress-rotation')?.lastCheckedIso, TODAY);

  const reset = resetVisibleInterior(loadInteriorState(store, { hideLindon: true }), { hideLindon: true });
  saveInteriorState(store, reset, { hideLindon: true });
  const afterReset = JSON.parse(store.snapshot() ?? '{}') as { items: Array<Record<string, unknown>> };
  const keptAfter = afterReset.items.find((item) => item.id === 'lindon:bedroom-mattress');
  const keptCustomAfter = afterReset.items.find((item) => item.id === 'lindon:custom-quilt');
  assert.ok(keptAfter);
  assert.equal(keptAfter.lastCheckedIso, '2026-04-01');
  assert.equal(keptAfter.notes, 'Spring rotation');
  assert.equal(keptAfter.ownerMark, 'keep-date');
  assert.ok(keptCustomAfter);
  assert.equal(keptCustomAfter.ownerMark, 'keep-custom');
  assert.equal(keptCustomAfter.lastCheckedIso, '2026-03-02');
  assert.equal(afterReset.items.find((item) => item.id === 'river:lodge-mattress-rotation')?.lastCheckedIso, null);

  let corruptWrites = 0;
  const corrupt: InteriorStore = {
    getItem: () => '{',
    setItem: () => {
      corruptWrites += 1;
    },
  };
  saveInteriorState(corrupt, starterInteriorState({ hideLindon: true }), { hideLindon: true });
  assert.equal(corruptWrites, 0);
});

test('scrubber strips phones, emails, prices, door codes, wifi passwords, and wrong-house amenities', () => {
  const river = scrubInteriorNote(
    'Call 801-555-0199 or tech@example.com about $1,250.00. Door code 4412. Wi-Fi password canyon-guest. Pool table in the arcade by the fenced yard. Tighten the bunk bolts.',
    'river',
  );
  assert.doesNotMatch(river, /801-555-0199|tech@example\.com|1,250|4412|canyon-guest|pool table|arcade|fenced yard/i);
  assert.match(river, /Tighten the bunk bolts/);

  const ranch = scrubInteriorNote('Barrel sauna, septic, EV charger, and the riverfront Provo River.', 'ranch');
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|provo river/i);
  assert.match(scrubInteriorNote('The casita latch is tight.', 'ranch'), /casita latch is tight/i);

  const lindon = scrubInteriorNote('Hot tub and barrel sauna, septic, EV charger, game room, pool table, arcade.', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room|pool table|arcade/i);
  assert.match(scrubInteriorNote('Stone-fireplace hearth is seated.', 'lindon'), /Stone-fireplace hearth is seated/);
  assert.equal(scrubInteriorNote(42, 'river'), '');
  assert.doesNotMatch(scrubInteriorNote('USD 80 dollars and (801) 555-0100', 'ranch'), /80|801/);

  const stored = loadInteriorState(
    memory(
      JSON.stringify({
        version: 1,
        items: [{ id: 'river:lodge-mattress-rotation', lastCheckedIso: '2026-11-02', condition: 'good', notes: 'Call 801-555-0199 after the flip' }],
      }),
    ),
  );
  const row = stored.items.find((item) => item.id === 'river:lodge-mattress-rotation');
  assert.equal(row?.lastCheckedIso, '2026-11-02');
  assert.match(row?.notes ?? '', /flip/);
  assert.doesNotMatch(row?.notes ?? '', /801/);
});

test('corrupt JSON in storage recovers to starter defaults', () => {
  for (const raw of ['not json', '{', '[]', 'null', '{"items":"nope"}', '{"version":1}']) {
    const loaded = loadInteriorState(memory(raw));
    assert.equal(loaded.items.length, INTERIOR_CHECKPOINTS.length);
    assert.equal(loaded.items.every((item) => item.lastCheckedIso === null && item.condition === 'uninspected' && item.notes === ''), true);
  }
  const blocked: InteriorStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadInteriorState(blocked).items.length, INTERIOR_CHECKPOINTS.length);
  assert.doesNotThrow(() => saveInteriorState(blocked, starterInteriorState()));

  const partial = loadInteriorState(
    memory(
      JSON.stringify({
        version: 1,
        items: [{ id: 'ranch:pool-table', lastCheckedIso: '2026-11-01', condition: 'good', notes: 'Felt ok' }],
      }),
    ),
  );
  const pool = partial.items.find((item) => item.id === 'ranch:pool-table');
  assert.equal(pool?.lastCheckedIso, '2026-11-01');
  assert.match(pool?.label ?? '', /pool-table/);
  assert.equal(
    partial.items.filter((item) => item.house === 'lindon').every((item) => item.lastCheckedIso === null),
    true,
  );
});

test('checks, repair flags, custom items, and protected starters persist across reloads', () => {
  let state = starterInteriorState();
  state = must(markInteriorChecked(state, 'river:lodge-mattress-rotation', { todayIso: TODAY }));
  state = must(setInteriorCondition(state, 'ranch:bedroom-bolts', 'needs_repair', { todayIso: TODAY }));
  state = must(
    addInteriorItem(
      state,
      {
        house: 'river',
        category: 'doors_cabinets',
        zone: 'Main Lodge',
        label: 'Hall closet latch',
        cadenceDays: 90,
        notes: 'Call 801-555-0100 about the latch',
      },
      { todayIso: TODAY },
    ),
  );
  const added = state.items.find((item) => item.label === 'Hall closet latch');
  assert.ok(added);
  assert.equal(added.custom, true);
  assert.equal(added.lastCheckedIso, null);
  assert.equal(added.condition, 'uninspected');
  assert.match(added.notes, /latch/);
  assert.doesNotMatch(added.notes, /801/);

  const blocked = removeInteriorItem(state, 'river:lodge-dining', { todayIso: TODAY });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'protected');
  assert.equal(state.items.some((item) => item.id === 'river:lodge-dining'), true);

  const store = memory();
  saveInteriorState(store, state);
  const reloaded = loadInteriorState(store);
  assert.equal(reloaded.items.find((item) => item.id === 'river:lodge-mattress-rotation')?.lastCheckedIso, TODAY);
  assert.equal(reloaded.items.find((item) => item.id === 'river:lodge-mattress-rotation')?.condition, 'good');
  assert.equal(reloaded.items.find((item) => item.id === 'ranch:bedroom-bolts')?.condition, 'needs_repair');
  assert.equal(evaluateInteriorItem(reloaded.items.find((item) => item.id === 'ranch:bedroom-bolts')!, TODAY), 'needs_repair');
  assert.equal(reloaded.items.some((item) => item.id === added.id), true);

  const removed = must(removeInteriorItem(reloaded, added.id, { todayIso: TODAY }));
  saveInteriorState(store, removed);
  const after = loadInteriorState(store);
  assert.equal(after.items.some((item) => item.id === added.id), false);
  assert.equal(after.items.filter((item) => !item.custom).length, INTERIOR_CHECKPOINTS.length);
  assert.equal(after.items.some((item) => item.id === 'river:lodge-dining'), true);
  assert.equal(after.items.find((item) => item.id === 'river:lodge-mattress-rotation')?.lastCheckedIso, TODAY);
});

test('CSV quoting handles commas and quotes and neutralizes formula prefixes', () => {
  assert.equal(escapeInteriorCsvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeInteriorCsvCell('+1'), "'+1");
  assert.equal(escapeInteriorCsvCell('-bolt'), "'-bolt");
  assert.equal(escapeInteriorCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeInteriorCsvCell('say "hi", then go'), '"say ""hi"", then go"');

  let state = starterInteriorState();
  state = must(
    addInteriorItem(
      state,
      {
        house: 'river',
        category: 'doors_cabinets',
        zone: '+Main, "east"',
        label: '=HYPERLINK("http://x")',
        notes: '@cmd',
      },
      { todayIso: TODAY },
    ),
  );
  state = must(
    addInteriorItem(
      state,
      {
        house: 'ranch',
        category: 'seating_dining',
        zone: 'Main dining',
        label: '-bolt',
        notes: 'say "hi", then go',
      },
      { todayIso: TODAY },
    ),
  );
  const csv = exportInteriorCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /^id,house,houseLabel,category,categoryLabel,zone,label,cadenceDays,lastCheckedIso,condition,status,notes\r\n/);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'+Main, ""east"""`));
  assert.ok(csv.includes("'@cmd"));
  assert.ok(csv.includes("'-bolt"));
  assert.ok(csv.includes('"say ""hi"", then go"'));
  assert.doesNotMatch(csv, /lindon/i);
});

test('SSR smoke render keeps the desk root and hides Lindon text in the partner view', () => {
  assert.match(UI, /export type InteriorAssetsDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function InteriorAssetsDesk\(\{ hideLindon = false, todayIso \}: InteriorAssetsDeskProps\)/);
  assert.match(UI, /data-bot="interior-assets-desk"/);

  const owner = renderToStaticMarkup(createElement(InteriorAssetsDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(InteriorAssetsDesk, { hideLindon: true, todayIso: TODAY }));
  for (const html of [owner, partner]) {
    assert.match(html, /data-bot="interior-assets-desk"/);
    assert.match(html, /Mark Checked Today/);
    assert.match(html, /Add Interior Item/);
    assert.match(html, /Copy Brief/);
    assert.match(html, /Export CSV/);
    assert.match(html, /Export JSON/);
    assert.match(html, /Reset Visible/);
    assert.match(html, /Total Checkpoints/);
    assert.match(html, /Needs Repair/);
    assert.match(html, /Due\/Overdue/);
    assert.match(html, /Uninspected/);
  }
  assert.match(owner, /Lindon/);
  assert.match(owner, /stone-fireplace/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /pool-table/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /stone-fireplace/);
});

test('pool-table and arcade notes are rejected on River and Lindon and kept on Ranch', () => {
  const state = starterInteriorState();
  const riverItem = addInteriorItem(
    state,
    {
      house: 'river',
      category: 'game_hearth_hardware',
      zone: 'Recreation Wing',
      label: 'Pool table felt check',
    },
    { todayIso: TODAY },
  );
  assert.equal(riverItem.ok, false);
  if (!riverItem.ok) assert.equal(riverItem.reason, 'amenity');
  assert.equal(riverItem.state.items.length, INTERIOR_CHECKPOINTS.length);

  const lindonItem = addInteriorItem(
    state,
    {
      house: 'lindon',
      category: 'game_hearth_hardware',
      zone: 'Living room',
      label: 'Arcade cabinet hinge',
    },
    { todayIso: TODAY },
  );
  assert.equal(lindonItem.ok, false);
  if (!lindonItem.ok) assert.equal(lindonItem.reason, 'amenity');

  const ranchItem = must(
    addInteriorItem(
      state,
      {
        house: 'ranch',
        category: 'game_hearth_hardware',
        zone: 'Game Room',
        label: 'Pool table cue tip',
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(ranchItem.items.some((item) => item.label === 'Pool table cue tip' && item.house === 'ranch'), true);

  const riverNote = setInteriorNote(state, 'river:garage-doors', 'Arcade cabinet is loose', { todayIso: TODAY });
  assert.equal(riverNote.ok, false);
  if (!riverNote.ok) assert.equal(riverNote.reason, 'amenity');
  assert.equal(state.items.find((item) => item.id === 'river:garage-doors')?.notes, '');

  const ranchNote = must(setInteriorNote(state, 'ranch:pool-table', 'Felt is smooth', { todayIso: TODAY }));
  assert.equal(ranchNote.items.find((item) => item.id === 'ranch:pool-table')?.notes, 'Felt is smooth');

  const sauna = setInteriorNote(state, 'ranch:living', 'Barrel sauna bench bolt', { todayIso: TODAY });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');

  const garage = must(setInteriorNote(state, 'river:garage-doors', 'Heated Game Garage door is tight.', { todayIso: TODAY }));
  assert.match(garage.items.find((item) => item.id === 'river:garage-doors')?.notes ?? '', /Heated Game Garage door is tight/);
});

test('default cadences are 180 days for mattresses and seating and 90 for frames and game hardware', () => {
  const categories: InteriorCategory[] = [
    'mattress_rotation',
    'bed_frame_bunk',
    'seating_dining',
    'doors_cabinets',
    'game_hearth_hardware',
  ];
  assert.equal(defaultInteriorCadence('mattress_rotation'), 180);
  assert.equal(defaultInteriorCadence('seating_dining'), 180);
  assert.equal(defaultInteriorCadence('bed_frame_bunk'), 90);
  assert.equal(defaultInteriorCadence('doors_cabinets'), 90);
  assert.equal(defaultInteriorCadence('game_hearth_hardware'), 90);
  for (const category of categories) {
    assert.equal(
      INTERIOR_CHECKPOINTS.filter((item) => item.category === category).every((item) => item.cadenceDays === defaultInteriorCadence(category)),
      true,
      category,
    );
  }
  assert.equal(MATTRESS_CADENCE_DAYS, 180);
  assert.equal(FRAME_HARDWARE_CADENCE_DAYS, 90);
});
