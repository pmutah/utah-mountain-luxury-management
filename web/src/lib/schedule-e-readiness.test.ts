import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MANAGEMENT_FEE_LABEL } from './owner-fee.ts';
import {
  CHECKLIST_DISCLAIMER,
  CHECKLIST_TITLE,
  DOC_NOTE_MAX,
  LINDON_OWNERSHIP,
  PARTNER_OWNERSHIP,
  REDACTED_NOTE,
  SCHEDULE_E_CATEGORIES,
  SCHEDULE_E_STORAGE_KEY,
  buildYearChecklist,
  categoriesForHouse,
  categoryDetail,
  completionPercent,
  cpaPacketChecklist,
  cpaPacketCsv,
  emptyLedger,
  escapeCsvCell,
  loadLedger,
  recordItem,
  resolveTaxYear,
  saveLedger,
  scrubDocNote,
  visibleHouses,
  type KeyValueStore,
  type ScheduleECategory,
  type ScheduleELedger,
  type StoredItem,
} from './schedule-e-readiness.ts';

const LIB_PATH = fileURLToPath(new URL('./schedule-e-readiness.ts', import.meta.url));
const UI_PATH = fileURLToPath(new URL('../components/ScheduleEChecklistDesk.tsx', import.meta.url));

const YEAR = 2026;

function memory(initial?: string): KeyValueStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(SCHEDULE_E_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(SCHEDULE_E_STORAGE_KEY) ?? null;
    },
  };
}

function item(
  house: StoredItem['house'],
  category: ScheduleECategory,
  status: StoredItem['status'],
  note: string,
  taxYear = YEAR,
): StoredItem {
  return { taxYear, house, category, status, note };
}

function lindonRows(raw: string | null): StoredItem[] {
  const parsed = JSON.parse(raw ?? '{"items":[]}') as { items: StoredItem[] };
  return parsed.items
    .filter((row) => row.house === 'lindon')
    .sort((a, b) => `${a.taxYear}:${a.category}`.localeCompare(`${b.taxYear}:${b.category}`));
}

test('category catalog is the ten schedule e document slots', () => {
  assert.deepEqual([...SCHEDULE_E_CATEGORIES], [
    'income_1099k_payouts',
    'management_fee_statement',
    'cleaning_maintenance',
    'utilities_internet',
    'insurance_policy',
    'property_tax_bill',
    'mortgage_1098',
    'repairs_vs_capex',
    'personal_use_nights_log',
    'partner_statement_reconciliation',
  ]);
  assert.deepEqual(categoriesForHouse('ranch'), [...SCHEDULE_E_CATEGORIES]);
  assert.deepEqual(categoriesForHouse('river'), [...SCHEDULE_E_CATEGORIES]);
});

test('lindon keeps every slot except partner reconciliation', () => {
  assert.deepEqual(
    categoriesForHouse('lindon'),
    SCHEDULE_E_CATEGORIES.filter((category) => category !== 'partner_statement_reconciliation'),
  );
  assert.equal(categoriesForHouse('lindon').length, 9);
  assert.equal(categoriesForHouse('ranch').length, 10);
  assert.equal(categoriesForHouse('lindon').includes('management_fee_statement'), true);
  assert.equal(categoriesForHouse('lindon').includes('personal_use_nights_log'), true);
  assert.equal(categoryDetail('partner_statement_reconciliation', 'lindon'), '');
});

test('visible houses drop lindon only when hideLindon is true', () => {
  assert.deepEqual(visibleHouses(true), ['ranch', 'river']);
  assert.deepEqual(visibleHouses(false), ['ranch', 'river', 'lindon']);
  assert.deepEqual(visibleHouses(), ['ranch', 'river', 'lindon']);
});

