import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { FamilyAccessibilityDesk } from '../components/FamilyAccessibilityDesk.tsx';
import { SLEEPS } from './house-stay.ts';
import {
  FAMILY_CATEGORIES,
  FAMILY_CHECKPOINTS,
  FAMILY_CPSC_NOTICE,
  FAMILY_HOUSES,
  FAMILY_STORAGE_KEY,
  HOUSE_CONTEXT,
  addFamilyCheckpoint,
  addIsoDays,
  deleteFamilyCheckpoint,
  deleteFamilyLog,
  escapeFamilyCsvCell,
  evaluateFamilyCheckpoint,
  exportFamilyCsv,
  exportFamilyJson,
  familyAmenityForbidden,
  familyCategoryAllowed,
  familyDeskLead,
  familyTiming,
  formatFamilyBrief,
  isFamilyIso,
  listFamilyAlerts,
  listFamilyCheckpoints,
  listFamilyLogs,
  loadFamilyDesk,
  nextDueIso,
  recordFamilyInspection,
  resetVisibleFamily,
  saveFamilyDesk,
  scrubFamilyText,
  starterFamilyState,
  summarizeFamily,
  visibleFamilyHouses,
  type FamilyCategory,
  type FamilyHouseId,
  type FamilyRecordedStatus,
  type FamilyState,
  type FamilyStore,
  type FamilyWriteResult,
} from './family-accessibility-desk.ts';

const LIB = readFileSync(new URL('./family-accessibility-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/FamilyAccessibilityDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(initial?: string): FamilyStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(FAMILY_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(FAMILY_STORAGE_KEY) ? (data.get(FAMILY_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: FamilyWriteResult): Extract<FamilyWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function checkpointId(house: FamilyHouseId, category: FamilyCategory, slug?: string): string {
  const row = FAMILY_CHECKPOINTS.find(
    (item) => item.house === house && item.category === category && (slug == null || item.id.endsWith(`:${slug}`)),
  );
  if (!row) throw new Error(`missing ${house} ${category}`);
  return row.id;
}

function houseText(house: FamilyHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...FAMILY_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area} ${row.label}`),
  ].join('\n');
}

function withStatus(
  updates: Record<string, { lastCheckedIso: string | null; status: FamilyRecordedStatus }>,
): FamilyState {
  const base = starterFamilyState();
  return {
    checkpoints: base.checkpoints.map((row) => {
      const update = updates[row.id];
      return update ? { ...row, ...update } : row;
    }),
    logs: [],
  };
}

function lindonSlice(raw: string): { checkpoints: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string; id?: string }>;
    logs: Array<{ house?: string; id?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon' || (row.id ?? '').startsWith('lindon:')),
    logs: parsed.logs.filter((row) => row.house === 'lindon' || (row.id ?? '').startsWith('lindon:')),
  };
}

test('starter checkpoints are uninspected, the log is empty, and the CPSC notice is always present', () => {
  assert.equal(FAMILY_STORAGE_KEY, 'uml-family-accessibility-v1');
  assert.equal(FAMILY_CHECKPOINTS.length, 15);
  assert.match(FAMILY_CPSC_NOTICE, /CPSC Recall & Safe-Sleep Notice/);
  assert.match(FAMILY_CPSC_NOTICE, /cpsc\.gov/);
  assert.match(FAMILY_CPSC_NOTICE, /recalls\.gov/);
  assert.match(FAMILY_CPSC_NOTICE, /loose blankets/);
  assert.match(FAMILY_CPSC_NOTICE, /pillows/);
  assert.match(FAMILY_CPSC_NOTICE, /before guest use/);
  assert.doesNotMatch(FAMILY_CPSC_NOTICE, /lindon/i);

  const fresh = starterFamilyState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, 15);
  for (const row of FAMILY_CHECKPOINTS) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.status, 'uninspected');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(evaluateFamilyCheckpoint(row, TODAY), 'uninspected');
    assert.equal(nextDueIso(row.lastCheckedIso, row.cadenceDays), null);
    assert.equal(PHONE.test(`${row.area} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.area} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(row.label), false);
  }
  const summary = summarizeFamily(fresh, { todayIso: TODAY });
  assert.equal(summary.uninspected, 15);
  assert.equal(summary.pass, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.removed, 0);
  assert.equal(summary.total, 15);
  assert.equal(listFamilyLogs(fresh, { todayIso: TODAY }).length, 0);
  assert.equal(listFamilyAlerts(fresh, { todayIso: TODAY }).length, 0);
  const brief = formatFamilyBrief(fresh, { todayIso: TODAY });
  const partnerBrief = formatFamilyBrief(fresh, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Turnover Safety & Family-Gear Brief/);
  assert.match(brief, /CPSC Recall & Safe-Sleep Notice/);
  assert.match(brief, /cpsc\.gov/);
  assert.match(brief, /Inspection log is empty/);
  assert.match(partnerBrief, /cpsc\.gov/);
  assert.match(partnerBrief, /recalls\.gov/);
  assert.match(partnerBrief, /loose blankets/);
  const parsed = JSON.parse(exportFamilyJson(fresh, { todayIso: TODAY })) as {
    cpscNotice: string;
    logs: unknown[];
    summary: { uninspected: number };
  };
  assert.equal(parsed.cpscNotice, FAMILY_CPSC_NOTICE);
  assert.equal(parsed.logs.length, 0);
  assert.equal(parsed.summary.uninspected, 15);
  assert.match(exportFamilyCsv(fresh, { todayIso: TODAY }), /cpsc\.gov/);
  const empty = loadFamilyDesk(memoryStore(), { todayIso: TODAY });
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'uninspected'), true);
  assert.doesNotMatch(LIB + DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB + DESK, /\$\d/);
  assert.doesNotMatch(LIB + DESK, /Graco|Chicco|Fisher-Price|Britax|UPPAbaby|Evenflo|BabyBjorn|Ingenuity/i);
  assert.doesNotMatch(LIB + DESK, /50\s*\/\s*50|partner contribution|equity split/i);
});

