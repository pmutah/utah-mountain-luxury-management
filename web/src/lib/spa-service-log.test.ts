import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SpaServiceLogDesk } from '../components/SpaServiceLogDesk.tsx';
import { addDays } from './market/dates.ts';
import {
  CHECK_WINDOW_DAYS,
  DRAIN_ATTENTION_DAYS,
  DRAIN_DUE_SOON_DAYS,
  LINDON_SPA_SCOPE_NOTE,
  SPA_HONESTY_DISCLAIMER,
  SPA_HOT_TUB_CHEMISTRY,
  SPA_LOG_STORAGE_KEY,
  SPA_UNITS,
  addSpaEntry,
  deleteSpaEntry,
  escapeSpaCsvCell,
  evaluateSpaHealth,
  exportSpaLogCsv,
  exportSpaLogJson,
  formatSpaLogText,
  loadSpaLog,
  saveSpaLog,
  scrubSpaNote,
  spaDaysBetween,
  spaRefusalMessage,
  type SpaEntryInput,
  type SpaHealthStatus,
  type SpaServiceEntry,
  type SpaStore,
  type SpaUnitId,
  type SpaWriteResult,
} from './spa-service-log.ts';

const TODAY = '2026-12-12';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function memory(initial?: string): SpaStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial !== undefined) mem.set(SPA_LOG_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(SPA_LOG_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: SpaWriteResult): SpaServiceEntry[] {
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.entries;
}

function tub(overrides: Partial<SpaEntryInput> = {}): SpaEntryInput {
  return {
    unitId: 'river_hot_tub',
    kind: 'chemistry_check',
    dateIso: TODAY,
    note: 'Turnover water test',
    sanitizer: 'bromine',
    sanitizerPpm: 4,
    ph: 7.4,
    alkalinityPpm: 100,
    tempF: 102,
    ...overrides,
  };
}

function statusOf(entries: readonly SpaServiceEntry[], unitId: SpaUnitId, today = TODAY): SpaHealthStatus {
  const row = evaluateSpaHealth(entries, today).find((item) => item.unitId === unitId);
  assert.ok(row);
  return row.status;
}

function statusFor(input: SpaEntryInput, today = TODAY): SpaHealthStatus {
  const entries = must(addSpaEntry([], input));
  return statusOf(entries, input.unitId as SpaUnitId, today);
}

test('the log starts empty and every real unit is unlogged', () => {
  assert.deepEqual(loadSpaLog(memory()), []);
  assert.equal(JSON.stringify(loadSpaLog(memory())), '[]');
  const health = evaluateSpaHealth([], TODAY);
  assert.deepEqual(
    health.map((unit) => unit.unitId),
    ['river_hot_tub', 'river_barrel_sauna', 'ranch_pergola_hot_tub'],
  );
  assert.deepEqual(
    health.map((unit) => unit.status),
    ['unlogged', 'unlogged', 'unlogged'],
  );
  assert.deepEqual(
    health.map((unit) => unit.lastCheckIso),
    [null, null, null],
  );
  assert.deepEqual(
    health.map((unit) => unit.lastDrainIso),
    [null, null, null],
  );
  assert.equal(SPA_UNITS.some((unit) => unit.id.includes('lindon') || String(unit.house) === 'lindon'), false);
  assert.equal(SPA_UNITS.find((unit) => unit.id === 'river_barrel_sauna')?.chemistry, null);
  assert.equal(SPA_UNITS.find((unit) => unit.id === 'ranch_pergola_hot_tub')?.kind, 'hot_tub');
  assert.deepEqual(SPA_UNITS.find((unit) => unit.id === 'ranch_pergola_hot_tub')?.inspectionPoints, []);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.phMin, 7.2);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.phMax, 7.8);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.alkalinityMinPpm, 80);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.alkalinityMaxPpm, 120);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.tempMaxF, 104);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.bromineMinPpm, 3);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.bromineMaxPpm, 5);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.chlorineMinPpm, 3);
  assert.equal(SPA_HOT_TUB_CHEMISTRY.chlorineMaxPpm, 5);
  assert.equal(CHECK_WINDOW_DAYS, 7);
  assert.equal(DRAIN_DUE_SOON_DAYS, 75);
  assert.equal(DRAIN_ATTENTION_DAYS, 90);
  const catalog = JSON.stringify(SPA_UNITS);
  assert.doesNotMatch(catalog, /\$|\b801[-.\s]?\d{3}|@/);
  assert.doesNotMatch(catalog, /last (?:tested|reading)|vendor|invoice/i);
  const text = formatSpaLogText([], { todayIso: TODAY, hideLindon: true });
  assert.match(text, /No service entries yet/);
  assert.match(text, /Unlogged/);
  assert.doesNotMatch(text, /\d+\s*ppm/);
  assert.doesNotMatch(text, /\$|@|801-/);
  assert.doesNotMatch(text, /lindon/i);
});