test('ownership lines state the partner split and lindon at 100 percent brandon', () => {
  assert.equal(MANAGEMENT_FEE_LABEL, '20%');
  assert.equal(PARTNER_OWNERSHIP, '50/50 after a 20% management fee to Brandon');
  assert.equal(LINDON_OWNERSHIP, '100% Brandon');
  const packet = buildYearChecklist(emptyLedger(), YEAR);
  assert.equal(packet.houses[0]?.ownership, PARTNER_OWNERSHIP);
  assert.equal(packet.houses[1]?.ownership, PARTNER_OWNERSHIP);
  assert.equal(packet.houses[2]?.ownership, LINDON_OWNERSHIP);
  assert.match(categoryDetail('management_fee_statement', 'ranch'), /20%/);
  assert.match(categoryDetail('management_fee_statement', 'ranch'), /50\/50/);
  assert.match(categoryDetail('management_fee_statement', 'river'), /20%/);
  assert.doesNotMatch(categoryDetail('management_fee_statement', 'lindon'), /20%/);
  assert.doesNotMatch(categoryDetail('management_fee_statement', 'lindon'), /50\/50/);
  assert.match(categoryDetail('partner_statement_reconciliation', 'river'), /50\/50/);
  assert.match(categoryDetail('partner_statement_reconciliation', 'ranch'), /20%/);
});

test('an empty year is zero percent and every document is missing', () => {
  const packet = buildYearChecklist(emptyLedger(), YEAR);
  assert.equal(packet.taxYear, YEAR);
  assert.equal(packet.total, 29);
  assert.equal(packet.complete, 0);
  assert.equal(packet.percent, 0);
  assert.equal(packet.missing.length, 29);
  assert.equal(packet.houses.map((house) => house.total).join(','), '10,10,9');
  assert.equal(packet.disclaimer, CHECKLIST_DISCLAIMER);
  assert.match(CHECKLIST_DISCLAIMER, /not tax advice/i);
});

test('ready and not applicable count as complete and in progress does not', () => {
  assert.equal(completionPercent(0, 10), 0);
  assert.equal(completionPercent(10, 10), 100);
  assert.equal(completionPercent(1, 0), 0);
  assert.equal(completionPercent(1, 9), 11);
  assert.equal(completionPercent(5, 9), 56);
  assert.equal(completionPercent(9, 29), 31);
  assert.equal(completionPercent(-3, 10), 0);

  let ledger = emptyLedger();
  ledger = recordItem(ledger, { taxYear: YEAR, house: 'ranch', category: 'income_1099k_payouts', status: 'ready' });
  ledger = recordItem(ledger, { taxYear: YEAR, house: 'ranch', category: 'mortgage_1098', status: 'not_applicable' });
  ledger = recordItem(ledger, { taxYear: YEAR, house: 'ranch', category: 'cleaning_maintenance', status: 'in_progress' });
  const ranch = buildYearChecklist(ledger, YEAR).houses[0];
  assert.ok(ranch);
  assert.equal(ranch.complete, 2);
  assert.equal(ranch.total, 10);
  assert.equal(ranch.percent, 20);
  assert.equal(ranch.readyCount, 1);
  assert.equal(ranch.notApplicableCount, 1);
  assert.equal(ranch.inProgressCount, 1);
  assert.equal(ranch.missing.length, 7);
  assert.equal(ranch.missing.some((row) => row.category === 'cleaning_maintenance'), false);
  assert.equal(ranch.missing.some((row) => row.category === 'income_1099k_payouts'), false);
  assert.equal(ranch.missing.some((row) => row.category === 'insurance_policy'), true);

  let done = emptyLedger();
  for (const category of categoriesForHouse('ranch')) {
    done = recordItem(done, { taxYear: YEAR, house: 'ranch', category, status: 'not_applicable' });
  }
  const finished = buildYearChecklist(done, YEAR).houses[0];
  assert.ok(finished);
  assert.equal(finished.percent, 100);
  assert.equal(finished.missing.length, 0);
  assert.equal(finished.notApplicableCount, 10);
});

