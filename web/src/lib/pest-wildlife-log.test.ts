import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PestWildlifeDesk } from '../components/PestWildlifeDesk';
import {
  PEST_HONESTY_NOTICE,
  PEST_STORAGE_KEY,
  PEST_ZONES,
  PROOFING_CHECKPOINTS,
  addPestRecord,
  deletePestRecord,
  emptyPestState,
  escapePestCsvCell,
  exportPestCsv,
  exportPestJson,
  formatPestSummaryText,
  listProofingCheckpoints,
  loadPestState,
  pestDaysBetween,
  projectPestState,
  proofingProgress,
  resetVisiblePestState,
  savePestState,
  scrubPestText,
  setPestStatus,
  summarizePestStatus,
  toggleProofingCheckpoint,
  updatePestRecord,
  visiblePestHouses,
  zonesForHouse,
  type PestHouseId,
  type PestRecordDraft,
  type PestState,
  type PestStore,
} from './pest-wildlife-log';

const TODAY = '2026-12-12';
const DIR = dirname(fileURLToPath(import.meta.url));
const LIB = readFileSync(join(DIR, 'pest-wildlife-log.ts'), 'utf8');
const UI = readFileSync(join(DIR, '../components/PestWildlifeDesk.tsx'), 'utf8');

function memory(initial: string | null = null): PestStore & { snapshot(): string | null } {
  let raw = initial;
  return {
    getItem(key: string) {
      return key === PEST_STORAGE_KEY ? raw : null;
    },
    setItem(key: string, value: string) {
      if (key === PEST_STORAGE_KEY) raw = value;
    },
    snapshot() {
      return raw;
    },
  };
}

function zoneId(house: PestHouseId, pattern: RegExp): string {
  const zone = PEST_ZONES.find((row) => row.house === house && pattern.test(row.label));
  assert.ok(zone, `${house} zone ${pattern}`);
  return zone.id;
}

function mustAdd(state: PestState, draft: PestRecordDraft, opts?: { hideLindon?: boolean }): PestState {
  const result = addPestRecord(state, draft, opts);
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error('add failed');
  return result.state;
}

function row(partial: Partial<PestRecordDraft> & Pick<PestRecordDraft, 'house' | 'zoneId'>): PestRecordDraft {
  return {
    kind: 'perimeter_service',
    severity: 'routine',
    status: 'open',
    dateIso: TODAY,
    note: 'Perimeter walk',
    ...partial,
  };
}

