import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ExteriorEnvelopeDesk } from '../components/ExteriorEnvelopeDesk.tsx';
import {
  ENVELOPE_CATEGORIES,
  ENVELOPE_CHECKPOINTS,
  ENVELOPE_DUE_SOON_DAYS,
  ENVELOPE_SEASONS,
  ENVELOPE_STORAGE_KEY,
  categoriesForHouse,
  categoryFitsHouse,
  deleteEnvelopeLog,
  evaluateEnvelopeCheckpoint,
  exportEnvelopeCsv,
  exportEnvelopeJson,
  formatEnvelopeBriefText,
  isEnvelopeIso,
  isoToEnvelopeSeason,
  listEnvelopeCheckpoints,
  listEnvelopeLogs,
  loadExteriorEnvelope,
  logEnvelopeInspection,
  nextEnvelopeDueIso,
  resetVisibleEnvelope,
  saveExteriorEnvelope,
  scrubEnvelopeText,
  starterEnvelopeState,
  summarizeEnvelope,
  updateEnvelopeCheckpoint,
  visibleEnvelopeHouses,
  type EnvelopeLogDraft,
  type EnvelopeState,
  type EnvelopeStore,
  type EnvelopeWriteResult,
} from './exterior-envelope.ts';

const LIB = readFileSync(new URL('./exterior-envelope.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/ExteriorEnvelopeDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(): EnvelopeStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(ENVELOPE_STORAGE_KEY) ? (data.get(ENVELOPE_STORAGE_KEY) ?? null) : null;
    },
  };
}

function shift(iso: string, delta: number): string {
  const parts = iso.split('-').map((part) => Number(part));
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

function must(result: EnvelopeWriteResult): Extract<EnvelopeWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return ENVELOPE_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.zone} ${row.label} ${row.notes}`)
    .join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string }>;
    logs: Array<{ house?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon'),
    logs: parsed.logs.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unlogged and the inspection log is empty', () => {
  assert.equal(ENVELOPE_STORAGE_KEY, 'uml-exterior-envelope-v1');
  assert.equal(ENVELOPE_DUE_SOON_DAYS, 14);
  assert.ok(ENVELOPE_CHECKPOINTS.length >= 12);
  const fresh = starterEnvelopeState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, ENVELOPE_CHECKPOINTS.length);
  for (const row of ENVELOPE_CHECKPOINTS) {
    assert.equal(row.lastInspectedIso, null);
    assert.equal(row.condition, null);
    assert.equal(row.notes, '');
    assert.equal(evaluateEnvelopeCheckpoint(row, TODAY), 'unlogged');
    assert.equal(nextEnvelopeDueIso(row.lastInspectedIso, row.cadenceDays), null);
    assert.equal(PHONE.test(`${row.zone} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.zone} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(row.label), false);
    assert.equal(/warranty|roof age|years old/i.test(`${row.zone} ${row.label}`), false);
  }
  assert.equal(
    fresh.checkpoints.every((row) => row.lastInspectedIso === null && row.condition === null && row.notes === ''),
    true,
  );
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50|partnerShare|splitPercent/);
  const empty = loadExteriorEnvelope(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastInspectedIso === null && row.condition === null), true);
});

test('envelope zones stay house-true', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /ice dams/i);
  assert.match(river, /canyon gutters/i);
  assert.match(river, /downspouts/i);
  assert.match(river, /leaf-guards/i);
  assert.match(river, /deck boards/i);
  assert.match(river, /stain/i);
  assert.match(river, /railings/i);
  assert.match(river, /fasteners/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /caulking/i);
  assert.match(river, /siding/i);
  assert.match(river, /hose bib/i);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade/i);
  assert.match(ranch, /main house/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /pergola shade structure/i);
  assert.match(ranch, /rafters/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /gate hinges/i);
  assert.match(ranch, /self-closing latches/i);
  assert.match(ranch, /masonry and brick flashing/i);
  assert.match(ranch, /gutters/i);
  assert.match(ranch, /downspouts/i);
  assert.match(ranch, /hose bib/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|\briver\b/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /soffits/i);
  assert.match(lindon, /rail stability/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /gate latches/i);
  assert.match(lindon, /hinges/i);
  assert.match(lindon, /gutter/i);
  assert.match(lindon, /downspout/i);
  assert.match(lindon, /weatherstripping/i);
  assert.match(lindon, /siding/i);
  assert.match(lindon, /hose bib/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    for (const season of ENVELOPE_SEASONS) {
      assert.equal(
        ENVELOPE_CHECKPOINTS.some((row) => row.house === house && row.season === season),
        true,
        `${house} ${season}`,
      );
    }
    for (const category of ENVELOPE_CATEGORIES) {
      const present = ENVELOPE_CHECKPOINTS.some((row) => row.house === house && row.category === category);
      if (category === 'fencing_gates') {
        assert.equal(present, house !== 'river', `${house} fence`);
      } else {
        assert.equal(present, true, `${house} ${category}`);
      }
    }
  }
});