test('house-truth boundaries reject a River yard gate and keep hot tubs, the casita, and the porch on the right houses', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Rec Wing/);
  assert.match(river, new RegExp(`up to ${SLEEPS.river} guests`));
  assert.match(river, /pack-n-play/i);
  assert.match(river, /snug-mattress/i);
  assert.match(river, /high-chair harness/i);
  assert.match(river, /non-slip/i);
  assert.match(river, /stair-handrail/i);
  assert.match(river, /night-lights/i);
  assert.match(river, /heated-garage/i);
  assert.match(river, /heated garage/i);
  assert.match(river, /hot-tub cover/i);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade|casita|pergola|covered porch/i);

  assert.match(ranch, /foothill/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, new RegExp(`up to ${SLEEPS.ranch} guests`));
  assert.match(ranch, /CPSC recall/i);
  assert.match(ranch, /high-chair buckle/i);
  assert.match(ranch, /self-closing/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /hot-tub cover/i);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|riverbank|\briver\b|covered porch|\blindon\b/i);

  assert.match(lindon, new RegExp(`up to ${SLEEPS.lindon} guests`));
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /step-edge/i);
  assert.match(lindon, /hallway night-lights/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /portable crib/i);
  assert.match(lindon, /high-chair/i);
  assert.match(lindon, /snug-mattress/i);
  assert.doesNotMatch(lindon, /hot tub|hot-tub|barrel sauna|septic|ev charger|game room|pergola|casita|main lodge/i);

  assert.equal(FAMILY_CHECKPOINTS.filter((row) => row.house === 'river').length, 5);
  assert.equal(FAMILY_CHECKPOINTS.filter((row) => row.house === 'ranch').length, 5);
  assert.equal(FAMILY_CHECKPOINTS.filter((row) => row.house === 'lindon').length, 5);
  const hotTubHouses = FAMILY_CHECKPOINTS.filter((row) => /hot-tub/i.test(`${row.area} ${row.label}`)).map((row) => row.house);
  assert.deepEqual([...hotTubHouses].sort(), ['ranch', 'river']);
  assert.equal(FAMILY_CHECKPOINTS.some((row) => row.house === 'lindon' && /hot-tub|hot tub/i.test(`${row.area} ${row.label}`)), false);
  assert.deepEqual(
    FAMILY_CHECKPOINTS.filter((row) => /covered porch/i.test(`${row.area} ${row.label}`)).map((row) => row.house),
    ['lindon'],
  );
  assert.deepEqual(
    [...new Set(FAMILY_CHECKPOINTS.filter((row) => /detached casita/i.test(`${row.area} ${row.label}`)).map((row) => row.house))],
    ['ranch'],
  );
  for (const house of FAMILY_HOUSES) {
    for (const category of FAMILY_CATEGORIES) {
      const allowed = familyCategoryAllowed(house, category);
      assert.equal(allowed, category === 'yard_gate_safety' ? house !== 'river' : true);
    }
  }
  assert.equal(
    listFamilyCheckpoints(starterFamilyState(), { house: 'river', category: 'yard_gate_safety', todayIso: TODAY }).length,
    0,
  );
  const yard = addFamilyCheckpoint(
    starterFamilyState(),
    { house: 'river', category: 'yard_gate_safety', area: 'Side path', label: 'Latch check' },
    { todayIso: TODAY },
  );
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'house_rule');
  const fenced = recordFamilyInspection(
    starterFamilyState(),
    {
      checkpointId: checkpointId('river', 'baby_sleep_gear'),
      result: 'pass',
      notes: 'Checked the fenced yard gate too',
    },
    { todayIso: TODAY },
  );
  assert.equal(fenced.ok, false);
  if (!fenced.ok) assert.equal(fenced.reason, 'amenity');
  const tub = recordFamilyInspection(
    starterFamilyState(),
    {
      checkpointId: checkpointId('lindon', 'bath_traction_rails'),
      result: 'pass',
      notes: 'Hot tub cover locked',
    },
    { todayIso: TODAY },
  );
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');
  const sauna = recordFamilyInspection(
    starterFamilyState(),
    {
      checkpointId: checkpointId('ranch', 'feeding_highchair'),
      result: 'pass',
      notes: 'Barrel sauna is warm',
    },
    { todayIso: TODAY },
  );
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');
});