test('starts empty with unverified proofing and no fabricated history', () => {
  const state = emptyPestState();
  assert.deepEqual(state.records, []);
  assert.equal(PROOFING_CHECKPOINTS.length, 14);
  assert.equal(PROOFING_CHECKPOINTS.every((item) => item.verified === false), true);
  assert.equal(state.checkpoints.every((item) => item.verified === false), true);
  assert.equal(loadPestState(memory()).records.length, 0);
  assert.equal(loadPestState(memory(null)).checkpoints.every((item) => item.verified === false), true);
  const catalog = [...PEST_ZONES, ...PROOFING_CHECKPOINTS].map((item) => item.label).join('\n');
  assert.doesNotMatch(catalog, /\$\s?\d/);
  assert.doesNotMatch(catalog, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
  assert.doesNotMatch(catalog, /@/);
  assert.doesNotMatch(catalog, /orkin|terminix|ecolab|truly nolen/i);
  const progress = proofingProgress(state.checkpoints);
  assert.equal(progress.verified, 0);
  assert.equal(progress.total, 14);
});

test('house-true zones and checkpoints reject mismatched pairs', () => {
  const river = PEST_ZONES.filter((item) => item.house === 'river').map((item) => item.label).join('\n');
  const ranch = PEST_ZONES.filter((item) => item.house === 'ranch').map((item) => item.label).join('\n');
  const lindon = PEST_ZONES.filter((item) => item.house === 'lindon').map((item) => item.label).join('\n');
  assert.match(river, /Main Lodge/);
  assert.match(river, /heated game garage/);
  assert.match(river, /wildlife-safe/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /River-corridor/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|game room/i);
  assert.match(ranch, /casita/);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /deer\/vole\/ant/i);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|riverfront|river-corridor/i);
  assert.match(lindon, /flue cap/i);
  assert.match(lindon, /grease-trap/i);
  assert.match(lindon, /ant\/spider/i);
  assert.doesNotMatch(lindon, /hot tub|barrel sauna|septic|ev charger|game room/i);

  for (const item of PROOFING_CHECKPOINTS) {
    assert.equal(PEST_ZONES.some((zone) => zone.id === item.zoneId && zone.house === item.house), true, item.id);
  }
  assert.equal(zonesForHouse('lindon', { hideLindon: true }).length, 0);
  assert.deepEqual(visiblePestHouses(true), ['river', 'ranch']);

  const mismatched = addPestRecord(
    emptyPestState(),
    row({ house: 'river', zoneId: zoneId('ranch', /casita/i), note: 'Wrong wing' }),
  );
  assert.equal(mismatched.ok, false);
  if (!mismatched.ok) assert.equal(mismatched.reason, 'zone');
  assert.equal(mismatched.state.records.length, 0);

  const ranchOnRiver = addPestRecord(
    emptyPestState(),
    row({ house: 'ranch', zoneId: zoneId('river', /barrel sauna/i) }),
  );
  assert.equal(ranchOnRiver.ok, false);
  if (!ranchOnRiver.ok) assert.equal(ranchOnRiver.reason, 'zone');

  const lindonOnRanch = addPestRecord(
    emptyPestState(),
    row({ house: 'lindon', zoneId: zoneId('ranch', /game room/i) }),
  );
  assert.equal(lindonOnRanch.ok, false);
  if (!lindonOnRanch.ok) assert.equal(lindonOnRanch.reason, 'zone');
});

test('cadence math marks unlogged, current at 90 days, and service due after that', () => {
  assert.equal(pestDaysBetween('2026-03-17', '2026-06-15'), 90);
  assert.equal(pestDaysBetween('2026-03-16', '2026-06-15'), 91);
  const blank = summarizePestStatus([], TODAY, { hideLindon: false });
  assert.equal(blank.houses.every((house) => house.cadence === 'unlogged'), true);
  assert.equal(blank.openItems, 0);
  assert.equal(blank.openSightings, 0);
  assert.equal(blank.urgent, 0);
  assert.equal(blank.housesCurrent, 0);
  assert.equal(blank.houses.length, 3);

  const onTime = '2026-03-17';
  const late = '2026-03-16';
  const anchor = '2026-06-15';
  let state = emptyPestState();
  state = mustAdd(
    state,
    row({ house: 'river', zoneId: zoneId('river', /Main Lodge/), dateIso: onTime, status: 'resolved' }),
  );
  state = mustAdd(
    state,
    row({ house: 'ranch', zoneId: zoneId('ranch', /foundation/i), dateIso: late, status: 'resolved' }),
  );
  state = mustAdd(
    state,
    row({
      house: 'river',
      zoneId: zoneId('river', /wildlife-safe/),
      kind: 'sighting_report',
      severity: 'watch',
      status: 'open',
      dateIso: anchor,
      note: 'Droppings by the bin enclosure',
    }),
  );
  state = mustAdd(
    state,
    row({
      house: 'ranch',
      zoneId: zoneId('ranch', /pergola/i),
      kind: 'exclusion_repair',
      severity: 'urgent',
      status: 'scheduled',
      dateIso: anchor,
      note: 'Gap under the pergola skirting',
    }),
  );
  state = mustAdd(
    state,
    row({
      house: 'lindon',
      zoneId: zoneId('lindon', /flue/i),
      kind: 'sighting_report',
      severity: 'urgent',
      status: 'open',
      dateIso: anchor,
      note: 'Spider webbing at the flue screen',
    }),
  );
  state = mustAdd(
    state,
    row({
      house: 'river',
      zoneId: zoneId('river', /corridor/i),
      kind: 'perimeter_service',
      severity: 'urgent',
      status: 'resolved',
      dateIso: '2026-01-01',
      note: 'Older corridor sweep already closed',
    }),
  );
  const future = mustAdd(
    emptyPestState(),
    row({ house: 'river', zoneId: zoneId('river', /Main Lodge/), dateIso: '2026-06-16' }),
  );

  const summary = summarizePestStatus(state.records, anchor, { hideLindon: false });
  const river = summary.houses.find((house) => house.house === 'river');
  const ranch = summary.houses.find((house) => house.house === 'ranch');
  const lindon = summary.houses.find((house) => house.house === 'lindon');
  assert.ok(river && ranch && lindon);
  assert.equal(river.cadence, 'current');
  assert.equal(river.daysSince, 90);
  assert.equal(river.lastServiceIso, onTime);
  assert.equal(ranch.cadence, 'service_due');
  assert.equal(ranch.daysSince, 91);
  assert.equal(lindon.cadence, 'unlogged');
  assert.equal(lindon.daysSince, null);
  assert.equal(summary.housesCurrent, 1);
  assert.equal(summary.openSightings, 2);
  assert.equal(summary.openItems, 2);
  assert.equal(summary.urgent, 2);

  const partner = summarizePestStatus(state.records, anchor, { hideLindon: true });
  assert.equal(partner.houses.length, 2);
  assert.equal(partner.houses.some((house) => house.house === 'lindon'), false);
  assert.equal(partner.openSightings, 1);
  assert.equal(partner.urgent, 1);
  assert.equal(partner.openItems, 1);

  const ahead = summarizePestStatus(future.records, anchor, { hideLindon: false });
  assert.equal(ahead.houses.find((house) => house.house === 'river')?.cadence, 'unlogged');
});