test('house truth rejects Lindon and a Ranch sauna, and still accepts the Ranch hot tub', () => {
  const kept = must(addSpaEntry([], tub({ id: 'keep' })));
  for (const unitId of ['lindon', 'lindon_hot_tub', 'lindon_barrel_sauna']) {
    const denied = addSpaEntry(kept, { unitId, kind: 'chemistry_check', dateIso: TODAY, note: 'no' });
    assert.equal(denied.ok, false);
    if (!denied.ok) {
      assert.equal(denied.reason, 'lindon');
      assert.equal(denied.entries.length, 1);
      assert.equal(denied.entries[0]?.id, 'keep');
    }
  }
  const ranchSauna = addSpaEntry(kept, {
    unitId: 'ranch_pergola_hot_tub',
    kind: 'sauna_inspect',
    dateIso: TODAY,
    note: 'sauna',
  });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) {
    assert.equal(ranchSauna.reason, 'ranch_sauna');
    assert.equal(ranchSauna.entries.length, 1);
  }
  const fakeUnit = addSpaEntry([], { unitId: 'ranch_barrel_sauna', kind: 'sauna_inspect', dateIso: TODAY });
  assert.equal(fakeUnit.ok, false);
  if (!fakeUnit.ok) assert.equal(fakeUnit.reason, 'ranch_sauna');

  const ranch = must(
    addSpaEntry([], {
      id: 'ranch-cover',
      unitId: 'ranch_pergola_hot_tub',
      kind: 'cover_repair',
      dateIso: TODAY,
      note: 'Cover aligned',
    }),
  );
  assert.equal(ranch[0]?.unitId, 'ranch_pergola_hot_tub');
  assert.equal(statusOf(ranch, 'ranch_pergola_hot_tub'), 'ready');
  assert.equal(statusOf(ranch, 'river_hot_tub'), 'unlogged');
  assert.equal(statusOf(ranch, 'river_barrel_sauna'), 'unlogged');
  assert.match(spaRefusalMessage('lindon', false), /Lindon House has no hot tub and no barrel sauna/);
  assert.doesNotMatch(spaRefusalMessage('lindon', true), /lindon/i);
  assert.match(spaRefusalMessage('ranch_sauna'), /no barrel sauna/i);
  assert.doesNotMatch(spaRefusalMessage('ranch_sauna'), /lindon/i);
});

