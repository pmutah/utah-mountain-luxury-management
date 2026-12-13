import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { BathAmenitiesDesk } from '../components/BathAmenitiesDesk.tsx';
import { SLEEPS } from './house-stay.ts';
import {
  BATH_CATEGORIES,
  BATH_CHECKPOINTS,
  BATH_GFCI_NOTICE,
  BATH_HOUSES,
  BATH_STORAGE_KEY,
  HOUSE_CONTEXT,
  addBathCheckpoint,
  addIsoDays,
  bathAmenityForbidden,
  bathCategoryAllowed,
  bathDeskLead,
  bathTiming,
  deleteBathCheckpoint,
  deleteBathLog,
  escapeBathCsvCell,
  evaluateBathCheckpoint,
  exportBathCsv,
  exportBathJson,
  formatBathBrief,
  isBathIso,
  listBathAlerts,
  listBathCheckpoints,
  listBathLogs,
  loadBathAmenitiesDesk,
  nextDueIso,
  recordBathCheck,
  resetVisibleBath,
  saveBathAmenitiesDesk,
  scrubBathText,
  starterBathState,
  summarizeBath,
  visibleBathHouses,
  type BathCategory,
  type BathHouseId,
  type BathRecordedStatus,
  type BathState,
  type BathStore,
  type BathWriteResult,
} from './bath-amenities-desk.ts';

const LIB = readFileSync(new URL('./bath-amenities-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/BathAmenitiesDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;
const HOUSE_HEADERS = ['Provo Canyon River House', 'Utah Mountain Ranch', 'Lindon House', 'Sanitize and refill log'];

function memoryStore(initial?: string): BathStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(BATH_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(BATH_STORAGE_KEY) ? (data.get(BATH_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: BathWriteResult): Extract<BathWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function checkpointId(house: BathHouseId, category: BathCategory, slug?: string): string {
  const row = BATH_CHECKPOINTS.find(
    (item) => item.house === house && item.category === category && (slug == null || item.id.endsWith(`:${slug}`)),
  );
  if (!row) throw new Error(`missing ${house} ${category}`);
  return row.id;
}

function houseText(house: BathHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...BATH_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area} ${row.label}`),
  ].join('\n');
}

function houseSection(brief: string, header: string): string {
  const lines = brief.split('\n');
  const start = lines.findIndex((line) => line === header);
  if (start < 0) return '';
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (HOUSE_HEADERS.includes(lines[index] ?? '')) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

function articles(html: string, house: string): string {
  return [...html.matchAll(new RegExp(`<article\\b[^>]*data-house="${house}"[\\s\\S]*?</article>`, 'g'))]
    .map((match) => match[0])
    .join('\n');
}

function withStatus(
  updates: Record<string, { lastCheckedIso: string | null; status: BathRecordedStatus }>,
): BathState {
  const base = starterBathState();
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

test('starter checkpoints are unverified, the sanitize log is empty, and no brands or prices are invented', () => {
  assert.equal(BATH_STORAGE_KEY, 'uml-bath-amenities-v1');
  assert.equal(BATH_CHECKPOINTS.length, 13);
  assert.match(BATH_GFCI_NOTICE, /Hair-Dryer GFCI Notice/);
  assert.match(BATH_GFCI_NOTICE, /test button/);
  assert.match(BATH_GFCI_NOTICE, /lint screen/);
  assert.match(BATH_GFCI_NOTICE, /fragrance-free/);
  assert.doesNotMatch(BATH_GFCI_NOTICE, /lindon/i);
  assert.doesNotMatch(BATH_GFCI_NOTICE, /septic|sauna|hot tub/i);

  const fresh = starterBathState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, 13);
  for (const row of BATH_CHECKPOINTS) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(evaluateBathCheckpoint(row, TODAY), 'unverified');
    assert.equal(nextDueIso(row.lastCheckedIso, row.cadenceDays), null);
    assert.equal(PHONE.test(`${row.area} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.area} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(row.label), false);
  }
  const summary = summarizeBath(fresh, { todayIso: TODAY });
  assert.equal(summary.unverified, 13);
  assert.equal(summary.ready, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.needsRestock, 0);
  assert.equal(summary.total, 13);
  assert.equal(listBathLogs(fresh, { todayIso: TODAY }).length, 0);
  assert.equal(listBathAlerts(fresh, { todayIso: TODAY }).length, 0);
  const brief = formatBathBrief(fresh, { todayIso: TODAY });
  const partnerBrief = formatBathBrief(fresh, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Bath Amenities & Dispenser Audit Brief/);
  assert.match(brief, /Hair-Dryer GFCI Notice/);
  assert.match(brief, /Sanitize and refill log is empty/);
  assert.match(partnerBrief, /test button/);
  assert.match(partnerBrief, /lint screen/);
  const parsed = JSON.parse(exportBathJson(fresh, { todayIso: TODAY })) as {
    title: string;
    gfciNotice: string;
    logs: unknown[];
    summary: { unverified: number };
  };
  assert.equal(parsed.title, 'Bath Amenities & Dispenser Audit Brief');
  assert.equal(parsed.gfciNotice, BATH_GFCI_NOTICE);
  assert.equal(parsed.logs.length, 0);
  assert.equal(parsed.summary.unverified, 13);
  assert.match(exportBathCsv(fresh, { todayIso: TODAY }), /test button/);
  const empty = loadBathAmenitiesDesk(memoryStore(), { todayIso: TODAY });
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
  assert.doesNotMatch(LIB + DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB + DESK, /\$\d/);
  assert.doesNotMatch(
    LIB + DESK,
    /Dove|Method|Pantene|Suave|TRESemm|Mrs\.?\s*Meyer|Bath\s*&\s*Body|Conair|Dyson|Costco|Sysco|Uline|Walmart/i,
  );
  assert.doesNotMatch(LIB + DESK, /50\s*\/\s*50|partner contribution|equity split/i);
});