test('hideLindon filters records, checkpoints, KPIs, and every export', () => {
  let state = emptyPestState();
  state = mustAdd(state, row({ house: 'river', zoneId: zoneId('river', /Main Lodge/), dateIso: '2026-12-01', note: 'Eaves clear' }));
  state = mustAdd(state, row({ house: 'ranch', zoneId: zoneId('ranch', /casita/i), dateIso: '2026-11-01', note: 'Casita vents clear' }));
  state = mustAdd(state, row({ house: 'lindon', zoneId: zoneId('lindon', /grease/i), dateIso: '2026-10-01', note: 'Porch grease-trap rinsed' }));
  const toggled = toggleProofingCheckpoint(state, 'cp-lindon-flue');
  assert.equal(toggled.ok, true);
  if (!toggled.ok) return;
  state = toggled.state;

  const view = projectPestState(state, { hideLindon: true });
  assert.equal(view.records.some((item) => item.house === 'lindon'), false);
  assert.equal(view.checkpoints.some((item) => item.house === 'lindon'), false);
  assert.equal(listProofingCheckpoints(state, { hideLindon: true }).some((item) => /flue|grease|spider/i.test(item.label)), false);
  const progress = proofingProgress(state.checkpoints, { hideLindon: true });
  assert.equal(progress.total, 10);
  assert.equal(progress.verified, 0);

  const summary = summarizePestStatus(state.records, TODAY, { hideLindon: true });
  assert.equal(summary.houses.length, 2);
  const text = formatPestSummaryText(state, { hideLindon: true, todayIso: TODAY });
  const csv = exportPestCsv(state, { hideLindon: true, todayIso: TODAY });
  const json = exportPestJson(state, { hideLindon: true, todayIso: TODAY });
  for (const body of [text, csv, json]) {
    assert.doesNotMatch(body, /lindon/i);
    assert.match(body, /Use licensed local pest/);
    assert.match(body, /casita/i);
    assert.match(body, /Main Lodge/);
  }
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Utah Mountain Ranch/);
  assert.doesNotMatch(text, /Lindon House/);
  const ownerJson = exportPestJson(state, { hideLindon: false, todayIso: TODAY });
  assert.match(ownerJson, /"house": "lindon"/);
  assert.match(ownerJson, /flue cap/i);
});