test('portfolio percent is weighted by documents, not an average of house percents', () => {
  let ledger = emptyLedger();
  for (const category of categoriesForHouse('lindon')) {
    ledger = recordItem(ledger, { taxYear: YEAR, house: 'lindon', category, status: 'ready' });
  }
  const packet = buildYearChecklist(ledger, YEAR);
  assert.equal(packet.houses[2]?.percent, 100);
  assert.equal(packet.houses[0]?.percent, 0);
  assert.equal(packet.complete, 9);
  assert.equal(packet.total, 29);
  assert.equal(packet.percent, 31);
  assert.notEqual(packet.percent, Math.round((100 + 0 + 0) / 3));
});

test('hideLindon ignores lindon rows that are still in the ledger', () => {
  let ledger = emptyLedger();
  for (const category of categoriesForHouse('lindon')) {
    ledger = recordItem(ledger, {
      taxYear: YEAR,
      house: 'lindon',
      category,
      status: 'ready',
      note: 'Lindon private folder',
    });
  }
  const hidden = buildYearChecklist(ledger, YEAR, { hideLindon: true });
  assert.equal(hidden.hideLindon, true);
  assert.equal(hidden.houses.length, 2);
  assert.equal(hidden.total, 20);
  assert.equal(hidden.complete, 0);
  assert.equal(hidden.percent, 0);
  assert.equal(hidden.houses.some((house) => house.house === 'lindon'), false);
  const text = cpaPacketChecklist(ledger, YEAR, { hideLindon: true });
  const csv = cpaPacketCsv(ledger, YEAR, { hideLindon: true });
  assert.equal(/lindon/i.test(text), false);
  assert.equal(/lindon/i.test(csv), false);
  assert.equal(text.includes('Lindon private folder'), false);
  assert.match(text, /Overall completion: 0% \(0 of 20 complete\)/);
});

test('doc notes scrub ssns eins accounts cards and secrets', () => {
  assert.equal(scrubDocNote('Binder shelf. SSN 123-45-6789.'), `Binder shelf. SSN ${REDACTED_NOTE}.`);
  assert.equal(scrubDocNote('SSN 123 45 6789'), `SSN ${REDACTED_NOTE}`);
  assert.equal(scrubDocNote('EIN 12-3456789 on the form'), `EIN ${REDACTED_NOTE} on the form`);
  assert.equal(scrubDocNote('account number 00123456789'), REDACTED_NOTE);
  assert.equal(scrubDocNote('routing 124000054'), REDACTED_NOTE);
  assert.equal(scrubDocNote('acct # 987654321'), REDACTED_NOTE);
  assert.equal(scrubDocNote('See password: hunter2 in the ranch binder'), `See ${REDACTED_NOTE} in the ranch binder`);
  assert.equal(scrubDocNote('api_key=sk_live_abc123'), REDACTED_NOTE);
  assert.equal(scrubDocNote('token: abc.def.ghi'), REDACTED_NOTE);
  assert.equal(scrubDocNote('Card 4111 1111 1111 1111'), `Card ${REDACTED_NOTE}`);
  assert.equal(scrubDocNote('bare 123456789012'), `bare ${REDACTED_NOTE}`);
  assert.equal(scrubDocNote(123), '');
  assert.equal(scrubDocNote('   '), '');
});

test('doc notes keep folder paths tax years and dates', () => {
  assert.equal(scrubDocNote('  Binder   2026  '), 'Binder 2026');
  assert.equal(scrubDocNote('Signed 2026-12-12 in folder 2026'), 'Signed 2026-12-12 in folder 2026');
  assert.equal(scrubDocNote('1099-K file next to Form 1098'), '1099-K file next to Form 1098');
  assert.equal(scrubDocNote(PARTNER_OWNERSHIP), PARTNER_OWNERSHIP);
  assert.equal(scrubDocNote(LINDON_OWNERSHIP), LINDON_OWNERSHIP);
  assert.equal(
    scrubDocNote('Folder 2026 next to account number 00123456789'),
    `Folder 2026 next to ${REDACTED_NOTE}`,
  );
  const once = scrubDocNote('password: hunter2');
  assert.equal(scrubDocNote(once), once);
  assert.equal(scrubDocNote('A'.repeat(500)).length, DOC_NOTE_MAX);
});

