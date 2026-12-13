import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { HvacFireplaceDesk } from '../components/HvacFireplaceDesk.tsx';
import {
  HVAC_CATEGORIES,
  HVAC_CHECKPOINTS,
  HVAC_DUE_SOON_DAYS,
  HVAC_FOCUSES,
  HVAC_STORAGE_KEY,
  addIsoDays,
  deleteHvacEntry,
  evaluateHvacCheckpoint,
  formatHvacDispatchBrief,
  isHvacIso,
  listHvacCheckpoints,
  listHvacEntries,
  loadHvacDesk,
  logHvacService,
  nextDueIso,
  resetVisibleHvac,
  saveHvacDesk,
  scrubHvacText,
  seasonalHvacFocus,
  starterHvacState,
  summarizeHvac,
  updateHvacCheckpoint,
  visibleHvacHouses,
  type HvacState,
  type HvacStore,
  type HvacWriteResult,
} from './hvac-fireplace-desk.ts';

const LIB = readFileSync(new URL('./hvac-fireplace-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/HvacFireplaceDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';

function memoryStore(initial?: string): HvacStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(HVAC_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(HVAC_STORAGE_KEY) ? (data.get(HVAC_STORAGE_KEY) ?? null) : null;
    },
  };
}

function shift(iso: string, delta: number): string {
  const moved = addIsoDays(iso, delta);
  if (!moved) throw new Error(`shift ${iso} ${delta}`);
  return moved;
}