test('hideLindon save and reset preserve Lindon rows and refuse mutations', () => {
  const store = memory(
    JSON.stringify({
      version: 1,
      records: [
        {
          id: 'lindon-keep-1',
          house: 'lindon',
          zoneId: 'lindon-foundation',
          kind: 'sighting_report',
          severity: 'watch',
          status: 'open',
          dateIso: '2026-05-01',
          note: 'Call 801-555-0199',
          ownerMark: 'keep-me',
        },
      ],
      checkpoints: [
        {
          id: 'cp-lindon-foundation',
          house: 'lindon',
          verified: true,
          ownerMark: 'keep-check',
        },
      ],
    }),
  );

  const partner = loadPestState(store, { hideLindon: true });
  assert.equal(partner.records.some((item) => item.house === 'lindon'), false);
  assert.equal(partner.checkpoints.some((item) => item.house === 'lindon'), false);

  const deniedAdd = addPestRecord(partner, row({ house: 'lindon', zoneId: 'lindon-foundation', note: 'Ant trail' }), {
    hideLindon: true,
  });
  assert.equal(deniedAdd.ok, false);
  if (!deniedAdd.ok) assert.equal(deniedAdd.reason, 'hidden');
  assert.equal(deniedAdd.state, partner);

  const owner = loadPestState(store);
  const lindon = owner.records.find((item) => item.id === 'lindon-keep-1');
  assert.ok(lindon);
  const deniedEdit = updatePestRecord(owner, lindon.id, { note: 'Changed on the partner desk' }, { hideLindon: true });
  const deniedStatus = setPestStatus(owner, lindon.id, 'resolved', { hideLindon: true });
  const deniedDelete = deletePestRecord(owner, lindon.id, { hideLindon: true });
  const deniedToggle = toggleProofingCheckpoint(owner, 'cp-lindon-foundation', { hideLindon: true });
  for (const denied of [deniedEdit, deniedStatus, deniedDelete, deniedToggle]) {
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, 'hidden');
    assert.equal(denied.state, owner);
  }

  const added = addPestRecord(
    partner,
    row({ house: 'river', zoneId: zoneId('river', /Main Lodge/), dateIso: '2026-12-02', note: 'Eaves walked' }),
    { hideLindon: true },
  );
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const verified = toggleProofingCheckpoint(added.state, 'cp-river-lodge-eaves', { hideLindon: true });
  assert.equal(verified.ok, true);
  if (!verified.ok) return;
  savePestState(store, verified.state, { hideLindon: true });

  const afterEdit = JSON.parse(store.snapshot() ?? '{}') as {
    records: Array<Record<string, unknown>>;
    checkpoints: Array<Record<string, unknown>>;
  };
  const kept = afterEdit.records.find((item) => item.house === 'lindon');
  const keptCheck = afterEdit.checkpoints.find((item) => item.id === 'cp-lindon-foundation');
  assert.ok(kept);
  assert.equal(kept.ownerMark, 'keep-me');
  assert.equal(kept.note, 'Call 801-555-0199');
  assert.equal(kept.dateIso, '2026-05-01');
  assert.ok(keptCheck);
  assert.equal(keptCheck.ownerMark, 'keep-check');
  assert.equal(keptCheck.verified, true);
  assert.equal(afterEdit.records.some((item) => item.house === 'river'), true);
  assert.equal(afterEdit.checkpoints.find((item) => item.id === 'cp-river-lodge-eaves')?.verified, true);

  const reset = resetVisiblePestState(loadPestState(store, { hideLindon: true }), { hideLindon: true });
  savePestState(store, reset, { hideLindon: true });
  const afterReset = JSON.parse(store.snapshot() ?? '{}') as {
    records: Array<Record<string, unknown>>;
    checkpoints: Array<Record<string, unknown>>;
  };
  const keptAfter = afterReset.records.find((item) => item.house === 'lindon');
  const keptCheckAfter = afterReset.checkpoints.find((item) => item.id === 'cp-lindon-foundation');
  assert.ok(keptAfter);
  assert.equal(keptAfter.ownerMark, 'keep-me');
  assert.equal(keptAfter.note, 'Call 801-555-0199');
  assert.equal(afterReset.records.some((item) => item.house === 'river'), false);
  assert.ok(keptCheckAfter);
  assert.equal(keptCheckAfter.verified, true);
  assert.equal(keptCheckAfter.ownerMark, 'keep-check');
  assert.equal(afterReset.checkpoints.find((item) => item.id === 'cp-river-lodge-eaves')?.verified, false);
});

