import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlumbingSepticDesk } from '../components/PlumbingSepticDesk.tsx';
import {
  HONESTY_NOTICE,
  PLUMBING_DUE_SOON_DAYS,
  PLUMBING_STORAGE_KEY,
  PLUMBING_SYSTEMS,
  SEPTIC_PUMP_DAYS,
  deletePlumbingEntry,
  emptyPlumbingLog,
  escapePlumbingCsvCell,
  evaluatePlumbingSystem,
  exportPlumbingCsv,
  exportPlumbingJson,
  formatPlumbingSummaryText,
  listPlumbingHistory,
  listPlumbingSystems,
  loadPlumbingLog,
  plumbingDeskLead,
  plumbingKpis,
  recordPlumbingService,
  resetVisiblePlumbing,
  savePlumbingLog,
  scrubPlumbingNote,
  septicSpotlight,
  updatePlumbingEntry,
  type PlumbingLog,
  type PlumbingStorage,
  type PlumbingWriteResult,
} from './plumbing-septic.ts';

const TODAY = '2026-06-15';

function memory(initial?: string): PlumbingStorage & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(PLUMBING_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(PLUMBING_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: PlumbingWriteResult): PlumbingLog {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error(result.reason);
  return result.log;
}

function refusal(result: PlumbingWriteResult): PlumbingWriteResult & { ok: false } {
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('expected a refusal');
  return result;
}

function labels(house: 'river' | 'ranch' | 'lindon'): string[] {
  return PLUMBING_SYSTEMS.filter((system) => system.house === house).map((system) => system.label);
}

test('initial state is unlogged, history is empty, and no vendor facts are invented', () => {
  const fresh = emptyPlumbingLog();
  assert.deepEqual(fresh.history, []);
  assert.equal(PLUMBING_SYSTEMS.length, 14);
  const rows = listPlumbingSystems(fresh, { todayIso: TODAY });
  assert.equal(rows.length, 14);
  assert.equal(
    rows.every((row) => row.lastServiceIso === null && row.status === 'unlogged' && row.lastNote === ''),
    true,
  );
  const text = formatPlumbingSummaryText(fresh, { todayIso: TODAY });
  const csv = exportPlumbingCsv(fresh, { todayIso: TODAY });
  const json = JSON.parse(exportPlumbingJson(fresh, { todayIso: TODAY })) as { history: unknown[]; honestyNotice: string };
  assert.match(text, /No service has been logged/);
  assert.match(text, /not logged/);
  assert.equal(json.history.length, 0);
  assert.equal(json.honestyNotice, HONESTY_NOTICE);
  for (const body of [text, csv, JSON.stringify(json)]) {
    assert.doesNotMatch(body, /\$\d/);
    assert.doesNotMatch(body, /\b\d{3}-\d{3}-\d{4}\b/);
    assert.doesNotMatch(body, /@/);
    assert.match(body, /Confirm licensed plumber or county septic pumper inspection reports on file/);
  }
  const engine = readFileSync(new URL('./plumbing-septic.ts', import.meta.url), 'utf8');
  assert.equal(/\blocalStorage\b/.test(engine), false);
  assert.equal(/\bwindow\b/.test(engine), false);
  assert.equal(/\bdocument\b/.test(engine), false);
  assert.equal(/partner contribution/i.test(engine), false);
  assert.equal(/\bTodd\b/.test(engine), false);
  assert.equal(/\$\d/.test(engine), false);
  assert.equal(engine.includes('801-'), false);
});

test('septic service belongs to River House and is rejected for Ranch and Lindon', () => {
  assert.deepEqual(labels('river'), [
    'Septic Tank Pump-Out',
    'Septic Effluent Filter & Leach-Field Inspection',
    'Main Lodge & Rec Wing Water-Heater Flush',
    'Exterior Hose-Bib Winterization',
    'Sump/Crawlspace Moisture Check',
  ]);
  assert.deepEqual(labels('ranch'), [
    'Main House Water-Heater Flush',
    'Detached Casita Water-Heater Flush',
    'Kitchen Grease/Trap Cleanout',
    'Exterior Hose-Bib Winterization',
    'Irrigation Backflow Preventer Drain',
  ]);
  assert.deepEqual(labels('lindon'), [
    'Residential Water-Heater Flush',
    'Exterior Hose-Bib Winterization',
    'Kitchen/Bath Drain & Trap Check',
    'Crawlspace/Shutoff Moisture Check',
  ]);
  assert.equal(PLUMBING_SYSTEMS.find((system) => system.id === 'river-septic-pump')?.intervalDays, SEPTIC_PUMP_DAYS);
  assert.equal(SEPTIC_PUMP_DAYS, 730);
  for (const house of ['ranch', 'lindon'] as const) {
    const text = PLUMBING_SYSTEMS.filter((system) => system.house === house)
      .map((system) => `${system.label} ${system.detail} ${system.kind}`)
      .join('\n');
    assert.equal(PLUMBING_SYSTEMS.some((system) => system.house === house && (system.kind === 'septic_pump' || system.kind === 'leach_field')), false);
    assert.doesNotMatch(text, /septic|leach/i);
    const pump = refusal(
      recordPlumbingService(emptyPlumbingLog(), { house, kind: 'septic_pump', serviceIso: TODAY }, { todayIso: TODAY }),
    );
    const leach = refusal(
      recordPlumbingService(emptyPlumbingLog(), { house, kind: 'leach_field', serviceIso: TODAY }, { todayIso: TODAY }),
    );
    const other = refusal(
      recordPlumbingService(emptyPlumbingLog(), { house, kind: 'septic_filter', serviceIso: TODAY }, { todayIso: TODAY }),
    );
    assert.equal(pump.reason, 'septic');
    assert.equal(leach.reason, 'septic');
    assert.equal(other.reason, 'septic');
    assert.equal(pump.log.history.length, 0);
  }
  const river = must(
    recordPlumbingService(
      emptyPlumbingLog(),
      { systemId: 'river-septic-pump', serviceIso: TODAY, note: 'Tank pumped' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(river.history[0]?.house, 'river');
  assert.equal(river.history[0]?.kind, 'septic_pump');

  const dirty = memory(
    JSON.stringify({
      version: 1,
      history: [
        {
          id: 'bad-ranch',
          systemId: 'ranch-septic',
          house: 'ranch',
          kind: 'septic_pump',
          serviceIso: '2024-01-01',
          note: 'nope',
        },
        {
          id: 'bad-lindon',
          systemId: 'lindon-leach',
          house: 'lindon',
          kind: 'leach_field',
          serviceIso: '2024-01-01',
          note: 'nope',
        },
        {
          id: 'river-ok',
          systemId: 'river-septic-pump',
          house: 'river',
          kind: 'septic_pump',
          serviceIso: '2024-06-15',
          note: 'Tank work',
        },
      ],
    }),
  );
  const loaded = loadPlumbingLog(dirty, { todayIso: TODAY });
  assert.deepEqual(
    loaded.history.map((entry) => entry.id),
    ['river-ok'],
  );
});

test('UTC intervals mark unlogged, current, due soon at 30 days, and overdue', () => {
  assert.equal(PLUMBING_DUE_SOON_DAYS, 30);
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: null }, TODAY), 'unlogged');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: '' }, TODAY), 'unlogged');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: '2026-02-31' }, TODAY), 'unlogged');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: TODAY }, TODAY), 'current');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: '2025-07-16' }, TODAY), 'current');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: '2025-07-15' }, TODAY), 'due_soon');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: '2025-06-15' }, TODAY), 'due_soon');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 365, lastServiceIso: '2025-06-14' }, TODAY), 'overdue');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 730, lastServiceIso: '2024-07-16' }, TODAY), 'current');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 730, lastServiceIso: '2024-07-15' }, TODAY), 'due_soon');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 730, lastServiceIso: '2024-06-15' }, TODAY), 'due_soon');
  assert.equal(evaluatePlumbingSystem({ intervalDays: 730, lastServiceIso: '2024-06-14' }, TODAY), 'overdue');

  const logged = must(
    recordPlumbingService(
      emptyPlumbingLog(),
      { systemId: 'river-septic-pump', serviceIso: '2024-06-14', note: 'Older pump' },
      { todayIso: TODAY },
    ),
  );
  const row = listPlumbingSystems(logged, { todayIso: TODAY }).find((system) => system.id === 'river-septic-pump');
  assert.equal(row?.status, 'overdue');
  assert.equal(row?.lastServiceIso, '2024-06-14');
});