test('bathCategoryAllowed refuses a Lindon soak station and keeps each house on its own amenities', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Rec Wing/);
  assert.match(river, new RegExp(`up to ${SLEEPS.river} guests`));
  assert.match(river, /shampoo/i);
  assert.match(river, /conditioner/i);
  assert.match(river, /body-wash/i);
  assert.match(river, /septic-safe/);
  assert.match(river, /GFCI/);
  assert.match(river, /test-button/);
  assert.match(river, /lint-screen/);
  assert.match(river, /hot tub|hot-tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /barrel-sauna/i);
  assert.match(river, /towel-hook/);
  assert.match(river, /slip-mat/);
  assert.match(river, /fragrance-free/);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade|casita|pergola/i);

  assert.match(ranch, /foothill/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /Main House/);
  assert.match(ranch, new RegExp(`up to ${SLEEPS.ranch} guests`));
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot-tub|hot tub/i);
  assert.match(ranch, /towel-hook/);
  assert.match(ranch, /GFCI/);
  assert.match(ranch, /cord/);
  assert.match(ranch, /fragrance-free/);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|\briver\b|\blindon\b/i);

  assert.match(lindon, /Primary/);
  assert.match(lindon, /guest/i);
  assert.match(lindon, /toilet-paper/i);
  assert.match(lindon, new RegExp(`up to ${SLEEPS.lindon} guests`));
  assert.match(lindon, /GFCI/);
  assert.match(lindon, /cord/);
  assert.match(lindon, /fragrance-free/);
  assert.doesNotMatch(lindon, /hot tub|hot-tub|sauna|soak|game room|septic|ev charger|pergola|casita|main lodge/i);

  assert.equal(BATH_CHECKPOINTS.filter((row) => row.house === 'river').length, 5);
  assert.equal(BATH_CHECKPOINTS.filter((row) => row.house === 'ranch').length, 4);
  assert.equal(BATH_CHECKPOINTS.filter((row) => row.house === 'lindon').length, 4);
  assert.equal(
    BATH_CHECKPOINTS.some((row) => row.house === 'lindon' && row.category === 'soak_robe_hook_station'),
    false,
  );
  const soakHouses = BATH_CHECKPOINTS.filter((row) => row.category === 'soak_robe_hook_station').map((row) => row.house);
  assert.deepEqual([...soakHouses].sort(), ['ranch', 'river']);
  assert.deepEqual(
    BATH_CHECKPOINTS.filter((row) => /septic/i.test(`${row.area} ${row.label}`)).map((row) => row.house),
    ['river'],
  );
  for (const house of BATH_HOUSES) {
    for (const category of BATH_CATEGORIES) {
      const allowed = bathCategoryAllowed(house, category);
      assert.equal(allowed, category === 'soak_robe_hook_station' ? house !== 'lindon' : true);
    }
  }
  assert.equal(
    listBathCheckpoints(starterBathState(), { house: 'lindon', category: 'soak_robe_hook_station', todayIso: TODAY }).length,
    0,
  );
  assert.equal(
    listBathCheckpoints(starterBathState(), { house: 'ranch', category: 'paper_tissue_par', todayIso: TODAY }).length,
    0,
  );
  assert.equal(bathCategoryAllowed('ranch', 'paper_tissue_par'), true);

  const soak = addBathCheckpoint(
    starterBathState(),
    { house: 'lindon', category: 'soak_robe_hook_station', area: 'Back yard', label: 'Towel hooks' },
    { todayIso: TODAY },
  );
  assert.equal(soak.ok, false);
  if (!soak.ok) assert.equal(soak.reason, 'house_rule');
  const fenced = recordBathCheck(
    starterBathState(),
    {
      checkpointId: checkpointId('river', 'bulk_dispensers_soap'),
      result: 'ready',
      notes: 'Checked the fenced yard and the pool table in the arcade',
    },
    { todayIso: TODAY },
  );
  assert.equal(fenced.ok, false);
  if (!fenced.ok) assert.equal(fenced.reason, 'amenity');
  const tub = recordBathCheck(
    starterBathState(),
    {
      checkpointId: checkpointId('lindon', 'bulk_dispensers_soap'),
      result: 'ready',
      notes: 'Hot tub hooks wiped',
    },
    { todayIso: TODAY },
  );
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');
  const sauna = recordBathCheck(
    starterBathState(),
    {
      checkpointId: checkpointId('ranch', 'bulk_dispensers_soap'),
      result: 'ready',
      notes: 'Barrel sauna is warm and the septic alarm is quiet',
    },
    { todayIso: TODAY },
  );
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');
});