test('recordItem rejects a bad year, the lindon partner slot, and hidden lindon writes', () => {
  const ledger = emptyLedger();
  assert.equal(
    recordItem(ledger, { taxYear: 1999, house: 'ranch', category: 'insurance_policy', status: 'ready' }),
    ledger,
  );
  assert.equal(
    recordItem(ledger, {
      taxYear: YEAR,
      house: 'lindon',
      category: 'partner_statement_reconciliation',
      status: 'ready',
      note: 'nope',
    }),
    ledger,
  );
  const withLindon = recordItem(ledger, {
    taxYear: YEAR,
    house: 'lindon',
    category: 'insurance_policy',
    status: 'ready',
    note: 'keep',
  });
  assert.equal(withLindon.items.length, 1);
  assert.equal(
    recordItem(
      withLindon,
      { taxYear: YEAR, house: 'lindon', category: 'insurance_policy', status: 'missing', note: 'wipe' },
      { hideLindon: true },
    ),
    withLindon,
  );
});

test('recordItem scrubs notes, stays immutable, and drops a blank missing row', () => {
  const original = emptyLedger();
  const next = recordItem(original, {
    taxYear: YEAR,
    house: 'ranch',
    category: 'insurance_policy',
    status: 'ready',
    note: 'password: hunter2',
  });
  assert.equal(original.items.length, 0);
  assert.notEqual(next, original);
  assert.equal(next.items[0]?.note, REDACTED_NOTE);
  assert.equal(next.items[0]?.note.includes('hunter2'), false);
  const cleared = recordItem(next, {
    taxYear: YEAR,
    house: 'ranch',
    category: 'insurance_policy',
    status: 'missing',
    note: '',
  });
  assert.equal(cleared.items.length, 0);
  const noted = recordItem(cleared, {
    taxYear: YEAR,
    house: 'river',
    category: 'utilities_internet',
    status: 'missing',
    note: 'Utility folder',
  });
  assert.equal(noted.items.length, 1);
  assert.equal(noted.items[0]?.status, 'missing');
});

test('csv cells escape commas quotes newlines and formula prefixes', () => {
  assert.equal(escapeCsvCell('plain'), 'plain');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeCsvCell('+1'), "'+1");
  assert.equal(escapeCsvCell('-1'), "'-1");
  assert.equal(escapeCsvCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('=a,b'), `"'=a,b"`);

  const ledger = recordItem(emptyLedger(), {
    taxYear: YEAR,
    house: 'ranch',
    category: 'insurance_policy',
    status: 'ready',
    note: 'Binder, shelf "A"\nSSN 123-45-6789',
  });
  const csv = cpaPacketCsv(ledger, YEAR);
  assert.equal(csv.includes('123-45-6789'), false);
  assert.match(csv, /"Binder, shelf ""A"" SSN \[redacted\]"/);
  const formula = cpaPacketCsv(
    recordItem(emptyLedger(), {
      taxYear: YEAR,
      house: 'ranch',
      category: 'property_tax_bill',
      status: 'in_progress',
      note: '=1,2',
    }),
    YEAR,
  );
  assert.match(formula, /"'=1,2"/);
});

test('csv lists every visible house and omits lindon for a partner', () => {
  const csv = cpaPacketCsv(emptyLedger(), YEAR);
  const rows = csv.split('\n');
  assert.equal(rows[0], 'tax_year,house,house_label,ownership,category,category_label,status,doc_location');
  assert.equal(rows.length, 30);
  assert.match(rows[1] ?? '', /^2026,ranch,Ranch House,/);
  assert.match(rows[1] ?? '', /income_1099k_payouts/);
  assert.match(rows[29] ?? '', /^2026,lindon,Lindon House,/);
  assert.match(rows[29] ?? '', /personal_use_nights_log/);
  assert.equal(rows.some((row) => row.includes('partner_statement_reconciliation') && row.startsWith('2026,lindon,')), false);
  assert.match(csv, /50\/50 after a 20% management fee to Brandon/);
  assert.match(csv, /100% Brandon/);

  const hidden = cpaPacketCsv(emptyLedger(), YEAR, { hideLindon: true }).split('\n');
  assert.equal(hidden.length, 21);
  assert.match(hidden[20] ?? '', /^2026,river,/);
  assert.match(hidden[20] ?? '', /partner_statement_reconciliation/);
  assert.equal(hidden.some((row) => /lindon/i.test(row)), false);
});