test('fencing gates are refused on the river house', () => {
  assert.equal(categoryFitsHouse('river', 'fencing_gates'), false);
  assert.equal(categoryFitsHouse('ranch', 'fencing_gates'), true);
  assert.equal(categoryFitsHouse('lindon', 'fencing_gates'), true);
  assert.deepEqual(categoriesForHouse('river').includes('fencing_gates'), false);
  assert.equal(
    ENVELOPE_CHECKPOINTS.some((row) => row.house === 'river' && row.category === 'fencing_gates'),
    false,
  );
  const refused = logEnvelopeInspection(
    starterEnvelopeState(),
    {
      house: 'river',
      category: 'fencing_gates',
      season: 'spring_thaw',
      condition: 'pass',
      notes: 'Fenced yard gate by the pool table',
      inspectedIso: '2026-04-02',
    },
    { todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'amenity');
  assert.equal(refused.state.logs.length, 0);
  const accepted = must(
    logEnvelopeInspection(
      starterEnvelopeState(),
      {
        checkpointId: 'ranch:spring_thaw:fence',
        house: 'ranch',
        category: 'fencing_gates',
        season: 'spring_thaw',
        condition: 'pass',
        notes: 'Self-closing latch moved freely',
        inspectedIso: '2026-04-02',
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(accepted.checkpoint?.lastInspectedIso, '2026-04-02');
  assert.equal(accepted.checkpoint?.condition, 'pass');
  assert.match(accepted.log?.notes ?? '', /self-closing latch/i);
  const store = memoryStore();
  store.setItem(
    ENVELOPE_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      checkpoints: [],
      logs: [
        {
          id: 'river:log-1',
          checkpointId: null,
          house: 'river',
          category: 'fencing_gates',
          season: 'spring_thaw',
          inspectedIso: '2026-04-01',
          condition: 'pass',
          contractor: '',
          notes: 'Fenced yard',
          costUsd: null,
        },
      ],
    }),
  );
  const loaded = loadExteriorEnvelope(store, { todayIso: TODAY });
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.checkpoints.length, ENVELOPE_CHECKPOINTS.length);
});

test('UTC cadence, next due, and season focus stay deterministic', () => {
  assert.equal(isEnvelopeIso('2024-02-29'), true);
  assert.equal(isEnvelopeIso('2025-02-29'), false);
  assert.equal(isEnvelopeIso('2026-02-31'), false);
  assert.equal(isoToEnvelopeSeason('2026-12-01'), 'winter_ice');
  assert.equal(isoToEnvelopeSeason('2026-01-15'), 'winter_ice');
  assert.equal(isoToEnvelopeSeason('2026-02-28'), 'winter_ice');
  assert.equal(isoToEnvelopeSeason('2026-03-01'), 'spring_thaw');
  assert.equal(isoToEnvelopeSeason('2026-05-31'), 'spring_thaw');
  assert.equal(isoToEnvelopeSeason('2026-06-01'), 'summer_uv');
  assert.equal(isoToEnvelopeSeason('2026-08-31'), 'summer_uv');
  assert.equal(isoToEnvelopeSeason('2026-09-01'), 'autumn_seal');
  assert.equal(isoToEnvelopeSeason('2026-11-30'), 'autumn_seal');
  assert.equal(nextEnvelopeDueIso(null, 180), null);
  assert.equal(nextEnvelopeDueIso('2026-06-15', 10), '2026-06-25');
  assert.equal(nextEnvelopeDueIso('2026-12-12', 30), '2027-01-11');
  assert.equal(nextEnvelopeDueIso('2024-02-28', 1), '2024-02-29');
  assert.equal(nextEnvelopeDueIso('2024-02-29', 1), '2024-03-01');
  assert.equal(nextEnvelopeDueIso('2025-02-28', 1), '2025-03-01');
  const cadence = 180;
  assert.equal(evaluateEnvelopeCheckpoint({ lastInspectedIso: null, cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateEnvelopeCheckpoint({ lastInspectedIso: '', cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateEnvelopeCheckpoint({ lastInspectedIso: TODAY, cadenceDays: cadence }, TODAY), 'current');
  assert.equal(evaluateEnvelopeCheckpoint({ lastInspectedIso: shift(TODAY, 3), cadenceDays: cadence }, TODAY), 'current');
  assert.equal(
    evaluateEnvelopeCheckpoint(
      { lastInspectedIso: shift(TODAY, -(cadence - ENVELOPE_DUE_SOON_DAYS - 1)), cadenceDays: cadence },
      TODAY,
    ),
    'current',
  );
  assert.equal(
    evaluateEnvelopeCheckpoint(
      { lastInspectedIso: shift(TODAY, -(cadence - ENVELOPE_DUE_SOON_DAYS)), cadenceDays: cadence },
      TODAY,
    ),
    'due_soon',
  );
  assert.equal(evaluateEnvelopeCheckpoint({ lastInspectedIso: shift(TODAY, -cadence), cadenceDays: cadence }, TODAY), 'due_soon');
  assert.equal(
    evaluateEnvelopeCheckpoint({ lastInspectedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence }, TODAY),
    'overdue',
  );
  const winter = ENVELOPE_CHECKPOINTS.find((row) => row.id === 'river:winter_ice:roof-valleys');
  assert.equal(winter?.cadenceDays, 30);
  assert.equal(
    evaluateEnvelopeCheckpoint({ lastInspectedIso: '2026-12-01', cadenceDays: 30 }, '2026-12-12'),
    'current',
  );
  assert.equal(nextEnvelopeDueIso('2026-12-01', 30), '2026-12-31');
  assert.equal(
    evaluateEnvelopeCheckpoint({ lastInspectedIso: shift('2026-12-12', -16), cadenceDays: 30 }, '2026-12-12'),
    'due_soon',
  );
  assert.equal(
    evaluateEnvelopeCheckpoint({ lastInspectedIso: shift('2026-12-12', -31), cadenceDays: 30 }, '2026-12-12'),
    'overdue',
  );
});

test('hideLindon filters checkpoints, KPIs, the walk-list, CSV, and JSON', () => {
  const seeded = must(
    updateEnvelopeCheckpoint(
      starterEnvelopeState(),
      'lindon:winter_ice:hose-bib',
      { lastInspectedIso: '2020-01-01', notes: 'Gate latch moved freely', condition: 'watch' },
      { todayIso: TODAY },
    ),
  );
  const withLog = must(
    logEnvelopeInspection(
      seeded.state,
      {
        checkpointId: 'lindon:spring_thaw:porch',
        house: 'lindon',
        category: 'decks_porches',
        season: 'spring_thaw',
        condition: 'pass',
        notes: 'Soffit note stays on the hidden house',
        inspectedIso: '2020-01-02',
      },
      { todayIso: TODAY },
    ),
  );
  const marked = must(
    logEnvelopeInspection(
      withLog.state,
      {
        checkpointId: 'river:winter_ice:roof-valleys',
        house: 'river',
        category: 'roof_flashing',
        season: 'winter_ice',
        condition: 'pass',
        notes: 'Valleys were clear',
        inspectedIso: '2026-12-12',
      },
      { todayIso: '2026-12-12' },
    ),
  );
  const partner = { hideLindon: true, todayIso: '2026-12-12' };
  const checkpoints = listEnvelopeCheckpoints(marked.state, partner);
  const logs = listEnvelopeLogs(marked.state, partner);
  const summary = summarizeEnvelope(marked.state, partner);
  const visible = ENVELOPE_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.equal(checkpoints.length, visible);
  assert.equal(checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(logs.some((log) => log.house === 'lindon'), false);
  assert.equal(summary.total, visible);
  assert.equal(summary.current, 1);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.partnerView, true);
  assert.equal(summary.season, 'winter_ice');
  assert.deepEqual(visibleEnvelopeHouses({ hideLindon: true }), ['river', 'ranch']);
  const brief = formatEnvelopeBriefText(marked.state, partner);
  const csv = exportEnvelopeCsv(marked.state, partner);
  const json = exportEnvelopeJson(marked.state, partner);
  const parsed = JSON.parse(json) as {
    checkpoints: Array<{ house: string }>;
    logs: Array<{ house: string }>;
    partnerView: boolean;
  };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(parsed.logs.some((log) => log.house === 'lindon'), false);
  for (const blob of [brief, csv, json]) {
    assert.doesNotMatch(blob, /lindon/i);
    assert.doesNotMatch(blob, /Soffit note stays on the hidden house/);
    assert.doesNotMatch(blob, /2020-01-01/);
  }
  assert.match(brief, /Exterior Envelope Walk-List/);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /Valleys were clear/);
  const owner = formatEnvelopeBriefText(marked.state, { hideLindon: false, todayIso: '2026-12-12' });
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Soffit note stays on the hidden house/);
});

test('hideLindon save and reset preserve Lindon rows and refuse Lindon mutations', () => {
  const store = memoryStore();
  const seeded = must(
    updateEnvelopeCheckpoint(
      starterEnvelopeState(),
      'lindon:winter_ice:hose-bib',
      { lastInspectedIso: '2025-11-02', notes: 'Gate latch moved freely', condition: 'watch' },
      { todayIso: '2025-11-02' },
    ),
  );
  const logged = must(
    logEnvelopeInspection(
      seeded.state,
      {
        house: 'lindon',
        category: 'decks_porches',
        season: 'spring_thaw',
        condition: 'pass',
        notes: 'Soffit note stays on the hidden house',
        inspectedIso: '2025-11-02',
      },
      { todayIso: '2025-11-02' },
    ),
  );
  saveExteriorEnvelope(store, logged.state, { hideLindon: false, todayIso: '2025-11-02' });
  const raw = store.raw();
  if (raw == null) throw new Error('storage missing');
  const parsed = JSON.parse(raw) as { checkpoints: Array<Record<string, unknown>> };
  const hose = parsed.checkpoints.find((row) => row.id === 'lindon:winter_ice:hose-bib');
  if (!hose) throw new Error('lindon hose bib missing');
  hose.witness = 'keep-me';
  store.setItem(ENVELOPE_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerOpts = { hideLindon: true, todayIso: '2026-12-12' };
  const partner = loadExteriorEnvelope(store, partnerOpts);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.logs.some((log) => log.house === 'lindon'), false);
  const refusedUpdate = updateEnvelopeCheckpoint(
    partner,
    'lindon:winter_ice:hose-bib',
    { notes: 'changed', lastInspectedIso: '2026-01-01', condition: 'needs_repair' },
    partnerOpts,
  );
  const refusedLog = logEnvelopeInspection(
    partner,
    { house: 'lindon', category: 'seals_siding', season: 'winter_ice', condition: 'pass', notes: 'Should not save' },
    partnerOpts,
  );
  const refusedDelete = deleteEnvelopeLog(logged.state, logged.log?.id ?? 'lindon:log-1', partnerOpts);
  assert.equal(refusedUpdate.ok, false);
  assert.equal(refusedLog.ok, false);
  assert.equal(refusedDelete.ok, false);
  if (!refusedUpdate.ok) assert.equal(refusedUpdate.reason, 'hidden');
  if (!refusedLog.ok) assert.equal(refusedLog.reason, 'hidden');
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  saveExteriorEnvelope(store, refusedUpdate.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const riverDone = must(
    logEnvelopeInspection(
      partner,
      {
        checkpointId: 'river:winter_ice:roof-valleys',
        house: 'river',
        category: 'roof_flashing',
        season: 'winter_ice',
        condition: 'pass',
        inspectedIso: '2026-12-12',
      },
      partnerOpts,
    ),
  );
  const ranchLog = must(
    logEnvelopeInspection(
      riverDone.state,
      {
        house: 'ranch',
        category: 'fencing_gates',
        season: 'winter_ice',
        condition: 'watch',
        notes: 'Gate hinge checked',
        inspectedIso: '2026-12-12',
      },
      partnerOpts,
    ),
  );
  saveExteriorEnvelope(store, ranchLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterEdit = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastInspectedIso: string | null }>;
  };
  assert.equal(afterEdit.checkpoints.find((row) => row.id === 'river:winter_ice:roof-valleys')?.lastInspectedIso, '2026-12-12');

  const reset = resetVisibleEnvelope(loadExteriorEnvelope(store, partnerOpts), partnerOpts);
  saveExteriorEnvelope(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastInspectedIso: string | null }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:winter_ice:roof-valleys')?.lastInspectedIso, null);
  assert.equal(afterReset.logs.some((row) => row.house === 'ranch'), false);
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
});

test('scrubber removes phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const river = scrubEnvelopeText(
    'Call 801-555-0134 or owner@example.com. Budget $45 and 45 dollars. Door code is 4488. Wi-Fi password CanyonGuest. Fenced yard near the pool table and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '$45', '45 dollars', '4488', 'CanyonGuest', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const ranch = scrubEnvelopeText('The barrel sauna and septic and EV charger sit on the riverfront.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront/i);
  const keptRanch = scrubEnvelopeText('Sweep the hot tub deck and check the gate hinge', { house: 'ranch' });
  assert.match(keptRanch, /hot tub/);
  assert.match(keptRanch, /gate hinge/);
  const lindon = scrubEnvelopeText('Hot tub, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  const keptRiver = scrubEnvelopeText('Clear the barrel sauna pad and the heated game garage roof', { house: 'river' });
  assert.match(keptRiver, /barrel sauna/);
  assert.match(keptRiver, /game garage/);
  const keptLindon = scrubEnvelopeText('Check the covered porch soffit and the gate latch', { house: 'lindon' });
  assert.match(keptLindon, /covered porch/);
  assert.match(keptLindon, /gate latch/);
});

test('corrupt storage recovers and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(ENVELOPE_STORAGE_KEY, '{not json');
  const recovered = loadExteriorEnvelope(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.length, ENVELOPE_CHECKPOINTS.length);
  assert.equal(
    recovered.checkpoints.every((row) => row.lastInspectedIso === null && row.condition === null && row.notes === ''),
    true,
  );
  const hidden = loadExteriorEnvelope(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  saveExteriorEnvelope(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveExteriorEnvelope(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadExteriorEnvelope(store, { todayIso: TODAY });
  assert.equal(repaired.checkpoints.every((row) => row.lastInspectedIso === null), true);
  assert.equal(repaired.logs.length, 0);
  store.setItem(ENVELOPE_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  const wrongVersion = loadExteriorEnvelope(store);
  assert.equal(wrongVersion.checkpoints.length, ENVELOPE_CHECKPOINTS.length);
  assert.equal(wrongVersion.logs.length, 0);
});

test('logging an inspection updates condition and persists across reloads', () => {
  const store = memoryStore();
  const opts = { hideLindon: false, todayIso: '2026-12-12' };
  let state: EnvelopeState = loadExteriorEnvelope(store, opts);
  const draft: EnvelopeLogDraft = {
    checkpointId: 'river:winter_ice:roof-valleys',
    house: 'river',
    category: 'roof_flashing',
    season: 'winter_ice',
    condition: 'watch',
    contractor: 'North crew 801-555-0199',
    notes: 'Valley looks heavy. Door code is 4488.',
    inspectedIso: '2026-12-01',
    costUsd: 240,
  };
  const added = must(logEnvelopeInspection(state, draft, opts));
  state = added.state;
  assert.equal(added.checkpoint?.lastInspectedIso, '2026-12-01');
  assert.equal(added.checkpoint?.condition, 'watch');
  assert.equal(added.checkpoint?.notes, 'Valley looks heavy.');
  assert.equal(added.log?.contractor, 'North crew');
  assert.equal(added.log?.notes, 'Valley looks heavy.');
  assert.equal(added.log?.costUsd, 240);
  assert.equal(evaluateEnvelopeCheckpoint(added.checkpoint, '2026-12-12'), 'current');
  assert.equal(nextEnvelopeDueIso(added.checkpoint?.lastInspectedIso, added.checkpoint?.cadenceDays ?? 0), '2026-12-31');
  const summary = summarizeEnvelope(state, opts);
  assert.equal(summary.watch, 1);
  assert.equal(summary.needsRepair, 0);
  saveExteriorEnvelope(store, state, opts);
  const reloaded = loadExteriorEnvelope(store, opts);
  const row = reloaded.checkpoints.find((item) => item.id === 'river:winter_ice:roof-valleys');
  assert.equal(row?.lastInspectedIso, '2026-12-01');
  assert.equal(row?.condition, 'watch');
  assert.equal(row?.notes, 'Valley looks heavy.');
  assert.equal(reloaded.logs.length, 1);
  assert.equal(reloaded.logs[0]?.costUsd, 240);
  assert.equal(reloaded.logs[0]?.contractor, 'North crew');
  const repair = must(
    logEnvelopeInspection(
      reloaded,
      {
        checkpointId: 'ranch:summer_uv:pergola',
        house: 'ranch',
        category: 'decks_porches',
        season: 'summer_uv',
        condition: 'needs_repair',
        notes: 'Rafter fastener is loose',
        inspectedIso: '2026-07-04',
        costUsd: '85.50',
      },
      opts,
    ),
  );
  assert.equal(repair.checkpoint?.condition, 'needs_repair');
  assert.equal(repair.log?.costUsd, 85.5);
  assert.equal(summarizeEnvelope(repair.state, { todayIso: '2026-07-04' }).needsRepair, 1);
  const removed = must(deleteEnvelopeLog(repair.state, added.log?.id ?? '', opts));
  saveExteriorEnvelope(store, removed.state, opts);
  const afterDelete = loadExteriorEnvelope(store, opts);
  assert.equal(afterDelete.logs.some((log) => log.id === added.log?.id), false);
  assert.equal(afterDelete.checkpoints.find((item) => item.id === 'river:winter_ice:roof-valleys')?.lastInspectedIso, '2026-12-01');
  const badDate = logEnvelopeInspection(
    afterDelete,
    {
      house: 'ranch',
      category: 'seals_siding',
      season: 'autumn_seal',
      condition: 'pass',
      inspectedIso: '2026-02-31',
    },
    opts,
  );
  assert.equal(badDate.ok, false);
  const badCost = logEnvelopeInspection(
    afterDelete,
    {
      house: 'river',
      category: 'roof_flashing',
      season: 'summer_uv',
      condition: 'pass',
      costUsd: -5,
    },
    opts,
  );
  assert.equal(badCost.ok, false);
  const badGrade = updateEnvelopeCheckpoint(afterDelete, 'ranch:spring_thaw:fence', { condition: 'broken' as 'pass' }, opts);
  assert.equal(badGrade.ok, false);
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  let state = starterEnvelopeState({ todayIso: TODAY });
  const specs = [
    { notes: '=1+1, now', contractor: 'He said "salt, sand"' },
    { notes: '+cmd now', contractor: 'plain plus' },
    { notes: '-10+20 now', contractor: 'plain minus' },
    { notes: '@sum now', contractor: 'plain at' },
  ];
  for (const spec of specs) {
    state = must(
      logEnvelopeInspection(
        state,
        {
          house: 'river',
          category: 'roof_flashing',
          season: 'winter_ice',
          condition: 'watch',
          notes: spec.notes,
          contractor: spec.contractor,
          inspectedIso: '2026-12-01',
        },
        { todayIso: TODAY },
      ),
    ).state;
  }
  const csv = exportEnvelopeCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^record,id,house,/);
});

test('category and season filters keep the right rows and still honor hideLindon', () => {
  const winter = listEnvelopeCheckpoints(starterEnvelopeState(), { season: 'winter_ice', todayIso: '2026-12-12' });
  assert.ok(winter.length > 0);
  assert.equal(winter.every((row) => row.season === 'winter_ice'), true);
  assert.equal(new Set(winter.map((row) => row.house)).size, 3);
  const partnerWinter = listEnvelopeCheckpoints(starterEnvelopeState(), {
    hideLindon: true,
    season: 'winter_ice',
    todayIso: '2026-12-12',
  });
  assert.equal(partnerWinter.every((row) => row.season === 'winter_ice' && row.house !== 'lindon'), true);
  assert.equal(partnerWinter.length > 0, true);
  const fences = listEnvelopeCheckpoints(starterEnvelopeState(), { category: 'fencing_gates', todayIso: TODAY });
  assert.ok(fences.length > 0);
  assert.equal(fences.every((row) => row.category === 'fencing_gates' && row.house !== 'river'), true);
  assert.equal(new Set(fences.map((row) => row.house)).size, 2);
  const partnerFences = listEnvelopeCheckpoints(starterEnvelopeState(), {
    hideLindon: true,
    category: 'fencing_gates',
    todayIso: TODAY,
  });
  assert.equal(partnerFences.every((row) => row.house === 'ranch' && row.category === 'fencing_gates'), true);
  assert.equal(partnerFences.length > 0, true);
  const riverFences = listEnvelopeCheckpoints(starterEnvelopeState(), {
    house: 'river',
    category: 'fencing_gates',
    todayIso: TODAY,
  });
  assert.equal(riverFences.length, 0);
  const partnerSummer = listEnvelopeCheckpoints(starterEnvelopeState(), {
    hideLindon: true,
    season: 'summer_uv',
    todayIso: '2026-06-01',
  });
  const summary = summarizeEnvelope(starterEnvelopeState(), {
    hideLindon: true,
    season: 'summer_uv',
    todayIso: '2026-06-01',
  });
  assert.equal(summary.season, 'summer_uv');
  assert.equal(summary.total, partnerSummer.length);
  assert.equal(summary.unlogged, summary.total);
  assert.equal(summary.current, 0);
  assert.equal(summary.partnerView, true);
  assert.ok(summary.total > 0);
  assert.equal(partnerSummer.every((row) => row.house !== 'lindon' && row.season === 'summer_uv'), true);
});

test('the desk renders for the owner and stays free of Lindon in a partner session', () => {
  assert.match(DESK, /export type ExteriorEnvelopeDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function ExteriorEnvelopeDesk\(\{ hideLindon = false, todayIso \}: ExteriorEnvelopeDeskProps\)/);
  assert.match(DESK, /data-bot="exterior-envelope-desk"/);
  const owner = renderToStaticMarkup(createElement(ExteriorEnvelopeDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(ExteriorEnvelopeDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const visible = ENVELOPE_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="exterior-envelope-desk"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Covered porch/);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /Log pass/);
  assert.match(owner, /Log repair/);
  assert.match(owner, /Log inspection or repair/);
  assert.match(owner, /Copy Walk-List/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Total Checkpoints/);
  assert.match(owner, /data-season="winter_ice"/);
  assert.match(owner, new RegExp(`data-bot="envelope-kpi-total"[^>]*data-count="${ENVELOPE_CHECKPOINTS.length}"`));
  assert.match(owner, /data-bot="envelope-kpi-needs-repair"[^>]*data-count="0"/);
  assert.match(partner, /data-bot="exterior-envelope-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-season="winter_ice"/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /pergola/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /fenced yard/i);
  assert.match(partner, /Log pass/);
  assert.match(partner, /Copy Walk-List/);
  assert.match(partner, /Export CSV/);
  assert.match(partner, new RegExp(`data-bot="envelope-kpi-unlogged"[^>]*data-count="${visible}"`));
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Covered porch/);
  assert.equal(partner.includes('data-bot="envelope-house-lindon"'), false);
});