test('hot tub chemistry outside the target band flags attention', () => {
  assert.equal(statusFor(tub()), 'ready');
  assert.equal(statusFor(tub({ ph: SPA_HOT_TUB_CHEMISTRY.phMin })), 'ready');
  assert.equal(statusFor(tub({ ph: SPA_HOT_TUB_CHEMISTRY.phMax })), 'ready');
  assert.equal(statusFor(tub({ tempF: SPA_HOT_TUB_CHEMISTRY.tempMaxF })), 'ready');
  assert.equal(statusFor(tub({ sanitizerPpm: SPA_HOT_TUB_CHEMISTRY.bromineMinPpm })), 'ready');
  assert.equal(statusFor(tub({ alkalinityPpm: 80 })), 'ready');
  assert.equal(statusFor(tub({ alkalinityPpm: 120 })), 'ready');
  assert.equal(statusFor(tub({ sanitizer: 'chlorine', sanitizerPpm: 5 })), 'ready');

  assert.equal(statusFor(tub({ ph: 7.1 })), 'attention');
  assert.equal(statusFor(tub({ ph: 7.9 })), 'attention');
  assert.equal(statusFor(tub({ tempF: 104.1 })), 'attention');
  assert.equal(statusFor(tub({ sanitizerPpm: 1 })), 'attention');
  assert.equal(statusFor(tub({ sanitizer: 'chlorine', sanitizerPpm: 6 })), 'attention');
  assert.equal(statusFor(tub({ alkalinityPpm: 79 })), 'attention');
  assert.equal(statusFor(tub({ alkalinityPpm: 121 })), 'attention');

  const low = must(addSpaEntry([], tub({ id: 'low', ph: 7.0, sanitizerPpm: 1, tempF: 105 })));
  const river = evaluateSpaHealth(low, TODAY).find((unit) => unit.unitId === 'river_hot_tub');
  assert.equal(river?.status, 'attention');
  assert.match(river?.reasons.join(' ') ?? '', /pH outside 7\.2–7\.8/);
  assert.match(river?.reasons.join(' ') ?? '', /sanitizer outside 3–5 ppm/);
  assert.match(river?.reasons.join(' ') ?? '', /104°F/);
  assert.equal(statusOf(low, 'river_barrel_sauna'), 'unlogged');
  assert.equal(statusOf(low, 'ranch_pergola_hot_tub'), 'unlogged');
  assert.equal(statusOf(low, 'river_hot_tub', 'not-a-date'), 'attention');
});

test('check and drain ages use UTC day counts with fixed thresholds', () => {
  assert.equal(spaDaysBetween(TODAY, addDays(TODAY, -7)), 7);
  assert.equal(spaDaysBetween(TODAY, addDays(TODAY, -8)), 8);
  assert.equal(statusFor(tub({ dateIso: addDays(TODAY, -7) })), 'ready');
  assert.equal(statusFor(tub({ dateIso: addDays(TODAY, -8) })), 'due_soon');
  assert.equal(statusFor(tub({ dateIso: addDays(TODAY, 1) })), 'ready');

  const stale = evaluateSpaHealth(must(addSpaEntry([], tub({ dateIso: addDays(TODAY, -8) }))), TODAY).find(
    (unit) => unit.unitId === 'river_hot_tub',
  );
  assert.equal(stale?.status, 'due_soon');
  assert.equal(stale?.daysSinceCheck, 8);
  assert.equal(stale?.lastDrainIso, null);
  assert.match(stale?.reasons.join(' ') ?? '', /older than 7 days/);

  function withDrain(drainDaysAgo: number) {
    let rows = must(addSpaEntry([], tub({ id: 'chem', dateIso: TODAY })));
    rows = must(
      addSpaEntry(rows, {
        id: 'drain',
        unitId: 'river_hot_tub',
        kind: 'drain_refill',
        dateIso: addDays(TODAY, -drainDaysAgo),
        note: 'Drained and refilled',
      }),
    );
    return evaluateSpaHealth(rows, TODAY);
  }

  assert.equal(withDrain(75).find((unit) => unit.unitId === 'river_hot_tub')?.status, 'ready');
  const soon = withDrain(76).find((unit) => unit.unitId === 'river_hot_tub');
  assert.equal(soon?.status, 'due_soon');
  assert.match(soon?.reasons.join(' ') ?? '', /older than 75 days/);
  assert.equal(withDrain(90).find((unit) => unit.unitId === 'river_hot_tub')?.status, 'due_soon');
  const overdue = withDrain(91);
  const river = overdue.find((unit) => unit.unitId === 'river_hot_tub');
  assert.equal(river?.status, 'attention');
  assert.equal(river?.lastCheckIso, TODAY);
  assert.equal(river?.lastDrainIso, addDays(TODAY, -91));
  assert.equal(river?.daysSinceDrain, 91);
  assert.match(river?.reasons.join(' ') ?? '', /older than 90 days/);
  assert.equal(overdue.find((unit) => unit.unitId === 'ranch_pergola_hot_tub')?.status, 'unlogged');
  assert.equal(overdue.find((unit) => unit.unitId === 'river_barrel_sauna')?.status, 'unlogged');
});