test('cpa packet checklist names gaps without inventing amounts', () => {
  let ledger = recordItem(emptyLedger(), {
    taxYear: YEAR,
    house: 'ranch',
    category: 'cleaning_maintenance',
    status: 'in_progress',
    note: 'Cleaner folder',
  });
  ledger = recordItem(ledger, {
    taxYear: YEAR,
    house: 'ranch',
    category: 'insurance_policy',
    status: 'ready',
    note: 'SSN 123-45-6789',
  });
  const text = cpaPacketChecklist(ledger, YEAR);
  assert.match(text, new RegExp(`^${CHECKLIST_TITLE}\\n`));
  assert.match(text, /Utah Mountain Luxury/);
  assert.match(text, /Tax year 2026/);
  assert.match(text, /not tax advice/);
  assert.match(text, /Ranch House\nOwnership: 50\/50 after a 20% management fee to Brandon/);
  assert.match(text, /Lindon House\nOwnership: 100% Brandon/);
  assert.match(text, /Cleaning and maintenance: In progress — Cleaner folder/);
  assert.equal(text.includes('123-45-6789'), false);
  assert.match(text, /Insurance policy: Ready — SSN \[redacted\]/);
  const missing = text.split('Missing documents')[1] ?? '';
  assert.match(missing, /Ranch House — Income: 1099-K and payout reports/);
  assert.doesNotMatch(missing, /Ranch House — Cleaning and maintenance/);
  assert.doesNotMatch(missing, /Ranch House — Insurance policy/);
  assert.match(missing, /River House — Cleaning and maintenance/);
  assert.match(text, /Completion: 10% \(1 of 10 complete\)/);
  assert.match(text, /Overall completion: 3% \(1 of 29 complete\)/);
  assert.doesNotMatch(text, /\$\s?\d/);
  assert.doesNotMatch(text, /\bAGI\b/);
  assert.doesNotMatch(text, /\b\d{3}-\d{2}-\d{4}\b/);
  assert.doesNotMatch(cpaPacketCsv(ledger, YEAR), /\$\s?\d/);
});

test('partner save preserves lindon statuses and notes across tax years', () => {
  const original = [
    item('lindon', 'insurance_policy', 'ready', 'Lindon 2025 folder', 2025),
    item('lindon', 'mortgage_1098', 'not_applicable', 'No mortgage file', 2026),
    item('lindon', 'cleaning_maintenance', 'in_progress', 'Cleaner invoices started', 2026),
    item('lindon', 'utilities_internet', 'missing', 'Ask the utility portal', 2024),
    item('ranch', 'insurance_policy', 'in_progress', 'Ranch binder', 2026),
  ];
  const store = memory(JSON.stringify({ version: 1, items: original }));
  let ledger = loadLedger(store, { hideLindon: true });
  assert.equal(ledger.items.some((row) => row.house === 'lindon'), false);
  assert.equal(ledger.items.some((row) => row.note === 'Ranch binder'), true);
  ledger = recordItem(
    ledger,
    { taxYear: YEAR, house: 'ranch', category: 'income_1099k_payouts', status: 'ready', note: 'Payout folder' },
    { hideLindon: true },
  );
  ledger = recordItem(
    ledger,
    { taxYear: YEAR, house: 'lindon', category: 'insurance_policy', status: 'missing', note: 'HACK LINDON' },
    { hideLindon: true },
  );
  saveLedger(store, ledger, { hideLindon: true });
  const raw = store.raw();
  assert.equal(raw?.includes('HACK LINDON'), false);
  assert.equal(raw?.includes('Lindon 2025 folder'), true);
  assert.deepEqual(
    lindonRows(raw),
    lindonRows(JSON.stringify({ items: original.filter((row) => row.house === 'lindon') })),
  );
  const saved = JSON.parse(raw ?? '{}') as ScheduleELedger;
  const ranchIncome = saved.items.find(
    (row) => row.house === 'ranch' && row.category === 'income_1099k_payouts' && row.taxYear === YEAR,
  );
  const ranchInsurance = saved.items.find((row) => row.house === 'ranch' && row.category === 'insurance_policy');
  assert.equal(ranchIncome?.status, 'ready');
  assert.equal(ranchIncome?.note, 'Payout folder');
  assert.equal(ranchInsurance?.status, 'in_progress');
  assert.equal(ranchInsurance?.note, 'Ranch binder');
});