test('scrubber strips phones, emails, prices, door codes, wifi passwords, and wrong-house amenities', () => {
  const river = scrubPestText(
    'Call 801-555-0199 or tech@example.com about $1,250.00. Door code 4412. Wi-Fi password canyon-guest. Pool table in the arcade by the fenced yard.',
    'river',
  );
  assert.doesNotMatch(river, /801-555-0199|tech@example\.com|1,250|4412|canyon-guest|pool table|arcade|fenced yard/i);
  assert.match(river, /Call/);

  const ranch = scrubPestText('Barrel sauna, septic, EV charger, and the riverfront Provo River river-corridor.', 'ranch');
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|provo river|river-corridor/i);
  assert.match(scrubPestText('Pergola hot tub skirting is tight.', 'ranch'), /pergola hot tub skirting is tight/i);

  const lindon = scrubPestText('Hot tub and barrel sauna, septic, EV charger, game room.', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  assert.match(scrubPestText('Flue cap and grease-trap look seated.', 'lindon'), /flue cap and grease-trap look seated/i);
  assert.equal(scrubPestText(42, 'river'), '');
  assert.doesNotMatch(scrubPestText('USD 80 dollars and (801) 555-0100', 'ranch'), /80|801/);
});

test('corrupt storage recovers to empty records and unverified checkpoints', () => {
  for (const raw of ['not json', '{', '[]', 'null', '{"records":"nope"}']) {
    const loaded = loadPestState(memory(raw));
    assert.deepEqual(loaded.records, []);
    assert.equal(loaded.checkpoints.length, PROOFING_CHECKPOINTS.length);
    assert.equal(loaded.checkpoints.every((item) => item.verified === false), true);
  }
  const blocked: PestStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadPestState(blocked).records.length, 0);
  assert.doesNotThrow(() => savePestState(blocked, emptyPestState()));
  const partial = loadPestState(
    memory(
      JSON.stringify({
        records: [
          {
            id: 'river-keep-01',
            house: 'river',
            zoneId: 'river-lodge-eaves-deck',
            kind: 'perimeter_service',
            severity: 'routine',
            status: 'open',
            dateIso: '2026-12-01',
            note: 'Eaves clear',
          },
          { id: 'bad', house: 'river' },
        ],
        checkpoints: [{ id: 'cp-river-lodge-eaves', verified: true }, { id: 'missing', verified: true }],
      }),
    ),
  );
  assert.equal(partial.records.length, 1);
  assert.equal(partial.records[0]?.note, 'Eaves clear');
  assert.equal(partial.checkpoints.find((item) => item.id === 'cp-river-lodge-eaves')?.verified, true);
  assert.equal(partial.checkpoints.filter((item) => item.verified).length, 1);
});

test('add, resolve, and delete records persist across reloads', () => {
  const store = memory();
  const before = PROOFING_CHECKPOINTS.map((item) => item.verified);
  let state = emptyPestState();
  state = mustAdd(
    state,
    row({
      id: 'river-sight-1',
      house: 'river',
      zoneId: zoneId('river', /corridor/i),
      kind: 'sighting_report',
      severity: 'watch',
      status: 'open',
      dateIso: '2026-12-03',
      note: 'Mouse droppings along the river-corridor',
    }),
  );
  const toggled = toggleProofingCheckpoint(state, 'cp-river-corridor');
  assert.equal(toggled.ok, true);
  if (!toggled.ok) return;
  savePestState(store, toggled.state);
  let loaded = loadPestState(store);
  assert.equal(loaded.records.length, 1);
  assert.equal(loaded.records[0]?.status, 'open');
  assert.equal(loaded.records[0]?.note, 'Mouse droppings along the river-corridor');
  assert.equal(loaded.checkpoints.find((item) => item.id === 'cp-river-corridor')?.verified, true);
  assert.deepEqual(
    PROOFING_CHECKPOINTS.map((item) => item.verified),
    before,
  );

  const resolved = setPestStatus(loaded, 'river-sight-1', 'resolved');
  assert.equal(resolved.ok, true);
  if (!resolved.ok) return;
  savePestState(store, resolved.state);
  loaded = loadPestState(store);
  assert.equal(loaded.records[0]?.status, 'resolved');

  const removed = deletePestRecord(loaded, 'river-sight-1');
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  savePestState(store, removed.state);
  loaded = loadPestState(store);
  assert.deepEqual(loaded.records, []);
  assert.equal(loaded.checkpoints.find((item) => item.id === 'cp-river-corridor')?.verified, true);
});