test('a River barrel sauna inspection stays off the hot tub chemistry fields', () => {
  const chemOnSauna = addSpaEntry([], {
    unitId: 'river_barrel_sauna',
    kind: 'chemistry_check',
    dateIso: TODAY,
    ph: 7.4,
    tempF: 102,
  });
  assert.equal(chemOnSauna.ok, false);
  if (!chemOnSauna.ok) assert.equal(chemOnSauna.reason, 'kind');

  const fieldsOnSauna = addSpaEntry([], {
    unitId: 'river_barrel_sauna',
    kind: 'sauna_inspect',
    dateIso: TODAY,
    ph: 7.4,
    tempF: 180,
    sanitizer: 'bromine',
    sanitizerPpm: 4,
  });
  assert.equal(fieldsOnSauna.ok, false);
  if (!fieldsOnSauna.ok) assert.equal(fieldsOnSauna.reason, 'chemistry');

  const drainOnSauna = addSpaEntry([], { unitId: 'river_barrel_sauna', kind: 'drain_refill', dateIso: TODAY });
  assert.equal(drainOnSauna.ok, false);
  if (!drainOnSauna.ok) assert.equal(drainOnSauna.reason, 'kind');

  const logged = must(
    addSpaEntry([], {
      id: 'sauna-ready',
      unitId: 'river_barrel_sauna',
      kind: 'sauna_inspect',
      dateIso: TODAY,
      note: 'Benches wiped and the heater is clear',
      cedarBenchesWiped: true,
      rocksHeaterClearanceChecked: true,
      ventLatchClear: true,
    }),
  );
  const entry = logged[0];
  assert.ok(entry);
  assert.equal(entry.ph, null);
  assert.equal(entry.sanitizer, null);
  assert.equal(entry.sanitizerPpm, null);
  assert.equal(entry.alkalinityPpm, null);
  assert.equal(entry.tempF, null);
  assert.equal(statusOf(logged, 'river_barrel_sauna'), 'ready');
  assert.equal(statusOf(logged, 'river_hot_tub'), 'unlogged');
  assert.equal(statusOf(logged, 'ranch_pergola_hot_tub'), 'unlogged');

  const text = formatSpaLogText(logged, { todayIso: TODAY, hideLindon: true });
  const entryText = text.slice(text.indexOf('Service entries'), text.indexOf('Confirm sanitizer'));
  assert.match(entryText, /Sauna inspection/);
  assert.doesNotMatch(entryText, /pH|alkalinity|ppm/);

  const failed = must(
    addSpaEntry([], {
      unitId: 'river_barrel_sauna',
      kind: 'sauna_inspect',
      dateIso: TODAY,
      cedarBenchesWiped: true,
      rocksHeaterClearanceChecked: true,
      ventLatchClear: false,
    }),
  );
  assert.equal(statusOf(failed, 'river_barrel_sauna'), 'attention');

  const filterOnly = must(
    addSpaEntry([], {
      unitId: 'river_hot_tub',
      kind: 'filter_swap',
      dateIso: TODAY,
      note: 'New filter',
      ph: 6,
      tempF: 110,
      sanitizerPpm: 0,
    }),
  );
  assert.equal(filterOnly[0]?.ph, null);
  assert.equal(filterOnly[0]?.tempF, null);
  assert.equal(filterOnly[0]?.sanitizerPpm, null);
  assert.equal(statusOf(filterOnly, 'river_hot_tub'), 'ready');
});

test('the note scrubber strips phones, emails, prices, door codes, and cross-house claims', () => {
  const raw =
    'Call (801) 555-0199 or 801-555-0100 and tech@example.com about $45.00 and $1,200.50. Door code 4821. Wi-Fi password AlpinePine. The password is hunter2. Lindon house ranch sauna.';
  const clean = scrubSpaNote(raw, 'river_hot_tub');
  assert.doesNotMatch(clean, /801/);
  assert.doesNotMatch(clean, /@/);
  assert.doesNotMatch(clean, /\$/);
  assert.doesNotMatch(clean, /45|1,200|1200/);
  assert.doesNotMatch(clean, /4821/);
  assert.doesNotMatch(clean, /AlpinePine|hunter2/i);
  assert.doesNotMatch(clean, /lindon/i);
  assert.doesNotMatch(clean, /sauna/i);
  assert.match(clean, /\[removed\]/);
  assert.doesNotMatch(scrubSpaNote('keypad code 9981', 'river_hot_tub'), /9981/);
  assert.match(scrubSpaNote('Wiped the barrel sauna benches', 'river_barrel_sauna'), /barrel sauna/i);
  assert.doesNotMatch(scrubSpaNote('heater sauna rocks', 'ranch_pergola_hot_tub'), /sauna/i);
  assert.equal(scrubSpaNote(42, 'river_hot_tub'), '');
});