test('opening a partner desk and saving does not drop stored lindon rows', () => {
  const stored = item('lindon', 'property_tax_bill', 'ready', 'County bill folder');
  const store = memory(JSON.stringify({ version: 1, items: [stored] }));
  const loaded = loadLedger(store, { hideLindon: true });
  assert.deepEqual(loaded.items, []);
  saveLedger(store, loaded, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw()), [stored]);
});

test('partner save discards injected lindon edits and leaves unreadable storage', () => {
  const kept = item('lindon', 'insurance_policy', 'ready', 'Lindon 2025 folder', 2025);
  const store = memory(JSON.stringify({ version: 1, items: [kept] }));
  const injected = {
    version: 1 as const,
    items: [
      item('ranch', 'income_1099k_payouts', 'ready', 'Payout folder'),
      item('lindon', 'insurance_policy', 'missing', 'HACK LINDON', 2025),
    ],
  };
  saveLedger(store, injected, { hideLindon: true });
  assert.deepEqual(lindonRows(store.raw()), [kept]);
  assert.equal(store.raw()?.includes('HACK LINDON'), false);

  const junk = '{not json';
  const broken = memory(junk);
  saveLedger(broken, injected, { hideLindon: true });
  assert.equal(broken.raw(), junk);

  const foreign = memory(JSON.stringify({ version: 2, items: [kept] }));
  saveLedger(foreign, injected, { hideLindon: true });
  assert.equal(foreign.raw(), JSON.stringify({ version: 2, items: [kept] }));
});

test('storage failures stay inside save and load', () => {
  let writes = 0;
  saveLedger(
    {
      getItem() {
        throw new Error('locked');
      },
      setItem() {
        writes += 1;
      },
    },
    emptyLedger(),
    { hideLindon: true },
  );
  assert.equal(writes, 0);
  assert.doesNotThrow(() =>
    saveLedger(
      {
        getItem() {
          return null;
        },
        setItem() {
          throw new Error('blocked');
        },
      },
      emptyLedger(),
    ),
  );
  assert.deepEqual(
    loadLedger({
      getItem() {
        throw new Error('nope');
      },
      setItem() {},
    }).items,
    [],
  );
});

test('parse drops invalid rows, rejects a bad file, and keeps the last duplicate', () => {
  const raw = JSON.stringify({
    version: 1,
    items: [
      { taxYear: YEAR, house: 'ranch', category: 'insurance_policy', status: 'missing', note: 'first' },
      { taxYear: YEAR, house: 'ranch', category: 'insurance_policy', status: 'ready', note: 'second' },
      { taxYear: YEAR, house: 'lindon', category: 'partner_statement_reconciliation', status: 'ready', note: 'illegal' },
      { taxYear: YEAR, house: 'river', category: 'insurance_policy', status: 'done', note: 'bad status' },
      { taxYear: YEAR, house: 'nope', category: 'insurance_policy', status: 'ready', note: 'bad house' },
    ],
  });
  const loaded = loadLedger(memory(raw));
  assert.equal(loaded.items.length, 1);
  assert.equal(loaded.items[0]?.status, 'ready');
  assert.equal(loaded.items[0]?.note, 'second');
  assert.equal(loadLedger(memory('{')).items.length, 0);
  assert.equal(loadLedger(memory(JSON.stringify({ version: 1, items: {} }))).items.length, 0);
});