test('hideLindon drops Lindon from systems, history, KPIs, and exports', () => {
  const river = must(
    recordPlumbingService(
      emptyPlumbingLog(),
      { systemId: 'river-septic-pump', serviceIso: '2026-06-01', note: 'River pump check' },
      { todayIso: TODAY },
    ),
  );
  const both = must(
    recordPlumbingService(
      river,
      { systemId: 'lindon-water-heater', serviceIso: '2026-06-01', note: 'private-marker' },
      { todayIso: TODAY },
    ),
  );
  const ownerKpis = plumbingKpis(both, { todayIso: TODAY, hideLindon: false });
  const partnerKpis = plumbingKpis(both, { todayIso: TODAY, hideLindon: true });
  assert.equal(ownerKpis.tracked, 14);
  assert.equal(ownerKpis.current, 2);
  assert.equal(ownerKpis.unlogged, 12);
  assert.equal(partnerKpis.tracked, 10);
  assert.equal(partnerKpis.current, 1);
  assert.equal(partnerKpis.unlogged, 9);
  assert.equal(listPlumbingSystems(both, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);
  assert.equal(listPlumbingHistory(both, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);

  const summary = formatPlumbingSummaryText(both, { hideLindon: true, todayIso: TODAY });
  const csv = exportPlumbingCsv(both, { hideLindon: true, todayIso: TODAY });
  const json = exportPlumbingJson(both, { hideLindon: true, todayIso: TODAY });
  assert.equal(/lindon/i.test(plumbingDeskLead(true)), false);
  assert.equal(/lindon/i.test(septicSpotlight(true)), false);
  for (const body of [summary, csv, json]) {
    assert.equal(/lindon/i.test(body), false);
    assert.equal(body.includes('private-marker'), false);
    assert.match(body, /River pump check/);
    assert.match(body, /Confirm licensed plumber or county septic pumper inspection reports on file/);
  }
  assert.match(formatPlumbingSummaryText(both, { todayIso: TODAY }), /Lindon House/);
  const parsed = JSON.parse(json) as { partnerView: boolean; systems: { house: string }[]; history: { note: string }[] };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.systems.length, 10);
  assert.equal(parsed.history.length, 1);
});

test('hideLindon saves and resets keep Lindon storage rows and refuse Lindon writes', () => {
  const lindonRow = {
    id: 'keep-lindon',
    systemId: 'lindon-water-heater',
    house: 'lindon',
    kind: 'water_heater_flush',
    serviceIso: '2025-11-02',
    note: 'Owner flush note',
    marker: 'keep-intact',
  };
  const store = memory(
    JSON.stringify({
      version: 1,
      history: [
        lindonRow,
        {
          id: 'river-old',
          systemId: 'river-hose-bib',
          house: 'river',
          kind: 'hose_bib',
          serviceIso: '2025-10-01',
          note: 'old bib',
        },
      ],
    }),
  );
  const partner = loadPlumbingLog(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.history.some((entry) => entry.house === 'lindon'), false);
  const logged = must(
    recordPlumbingService(
      partner,
      { systemId: 'river-hose-bib', serviceIso: TODAY, note: 'Winterized bibs' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  savePlumbingLog(store, logged, { hideLindon: true });
  const tampered: PlumbingLog = {
    version: 1,
    history: [
      ...logged.history,
      {
        id: 'keep-lindon',
        systemId: 'lindon-water-heater',
        house: 'lindon',
        kind: 'water_heater_flush',
        serviceIso: TODAY,
        note: 'tampered',
      },
    ],
  };
  savePlumbingLog(store, tampered, { hideLindon: true });
  const afterSave = JSON.parse(store.raw() ?? '{}') as { history: { house?: string; marker?: string; note?: string }[] };
  assert.deepEqual(
    afterSave.history.filter((row) => row.house === 'lindon'),
    [lindonRow],
  );

  const ownerShape = loadPlumbingLog(store, { hideLindon: false, todayIso: TODAY });
  const before = ownerShape.history.find((entry) => entry.id === 'keep-lindon');
  assert.equal(before?.note, 'Owner flush note');
  const added = refusal(
    recordPlumbingService(
      ownerShape,
      { systemId: 'lindon-hose-bib', serviceIso: TODAY, note: 'no' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  const updated = refusal(
    updatePlumbingEntry(ownerShape, 'keep-lindon', { note: 'changed', serviceIso: TODAY }, { hideLindon: true, todayIso: TODAY }),
  );
  const removed = refusal(deletePlumbingEntry(ownerShape, 'keep-lindon', { hideLindon: true, todayIso: TODAY }));
  assert.equal(added.reason, 'hidden');
  assert.equal(updated.reason, 'hidden');
  assert.equal(removed.reason, 'hidden');
  assert.equal(ownerShape.history.find((entry) => entry.id === 'keep-lindon')?.note, 'Owner flush note');

  resetVisiblePlumbing(store, { hideLindon: true });
  const afterReset = JSON.parse(store.raw() ?? '{}') as { history: { house?: string }[] };
  assert.deepEqual(
    afterReset.history.filter((row) => row.house === 'lindon'),
    [lindonRow],
  );
  assert.equal(afterReset.history.some((row) => row.house !== 'lindon'), false);
  const reloaded = loadPlumbingLog(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(reloaded.history.length, 1);
  assert.equal(reloaded.history[0]?.house, 'lindon');
});

test('scrubber strips phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const dirty =
    'Call +1 (801) 555-0199 or 801.555.0100 or 8015550199. Email desk@example.com. Invoice $1,250.00 and 40.00 dollars. Door code 48219. Wi-Fi password is canyon-secret.';
  const clean = scrubPlumbingNote(dirty, 'river');
  assert.doesNotMatch(clean, /555|8015550199|@|\$|1,250|40\.00|48219|canyon-secret|door code|password/i);
  assert.equal(scrubPlumbingNote('wifi password: hunter2', 'ranch').includes('hunter2'), false);
  assert.doesNotMatch(scrubPlumbingNote('wifi password: hunter2', 'ranch'), /password/i);

  const river = scrubPlumbingNote('Septic tank is fine. No fenced yard, pool table, or arcade.', 'river');
  assert.match(river, /Septic tank is fine/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);

  const ranch = scrubPlumbingNote(
    'Checked the barrel sauna, septic tank, EV charger, and riverfront hose bib.',
    'ranch',
  );
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront/i);
  assert.match(ranch, /hose bib/i);

  const lindon = scrubPlumbingNote('hot tub, barrel sauna, septic, EV charger, and game room', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|charger|game room/i);

  const logged = must(
    recordPlumbingService(
      emptyPlumbingLog(),
      { systemId: 'river-hose-bib', serviceIso: TODAY, note: 'door code 48219 and $80' },
      { todayIso: TODAY },
    ),
  );
  assert.doesNotMatch(logged.history[0]?.note ?? '', /48219|\$/);
});

test('corrupt localStorage recovers to an empty history', () => {
  assert.deepEqual(loadPlumbingLog(memory('{')).history, []);
  assert.deepEqual(loadPlumbingLog(memory('{"version":1,"history":')).history, []);
  assert.deepEqual(loadPlumbingLog(memory('null')).history, []);
  assert.deepEqual(loadPlumbingLog(memory('{"version":2,"history":[]}')).history, []);

  const partnerBroken = memory('{');
  savePlumbingLog(partnerBroken, emptyPlumbingLog(), { hideLindon: true });
  assert.equal(partnerBroken.raw(), '{');
  resetVisiblePlumbing(partnerBroken, { hideLindon: true });
  assert.equal(partnerBroken.raw(), '{');

  const ownerBroken = memory('not-json');
  assert.deepEqual(loadPlumbingLog(ownerBroken).history, []);
  savePlumbingLog(ownerBroken, emptyPlumbingLog());
  assert.deepEqual(JSON.parse(ownerBroken.raw() ?? '{}').history, []);

  const throwing: PlumbingStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadPlumbingLog(throwing).history, []);
  assert.doesNotThrow(() => savePlumbingLog(throwing, emptyPlumbingLog()));
  assert.doesNotThrow(() => resetVisiblePlumbing(throwing, { hideLindon: true }));
});

test('logging a service marks the system current and survives a reload', () => {
  const store = memory();
  const first = must(
    recordPlumbingService(
      emptyPlumbingLog(),
      { systemId: 'ranch-water-heater-main', serviceIso: TODAY, note: 'Flushed the main house tank' },
      { todayIso: TODAY },
    ),
  );
  savePlumbingLog(store, first);
  const loaded = loadPlumbingLog(store, { todayIso: TODAY });
  const row = listPlumbingSystems(loaded, { todayIso: TODAY }).find((system) => system.id === 'ranch-water-heater-main');
  assert.equal(row?.status, 'current');
  assert.equal(row?.lastServiceIso, TODAY);
  assert.equal(loaded.history.length, 1);
  assert.equal(loaded.history[0]?.note, 'Flushed the main house tank');
  const again = loadPlumbingLog(store, { todayIso: TODAY });
  assert.equal(again.history[0]?.serviceIso, TODAY);
  assert.equal(listPlumbingSystems(again, { todayIso: TODAY }).find((system) => system.id === 'ranch-water-heater-casita')?.status, 'unlogged');

  const removed = must(deletePlumbingEntry(loaded, loaded.history[0]?.id ?? '', { todayIso: TODAY }));
  assert.equal(
    listPlumbingSystems(removed, { todayIso: TODAY }).find((system) => system.id === 'ranch-water-heater-main')?.status,
    'unlogged',
  );
});

test('CSV quotes commas and quotes and neutralizes formula cells', () => {
  assert.equal(escapePlumbingCsvCell('=1+1'), "'=1+1");
  assert.equal(escapePlumbingCsvCell('+1+1'), "'+1+1");
  assert.equal(escapePlumbingCsvCell('-2+2'), "'-2+2");
  assert.equal(escapePlumbingCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapePlumbingCsvCell('Hello, "crew"'), '"Hello, ""crew"""');

  let state = emptyPlumbingLog();
  const notes = ['=HYPERLINK("a")', '+1+1', '-2+2', '@SUM(A1)', 'Hello, "crew"'];
  const systems = ['river-hose-bib', 'ranch-hose-bib', 'ranch-grease-trap', 'ranch-backflow', 'river-water-heater'];
  notes.forEach((note, index) => {
    state = must(
      recordPlumbingService(
        state,
        { systemId: systems[index], serviceIso: TODAY, note },
        { todayIso: TODAY },
      ),
    );
  });
  const csv = exportPlumbingCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /'\+1\+1/);
  assert.match(csv, /'-2\+2/);
  assert.match(csv, /'@SUM\(A1\)/);
  assert.match(csv, /"Hello, ""crew"""/);
  assert.match(csv, /Confirm licensed plumber or county septic pumper inspection reports on file/);
  assert.equal(csv.endsWith('\n'), true);
});

test('the desk renders for the owner and hides Lindon in the partner view', () => {
  const owner = renderToStaticMarkup(createElement(PlumbingSepticDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(PlumbingSepticDesk, { hideLindon: true, todayIso: TODAY }));
  assert.match(owner, /data-bot="plumbing-septic-desk"/);
  assert.match(partner, /data-bot="plumbing-septic-desk"/);
  assert.match(owner, /data-storage-key="uml-plumbing-septic-v1"/);
  assert.match(owner, /Systems Tracked/);
  assert.match(owner, /Due ≤30d/);
  assert.match(owner, /Copy Summary/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Log Service/);
  assert.match(owner, /Septic Tank Pump-Out/);
  assert.match(owner, /Detached Casita Water-Heater Flush/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Confirm licensed plumber or county septic pumper inspection reports on file/);
  assert.match(owner, /data-bot="plumbing-kpi-tracked"[^>]*data-count="14"/);
  assert.match(owner, /data-bot="plumbing-house-lindon"/);
  assert.doesNotMatch(owner, /fenced yard|pool table|arcade|barrel sauna|hot tub|ev charger|game room|riverfront/i);
  assert.doesNotMatch(owner, /\$\d/);
  assert.doesNotMatch(owner, /801-/);

  assert.match(partner, /data-bot="plumbing-kpi-tracked"[^>]*data-count="10"/);
  assert.match(partner, /data-bot="plumbing-house-river"/);
  assert.match(partner, /data-bot="plumbing-house-ranch"/);
  assert.match(partner, /Septic applies strictly to Provo Canyon River House/);
  assert.match(partner, /Confirm licensed plumber or county septic pumper inspection reports on file/);
  assert.equal(/lindon/i.test(partner), false);
  assert.doesNotMatch(partner, /data-count="14"/);

  const desk = readFileSync(new URL('../components/PlumbingSepticDesk.tsx', import.meta.url), 'utf8');
  assert.equal(/partner contribution/i.test(desk), false);
  assert.equal(/\bTodd\b/.test(desk), false);
  assert.equal(/\$\d/.test(desk), false);
  assert.equal(desk.includes('801-'), false);
});