test('storage round-trips, recovers corrupt JSON, and drops invalid records', () => {
  assert.equal(SPA_LOG_STORAGE_KEY, 'uml-spa-service-log-v1');
  const store = memory();
  const saved = must(addSpaEntry([], tub({ id: 'round', note: 'Balanced' })));
  assert.equal(saveSpaLog(store, saved), true);
  const again = loadSpaLog(store);
  assert.equal(again.length, 1);
  assert.equal(again[0]?.id, 'round');
  assert.equal(again[0]?.ph, 7.4);
  assert.equal(again[0]?.tempF, 102);

  const raw = JSON.stringify([
    {
      id: 'good',
      unitId: 'river_hot_tub',
      kind: 'cover_repair',
      dateIso: '2026-12-01',
      note: 'Lifter aligned',
      ph: 1,
      tempF: 120,
    },
    { id: 'nope', unitId: 'lindon_hot_tub', kind: 'chemistry_check', dateIso: '2026-12-01', note: 'skip' },
    { id: 'ranch-sauna', unitId: 'ranch_pergola_hot_tub', kind: 'sauna_inspect', dateIso: '2026-12-01', note: 'sauna' },
    { id: 'fake-unit', unitId: 'ranch_barrel_sauna', kind: 'sauna_inspect', dateIso: '2026-12-01', note: 'no' },
    {
      id: 'sauna',
      unitId: 'river_barrel_sauna',
      kind: 'sauna_inspect',
      dateIso: '2026-12-02',
      note: 'Call 801-555-0100 about Lindon',
      ph: 7.1,
      tempF: 180,
      sanitizer: 'bromine',
      sanitizerPpm: 4,
      cedarBenchesWiped: true,
      rocksHeaterClearanceChecked: true,
      ventLatchClear: true,
    },
  ]);
  const loaded = loadSpaLog(memory(raw));
  assert.deepEqual(
    loaded.map((entry) => entry.id),
    ['good', 'sauna'],
  );
  assert.equal(loaded[0]?.ph, null);
  assert.equal(loaded[0]?.tempF, null);
  assert.equal(loaded[1]?.ph, null);
  assert.equal(loaded[1]?.tempF, null);
  assert.equal(loaded[1]?.sanitizer, null);
  assert.equal(loaded[1]?.sanitizerPpm, null);
  assert.doesNotMatch(loaded[1]?.note ?? '', /801|lindon/i);
  const health = evaluateSpaHealth(loaded, TODAY);
  assert.equal(health.find((unit) => unit.unitId === 'river_hot_tub')?.status, 'due_soon');
  assert.equal(health.find((unit) => unit.unitId === 'river_barrel_sauna')?.status, 'due_soon');
  assert.equal(health.find((unit) => unit.unitId === 'ranch_pergola_hot_tub')?.status, 'unlogged');

  const cleaned = memory(raw);
  const parsed = loadSpaLog(cleaned);
  assert.equal(saveSpaLog(cleaned, parsed), true);
  const stored = JSON.parse(cleaned.raw() ?? 'null') as Array<{ id: string; unitId: string; kind: string; ph: number | null }>;
  assert.equal(stored.some((row) => /lindon/i.test(row.unitId)), false);
  assert.equal(stored.some((row) => row.unitId === 'ranch_barrel_sauna'), false);
  assert.equal(stored.some((row) => row.unitId === 'ranch_pergola_hot_tub' && row.kind === 'sauna_inspect'), false);
  assert.equal(stored.find((row) => row.id === 'sauna')?.ph, null);
  assert.doesNotMatch(cleaned.raw() ?? '', /lindon|801/i);

  assert.deepEqual(loadSpaLog(memory('not json')), []);
  assert.deepEqual(loadSpaLog(memory('{')), []);
  assert.deepEqual(loadSpaLog(memory('null')), []);
  assert.deepEqual(loadSpaLog(memory('{"entries":"bad"}')), []);
  assert.deepEqual(loadSpaLog(memory('')), []);
  const wrapped = JSON.stringify({
    entries: [{ id: 'wrap', unitId: 'ranch_pergola_hot_tub', kind: 'filter_swap', dateIso: TODAY, note: 'Cartridge' }],
  });
  const fromWrap = loadSpaLog(memory(wrapped));
  assert.equal(fromWrap.length, 1);
  assert.equal(fromWrap[0]?.kind, 'filter_swap');

  const blocked: SpaStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadSpaLog(blocked), []);
  assert.equal(saveSpaLog(blocked, []), false);
});