test('another tax year does not change the selected checklist', () => {
  const ledger = recordItem(emptyLedger(), {
    taxYear: 2025,
    house: 'ranch',
    category: 'insurance_policy',
    status: 'ready',
    note: 'Filed folder',
  });
  const current = buildYearChecklist(ledger, YEAR);
  const prior = buildYearChecklist(ledger, 2025);
  assert.equal(current.complete, 0);
  assert.equal(current.missing.length, 29);
  assert.equal(prior.houses[0]?.readyCount, 1);
  assert.equal(prior.complete, 1);
  assert.equal(resolveTaxYear(YEAR), YEAR);
  assert.equal(resolveTaxYear('2024'), 2024);
  assert.equal(resolveTaxYear(1990, 2024), 2024);
  assert.equal(resolveTaxYear(2026.5, 2024), 2024);
  assert.equal(resolveTaxYear('nope', 2026), 2026);
});

test('production files and a finished packet fabricate no tax figures', () => {
  const lib = readFileSync(LIB_PATH, 'utf8');
  const ui = readFileSync(UI_PATH, 'utf8');
  for (const source of [lib, ui]) {
    assert.doesNotMatch(source, /\$\d/);
    assert.doesNotMatch(source, /\bAGI\b/);
    assert.doesNotMatch(source, /\b4588\b/);
    assert.doesNotMatch(source, /\b2105\b/);
    assert.doesNotMatch(source, /\b51478\b/);
    assert.doesNotMatch(source, /\b\d{3}-\d{2}-\d{4}\b/);
  }
  let ledger = emptyLedger();
  for (const house of visibleHouses(false)) {
    for (const category of categoriesForHouse(house)) {
      ledger = recordItem(ledger, { taxYear: YEAR, house, category, status: 'ready', note: 'Gathered' });
    }
  }
  const text = cpaPacketChecklist(ledger, YEAR);
  const csv = cpaPacketCsv(ledger, YEAR);
  assert.match(text, /Overall completion: 100% \(29 of 29 complete\)/);
  assert.match(text, /- None/);
  for (const body of [text, csv]) {
    assert.doesNotMatch(body, /\$\s?\d/);
    assert.doesNotMatch(body, /\bAGI\b/);
    assert.doesNotMatch(body, /\b\d+\.\d{2}\b/);
    assert.doesNotMatch(body, /\b\d{3}-\d{2}-\d{4}\b/);
    assert.doesNotMatch(body, /\b\d{2}-\d{7}\b/);
    assert.doesNotMatch(body, /\b(?:4588|2105|6693|51478)\b/);
  }
  assert.equal(lib.includes(SCHEDULE_E_STORAGE_KEY), true);
  assert.match(lib, /Organizational checklist only/);
  assert.match(lib, /not tax advice/);
});

test('the desk wires the checklist, year switcher, statuses, and partner flag', () => {
  const ui = readFileSync(UI_PATH, 'utf8');
  assert.match(ui, /data-bot="schedule-e-checklist-desk"/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(ui, /defaultTaxYear\?: number/);
  assert.match(ui, /loadLedger\(window\.localStorage/);
  assert.match(ui, /saveLedger\(window\.localStorage/);
  assert.match(ui, /cpaPacketChecklist/);
  assert.match(ui, /cpaPacketCsv/);
  assert.match(ui, /data-bot="schedule-e-copy"/);
  assert.match(ui, /data-bot="schedule-e-export-csv"/);
  assert.match(ui, /data-bot="schedule-e-tax-year"/);
  assert.match(ui, /data-bot="schedule-e-progress"/);
  assert.match(ui, /role="progressbar"/);
  assert.match(ui, /visibleHouses\(hideLindon\)/);
  assert.match(ui, /ITEM_STATUSES\.map/);
  assert.match(ui, /STATUS_LABEL\[status\]/);
  assert.match(ui, /recordItem/);
  assert.match(ui, /Alpine Pine/);
  assert.match(ui, /Fresh Snow/);
  assert.match(ui, /--uml-/);
  assert.doesNotMatch(ui, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(ui, /from '\.\.\/App'|AgentsHub/);
});