test('cadence math is deterministic in UTC, including month and leap-day edges', () => {
  assert.equal(isBathIso('2026-07-15'), true);
  assert.equal(isBathIso('2026-02-29'), false);
  assert.equal(isBathIso('2024-02-29'), true);
  assert.equal(isBathIso('2026-02-31'), false);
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

  const sameDay = bathTiming({ lastCheckedIso: TODAY, status: 'ready', cadenceDays: 30 }, TODAY);
  assert.equal(sameDay.status, 'ready');
  assert.equal(sameDay.daysSince, 0);
  assert.equal(sameDay.daysRemaining, 30);
  assert.equal(sameDay.nextDueIso, '2026-08-14');

  const passing = bathTiming({ lastCheckedIso: '2026-07-01', status: 'ready', cadenceDays: 30 }, TODAY);
  assert.equal(passing.status, 'ready');
  assert.equal(passing.daysSince, 14);
  assert.equal(passing.daysRemaining, 16);
  assert.equal(passing.nextDueIso, '2026-07-31');

  const dueSoon = bathTiming({ lastCheckedIso: '2026-06-22', status: 'ready', cadenceDays: 30 }, TODAY);
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.daysSince, 23);
  assert.equal(dueSoon.daysRemaining, 7);
  assert.equal(dueSoon.nextDueIso, '2026-07-22');

  const dueToday = bathTiming({ lastCheckedIso: '2026-06-15', status: 'ready', cadenceDays: 30 }, TODAY);
  assert.equal(dueToday.status, 'due_soon');
  assert.equal(dueToday.daysRemaining, 0);
  assert.equal(dueToday.nextDueIso, '2026-07-15');

  const overdue = bathTiming({ lastCheckedIso: '2026-06-14', status: 'ready', cadenceDays: 30 }, TODAY);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysSince, 31);
  assert.equal(overdue.daysRemaining, -1);
  assert.equal(overdue.nextDueIso, '2026-07-14');

  const leapDue = bathTiming({ lastCheckedIso: '2024-02-28', status: 'ready', cadenceDays: 1 }, '2024-02-29');
  assert.equal(leapDue.status, 'due_soon');
  assert.equal(leapDue.nextDueIso, '2024-02-29');
  const leapOver = bathTiming({ lastCheckedIso: '2024-02-28', status: 'ready', cadenceDays: 1 }, '2024-03-01');
  assert.equal(leapOver.status, 'overdue');
  assert.equal(leapOver.nextDueIso, '2024-02-29');

  const future = bathTiming({ lastCheckedIso: '2026-07-20', status: 'ready', cadenceDays: 30 }, TODAY);
  assert.equal(future.status, 'ready');
  assert.equal(future.nextDueIso, '2026-08-19');

  const restock = bathTiming({ lastCheckedIso: '2020-01-01', status: 'needs_restock', cadenceDays: 30 }, TODAY);
  assert.equal(restock.status, 'needs_restock');
  assert.equal(restock.nextDueIso, '2020-01-31');
  assert.equal((restock.daysSince ?? 0) > 30, true);

  const blank = bathTiming({ lastCheckedIso: TODAY, status: 'unverified', cadenceDays: 30 }, TODAY);
  assert.equal(blank.status, 'unverified');
  assert.equal(blank.nextDueIso, null);
  assert.equal(evaluateBathCheckpoint({ lastCheckedIso: null, status: 'ready', cadenceDays: 30 }, TODAY), 'unverified');
});