test('CSV quotes commas and quotes and neutralizes formula triggers', () => {
  assert.equal(escapePestCsvCell('=1+1'), "'=1+1");
  assert.equal(escapePestCsvCell('+1+1'), "'+1+1");
  assert.equal(escapePestCsvCell('-10'), "'-10");
  assert.equal(escapePestCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapePestCsvCell('left, right'), '"left, right"');
  assert.equal(escapePestCsvCell('say "hi"'), '"say ""hi"""');

  let state = emptyPestState();
  for (const note of ['=HYPERLINK("http://evil.test")', '+SUM(A1)', '-cmd', '@SUM(A1)', 'left, right', 'say "hi"']) {
    state = mustAdd(
      state,
      row({
        house: 'river',
        zoneId: zoneId('river', /Main Lodge/),
        kind: 'sighting_report',
        dateIso: TODAY,
        note,
      }),
    );
  }
  const csv = exportPestCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /row_type,house,zone,kind,severity,status,date,verified,detail\r\n/);
  assert.match(csv, /Use licensed local pest or Utah wildlife control professionals/);
  assert.match(csv, /"left, right"/);
  assert.match(csv, /"say ""hi"""/);
  for (const line of csv.split(/\r\n/)) {
    if (!line || line.startsWith('row_type,')) continue;
    assert.equal(/^[=+\-@]/.test(line), false, line);
  }
  assert.doesNotMatch(csv, /lindon/i);
});

test('SSR smoke renders the desk and drops Lindon text for a partner session', () => {
  assert.match(UI, /export type PestWildlifeDeskProps = \{/);
  assert.match(UI, /hideLindon\?: boolean/);
  assert.match(UI, /todayIso\?: string/);
  assert.match(UI, /export function PestWildlifeDesk\(\{ hideLindon = false, todayIso \}: PestWildlifeDeskProps\)/);
  assert.match(UI, /data-bot="pest-wildlife-desk"/);
  assert.doesNotMatch(LIB, /\blocalStorage\b|\bwindow\b|\bdocument\b/);
  assert.doesNotMatch(`${LIB}\n${UI}`, /partner spend|partner contribution|construction split|management fee|50\/50|\bTodd\b|\bBrandon\b/i);
  assert.doesNotMatch(`${LIB}\n${UI}`, /orkin|terminix/i);

  const open = renderToStaticMarkup(createElement(PestWildlifeDesk, { hideLindon: false, todayIso: TODAY }));
  const hidden = renderToStaticMarkup(createElement(PestWildlifeDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(open, /data-bot="pest-wildlife-desk"/);
  assert.match(hidden, /data-bot="pest-wildlife-desk"/);
  assert.match(open, /Use licensed local pest or Utah wildlife control professionals/);
  assert.match(hidden, /Use licensed local pest or Utah wildlife control professionals/);
  assert.match(open, /Lindon/);
  assert.match(open, /flue cap/i);
  assert.match(open, /grease-trap/i);
  assert.match(open, /Main Lodge/);
  assert.match(open, /casita/i);
  assert.match(open, /barrel sauna/i);
  assert.match(hidden, /Main Lodge/);
  assert.match(hidden, /barrel sauna/i);
  assert.match(hidden, /casita/i);
  assert.match(hidden, /pergola/i);
  assert.match(hidden, /Unverified/);
  assert.doesNotMatch(hidden, /lindon/i);
  assert.doesNotMatch(hidden, /flue cap|grease-trap|fireplace|spider/i);
  assert.match(open, /No treatments or sightings logged yet/);
  assert.match(hidden, /No treatments or sightings logged yet/);
  assert.equal(PEST_HONESTY_NOTICE.includes('guest-accessible spaces'), true);
});