test('CSV quotes commas and quotes and neutralizes formula cells', () => {
  assert.equal(escapeSpaCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeSpaCsvCell('+1'), "'+1");
  assert.equal(escapeSpaCsvCell('-1'), "'-1");
  assert.equal(escapeSpaCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeSpaCsvCell('He said "hold, then skim"'), '"He said ""hold, then skim"""');

  let rows = must(addSpaEntry([], tub({ id: 'quoted', note: 'He said "hold, then skim"' })));
  rows = must(addSpaEntry(rows, tub({ id: 'formula', dateIso: addDays(TODAY, -1), note: '=HYPERLINK("a,b")' })));
  const csv = exportSpaLogCsv(rows, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"He said ""hold, then skim"""/);
  assert.match(csv, /'=HYPERLINK\(""a,b""\)/);
  assert.doesNotMatch(csv, /(^|,)=HYPERLINK/);
  assert.doesNotMatch(csv, /(^|,)[+\-@](?!=)/);
  assert.match(csv, /not health-code certification/);
  assert.doesNotMatch(csv, /lindon/i);
  assert.match(csv, /^id,unit_id,unit_label,/);
});

test('plain text and JSON carry the honesty disclaimer and omit Lindon for a partner', () => {
  const entries = must(addSpaEntry([], tub({ note: 'Balanced for arrival' })));
  const owner = formatSpaLogText(entries, { todayIso: TODAY, hideLindon: false });
  const partner = formatSpaLogText(entries, { todayIso: TODAY, hideLindon: true });
  assert.match(owner, /Spa & Sauna Turnover Log/);
  assert.match(owner, /not health-code certification/);
  assert.match(partner, /not health-code certification/);
  assert.match(owner, /Lindon House has no hot tub and no barrel sauna/);
  assert.equal(owner.includes(SPA_HONESTY_DISCLAIMER), true);
  assert.equal(owner.includes(LINDON_SPA_SCOPE_NOTE), true);
  assert.doesNotMatch(partner, /lindon/i);

  const ownerJson = exportSpaLogJson(entries, { todayIso: TODAY, hideLindon: false });
  const partnerJson = exportSpaLogJson(entries, { todayIso: TODAY, hideLindon: true });
  const ownerParsed = JSON.parse(ownerJson) as { disclaimer: string; scopeNote?: string; partnerView: boolean };
  const partnerParsed = JSON.parse(partnerJson) as { disclaimer: string; scopeNote?: string; partnerView: boolean; entries: unknown[] };
  assert.equal(ownerParsed.disclaimer, SPA_HONESTY_DISCLAIMER);
  assert.equal(partnerParsed.disclaimer, SPA_HONESTY_DISCLAIMER);
  assert.equal(ownerParsed.scopeNote, LINDON_SPA_SCOPE_NOTE);
  assert.equal(ownerParsed.partnerView, false);
  assert.equal(partnerParsed.partnerView, true);
  assert.equal('scopeNote' in partnerParsed, false);
  assert.equal(partnerParsed.entries.length, 1);
  assert.doesNotMatch(partnerJson, /lindon/i);
  assert.match(ownerJson, /Lindon House has no hot tub and no barrel sauna/);
});

test('UTC calendar math crosses month and leap-day boundaries', () => {
  assert.equal(spaDaysBetween('2026-03-01', '2026-02-28'), 1);
  assert.equal(spaDaysBetween('2024-03-01', '2024-02-28'), 2);
  assert.equal(spaDaysBetween('2024-03-01', '2024-02-29'), 1);
  assert.equal(spaDaysBetween('2026-01-01', '2025-12-31'), 1);
  assert.equal(spaDaysBetween('2026-02-29', '2026-02-28'), null);
  assert.equal(spaDaysBetween('2026-13-01', '2026-12-01'), null);
  assert.equal(spaDaysBetween('2026-12-12T00:00:00Z', '2026-12-11'), null);
});

test('the later same-day reading wins, and delete removes only that entry', () => {
  let recovered = must(addSpaEntry([], tub({ id: 'old-bad', ph: 6.8 })));
  recovered = must(addSpaEntry(recovered, tub({ id: 'new-good', ph: 7.4 })));
  assert.equal(statusOf(recovered, 'river_hot_tub'), 'ready');

  let worse = must(addSpaEntry([], tub({ id: 'old-good', ph: 7.4 })));
  worse = must(addSpaEntry(worse, tub({ id: 'new-bad', ph: 8.4 })));
  assert.equal(statusOf(worse, 'river_hot_tub'), 'attention');
  const removed = deleteSpaEntry(worse, 'new-bad');
  assert.deepEqual(
    removed.map((entry) => entry.id),
    ['old-good'],
  );
  assert.equal(statusOf(removed, 'river_hot_tub'), 'ready');
  assert.equal(deleteSpaEntry(removed, 'missing').length, 1);
});

test('the desk renders both owner and partner views', () => {
  const lib = readFileSync(join(root, 'src/lib/spa-service-log.ts'), 'utf8');
  const desk = readFileSync(join(root, 'src/components/SpaServiceLogDesk.tsx'), 'utf8');
  assert.match(desk, /export type SpaServiceLogDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(desk, /export function SpaServiceLogDesk\(\{ hideLindon = false, todayIso \}: SpaServiceLogDeskProps\)/);
  assert.match(desk, /data-bot="spa-service-log-desk"/);
  assert.match(desk, /prefers-reduced-motion/);
  assert.match(desk, /focus-visible/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /data-bot="spa-delete-entry"/);
  assert.match(lib, /uml-spa-service-log-v1/);
  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\b|\bdocument\b/);
  assert.match(desk, /localStorage/);
  assert.doesNotMatch(`${lib}\n${desk}`, /50\/50|partner contribution|partner spend|management fee|\bTodd\b|\bBrandon\b/i);

  const open = renderToStaticMarkup(createElement(SpaServiceLogDesk, { hideLindon: false, todayIso: TODAY }));
  const hidden = renderToStaticMarkup(createElement(SpaServiceLogDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(open, /data-bot="spa-service-log-desk"/);
  assert.match(hidden, /data-bot="spa-service-log-desk"/);
  for (const html of [open, hidden]) {
    assert.match(html, /River Hot Tub/);
    assert.match(html, /River Barrel Sauna/);
    assert.match(html, /Ranch Pergola Hot Tub/);
    assert.match(html, /data-unit="river_hot_tub"/);
    assert.match(html, /data-unit="river_barrel_sauna"/);
    assert.match(html, /data-unit="ranch_pergola_hot_tub"/);
    assert.match(html, /data-bot="spa-health-pill"/);
    assert.match(html, /Unlogged/);
    assert.match(html, /Log Service Check/);
    assert.match(html, /Copy Log/);
    assert.match(html, /Export CSV/);
    assert.match(html, /Export JSON/);
    assert.match(html, /Reset Log/);
    assert.match(html, /not health-code certification/);
    assert.match(html, /Cedar benches wiped/);
    assert.doesNotMatch(html, /data-unit="lindon/);
  }
  assert.match(open, /Lindon House has no hot tub and no barrel sauna/);
  assert.match(open, /data-bot="spa-scope-note"/);
  assert.doesNotMatch(hidden, /lindon/i);
  assert.doesNotMatch(hidden, /data-bot="spa-scope-note"/);
});