test('a ready check or restock updates the checkpoint and round-trips through storage', () => {
  const riverId = checkpointId('river', 'bulk_dispensers_soap');
  const recorded = must(
    recordBathCheck(
      starterBathState(),
      {
        checkpointId: riverId,
        result: 'ready',
        checkedIso: '2026-07-01',
        inspector: 'Housekeeping lead',
        notes: 'Dispensers sanitized and refilled.',
      },
      { todayIso: TODAY },
    ),
  );
  const listed = listBathCheckpoints(recorded.state, { todayIso: TODAY }).find((row) => row.id === riverId);
  assert.equal(listed?.status, 'ready');
  assert.equal(listed?.recordedStatus, 'ready');
  assert.equal(listed?.lastCheckedIso, '2026-07-01');
  assert.equal(listed?.nextDueIso, '2026-07-31');
  assert.equal(listBathLogs(recorded.state, { todayIso: TODAY }).length, 1);
  assert.match(listBathLogs(recorded.state)[0]?.notes ?? '', /sanitized and refilled/);

  const store = memoryStore();
  saveBathAmenitiesDesk(store, recorded.state, { todayIso: TODAY });
  const loaded = loadBathAmenitiesDesk(store, { todayIso: TODAY });
  assert.equal(listBathCheckpoints(loaded, { todayIso: TODAY }).find((row) => row.id === riverId)?.status, 'ready');
  assert.equal(JSON.parse(store.raw() ?? '{}').version, 1);

  const cleared = must(deleteBathLog(loaded, listBathLogs(loaded)[0]?.id ?? '', { todayIso: TODAY }));
  assert.equal(listBathLogs(cleared.state).length, 0);
  assert.equal(listBathCheckpoints(cleared.state, { todayIso: TODAY }).find((row) => row.id === riverId)?.status, 'unverified');
  assert.equal(listBathCheckpoints(cleared.state, { todayIso: TODAY }).find((row) => row.id === riverId)?.lastCheckedIso, null);

  const dryerId = checkpointId('ranch', 'hair_dryer_appliance_safety');
  const restock = must(
    recordBathCheck(
      starterBathState(),
      { checkpointId: dryerId, result: 'needs_restock', checkedIso: '2026-01-01' },
      { todayIso: TODAY },
    ),
  );
  const restockRow = listBathCheckpoints(restock.state, { todayIso: TODAY }).find((row) => row.id === dryerId);
  assert.equal(restockRow?.status, 'needs_restock');
  assert.equal(restockRow?.nextDueIso, '2026-01-31');
  const restored = must(
    recordBathCheck(restock.state, { checkpointId: dryerId, result: 'ready', checkedIso: '2026-07-10' }, { todayIso: TODAY }),
  );
  assert.equal(listBathCheckpoints(restored.state, { todayIso: TODAY }).find((row) => row.id === dryerId)?.status, 'ready');
  const badDate = recordBathCheck(
    starterBathState(),
    { checkpointId: riverId, result: 'ready', checkedIso: '2026-02-31' },
    { todayIso: TODAY },
  );
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
  const missing = recordBathCheck(starterBathState(), { checkpointId: 'river:missing', result: 'ready' }, { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const scrubbed = must(
    recordBathCheck(
      starterBathState(),
      { checkpointId: riverId, result: 'ready', checkedIso: TODAY, notes: 'Pads filled. Call 801-555-0199.' },
      { todayIso: TODAY },
    ),
  );
  assert.match(listBathLogs(scrubbed.state)[0]?.notes ?? '', /Pads filled/);
  assert.doesNotMatch(listBathLogs(scrubbed.state)[0]?.notes ?? '', /801/);
});

test('custom items can be added and removed, while starters and a Lindon soak station stay protected', () => {
  const starter = starterBathState();
  const blocked = addBathCheckpoint(
    starter,
    { house: 'lindon', category: 'soak_robe_hook_station', area: 'Back yard', label: 'Towel hook station' },
    { todayIso: TODAY },
  );
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'house_rule');
  assert.equal(blocked.state.checkpoints.length, 13);

  const amenity = addBathCheckpoint(
    starter,
    { house: 'river', category: 'bulk_dispensers_soap', area: 'Closet', label: 'Fenced yard storage' },
    { todayIso: TODAY },
  );
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');

  const badCadence = addBathCheckpoint(
    starter,
    { house: 'ranch', category: 'paper_tissue_par', area: 'Hall closet', label: 'Tissue par', cadenceDays: 0 },
    { todayIso: TODAY },
  );
  assert.equal(badCadence.ok, false);
  if (!badCadence.ok) assert.equal(badCadence.reason, 'invalid');
  const badCategory = addBathCheckpoint(
    starter,
    { house: 'ranch', category: 'sauna', area: 'Yard', label: 'Hook check' },
    { todayIso: TODAY },
  );
  assert.equal(badCategory.ok, false);
  if (!badCategory.ok) assert.equal(badCategory.reason, 'invalid');
  const septicPaper = addBathCheckpoint(
    starter,
    { house: 'ranch', category: 'paper_tissue_par', area: 'Hall closet', label: 'Septic-safe tissue par' },
    { todayIso: TODAY },
  );
  assert.equal(septicPaper.ok, false);
  if (!septicPaper.ok) assert.equal(septicPaper.reason, 'amenity');

  const added = must(
    addBathCheckpoint(
      starter,
      {
        house: 'ranch',
        category: 'paper_tissue_par',
        area: 'Main House',
        label: 'Tissue par shelf',
        cadenceDays: 21,
        notes: 'Hall closet.',
      },
      { todayIso: TODAY },
    ),
  );
  const custom = listBathCheckpoints(added.state, { todayIso: TODAY }).find((row) => row.id === added.id);
  assert.equal(custom?.custom, true);
  assert.equal(custom?.status, 'unverified');
  assert.equal(custom?.lastCheckedIso, null);
  assert.equal(custom?.cadenceDays, 21);
  assert.equal(custom?.house, 'ranch');
  assert.equal(custom?.category, 'paper_tissue_par');
  const checked = must(
    recordBathCheck(added.state, { checkpointId: added.id, result: 'ready', checkedIso: TODAY }, { todayIso: TODAY }),
  );
  assert.equal(listBathLogs(checked.state).some((row) => row.checkpointId === added.id), true);
  const removed = must(deleteBathCheckpoint(checked.state, added.id, { todayIso: TODAY }));
  assert.equal(removed.state.checkpoints.some((row) => row.id === added.id), false);
  assert.equal(removed.state.logs.some((row) => row.checkpointId === added.id), false);
  assert.equal(removed.state.checkpoints.length, 13);

  const starterId = checkpointId('river', 'bulk_dispensers_soap');
  const protect = deleteBathCheckpoint(starter, starterId, { todayIso: TODAY });
  assert.equal(protect.ok, false);
  if (!protect.ok) assert.equal(protect.reason, 'protected');
  assert.equal(protect.state.checkpoints.some((row) => row.id === starterId), true);
});

test('hideLindon omits that house from lists, the brief, CSV, and JSON', () => {
  const owner = starterBathState();
  const partner = starterBathState({ hideLindon: true });
  assert.equal(partner.checkpoints.length, 9);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.deepEqual(visibleBathHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleBathHouses(false), ['river', 'ranch', 'lindon']);
  assert.equal(listBathCheckpoints(owner, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);
  assert.equal(listBathLogs(owner, { hideLindon: true }).some((row) => row.house === 'lindon'), false);
  assert.equal(summarizeBath(owner, { hideLindon: true, todayIso: TODAY }).unverified, 9);
  assert.equal(summarizeBath(owner, { hideLindon: true, todayIso: TODAY }).total, 9);
  assert.doesNotMatch(bathDeskLead(true), /lindon/i);
  assert.match(bathDeskLead(false), /Lindon House/);
  assert.match(bathDeskLead(true), /fragrance-free/);
  assert.match(bathDeskLead(true), /GFCI/);

  const brief = formatBathBrief(owner, { hideLindon: true, todayIso: TODAY });
  const csv = exportBathCsv(owner, { hideLindon: true, todayIso: TODAY });
  const json = exportBathJson(owner, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /detached casita/i);
  assert.match(brief, /pergola/i);
  assert.match(brief, /septic-safe/);
  assert.match(brief, /barrel sauna|barrel-sauna/i);
  assert.match(brief, /test button/);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(houseSection(brief, 'Utah Mountain Ranch'), /sauna|septic/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.match(csv, /test button/);
  assert.doesNotMatch(json, /lindon/i);
  const parsed = JSON.parse(json) as { summary: { unverified: number }; partnerView: boolean; gfciNotice: string };
  assert.equal(parsed.summary.unverified, 9);
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.gfciNotice, BATH_GFCI_NOTICE);
  const ownerBrief = formatBathBrief(owner, { todayIso: TODAY });
  assert.match(ownerBrief, /Lindon House/);
  assert.match(houseSection(ownerBrief, 'Lindon House'), /Primary/);
  assert.doesNotMatch(houseSection(ownerBrief, 'Lindon House'), /hot tub|hot-tub|sauna|soak|septic/i);
  assert.equal(listBathCheckpoints(owner, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
});

test('hideLindon preserves stored rows and refuses writes against that house', () => {
  const lindonId = checkpointId('lindon', 'bulk_dispensers_soap');
  const riverId = checkpointId('river', 'hair_dryer_appliance_safety');
  const starter = starterBathState();
  const seeded = {
    version: 1,
    checkpoints: starter.checkpoints.map((row) =>
      row.id === lindonId
        ? { ...row, lastCheckedIso: '2026-05-01', status: 'ready', notes: 'guest bath marker', auditMark: 'keep-me' }
        : row,
    ),
    logs: [
      {
        id: 'lindon:log-1',
        checkpointId: lindonId,
        house: 'lindon',
        category: 'bulk_dispensers_soap',
        result: 'ready',
        checkedIso: '2026-05-01',
        inspector: 'Owner',
        notes: 'kept log',
        auditMark: 'keep-log',
      },
    ],
  };
  const store = memoryStore(JSON.stringify(seeded));
  const snapshot = lindonSlice(store.raw() ?? '');
  const partner = loadBathAmenitiesDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(formatBathBrief(partner, { hideLindon: true, todayIso: TODAY }), /guest bath marker|lindon/i);

  const input = starterBathState();
  const before = input.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso;
  const refused = recordBathCheck(
    input,
    { checkpointId: lindonId, result: 'needs_restock', checkedIso: TODAY },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  assert.equal(input.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso, before);
  assert.equal(refused.state.checkpoints.some((row) => row.house === 'lindon'), false);

  const added = addBathCheckpoint(
    partner,
    { house: 'lindon', category: 'paper_tissue_par', area: 'Guest bath', label: 'Extra tissue par' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(added.ok, false);
  if (!added.ok) assert.equal(added.reason, 'hidden');
  const deleted = deleteBathCheckpoint(starter, lindonId, { hideLindon: true, todayIso: TODAY });
  assert.equal(deleted.ok, false);
  if (!deleted.ok) assert.equal(deleted.reason, 'hidden');
  const logDelete = deleteBathLog(starter, 'lindon:log-1', { hideLindon: true, todayIso: TODAY });
  assert.equal(logDelete.ok, false);
  if (!logDelete.ok) assert.equal(logDelete.reason, 'hidden');

  const recorded = must(
    recordBathCheck(
      partner,
      { checkpointId: riverId, result: 'ready', checkedIso: '2026-07-02', notes: 'GFCI test button held.' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  saveBathAmenitiesDesk(store, recorded.state, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const raw = JSON.parse(store.raw() ?? '{}') as {
    checkpoints: Array<{ id?: string; lastCheckedIso?: string; auditMark?: string }>;
    logs: Array<{ id?: string; auditMark?: string }>;
  };
  assert.equal(raw.checkpoints.find((row) => row.id === lindonId)?.auditMark, 'keep-me');
  assert.equal(raw.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso, '2026-05-01');
  assert.equal(raw.logs.find((row) => row.id === 'lindon:log-1')?.auditMark, 'keep-log');
  assert.equal(raw.checkpoints.find((row) => row.id === riverId)?.lastCheckedIso, '2026-07-02');

  const reset = resetVisibleBath(loadBathAmenitiesDesk(store, { hideLindon: true, todayIso: TODAY }), {
    hideLindon: true,
    todayIso: TODAY,
  });
  assert.equal(reset.checkpoints.find((row) => row.id === riverId)?.lastCheckedIso, null);
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  saveBathAmenitiesDesk(store, reset, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const ownerAgain = loadBathAmenitiesDesk(store, { todayIso: TODAY });
  assert.equal(ownerAgain.checkpoints.find((row) => row.id === lindonId)?.lastCheckedIso, '2026-05-01');
  assert.equal(ownerAgain.logs.some((row) => row.house === 'lindon'), true);
  assert.doesNotMatch(formatBathBrief(reset, { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('scrubber removes secrets and amenities that do not belong on the house', () => {
  const river = scrubBathText(
    'Dispensers checked. Hot tub and barrel sauna are fine. Door code is 4821. Lockbox PIN is 9090. Wi-Fi password is canyon-secret. Email owner@example.com. Call 801-555-0199. Paid $25. Fenced yard pool table in the arcade. Covered porch and detached casita pergola.',
    'river',
  );
  assert.match(river, /Dispensers checked/);
  assert.match(river, /Hot tub/);
  assert.match(river, /barrel sauna/i);
  assert.doesNotMatch(river, /4821|9090|canyon-secret|example\.com|801|\$|25|fenced|pool|arcade|covered porch|casita|pergola/i);

  const ranch = scrubBathText(
    'Hooks checked. Barrel sauna by the riverbank. EV charger and septic. Lindon covered porch.',
    'ranch',
  );
  assert.match(ranch, /Hooks checked/);
  assert.doesNotMatch(ranch, /sauna|barrel|river|ev charger|septic|lindon|covered porch/i);

  const lindon = scrubBathText(
    'Guest bath. No hot tub, barrel sauna, soak station, game room, or EV charger.',
    'lindon',
  );
  assert.match(lindon, /Guest bath/);
  assert.doesNotMatch(lindon, /hot tub|barrel|sauna|soak|game room|ev charger/i);

  assert.equal(bathAmenityForbidden('river', 'Fenced yard'), true);
  assert.equal(bathAmenityForbidden('river', 'Pool table'), true);
  assert.equal(bathAmenityForbidden('river', 'Arcade cabinet'), true);
  assert.equal(bathAmenityForbidden('river', 'Hot tub towel hook'), false);
  assert.equal(bathAmenityForbidden('river', 'Barrel sauna towel'), false);
  assert.equal(bathAmenityForbidden('river', 'Septic-safe tissue'), false);
  assert.equal(bathAmenityForbidden('river', 'Detached casita'), true);
  assert.equal(bathAmenityForbidden('river', 'Pergola shade'), true);
  assert.equal(bathAmenityForbidden('ranch', 'Detached casita gate'), false);
  assert.equal(bathAmenityForbidden('ranch', 'Pergola hot-tub'), false);
  assert.equal(bathAmenityForbidden('ranch', 'Barrel sauna night'), true);
  assert.equal(bathAmenityForbidden('ranch', 'Septic-safe roll'), true);
  assert.equal(bathAmenityForbidden('ranch', 'EV charger'), true);
  assert.equal(bathAmenityForbidden('lindon', 'Hot tub night'), true);
  assert.equal(bathAmenityForbidden('lindon', 'Soak station hooks'), true);
  assert.equal(bathAmenityForbidden('lindon', 'Fragrance-free kit'), false);
  assert.equal(scrubBathText(null, 'river'), '');
  assert.equal(scrubBathText('   ', 'ranch'), '');
});

test('CSV quotes special cells and neutralizes formula prefixes', () => {
  assert.equal(escapeBathCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeBathCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeBathCsvCell('-sum'), "'-sum");
  assert.equal(escapeBathCsvCell('@evil'), "'@evil");
  assert.equal(escapeBathCsvCell('Checked, latch'), '"Checked, latch"');
  assert.equal(escapeBathCsvCell('He said "clear"'), '"He said ""clear"""');

  const notes = ['=1+1', '+cmd', '-sum', '@evil'] as const;
  const ids = [
    checkpointId('river', 'bulk_dispensers_soap'),
    checkpointId('river', 'paper_tissue_par'),
    checkpointId('river', 'hair_dryer_appliance_safety'),
    checkpointId('river', 'soak_robe_hook_station'),
  ];
  let state = starterBathState();
  for (let index = 0; index < notes.length; index += 1) {
    state = must(
      recordBathCheck(
        state,
        { checkpointId: ids[index] ?? '', result: 'ready', checkedIso: '2026-07-01', notes: notes[index] },
        { todayIso: TODAY },
      ),
    ).state;
  }
  state = must(
    addBathCheckpoint(
      state,
      { house: 'ranch', category: 'paper_tissue_par', area: 'Hall closet', label: 'Hall bath, "kit"' },
      { todayIso: TODAY },
    ),
  ).state;
  const csv = exportBathCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'-sum/);
  assert.match(csv, /'@evil/);
  assert.match(csv, /"Hall bath, ""kit"""/);
  assert.match(csv, /record,id,house,/);
  for (const line of csv.trim().split('\n').slice(1)) {
    for (const cell of line.split(',')) {
      const inner = cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
      assert.doesNotMatch(inner, /^[=+\-@]/);
    }
  }
  assert.doesNotMatch(exportBathCsv(starterBathState(), { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('corrupt or throwing storage recovers to the empty starter without clobbering a partner read', () => {
  const garbage = memoryStore('{');
  const loaded = loadBathAmenitiesDesk(garbage, { todayIso: TODAY });
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
  assert.equal(garbage.raw(), '{');
  const partner = loadBathAmenitiesDesk(garbage, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  saveBathAmenitiesDesk(garbage, partner, { hideLindon: true, todayIso: TODAY });
  assert.equal(garbage.raw(), '{');

  const wrongVersion = memoryStore(JSON.stringify({ version: 2, checkpoints: [], logs: [] }));
  assert.equal(loadBathAmenitiesDesk(wrongVersion, { todayIso: TODAY }).logs.length, 0);
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);
  saveBathAmenitiesDesk(wrongVersion, starterBathState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);

  const missing = memoryStore(JSON.stringify({ version: 1, checkpoints: {} }));
  assert.equal(loadBathAmenitiesDesk(missing, { todayIso: TODAY }).checkpoints.length, 13);

  const messy = memoryStore(
    JSON.stringify({
      version: 1,
      checkpoints: [
        {
          id: 'custom:lindon:9',
          house: 'lindon',
          category: 'soak_robe_hook_station',
          custom: true,
          area: 'Yard',
          label: 'Hot tub hooks',
          cadenceDays: 30,
          lastCheckedIso: null,
          status: 'unverified',
          notes: '',
        },
        {
          id: 'river:bulk_dispensers_soap:lodge-refill',
          house: 'river',
          lastCheckedIso: '2026-07-01',
          status: 'ready',
          notes: 'Door code is 9999',
        },
      ],
      logs: [{ id: 'bad', house: 'ranch' }],
    }),
  );
  const recovered = loadBathAmenitiesDesk(messy, { todayIso: TODAY });
  assert.equal(recovered.checkpoints.length, 13);
  assert.equal(recovered.logs.length, 0);
  const row = recovered.checkpoints.find((item) => item.id === 'river:bulk_dispensers_soap:lodge-refill');
  assert.equal(row?.status, 'ready');
  assert.equal(row?.lastCheckedIso, '2026-07-01');
  assert.equal(row?.notes, '');
  assert.equal(recovered.checkpoints.some((item) => item.house === 'lindon' && item.category === 'soak_robe_hook_station'), false);

  const throwing: BathStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.equal(loadBathAmenitiesDesk(throwing, { todayIso: TODAY }).logs.length, 0);
  assert.doesNotThrow(() => saveBathAmenitiesDesk(throwing, starterBathState(), { todayIso: TODAY }));
  assert.doesNotThrow(() => saveBathAmenitiesDesk(throwing, starterBathState(), { hideLindon: true, todayIso: TODAY }));
});

test('SSR renders the owner desk and a partner desk with no hidden-house copy', () => {
  const owner = renderToStaticMarkup(createElement(BathAmenitiesDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(BathAmenitiesDesk, { hideLindon: true, todayIso: TODAY }));
  const ownerRiver = articles(owner, 'river');
  const ownerRanch = articles(owner, 'ranch');
  const ownerLindon = articles(owner, 'lindon');
  const partnerRanch = articles(partner, 'ranch');

  assert.match(owner, /data-bot="bath-amenities-desk"/);
  assert.match(owner, /data-storage-key="uml-bath-amenities-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-bot="bath-amenities-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(ownerRiver, /Main Lodge/);
  assert.match(ownerRiver, /Rec Wing/);
  assert.match(ownerRiver, /Recreation Wing/);
  assert.match(ownerRiver, /septic-safe/);
  assert.match(ownerRiver, /barrel sauna|barrel-sauna/i);
  assert.match(ownerRiver, /hot tub|hot-tub/i);
  assert.doesNotMatch(ownerRiver, /fenced yard|pool table|arcade|casita|pergola/i);
  assert.match(ownerRanch, /detached casita/i);
  assert.match(ownerRanch, /pergola/i);
  assert.match(ownerRanch, /hot-tub|hot tub/i);
  assert.doesNotMatch(ownerRanch, /sauna|septic|ev charger/i);
  assert.match(ownerLindon, /Primary/);
  assert.match(ownerLindon, /guest/i);
  assert.doesNotMatch(ownerLindon, /hot tub|hot-tub|sauna|soak|game room|septic|ev charger/i);
  assert.match(owner, /test button/);
  assert.match(owner, /lint screen/);
  assert.match(owner, /fragrance-free/);
  assert.match(owner, /Unverified/);
  assert.match(owner, /Sanitize and refill log is empty/);
  assert.match(owner, /No overdue, due-soon, or restock alerts/);
  assert.match(owner, /data-bot="bath-amenities-kpi-unverified"[^>]*data-count="13"/);
  assert.equal(owner.match(/data-status="unverified"/g)?.length, 13);
  assert.doesNotMatch(owner, /fenced yard|pool table|arcade|game room|ev charger/i);
  assert.doesNotMatch(owner, PRICE);
  assert.doesNotMatch(owner, PHONE);

  assert.match(partner, /data-bot="bath-amenities-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /Rec Wing/);
  assert.match(partner, /septic-safe/);
  assert.match(partner, /barrel sauna|barrel-sauna/i);
  assert.match(partnerRanch, /detached casita/i);
  assert.match(partnerRanch, /pergola/i);
  assert.doesNotMatch(partnerRanch, /sauna|septic/i);
  assert.match(partner, /test button/);
  assert.match(partner, /Sanitize and refill log is empty/);
  assert.match(partner, /data-bot="bath-amenities-kpi-unverified"[^>]*data-count="9"/);
  assert.equal(partner.match(/data-status="unverified"/g)?.length, 9);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /data-bot="bath-amenities-house-lindon"/);
  assert.doesNotMatch(partner, /fenced yard|pool table|arcade|game room|ev charger/i);
  assert.doesNotMatch(partner, PRICE);
  assert.doesNotMatch(partner, PHONE);
  assert.doesNotMatch(owner + partner, /50\s*\/\s*50|partner contribution/i);
});

test('KPI counts follow ready, due soon, overdue, and needs restock', () => {
  const readyId = checkpointId('river', 'bulk_dispensers_soap');
  const dueId = checkpointId('river', 'paper_tissue_par');
  const overdueId = checkpointId('river', 'hair_dryer_appliance_safety');
  const restockId = checkpointId('river', 'soak_robe_hook_station');
  const state = withStatus({
    [readyId]: { lastCheckedIso: '2026-07-01', status: 'ready' },
    [dueId]: { lastCheckedIso: '2026-07-08', status: 'ready' },
    [overdueId]: { lastCheckedIso: '2026-01-01', status: 'ready' },
    [restockId]: { lastCheckedIso: '2026-01-01', status: 'needs_restock' },
  });
  const summary = summarizeBath(state, { todayIso: TODAY });
  assert.equal(summary.total, 13);
  assert.equal(summary.ready, 1);
  assert.equal(summary.dueSoon, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.needsRestock, 1);
  assert.equal(summary.unverified, 9);
  assert.equal(summary.ready + summary.dueSoon + summary.overdue + summary.unverified + summary.needsRestock, summary.total);

  const restock = listBathCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === restockId);
  assert.equal(restock?.status, 'needs_restock');
  assert.equal(restock?.nextDueIso, '2026-01-31');
  const due = listBathCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === dueId);
  assert.equal(due?.status, 'due_soon');
  assert.equal(due?.nextDueIso, '2026-07-22');
  const overdue = listBathCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === overdueId);
  assert.equal(overdue?.status, 'overdue');
  assert.equal(overdue?.nextDueIso, '2026-01-31');
  const alerts = listBathAlerts(state, { todayIso: TODAY });
  assert.equal(alerts.length, 3);
  assert.equal(alerts.some((row) => row.status === 'ready' || row.status === 'unverified'), false);
  assert.deepEqual(
    alerts.map((row) => row.status),
    ['overdue', 'due_soon', 'needs_restock'],
  );

  const partner = summarizeBath(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.total, 9);
  assert.equal(partner.ready, 1);
  assert.equal(partner.dueSoon, 1);
  assert.equal(partner.overdue, 1);
  assert.equal(partner.needsRestock, 1);
  assert.equal(partner.unverified, 5);
  assert.doesNotMatch(formatBathBrief(state, { hideLindon: true, todayIso: TODAY }), /lindon/i);
  assert.match(formatBathBrief(state, { hideLindon: true, todayIso: TODAY }), /Overdue/);
  assert.match(formatBathBrief(state, { hideLindon: true, todayIso: TODAY }), /Needs restock/);
});