test('cadence math is deterministic in UTC, including month and leap-day edges', () => {
  assert.equal(isFamilyIso('2026-07-15'), true);
  assert.equal(isFamilyIso('2026-02-29'), false);
  assert.equal(isFamilyIso('2024-02-29'), true);
  assert.equal(isFamilyIso('2026-02-31'), false);
  assert.equal(addIsoDays('2025-12-31', 1), '2026-01-01');
  assert.equal(addIsoDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addIsoDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addIsoDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addIsoDays('2025-02-28', 1), '2025-03-01');
  assert.equal(addIsoDays('2026-02-31', 1), null);
  assert.equal(addIsoDays('2026-07-15', 1.5), null);
  assert.equal(nextDueIso(null, 30), null);
  assert.equal(nextDueIso('2026-07-15', 30), '2026-08-14');
  assert.equal(nextDueIso('2026-07-01', 30), '2026-07-31');

  const sameDay = familyTiming({ lastCheckedIso: TODAY, status: 'pass', cadenceDays: 30 }, TODAY);
  assert.equal(sameDay.status, 'pass');
  assert.equal(sameDay.daysSince, 0);
  assert.equal(sameDay.daysRemaining, 30);
  assert.equal(sameDay.nextDueIso, '2026-08-14');

  const passing = familyTiming({ lastCheckedIso: '2026-07-01', status: 'pass', cadenceDays: 30 }, TODAY);
  assert.equal(passing.status, 'pass');
  assert.equal(passing.daysSince, 14);
  assert.equal(passing.daysRemaining, 16);
  assert.equal(passing.nextDueIso, '2026-07-31');

  const dueSoon = familyTiming({ lastCheckedIso: '2026-06-29', status: 'pass', cadenceDays: 30 }, TODAY);
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.daysSince, 16);
  assert.equal(dueSoon.daysRemaining, 14);
  assert.equal(dueSoon.nextDueIso, '2026-07-29');

  const dueToday = familyTiming({ lastCheckedIso: '2026-06-15', status: 'pass', cadenceDays: 30 }, TODAY);
  assert.equal(dueToday.status, 'due_soon');
  assert.equal(dueToday.daysRemaining, 0);
  assert.equal(dueToday.nextDueIso, '2026-07-15');

  const overdue = familyTiming({ lastCheckedIso: '2026-06-14', status: 'pass', cadenceDays: 30 }, TODAY);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysSince, 31);
  assert.equal(overdue.nextDueIso, '2026-07-14');

  const leapDue = familyTiming({ lastCheckedIso: '2024-02-28', status: 'pass', cadenceDays: 1 }, '2024-02-29');
  assert.equal(leapDue.status, 'due_soon');
  assert.equal(leapDue.nextDueIso, '2024-02-29');
  const leapOver = familyTiming({ lastCheckedIso: '2024-02-28', status: 'pass', cadenceDays: 1 }, '2024-03-01');
  assert.equal(leapOver.status, 'overdue');
  assert.equal(leapOver.nextDueIso, '2024-02-29');

  const future = familyTiming({ lastCheckedIso: '2026-07-20', status: 'pass', cadenceDays: 30 }, TODAY);
  assert.equal(future.status, 'pass');
  assert.equal(future.nextDueIso, '2026-08-19');

  const removed = familyTiming({ lastCheckedIso: '2020-01-01', status: 'removed_from_service', cadenceDays: 30 }, TODAY);
  assert.equal(removed.status, 'removed_from_service');
  assert.equal(removed.nextDueIso, null);
  assert.equal(removed.daysRemaining, null);
  assert.equal((removed.daysSince ?? 0) > 30, true);

  const blank = familyTiming({ lastCheckedIso: TODAY, status: 'uninspected', cadenceDays: 30 }, TODAY);
  assert.equal(blank.status, 'uninspected');
  assert.equal(blank.nextDueIso, null);
  assert.equal(evaluateFamilyCheckpoint({ lastCheckedIso: null, status: 'pass', cadenceDays: 30 }, TODAY), 'uninspected');
});