function must(result: HvacWriteResult): Extract<HvacWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return HVAC_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.area} ${row.label} ${row.filterSize} ${row.mervRating}`)
    .join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; entries: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string }>;
    entries: Array<{ house?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon'),
    entries: parsed.entries.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unlogged, filter fields are blank, and the service log is empty', () => {
  assert.equal(HVAC_STORAGE_KEY, 'uml-hvac-fireplace-v1');
  assert.equal(HVAC_CHECKPOINTS.length, 15);
  const fresh = starterHvacState();
  assert.deepEqual(fresh.entries, []);
  assert.equal(fresh.checkpoints.length, HVAC_CHECKPOINTS.length);
  for (const row of HVAC_CHECKPOINTS) {
    assert.equal(row.lastServicedIso, null);
    assert.equal(row.filterSize, '');
    assert.equal(row.mervRating, '');
    assert.equal(row.notes, '');
    assert.equal(evaluateHvacCheckpoint(row, TODAY), 'unlogged');
    assert.equal(nextDueIso(row.lastServicedIso, row.cadenceDays), null);
  }
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /\d+x\d+x\d+/);
  assert.doesNotMatch(DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(DESK, /book now/i);
  assert.doesNotMatch(DESK, /\d+x\d+x\d+/);
  const catalog = HVAC_CHECKPOINTS.map((row) => `${row.area} ${row.label}`).join('\n');
  assert.doesNotMatch(catalog, /book now/i);
  assert.doesNotMatch(catalog, /50\s*\/\s*50|equity split/i);
  const empty = loadHvacDesk(memoryStore());
  assert.equal(empty.entries.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastServicedIso === null && row.filterSize === '' && row.mervRating === ''), true);
  const summary = summarizeHvac(fresh, { todayIso: TODAY });
  assert.equal(summary.unlogged, 15);
  assert.equal(summary.current, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.focus, 'summer_filter');
});

test('starter checkpoints stay inside each house equipment boundary', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /secondary zone/i);
  assert.match(river, /heated game garage/i);
  assert.match(river, /freeze-protection airflow/i);
  assert.match(river, /condenser/i);
  assert.match(river, /condensate line/i);
  assert.match(river, /fireplace and hearth/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|brick fireplace|stone fireplace|casita/i);
  assert.match(ranch, /Main House/);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /mini-split/i);
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /flue/i);
  assert.match(ranch, /damper/i);
  assert.match(ranch, /firebox/i);
  assert.match(ranch, /spring ac coil service/i);
  assert.match(ranch, /fall furnace start-up/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|\briver\b|stone fireplace|heated game garage|game room|hot tub/i);
  assert.match(lindon, /main hvac filter/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /damper/i);
  assert.match(lindon, /hearth clearance/i);
  assert.match(lindon, /spring ac coil and condensate/i);
  assert.match(lindon, /fall furnace tune-up/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|soak|septic|ev charger|game room|brick fireplace|casita|heated game garage/i);
  for (const house of ['river', 'ranch'] as const) {
    for (const category of HVAC_CATEGORIES) {
      assert.equal(
        HVAC_CHECKPOINTS.some((row) => row.house === house && row.category === category),
        true,
        `${house} ${category}`,
      );
    }
  }
  assert.equal(
    HVAC_CHECKPOINTS.some((row) => row.house === 'lindon' && row.category === 'garage_casita_zone'),
    false,
  );
  assert.equal(
    HVAC_CHECKPOINTS.find((row) => row.id === 'ranch:fireplace_chimney:brick')?.category,
    'fireplace_chimney',
  );
  assert.equal(
    HVAC_CHECKPOINTS.find((row) => row.id === 'lindon:fireplace_chimney:stone')?.category,
    'fireplace_chimney',
  );
});

test('cadence, next due date, and seasonal focus stay deterministic against todayIso', () => {
  assert.equal(HVAC_DUE_SOON_DAYS, 30);
  assert.equal(isHvacIso('2024-02-29'), true);
  assert.equal(isHvacIso('2025-02-29'), false);
  assert.equal(isHvacIso('2026-02-31'), false);
  assert.equal(addIsoDays('2026-01-01', 90), '2026-04-01');
  assert.equal(addIsoDays('2024-02-29', 365), '2025-02-28');
  assert.equal(addIsoDays('2026-06-15', 365), '2027-06-15');
  assert.equal(nextDueIso(null, 90), null);
  assert.equal(nextDueIso('2026-02-31', 90), null);
  assert.equal(seasonalHvacFocus('2026-12-01'), 'winter_heat');
  assert.equal(seasonalHvacFocus('2026-01-15'), 'winter_heat');
  assert.equal(seasonalHvacFocus('2026-02-28'), 'winter_heat');
  assert.equal(seasonalHvacFocus('2026-03-01'), 'spring_ac');
  assert.equal(seasonalHvacFocus('2026-05-31'), 'spring_ac');
  assert.equal(seasonalHvacFocus('2026-06-01'), 'summer_filter');
  assert.equal(seasonalHvacFocus('2026-08-31'), 'summer_filter');
  assert.equal(seasonalHvacFocus('2026-09-01'), 'fall_hearth');
  assert.equal(seasonalHvacFocus('2026-11-30'), 'fall_hearth');
  assert.ok(HVAC_FOCUSES.includes(seasonalHvacFocus('not-a-date')));
  const cadence = 365;
  assert.equal(evaluateHvacCheckpoint({ lastServicedIso: null, cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateHvacCheckpoint({ lastServicedIso: '', cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateHvacCheckpoint({ lastServicedIso: TODAY, cadenceDays: cadence }, TODAY), 'current');
  assert.equal(
    evaluateHvacCheckpoint({ lastServicedIso: shift(TODAY, -(cadence - HVAC_DUE_SOON_DAYS - 1)), cadenceDays: cadence }, TODAY),
    'current',
  );
  assert.equal(
    evaluateHvacCheckpoint({ lastServicedIso: shift(TODAY, -(cadence - HVAC_DUE_SOON_DAYS)), cadenceDays: cadence }, TODAY),
    'due_soon',
  );
  assert.equal(evaluateHvacCheckpoint({ lastServicedIso: shift(TODAY, -cadence), cadenceDays: cadence }, TODAY), 'due_soon');
  assert.equal(evaluateHvacCheckpoint({ lastServicedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence }, TODAY), 'overdue');
  let state = starterHvacState({ todayIso: TODAY });
  state = must(logHvacService(state, { checkpointId: 'river:ac_cooling:condenser', servicedIso: TODAY }, { todayIso: TODAY })).state;
  state = must(
    logHvacService(
      state,
      { checkpointId: 'river:fireplace_chimney:hearth', servicedIso: shift(TODAY, -(365 - HVAC_DUE_SOON_DAYS)) },
      { todayIso: TODAY },
    ),
  ).state;
  state = must(
    logHvacService(
      state,
      { checkpointId: 'river:garage_casita_zone:heated-game-garage', servicedIso: shift(TODAY, -(365 + 3)) },
      { todayIso: TODAY },
    ),
  ).state;
  const summary = summarizeHvac(state, { todayIso: TODAY });
  assert.equal(summary.total, 15);
  assert.equal(summary.current, 1);
  assert.equal(summary.dueSoon, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.unlogged, 12);
  const condenser = listHvacCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === 'river:ac_cooling:condenser');
  assert.equal(condenser?.status, 'current');
  assert.equal(condenser?.nextDueIso, '2027-06-15');
  const filters = summarizeHvac(state, { todayIso: TODAY, category: 'air_filter', hideLindon: true });
  assert.equal(filters.total, 3);
  assert.equal(filters.unlogged, 3);
  assert.equal(filters.partnerView, true);
});

test('logging a service updates the checkpoint and persists under uml-hvac-fireplace-v1', () => {
  const store = memoryStore();
  const opts = { hideLindon: false, todayIso: '2026-10-01' };
  let state: HvacState = loadHvacDesk(store, opts);
  const sized = must(
    updateHvacCheckpoint(state, 'ranch:air_filter:main-house', { filterSize: '20x25x1', mervRating: '13' }, opts),
  );
  assert.equal(sized.state.entries.length, 0);
  assert.equal(sized.checkpoint?.lastServicedIso, null);
  assert.equal(sized.checkpoint?.filterSize, '20x25x1');
  assert.equal(sized.checkpoint?.mervRating, '13');
  const logged = must(
    logHvacService(
      sized.state,
      {
        checkpointId: 'ranch:fireplace_chimney:brick',
        servicedIso: '2026-10-01',
        technician: 'Summit Chimney',
        costUsd: '180.50',
        notes: 'Flue, damper, and firebox checked',
      },
      opts,
    ),
  );
  state = logged.state;
  assert.equal(logged.entry?.id, 'ranch:entry-1');
  assert.equal(logged.entry?.costUsd, 180.5);
  assert.equal(logged.entry?.technician, 'Summit Chimney');
  assert.equal(logged.checkpoint?.lastServicedIso, '2026-10-01');
  assert.equal(logged.checkpoint?.label.includes('Brick fireplace'), true);
  assert.equal(evaluateHvacCheckpoint(logged.checkpoint, '2026-10-01'), 'current');
  assert.equal(nextDueIso('2026-10-01', 365), '2027-10-01');
  const filter = state.checkpoints.find((row) => row.id === 'ranch:air_filter:main-house');
  assert.equal(filter?.filterSize, '20x25x1');
  assert.equal(filter?.mervRating, '13');
  assert.equal(filter?.lastServicedIso, null);
  saveHvacDesk(store, state, opts);
  const raw = store.raw();
  assert.ok(raw);
  const parsed = JSON.parse(raw ?? '') as { version: number; entries: Array<{ technician: string }>; checkpoints: unknown[] };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.entries[0]?.technician, 'Summit Chimney');
  const reloaded = loadHvacDesk(store, opts);
  assert.equal(reloaded.entries.length, 1);
  assert.equal(reloaded.entries[0]?.costUsd, 180.5);
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'ranch:fireplace_chimney:brick')?.lastServicedIso, '2026-10-01');
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'ranch:air_filter:main-house')?.filterSize, '20x25x1');
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'river:air_filter:main-lodge')?.filterSize, '');
  const freshBrief = formatHvacDispatchBrief(starterHvacState(), { todayIso: '2026-10-01' });
  assert.match(freshBrief, /Filter size: not recorded/);
  assert.doesNotMatch(freshBrief, /20x25x1/);
  assert.doesNotMatch(freshBrief, /Summit Chimney/);
});

test('hideLindon drops Lindon from the desk and brief while a partner save keeps Lindon rows', () => {
  const store = memoryStore();
  const ownerOpts = { hideLindon: false, todayIso: '2026-11-02' };
  const seeded = must(
    logHvacService(
      starterHvacState(),
      {
        checkpointId: 'lindon:fireplace_chimney:stone',
        servicedIso: '2026-11-02',
        technician: 'Hearth Co',
        notes: 'Stone hearth clearance checked',
        filterSize: 'OWNER-SIZE',
        mervRating: '8',
      },
      ownerOpts,
    ),
  );
  saveHvacDesk(store, seeded.state, ownerOpts);
  const raw = store.raw();
  if (raw == null) throw new Error('storage missing');
  const parsed = JSON.parse(raw) as { checkpoints: Array<Record<string, unknown>>; entries: Array<Record<string, unknown>> };
  const stone = parsed.checkpoints.find((row) => row.id === 'lindon:fireplace_chimney:stone');
  const entry = parsed.entries.find((row) => row.house === 'lindon');
  if (!stone || !entry) throw new Error('lindon rows missing');
  stone.witness = 'keep-me';
  entry.witness = 'keep-log';
  store.setItem(HVAC_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerOpts = { hideLindon: true, todayIso: '2026-12-12' };
  const partner = loadHvacDesk(store, partnerOpts);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.entries.some((row) => row.house === 'lindon'), false);
  assert.deepEqual(visibleHvacHouses({ hideLindon: true }), ['river', 'ranch']);
  const refusedLog = logHvacService(partner, { checkpointId: 'lindon:air_filter:main', servicedIso: '2026-12-12' }, partnerOpts);
  const refusedUpdate = updateHvacCheckpoint(partner, 'lindon:air_filter:main', { filterSize: '1x1x1' }, partnerOpts);
  const refusedDelete = deleteHvacEntry(seeded.state, 'lindon:entry-1', partnerOpts);
  assert.equal(refusedLog.ok, false);
  assert.equal(refusedUpdate.ok, false);
  assert.equal(refusedDelete.ok, false);
  if (!refusedLog.ok) assert.equal(refusedLog.reason, 'hidden');
  saveHvacDesk(store, refusedLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const riverLogged = must(
    logHvacService(
      partner,
      { checkpointId: 'river:furnace_heat:freeze-airflow', servicedIso: '2026-12-12', notes: 'Airflow checked' },
      partnerOpts,
    ),
  );
  saveHvacDesk(store, riverLogged.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const brief = formatHvacDispatchBrief(riverLogged.state, partnerOpts);
  const listed = listHvacCheckpoints(riverLogged.state, partnerOpts);
  const logs = listHvacEntries(riverLogged.state, partnerOpts);
  const summary = summarizeHvac(riverLogged.state, partnerOpts);
  assert.equal(listed.some((row) => row.house === 'lindon'), false);
  assert.equal(logs.some((row) => row.house === 'lindon'), false);
  assert.equal(summary.partnerView, true);
  assert.equal(summary.total, HVAC_CHECKPOINTS.filter((row) => row.house !== 'lindon').length);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(brief, /stone fireplace/i);
  assert.doesNotMatch(brief, /Stone hearth clearance checked/);
  assert.doesNotMatch(brief, /OWNER-SIZE/);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /brick fireplace/i);
  assert.match(brief, /heated game garage/i);
  const ownerBrief = formatHvacDispatchBrief(seeded.state, { hideLindon: false, todayIso: '2026-11-02' });
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /stone fireplace/i);
  assert.match(ownerBrief, /Stone hearth clearance checked/);

  const reset = resetVisibleHvac(loadHvacDesk(store, partnerOpts), partnerOpts);
  saveHvacDesk(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastServicedIso: string | null }>;
    entries: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:furnace_heat:freeze-airflow')?.lastServicedIso, null);
  assert.equal(afterReset.entries.some((row) => row.house === 'river'), false);
  assert.equal(afterReset.entries.some((row) => row.house === 'lindon'), true);
});

test('scrubber removes phones, door codes, lockbox PINs, Wi-Fi passwords, and wrong-house notes', () => {
  const river = scrubHvacText(
    'Call 801-555-0134 or owner@example.com. Door code is 4488. Lockbox pin 2468. Wi-Fi password CanyonGuest. Fenced yard, pool table, and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '4488', '2468', 'CanyonGuest', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const ranch = scrubHvacText('The barrel sauna, septic, and EV charger sit on the riverfront.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|\briver\b/i);
  const keptRanch = scrubHvacText('Sweep the brick fireplace flue and check the detached casita mini-split', { house: 'ranch' });
  assert.match(keptRanch, /brick fireplace/);
  assert.match(keptRanch, /detached casita/);
  const lindon = scrubHvacText('Hot tub, soak, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|soak|sauna|septic|ev charger|game room/i);
  const keptLindon = scrubHvacText('Stone fireplace damper and hearth clearance', { house: 'lindon' });
  assert.match(keptLindon, /stone fireplace/i);
  const keptRiver = scrubHvacText('Heated game garage heater and Main Lodge filter', { house: 'river' });
  assert.match(keptRiver, /heated game garage/i);
  assert.match(keptRiver, /Main Lodge/);
  const opts = { todayIso: TODAY };
  const logged = must(
    logHvacService(
      starterHvacState(),
      {
        checkpointId: 'river:air_filter:main-lodge',
        servicedIso: TODAY,
        technician: '801-555-0199',
        notes: 'Door code is 9021. Wi-Fi password LodgeNet. Filter looked fine.',
        filterSize: '16x20x1',
        mervRating: '11',
      },
      opts,
    ),
  );
  assert.equal(logged.entry?.technician, '');
  assert.doesNotMatch(logged.entry?.notes ?? '', /9021|LodgeNet|801-555-0199/);
  assert.match(logged.entry?.notes ?? '', /Filter looked fine/);
  assert.equal(logged.checkpoint?.filterSize, '16x20x1');
  assert.equal(logged.checkpoint?.mervRating, '11');
  assert.equal(logged.checkpoint?.lastServicedIso, TODAY);
  const brief = formatHvacDispatchBrief(logged.state, opts);
  assert.doesNotMatch(brief, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(brief, /9021|LodgeNet/);
  assert.match(brief, /16x20x1/);
  assert.match(brief, /Filter looked fine/);
});

test('corrupt localStorage recovers and a partner save leaves the bad payload untouched', () => {
  const store = memoryStore('{not json');
  const recovered = loadHvacDesk(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.entries.length, 0);
  assert.equal(recovered.checkpoints.length, HVAC_CHECKPOINTS.length);
  assert.equal(recovered.checkpoints.every((row) => row.lastServicedIso === null && row.filterSize === ''), true);
  const hidden = loadHvacDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  saveHvacDesk(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveHvacDesk(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadHvacDesk(store, { todayIso: TODAY });
  assert.equal(repaired.entries.length, 0);
  assert.equal(repaired.checkpoints.every((row) => row.lastServicedIso === null), true);
  store.setItem(HVAC_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], entries: [] }));
  const wrongVersion = loadHvacDesk(store);
  assert.equal(wrongVersion.checkpoints.length, HVAC_CHECKPOINTS.length);
  assert.equal(wrongVersion.entries.length, 0);
  let writes = 0;
  const blocked: HvacStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      writes += 1;
    },
  };
  assert.equal(loadHvacDesk(blocked).entries.length, 0);
  saveHvacDesk(blocked, starterHvacState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(writes, 0);
  const full: HvacStore = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('full');
    },
  };
  assert.doesNotThrow(() => saveHvacDesk(full, starterHvacState(), { hideLindon: false, todayIso: TODAY }));
});

test('the desk renders for the owner and a partner session has no Lindon markup', () => {
  assert.match(DESK, /export type HvacFireplaceDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function HvacFireplaceDesk\(\{ hideLindon = false, todayIso \}: HvacFireplaceDeskProps\)/);
  assert.match(DESK, /data-bot="hvac-fireplace-desk"/);
  assert.match(DESK, /Log service/);
  assert.match(DESK, /Copy dispatch brief/);
  assert.match(DESK, /Delete log/);
  assert.match(DESK, /Reset visible/);
  const owner = renderToStaticMarkup(createElement(HvacFireplaceDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(HvacFireplaceDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const summer = renderToStaticMarkup(createElement(HvacFireplaceDesk, { hideLindon: true, todayIso: '2026-07-04' }));
  const visible = HVAC_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="hvac-fireplace-desk"/);
  assert.match(owner, /data-storage-key="uml-hvac-fireplace-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-focus="winter_heat"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /stone fireplace/i);
  assert.match(owner, /brick fireplace/i);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /Log service/);
  assert.match(owner, /Copy dispatch brief/);
  assert.match(owner, /All visible/);
  assert.match(owner, /No service logs yet/);
  assert.match(owner, /data-bot="hvac-house-lindon"/);
  assert.match(owner, new RegExp(`data-bot="hvac-kpi-total"[^>]*data-count="${HVAC_CHECKPOINTS.length}"`));
  assert.match(owner, new RegExp(`data-bot="hvac-kpi-unlogged"[^>]*data-count="${HVAC_CHECKPOINTS.length}"`));
  assert.equal(owner.includes('data-bot="hvac-entry-'), false);
  assert.match(partner, /data-bot="hvac-fireplace-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-focus="winter_heat"/);
  assert.match(partner, /brick fireplace/i);
  assert.match(partner, /heated game garage/i);
  assert.match(partner, /Log service/);
  assert.match(partner, /Copy dispatch brief/);
  assert.match(partner, new RegExp(`data-bot="hvac-kpi-unlogged"[^>]*data-count="${visible}"`));
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /stone fireplace/i);
  assert.doesNotMatch(partner, /hot tub|sauna|soak|game room|ev charger/i);
  assert.equal(partner.includes('data-bot="hvac-house-lindon"'), false);
  assert.match(summer, /data-focus="summer_filter"/);
  assert.match(summer, /Summer filter/);
});

test('category filter narrows checkpoints and summary counts', () => {
  const hearth = listHvacCheckpoints(starterHvacState(), { category: 'fireplace_chimney', todayIso: '2026-09-15' });
  assert.equal(hearth.length, 3);
  assert.equal(hearth.every((row) => row.category === 'fireplace_chimney'), true);
  assert.equal(new Set(hearth.map((row) => row.house)).size, 3);
  const partnerHearth = listHvacCheckpoints(starterHvacState(), {
    hideLindon: true,
    category: 'fireplace_chimney',
    todayIso: '2026-09-15',
  });
  assert.equal(partnerHearth.length, 2);
  assert.equal(partnerHearth.every((row) => row.house !== 'lindon' && row.category === 'fireplace_chimney'), true);
  assert.match(partnerHearth.map((row) => row.label).join('\n'), /brick fireplace/i);
  assert.doesNotMatch(partnerHearth.map((row) => row.label).join('\n'), /stone fireplace/i);
  const summary = summarizeHvac(starterHvacState(), { hideLindon: true, category: 'air_filter', todayIso: '2026-06-01' });
  assert.equal(summary.focus, 'summer_filter');
  assert.equal(summary.total, 3);
  assert.equal(summary.unlogged, 3);
  assert.equal(summary.partnerView, true);
  const ranchOnly = formatHvacDispatchBrief(starterHvacState(), { house: 'ranch', todayIso: '2026-09-15' });
  assert.match(ranchOnly, /Utah Mountain Ranch/);
  assert.match(ranchOnly, /Fall hearth/);
  assert.doesNotMatch(ranchOnly, /lindon/i);
  assert.doesNotMatch(ranchOnly, /Provo Canyon River House/);
});

test('delete removes one log and reset clears only the visible houses', () => {
  const opts = { hideLindon: false, todayIso: TODAY };
  let state = starterHvacState(opts);
  const first = must(
    logHvacService(state, { checkpointId: 'river:air_filter:main-lodge', servicedIso: TODAY, notes: 'Main Lodge filter swapped' }, opts),
  );
  state = must(
    logHvacService(first.state, { checkpointId: 'ranch:ac_cooling:coil', servicedIso: '2026-04-01', technician: 'Cooling Co' }, opts),
  ).state;
  assert.equal(state.entries.length, 2);
  const removed = must(deleteHvacEntry(state, first.entry?.id ?? '', opts));
  assert.equal(removed.state.entries.length, 1);
  assert.equal(removed.state.entries[0]?.house, 'ranch');
  assert.equal(removed.state.checkpoints.find((row) => row.id === 'river:air_filter:main-lodge')?.lastServicedIso, TODAY);
  const reset = resetVisibleHvac(removed.state, { hideLindon: true, todayIso: TODAY });
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.checkpoints.find((row) => row.id === 'river:air_filter:main-lodge')?.lastServicedIso, null);
  assert.equal(reset.entries.some((row) => row.house === 'ranch'), false);
  assert.equal(reset.entries.length, 0);
  const ownerReset = resetVisibleHvac(removed.state, opts);
  assert.equal(ownerReset.entries.length, 0);
  assert.equal(ownerReset.checkpoints.every((row) => row.lastServicedIso === null && row.filterSize === '' && row.notes === ''), true);
});

test('hidden and invalid writes are refused without mutating the prior state', () => {
  const fresh = starterHvacState();
  const before = JSON.stringify(fresh);
  const hidden = logHvacService(fresh, { checkpointId: 'lindon:furnace_heat:tuneup', servicedIso: TODAY }, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(JSON.stringify(fresh), before);
  assert.equal(hidden.state.checkpoints.some((row) => row.house === 'lindon'), false);
  const missing = logHvacService(fresh, { checkpointId: 'river:missing', servicedIso: TODAY }, { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const badDate = logHvacService(fresh, { checkpointId: 'river:ac_cooling:condenser', servicedIso: '2026-02-31' }, { todayIso: TODAY });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
  const badCost = logHvacService(
    fresh,
    { checkpointId: 'river:ac_cooling:condenser', servicedIso: TODAY, costUsd: '-5' },
    { todayIso: TODAY },
  );
  assert.equal(badCost.ok, false);
  if (!badCost.ok) assert.equal(badCost.reason, 'invalid');
  const blankCost = must(
    logHvacService(fresh, { checkpointId: 'river:ac_cooling:condenser', servicedIso: TODAY, costUsd: '  ' }, { todayIso: TODAY }),
  );
  assert.equal(blankCost.entry?.costUsd, null);
  assert.equal(JSON.stringify(fresh), before);
  const badDelete = deleteHvacEntry(fresh, 'river:entry-9', { todayIso: TODAY });
  assert.equal(badDelete.ok, false);
  if (!badDelete.ok) assert.equal(badDelete.reason, 'not_found');
});

test('the dispatch brief copies visible houses only and does not invent specs', () => {
  const owner = formatHvacDispatchBrief(starterHvacState(), { todayIso: '2026-12-12' });
  const partner = formatHvacDispatchBrief(starterHvacState(), { hideLindon: true, todayIso: '2026-03-20' });
  assert.match(owner, /HVAC, Fireplace, and Air-Filter Dispatch Brief/);
  assert.match(owner, /Seasonal focus: Winter heat/);
  assert.match(owner, /Provo Canyon River House/);
  assert.match(owner, /Utah Mountain Ranch/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /brick fireplace/i);
  assert.match(owner, /stone fireplace/i);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /Filter size: not recorded/);
  assert.match(owner, /MERV: not recorded/);
  assert.match(owner, /Last serviced: not recorded/);
  assert.match(owner, /Next due: not scheduled/);
  assert.match(owner, /No service logs recorded/);
  assert.doesNotMatch(owner, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(owner, /\d+x\d+x\d+/);
  assert.doesNotMatch(owner, /\$\d/);
  assert.doesNotMatch(owner, /book now|payment/i);
  assert.match(partner, /Seasonal focus: Spring AC/);
  assert.match(partner, /brick fireplace/i);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /stone fireplace/i);
  assert.doesNotMatch(partner, /hot tub|sauna|soak|septic|ev charger|game room/i);
  const counted = summarizeHvac(starterHvacState({ hideLindon: true }), { hideLindon: true, todayIso: '2026-03-20' });
  assert.equal(counted.total, 11);
  assert.equal(counted.unlogged, 11);
  assert.equal(counted.focus, 'spring_ac');
});