test('a pass or removal updates the checkpoint and round-trips through storage', () => {
  const riverId = checkpointId('river', 'baby_sleep_gear');
  const recorded = must(
    recordFamilyInspection(
      starterFamilyState(),
      {
        checkpointId: riverId,
        result: 'pass',
        checkedIso: '2026-07-01',
        inspector: 'Housekeeping lead',
        notes: 'Latch holds and the mattress is snug.',
      },
      { todayIso: TODAY },
    ),
  );
  const listed = listFamilyCheckpoints(recorded.state, { todayIso: TODAY }).find((row) => row.id === riverId);
  assert.equal(listed?.status, 'pass');
  assert.equal(listed?.recordedStatus, 'pass');
  assert.equal(listed?.lastCheckedIso, '2026-07-01');
  assert.equal(listed?.nextDueIso, '2026-07-31');
  assert.equal(listFamilyLogs(recorded.state, { todayIso: TODAY }).length, 1);
  assert.match(listFamilyLogs(recorded.state)[0]?.notes ?? '', /mattress is snug/);

  const store = memoryStore();
  saveFamilyDesk(store, recorded.state, { todayIso: TODAY });
  const loaded = loadFamilyDesk(store, { todayIso: TODAY });
  assert.equal(listFamilyCheckpoints(loaded, { todayIso: TODAY }).find((row) => row.id === riverId)?.status, 'pass');
  assert.equal(JSON.parse(store.raw() ?? '{}').version, 1);

  const cleared = must(deleteFamilyLog(loaded, listFamilyLogs(loaded)[0]?.id ?? '', { todayIso: TODAY }));
  assert.equal(listFamilyLogs(cleared.state).length, 0);
  assert.equal(listFamilyCheckpoints(cleared.state, { todayIso: TODAY }).find((row) => row.id === riverId)?.status, 'uninspected');
  assert.equal(listFamilyCheckpoints(cleared.state, { todayIso: TODAY }).find((row) => row.id === riverId)?.lastCheckedIso, null);

  const feedingId = checkpointId('ranch', 'feeding_highchair');
  const removed = must(
    recordFamilyInspection(
      starterFamilyState(),
      { checkpointId: feedingId, result: 'removed_from_service', checkedIso: '2026-01-01' },
      { todayIso: TODAY },
    ),
  );
  const removedRow = listFamilyCheckpoints(removed.state, { todayIso: TODAY }).find((row) => row.id === feedingId);
  assert.equal(removedRow?.status, 'removed_from_service');
  assert.equal(removedRow?.nextDueIso, null);
  const restored = must(
    recordFamilyInspection(
      removed.state,
      { checkpointId: feedingId, result: 'pass', checkedIso: '2026-07-10' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(listFamilyCheckpoints(restored.state, { todayIso: TODAY }).find((row) => row.id === feedingId)?.status, 'pass');
  const badDate = recordFamilyInspection(
    starterFamilyState(),
    { checkpointId: riverId, result: 'pass', checkedIso: '2026-02-31' },
    { todayIso: TODAY },
  );
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
  const missing = recordFamilyInspection(starterFamilyState(), { checkpointId: 'river:missing', result: 'pass' }, { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
});

test('custom items can be added and removed, while starters and a River yard gate stay protected', () => {
  const starter = starterFamilyState();
  const blocked = addFamilyCheckpoint(
    starter,
    { house: 'river', category: 'yard_gate_safety', area: 'Side path', label: 'Self-closing latch' },
    { todayIso: TODAY },
  );
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'house_rule');
  assert.equal(blocked.state.checkpoints.length, 15);

  const amenity = addFamilyCheckpoint(
    starter,
    { house: 'river', category: 'baby_sleep_gear', area: 'Closet', label: 'Fenced yard storage' },
    { todayIso: TODAY },
  );
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');

  const badCadence = addFamilyCheckpoint(
    starter,
    { house: 'ranch', category: 'baby_sleep_gear', area: 'Closet', label: 'Step stool', cadenceDays: 0 },
    { todayIso: TODAY },
  );
  assert.equal(badCadence.ok, false);
  if (!badCadence.ok) assert.equal(badCadence.reason, 'invalid');
  const badCategory = addFamilyCheckpoint(
    starter,
    { house: 'ranch', category: 'sauna', area: 'Yard', label: 'Latch check' },
    { todayIso: TODAY },
  );
  assert.equal(badCategory.ok, false);
  if (!badCategory.ok) assert.equal(badCategory.reason, 'invalid');

  const added = must(
    addFamilyCheckpoint(
      starter,
      {
        house: 'ranch',
        category: 'yard_gate_safety',
        area: 'Fenced yard',
        label: 'Extra gate latch',
        cadenceDays: 45,
        notes: 'South gate.',
      },
      { todayIso: TODAY },
    ),
  );
  const custom = listFamilyCheckpoints(added.state, { todayIso: TODAY }).find((row) => row.id === added.id);
  assert.equal(custom?.custom, true);
  assert.equal(custom?.status, 'uninspected');
  assert.equal(custom?.lastCheckedIso, null);
  assert.equal(custom?.cadenceDays, 45);
  assert.equal(custom?.house, 'ranch');
  assert.equal(custom?.category, 'yard_gate_safety');
  const inspected = must(
    recordFamilyInspection(added.state, { checkpointId: added.id, result: 'pass', checkedIso: TODAY }, { todayIso: TODAY }),
  );
  assert.equal(listFamilyLogs(inspected.state).some((row) => row.checkpointId === added.id), true);
  const removed = must(deleteFamilyCheckpoint(inspected.state, added.id, { todayIso: TODAY }));
  assert.equal(removed.state.checkpoints.some((row) => row.id === added.id), false);
  assert.equal(removed.state.logs.some((row) => row.checkpointId === added.id), false);
  assert.equal(removed.state.checkpoints.length, 15);

  const starterId = checkpointId('river', 'baby_sleep_gear');
  const protect = deleteFamilyCheckpoint(starter, starterId, { todayIso: TODAY });
  assert.equal(protect.ok, false);
  if (!protect.ok) assert.equal(protect.reason, 'protected');
  assert.equal(protect.state.checkpoints.some((row) => row.id === starterId), true);
});

test('hideLindon omits that house from lists, the brief, CSV, and JSON', () => {
  const owner = starterFamilyState();
  const partner = starterFamilyState({ hideLindon: true });
  assert.equal(partner.checkpoints.length, 10);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.deepEqual(visibleFamilyHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleFamilyHouses(false), ['river', 'ranch', 'lindon']);
  assert.equal(listFamilyCheckpoints(owner, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);
  assert.equal(listFamilyLogs(owner, { hideLindon: true }).some((row) => row.house === 'lindon'), false);
  assert.equal(summarizeFamily(owner, { hideLindon: true, todayIso: TODAY }).uninspected, 10);
  assert.equal(summarizeFamily(owner, { hideLindon: true, todayIso: TODAY }).total, 10);
  assert.doesNotMatch(familyDeskLead(true), /lindon/i);
  assert.match(familyDeskLead(false), /Lindon House/);
  assert.match(familyDeskLead(true), /step stools/);
  assert.match(familyDeskLead(true), /grab bars/);

  const brief = formatFamilyBrief(owner, { hideLindon: true, todayIso: TODAY });
  const csv = exportFamilyCsv(owner, { hideLindon: true, todayIso: TODAY });
  const json = exportFamilyJson(owner, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /detached casita/i);
  assert.match(brief, /hot-tub cover/i);
  assert.match(brief, /cpsc\.gov/);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(brief, /covered porch/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(csv, /covered porch/i);
  assert.match(csv, /cpsc\.gov/);
  assert.doesNotMatch(json, /lindon/i);
  assert.doesNotMatch(json, /covered porch/i);
  const parsed = JSON.parse(json) as { summary: { uninspected: number }; partnerView: boolean; cpscNotice: string };
  assert.equal(parsed.summary.uninspected, 10);
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.cpscNotice, FAMILY_CPSC_NOTICE);
  assert.match(formatFamilyBrief(owner, { todayIso: TODAY }), /Lindon House/);
  assert.match(formatFamilyBrief(owner, { todayIso: TODAY }), /covered porch/i);
  assert.equal(listFamilyCheckpoints(owner, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
});

test('hideLindon preserves stored rows and refuses writes against that house', () => {
  const lindonId = checkpointId('lindon', 'baby_sleep_gear');
  const riverId = checkpointId('river', 'entry_lighting_steps');
  const starter = starterFamilyState();
  const seeded = {
    version: 1,
    checkpoints: starter.checkpoints.map((row) =>
      row.id === lindonId
        ? { ...row, lastCheckedIso: '2026-05-01', status: 'pass', notes: 'porch latch marker', auditMark: 'keep-me' }
        : row,
    ),
    logs: [
      {
        id: 'lindon:log-1',
        checkpointId: lindonId,
        house: 'lindon',
        category: 'baby_sleep_gear',
        result: 'pass',
        checkedIso: '2026-05-01',
        inspector: 'Owner',
        notes: 'kept log',
        auditMark: 'keep-log',
      },
    ],
  };
  const store = memoryStore(JSON.stringify(seeded));
  const snapshot = lindonSlice(store.raw() ?? '');
  const partner = loadFamilyDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(formatFamilyBrief(partner, { hideLindon: true, todayIso: TODAY }), /porch latch marker|lindon/i);

  const input = starterFamilyState();
  const before = input.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso;
  const refused = recordFamilyInspection(
    input,
    { checkpointId: lindonId, result: 'removed_from_service', checkedIso: TODAY },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  assert.equal(input.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso, before);
  assert.equal(refused.state.checkpoints.some((row) => row.house === 'lindon'), false);

  const added = addFamilyCheckpoint(
    partner,
    { house: 'lindon', category: 'baby_sleep_gear', area: 'Nursery', label: 'Extra pack-n-play latch' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(added.ok, false);
  if (!added.ok) assert.equal(added.reason, 'hidden');
  const deleted = deleteFamilyCheckpoint(starter, lindonId, { hideLindon: true, todayIso: TODAY });
  assert.equal(deleted.ok, false);
  if (!deleted.ok) assert.equal(deleted.reason, 'hidden');
  const logDelete = deleteFamilyLog(starter, 'lindon:log-1', { hideLindon: true, todayIso: TODAY });
  assert.equal(logDelete.ok, false);
  if (!logDelete.ok) assert.equal(logDelete.reason, 'hidden');

  const recorded = must(
    recordFamilyInspection(
      partner,
      { checkpointId: riverId, result: 'pass', checkedIso: '2026-07-02', notes: 'Night-lights are on.' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  saveFamilyDesk(store, recorded.state, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const raw = JSON.parse(store.raw() ?? '{}') as {
    checkpoints: Array<{ id?: string; lastCheckedIso?: string; auditMark?: string }>;
    logs: Array<{ id?: string; auditMark?: string }>;
  };
  assert.equal(raw.checkpoints.find((row) => row.id === lindonId)?.auditMark, 'keep-me');
  assert.equal(raw.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso, '2026-05-01');
  assert.equal(raw.logs.find((row) => row.id === 'lindon:log-1')?.auditMark, 'keep-log');
  assert.equal(raw.checkpoints.find((row) => row.id === riverId)?.lastCheckedIso, '2026-07-02');

  const reset = resetVisibleFamily(loadFamilyDesk(store, { hideLindon: true, todayIso: TODAY }), {
    hideLindon: true,
    todayIso: TODAY,
  });
  assert.equal(reset.checkpoints.find((row) => row.id === riverId)?.lastCheckedIso, null);
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  saveFamilyDesk(store, reset, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const ownerAgain = loadFamilyDesk(store, { todayIso: TODAY });
  assert.equal(ownerAgain.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso, '2026-05-01');
  assert.equal(ownerAgain.logs.some((row) => row.house === 'lindon'), true);
  assert.doesNotMatch(formatFamilyBrief(reset, { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('scrubber removes secrets and amenities that do not belong on the house', () => {
  const river = scrubFamilyText(
    'Latch checked. Door code is 4821. Lockbox PIN is 9090. Wi-Fi password is canyon-secret. Email owner@example.com. Call 801-555-0199. Paid $25. Fenced yard pool table in the arcade. Covered porch and detached casita pergola.',
    'river',
  );
  assert.match(river, /Latch checked/);
  assert.doesNotMatch(river, /4821|9090|canyon-secret|example\.com|801|\$|25|fenced|pool|arcade|covered porch|casita|pergola/i);

  const ranch = scrubFamilyText(
    'Gate checked. Barrel sauna by the riverbank. EV charger and septic. Lindon covered porch.',
    'ranch',
  );
  assert.match(ranch, /Gate checked/);
  assert.doesNotMatch(ranch, /sauna|river|ev charger|septic|lindon|covered porch/i);

  const lindon = scrubFamilyText(
    'Covered porch step light. No hot tub, barrel sauna, game room, or EV charger.',
    'lindon',
  );
  assert.match(lindon, /Covered porch/);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|ev charger/i);

  assert.equal(familyAmenityForbidden('river', 'Fenced yard'), true);
  assert.equal(familyAmenityForbidden('river', 'Hot-tub cover lock'), false);
  assert.equal(familyAmenityForbidden('river', 'Detached casita'), true);
  assert.equal(familyAmenityForbidden('river', 'Pergola shade'), true);
  assert.equal(familyAmenityForbidden('ranch', 'Detached casita gate'), false);
  assert.equal(familyAmenityForbidden('ranch', 'Pergola hot-tub'), false);
  assert.equal(familyAmenityForbidden('ranch', 'Barrel sauna night'), true);
  assert.equal(familyAmenityForbidden('ranch', 'Walk to the riverbank'), true);
  assert.equal(familyAmenityForbidden('ranch', 'Game room'), false);
  assert.equal(familyAmenityForbidden('lindon', 'Hot tub night'), true);
  assert.equal(familyAmenityForbidden('lindon', 'Covered porch light'), false);
  assert.equal(familyAmenityForbidden('river', 'EV charger'), false);
  assert.equal(scrubFamilyText(null, 'river'), '');
  assert.equal(scrubFamilyText('   ', 'ranch'), '');
});

test('CSV quotes special cells and neutralizes formula prefixes', () => {
  assert.equal(escapeFamilyCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeFamilyCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeFamilyCsvCell('-sum'), "'-sum");
  assert.equal(escapeFamilyCsvCell('@evil'), "'@evil");
  assert.equal(escapeFamilyCsvCell('Checked, latch'), '"Checked, latch"');
  assert.equal(escapeFamilyCsvCell('He said "clear"'), '"He said ""clear"""');

  const notes = ['=1+1', '+cmd', '-sum', '@evil'] as const;
  const ids = [
    checkpointId('river', 'baby_sleep_gear'),
    checkpointId('river', 'feeding_highchair'),
    checkpointId('river', 'bath_traction_rails', 'lodge-mats'),
    checkpointId('river', 'entry_lighting_steps'),
  ];
  let state = starterFamilyState();
  for (let index = 0; index < notes.length; index += 1) {
    state = must(
      recordFamilyInspection(
        state,
        { checkpointId: ids[index] ?? '', result: 'pass', checkedIso: '2026-07-01', notes: notes[index] },
        { todayIso: TODAY },
      ),
    ).state;
  }
  state = must(
    addFamilyCheckpoint(
      state,
      { house: 'ranch', category: 'baby_sleep_gear', area: 'Hall closet', label: 'Baby, "gate"' },
      { todayIso: TODAY },
    ),
  ).state;
  const csv = exportFamilyCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'-sum/);
  assert.match(csv, /'@evil/);
  assert.match(csv, /"Baby, ""gate"""/);
  assert.match(csv, /record,id,house,/);
  for (const line of csv.trim().split('\n').slice(1)) {
    for (const cell of line.split(',')) {
      const inner = cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
      assert.doesNotMatch(inner, /^[=+\-@]/);
    }
  }
  assert.doesNotMatch(exportFamilyCsv(starterFamilyState(), { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('corrupt or throwing storage recovers to the empty starter without clobbering a partner read', () => {
  const garbage = memoryStore('{');
  const loaded = loadFamilyDesk(garbage, { todayIso: TODAY });
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'uninspected'), true);
  assert.equal(garbage.raw(), '{');
  const partner = loadFamilyDesk(garbage, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  saveFamilyDesk(garbage, partner, { hideLindon: true, todayIso: TODAY });
  assert.equal(garbage.raw(), '{');

  const wrongVersion = memoryStore(JSON.stringify({ version: 2, checkpoints: [], logs: [] }));
  assert.equal(loadFamilyDesk(wrongVersion, { todayIso: TODAY }).logs.length, 0);
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);
  saveFamilyDesk(wrongVersion, starterFamilyState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);

  const missing = memoryStore(JSON.stringify({ version: 1, checkpoints: {} }));
  assert.equal(loadFamilyDesk(missing, { todayIso: TODAY }).checkpoints.length, 15);

  const messy = memoryStore(
    JSON.stringify({
      version: 1,
      checkpoints: [
        { id: 'nope', house: 'river', category: 'yard_gate_safety', custom: true, label: 'Fenced yard', area: 'Yard' },
        {
          id: 'custom:river:9',
          house: 'river',
          category: 'yard_gate_safety',
          custom: true,
          area: 'Yard',
          label: 'Side gate latch',
          cadenceDays: 30,
          lastCheckedIso: null,
          status: 'uninspected',
          notes: '',
        },
        {
          id: 'river:baby_sleep_gear:pack-n-play',
          house: 'river',
          lastCheckedIso: '2026-07-01',
          status: 'pass',
          notes: 'Door code is 9999',
        },
      ],
      logs: [{ id: 'bad', house: 'ranch' }],
    }),
  );
  const recovered = loadFamilyDesk(messy, { todayIso: TODAY });
  assert.equal(recovered.checkpoints.length, 15);
  assert.equal(recovered.logs.length, 0);
  const row = recovered.checkpoints.find((item) => item.id === 'river:baby_sleep_gear:pack-n-play');
  assert.equal(row?.status, 'pass');
  assert.equal(row?.lastCheckedIso, '2026-07-01');
  assert.equal(row?.notes, '');
  assert.equal(recovered.checkpoints.some((item) => item.house === 'river' && item.category === 'yard_gate_safety'), false);

  const throwing: FamilyStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.equal(loadFamilyDesk(throwing, { todayIso: TODAY }).logs.length, 0);
  assert.doesNotThrow(() => saveFamilyDesk(throwing, starterFamilyState(), { todayIso: TODAY }));
  assert.doesNotThrow(() => saveFamilyDesk(throwing, starterFamilyState(), { hideLindon: true, todayIso: TODAY }));
});

test('SSR renders the owner desk and a partner desk with no hidden-house copy', () => {
  const owner = renderToStaticMarkup(createElement(FamilyAccessibilityDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(FamilyAccessibilityDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="family-accessibility-desk"/);
  assert.match(owner, /data-storage-key="uml-family-accessibility-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-bot="family-accessibility-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, /Main Lodge/);
  assert.match(owner, /Rec Wing/);
  assert.match(owner, /Recreation Wing/);
  assert.match(owner, /heated-garage/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /hot-tub cover/i);
  assert.match(owner, /pergola/i);
  assert.match(owner, /fenced yard/i);
  assert.match(owner, /cpsc\.gov/);
  assert.match(owner, /recalls\.gov/);
  assert.match(owner, /loose blankets/);
  assert.match(owner, /pillows/);
  assert.match(owner, /step stools/);
  assert.match(owner, /Uninspected/);
  assert.match(owner, /Inspection log is empty/);
  assert.match(owner, /No overdue, due-soon, or removed gear/);
  assert.match(owner, /data-bot="family-accessibility-kpi-uninspected"[^>]*data-count="15"/);
  assert.equal(owner.match(/data-status="uninspected"/g)?.length, 15);
  assert.doesNotMatch(owner, /pool table|arcade|barrel sauna|septic|ev charger|game room/i);
  assert.doesNotMatch(owner, PRICE);
  assert.doesNotMatch(owner, PHONE);

  assert.match(partner, /data-bot="family-accessibility-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /Rec Wing/);
  assert.match(partner, /heated-garage/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /hot-tub cover/i);
  assert.match(partner, /pergola/i);
  assert.match(partner, /fenced yard/i);
  assert.match(partner, /cpsc\.gov/);
  assert.match(partner, /loose blankets/);
  assert.match(partner, /Inspection log is empty/);
  assert.match(partner, /data-bot="family-accessibility-kpi-uninspected"[^>]*data-count="10"/);
  assert.equal(partner.match(/data-status="uninspected"/g)?.length, 10);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /data-bot="family-accessibility-house-lindon"/);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /pool table|arcade|barrel sauna|septic|ev charger|game room/i);
  assert.doesNotMatch(partner, PRICE);
  assert.doesNotMatch(partner, PHONE);
  assert.doesNotMatch(owner + partner, /50\s*\/\s*50|partner contribution/i);
});

test('KPI counts follow pass, due soon, overdue, and removed without returning removed gear to the cadence', () => {
  const passId = checkpointId('river', 'baby_sleep_gear');
  const dueId = checkpointId('river', 'feeding_highchair');
  const overdueId = checkpointId('river', 'bath_traction_rails', 'lodge-mats');
  const removedId = checkpointId('river', 'bath_traction_rails', 'hot-tub-cover');
  const state = withStatus({
    [passId]: { lastCheckedIso: '2026-07-01', status: 'pass' },
    [dueId]: { lastCheckedIso: '2026-06-29', status: 'pass' },
    [overdueId]: { lastCheckedIso: '2026-01-01', status: 'pass' },
    [removedId]: { lastCheckedIso: '2026-01-01', status: 'removed_from_service' },
  });
  const summary = summarizeFamily(state, { todayIso: TODAY });
  assert.equal(summary.total, 15);
  assert.equal(summary.pass, 1);
  assert.equal(summary.dueSoon, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.removed, 1);
  assert.equal(summary.uninspected, 11);
  assert.equal(summary.pass + summary.dueSoon + summary.overdue + summary.uninspected + summary.removed, summary.total);

  const removed = listFamilyCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === removedId);
  assert.equal(removed?.status, 'removed_from_service');
  assert.equal(removed?.nextDueIso, null);
  const overdue = listFamilyCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === overdueId);
  assert.equal(overdue?.status, 'overdue');
  assert.equal(overdue?.nextDueIso, '2026-04-01');
  const alerts = listFamilyAlerts(state, { todayIso: TODAY });
  assert.equal(alerts.length, 3);
  assert.equal(alerts.some((row) => row.status === 'pass' || row.status === 'uninspected'), false);
  assert.deepEqual(
    alerts.map((row) => row.status),
    ['overdue', 'due_soon', 'removed_from_service'],
  );

  const partner = summarizeFamily(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.total, 10);
  assert.equal(partner.pass, 1);
  assert.equal(partner.dueSoon, 1);
  assert.equal(partner.overdue, 1);
  assert.equal(partner.removed, 1);
  assert.equal(partner.uninspected, 6);
  assert.doesNotMatch(formatFamilyBrief(state, { hideLindon: true, todayIso: TODAY }), /lindon/i);
  assert.match(formatFamilyBrief(state, { hideLindon: true, todayIso: TODAY }), /Overdue/);
  assert.match(formatFamilyBrief(state, { hideLindon: true, todayIso: TODAY }), /Removed from service/);
});
