import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  RESTOCK_CATEGORIES,
  RESTOCK_HOUSES,
  RESTOCK_STORAGE_KEY,
  addCustomItem,
  adjustOnHand,
  catalogItems,
  categoryApplies,
  emptyInventory,
  exportRestockCsv,
  exportRestockJson,
  loadInventory,
  publishesHotTub,
  publishesLinens,
  publishesSauna,
  qtyNeeded,
  removeCustomItem,
  restockCopyIsClean,
  restockCounts,
  restockRows,
  restockToPar,
  saveInventory,
  scrubRestockNote,
  setItemNote,
  setOnHand,
  setParQty,
  stockStatus,
  supplyRunList,
  visibleHouses,
  type RestockHouseId,
  type RestockResult,
  type RestockState,
  type RestockStore,
} from './restock-inventory.ts';

const DASH = ' \u2014 ';
const CORE = [
  'coffee-beans',
  'coffee-filters',
  'dish-pods',
  'hand-soap',
  'body-soap',
  'trash-bags',
  'paper-towels',
  'bath-tissue',
  'laundry-detergent',
  'aa-batteries',
  'nine-volt-batteries',
] as const;

function memory(initial?: string): RestockStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(RESTOCK_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(RESTOCK_STORAGE_KEY) ?? null;
    },
  };
}

function publishedBlob(house: RestockHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
  ].join('\n');
}

function must(result: RestockResult): RestockState {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved restock change');
  return result.state;
}

function item(state: RestockState, id: string) {
  const found = state.items.find((row) => row.id === id);
  assert.ok(found, id);
  return found;
}

function ids(house: RestockHouseId): string[] {
  return catalogItems()
    .filter((row) => row.house === house)
    .map((row) => row.id.slice(house.length + 1));
}

test('spa and seasonal supplies follow the published house and never leak', () => {
  for (const house of RESTOCK_HOUSES) {
    const blob = publishedBlob(house);
    assert.equal(publishesHotTub(house), /\bhot tub\b/i.test(blob));
    assert.equal(publishesSauna(house), /\bsauna\b/i.test(blob));
    assert.equal(publishesLinens(house), /\blinens\b/i.test(blob));
    assert.equal(categoryApplies(house, 'spa_water'), publishesHotTub(house) || publishesSauna(house));
    for (const category of RESTOCK_CATEGORIES) {
      if (category !== 'spa_water') assert.equal(categoryApplies(house, category), true);
    }
  }

  assert.equal(publishesHotTub('river') && publishesSauna('river') && publishesLinens('river'), true);
  assert.equal(publishesHotTub('ranch') && publishesLinens('ranch'), true);
  assert.equal(publishesSauna('ranch'), false);
  assert.equal(publishesHotTub('lindon') || publishesSauna('lindon') || publishesLinens('lindon'), false);

  assert.deepEqual(ids('river').filter((slug) => slug.startsWith('hot-tub-') || slug.startsWith('sauna-')), [
    'hot-tub-test-strips',
    'hot-tub-sanitizer',
    'sauna-cedar',
    'sauna-thermometer',
  ]);
  assert.deepEqual(ids('ranch').filter((slug) => slug.startsWith('hot-tub-') || slug.startsWith('sauna-')), [
    'hot-tub-test-strips',
    'hot-tub-sanitizer',
  ]);
  assert.deepEqual(ids('lindon').filter((slug) => slug.startsWith('hot-tub-') || slug.startsWith('sauna-')), []);
  assert.deepEqual(ids('river').filter((slug) => slug === 'canyon-ice-melt' || slug === 'boot-tray-care' || slug.includes('sidewalk') || slug.includes('patio')), [
    'canyon-ice-melt',
    'boot-tray-care',
  ]);
  assert.deepEqual(ids('ranch').filter((slug) => slug === 'canyon-ice-melt' || slug === 'boot-tray-care' || slug.includes('sidewalk') || slug.includes('patio')), [
    'canyon-ice-melt',
    'boot-tray-care',
  ]);
  assert.deepEqual(
    ids('lindon').filter((slug) => slug.includes('ice') || slug.includes('boot') || slug.includes('patio') || slug.includes('canyon')),
    ['sidewalk-ice-melt', 'patio-yard-care'],
  );

  const catalog = catalogItems();
  assert.equal(catalog.length, 47);
  assert.equal(catalogItems({ hideLindon: true }).length, 34);
  assert.equal(catalogItems({ hideLindon: true }).some((row) => row.house === 'lindon'), false);
  for (const house of RESTOCK_HOUSES) {
    for (const slug of CORE) assert.equal(ids(house).includes(slug), true);
  }
  assert.equal(ids('lindon').includes('bath-towels'), false);
  assert.equal(ids('river').includes('bath-towels') && ids('ranch').includes('bath-towels'), true);

  for (const row of catalog) {
    const text = `${row.name}\n${row.grounds}\n${row.unit}\n${row.note}`;
    assert.equal(restockCopyIsClean(text), true);
    assert.equal(row.onHand, null);
    assert.equal(Number.isInteger(row.parQty) && row.parQty > 0, true);
    assert.equal(row.custom, false);
    if (row.house === 'lindon') {
      assert.notEqual(row.category, 'spa_water');
      assert.equal(/\b(?:sauna|hot tub)\b/i.test(text), false);
      assert.equal(/\bcanyon\b/i.test(text), false);
    }
    if (row.house === 'ranch') assert.equal(/\bsauna\b/i.test(text), false);
    if (row.house !== 'lindon' && row.category === 'seasonal_entry') {
      assert.equal(/\bsidewalk\b/i.test(row.name), false);
    }
  }

  const fresh = emptyInventory();
  const ranchSauna = addCustomItem(fresh, { house: 'ranch', category: 'spa_water', name: 'Sauna cedar', unit: 'pack', parQty: 1 });
  const lindonTub = addCustomItem(fresh, { house: 'lindon', category: 'kitchen_coffee', name: 'Hot tub salts', unit: 'bag', parQty: 1 });
  const lindonSpa = addCustomItem(fresh, { house: 'lindon', category: 'spa_water', name: 'Valley soap', unit: 'bottle', parQty: 1 });
  assert.equal(ranchSauna.ok, false);
  assert.equal(ranchSauna.ok ? '' : ranchSauna.reason, 'not_applicable');
  assert.equal(lindonTub.ok, false);
  assert.equal(lindonTub.ok ? '' : lindonTub.reason, 'not_applicable');
  assert.equal(lindonSpa.ok, false);
  assert.equal(lindonSpa.ok ? '' : lindonSpa.reason, 'not_applicable');
  assert.equal(ranchSauna.state, fresh);
  assert.equal(lindonTub.state, fresh);
  assert.equal(lindonSpa.state, fresh);

  const riverSauna = addCustomItem(fresh, { house: 'river', category: 'spa_water', name: 'Extra sauna cedar', unit: 'pack', parQty: 1 });
  assert.equal(riverSauna.ok, true);
});

test('a new inventory is uncounted and does not invent on-hand counts or prices', () => {
  const state = emptyInventory();
  assert.equal(state.version, 1);
  assert.equal(state.items.length, 47);
  assert.equal(state.items.every((row) => row.onHand === null && row.note === ''), true);
  assert.equal(item(state, 'river:coffee-beans').parQty, 4);
  assert.equal(item(state, 'ranch:coffee-beans').parQty, 2);
  assert.equal(item(state, 'lindon:coffee-beans').parQty, 2);
  assert.equal(item(state, 'river:coffee-filters').parQty, 2);
  assert.equal(item(state, 'river:bath-tissue').parQty, 24);
  assert.equal(item(state, 'ranch:hot-tub-sanitizer').name, 'Hot tub sanitizer');
  assert.equal(item(state, 'river:sauna-cedar').name, 'Barrel sauna cedar');
  assert.equal(item(state, 'river:sauna-thermometer').name, 'Barrel sauna thermometer');
  assert.equal(item(state, 'lindon:sidewalk-ice-melt').grounds, 'Valley sidewalks in Lindon.');
  assert.equal(item(state, 'lindon:patio-yard-care').grounds, 'Fenced yard.');
  assert.equal(item(state, 'river:canyon-ice-melt').grounds, 'The canyon road can ice up at night.');

  const rows = restockRows(state);
  assert.equal(rows.length, 47);
  assert.equal(rows.every((row) => row.status === 'uncounted' && row.needed === null), true);
  assert.deepEqual(restockCounts(rows), {
    items: 47,
    uncounted: 47,
    out: 0,
    low: 0,
    stocked: 0,
    needsRestock: 0,
    unitsNeeded: 0,
  });
  const list = supplyRunList(state);
  const csv = exportRestockCsv(state);
  const json = exportRestockJson(state);
  assert.equal(list.includes('Nothing is below par in this view.'), true);
  assert.equal(restockCopyIsClean(list) && restockCopyIsClean(csv) && restockCopyIsClean(json), true);
  assert.equal(list.includes('$') || csv.includes('$') || json.includes('$'), false);
  assert.equal(json.toLowerCase().includes('price'), false);
});

test('status and buy quantity come only from the count against par', () => {
  assert.equal(stockStatus(null, 4), 'uncounted');
  assert.equal(qtyNeeded(null, 4), null);
  assert.equal(stockStatus(0, 4), 'out');
  assert.equal(qtyNeeded(0, 4), 4);
  assert.equal(stockStatus(1, 4), 'low');
  assert.equal(qtyNeeded(1, 4), 3);
  assert.equal(stockStatus(4, 4), 'stocked');
  assert.equal(qtyNeeded(4, 4), 0);
  assert.equal(stockStatus(5, 4), 'stocked');
  assert.equal(qtyNeeded(5, 4), 0);

  const fresh = emptyInventory();
  const badHand = setOnHand(fresh, 'river:coffee-beans', 1.5, {});
  const negative = setOnHand(fresh, 'river:coffee-beans', -1);
  const badPar = setParQty(fresh, 'river:coffee-beans', 0);
  const zeroDelta = adjustOnHand(fresh, 'river:coffee-beans', 0);
  assert.equal(badHand.ok, false);
  assert.equal(negative.ok, false);
  assert.equal(badPar.ok, false);
  assert.equal(zeroDelta.ok, false);
  assert.equal(badHand.state, fresh);
  assert.equal(negative.state, fresh);
  assert.equal(badPar.state, fresh);
  assert.equal(zeroDelta.state, fresh);

  let state = must(setOnHand(fresh, 'river:coffee-beans', 2));
  let row = restockRows(state, { house: 'river', category: 'kitchen_coffee' }).find((entry) => entry.id === 'river:coffee-beans');
  assert.equal(row?.status, 'low');
  assert.equal(row?.needed, 2);
  state = must(adjustOnHand(state, 'river:paper-towels', -1));
  assert.equal(item(state, 'river:paper-towels').onHand, 0);
  state = must(adjustOnHand(state, 'river:dish-pods', 1));
  assert.equal(item(state, 'river:dish-pods').onHand, 1);
  state = must(adjustOnHand(state, 'river:paper-towels', -1));
  assert.equal(item(state, 'river:paper-towels').onHand, 0);
  state = must(restockToPar(state, 'river:coffee-beans'));
  assert.equal(item(state, 'river:coffee-beans').onHand, 4);
  assert.equal(restockRows(state).find((entry) => entry.id === 'river:coffee-beans')?.status, 'stocked');
  state = must(setParQty(state, 'river:coffee-beans', 3));
  assert.equal(item(state, 'river:coffee-beans').onHand, 4);
  assert.equal(restockRows(state).find((entry) => entry.id === 'river:coffee-beans')?.needed, 0);
  state = must(setOnHand(state, 'river:coffee-beans', null));
  assert.equal(item(state, 'river:coffee-beans').onHand, null);
  assert.equal(restockRows(state).find((entry) => entry.id === 'river:coffee-beans')?.status, 'uncounted');
});

test('notes drop door codes, Wi-Fi passwords, SSNs, phone numbers, prices, and amenity leaks', () => {
  const raw = 'Door code 4491. Wi-Fi password SnowPine. SSN 123-45-6789. Call 801-555-0199 or 435-555-0100. Costs $18.';
  const cleaned = scrubRestockNote(raw, 'ranch');
  assert.equal(restockCopyIsClean(cleaned), true);
  assert.equal(cleaned.includes('4491'), false);
  assert.equal(cleaned.includes('SnowPine'), false);
  assert.equal(cleaned.includes('123-45-6789'), false);
  assert.equal(cleaned.includes('801-'), false);
  assert.equal(cleaned.includes('435-'), false);
  assert.equal(cleaned.includes('$'), false);
  assert.equal(scrubRestockNote('Check the sauna oil', 'ranch').toLowerCase().includes('sauna'), false);
  assert.equal(scrubRestockNote('Hot tub cover', 'lindon').toLowerCase().includes('hot tub'), false);
  assert.equal(scrubRestockNote('Hot tub cover', 'ranch'), 'Hot tub cover');
  assert.equal(scrubRestockNote('Barrel sauna cedar', 'river'), 'Barrel sauna cedar');

  const noted = must(
    setItemNote(emptyInventory(), 'ranch:hot-tub-sanitizer', 'Sauna check. Door code 8821. Wi-Fi password alpine. 801-555-0148.'),
  );
  const note = item(noted, 'ranch:hot-tub-sanitizer').note;
  assert.equal(/sauna|door\s*code|password|801-/i.test(note), false);
  assert.equal(restockCopyIsClean(supplyRunList(noted)), true);
});

test('custom supplies can be added and only custom rows can be removed', () => {
  const fresh = emptyInventory();
  const added = addCustomItem(fresh, {
    house: 'ranch',
    category: 'paper_cleaning',
    name: 'Glass cleaner',
    unit: 'bottle',
    parQty: 2,
    note: 'Under the sink',
  });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  assert.equal(added.id, 'custom-ranch-1');
  const custom = item(added.state, added.id);
  assert.equal(custom.custom, true);
  assert.equal(custom.onHand, null);
  assert.equal(custom.parQty, 2);
  assert.equal(custom.grounds, 'Custom supply.');
  const blocked = removeCustomItem(added.state, 'ranch:dish-pods');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.ok ? '' : blocked.reason, 'not_custom');
  assert.equal(blocked.state, added.state);
  const removed = must(removeCustomItem(added.state, added.id));
  assert.equal(removed.items.some((row) => row.id === added.id), false);
  assert.equal(item(removed, 'ranch:dish-pods').custom, false);
});

test('the supply run list groups houses and categories with the exact quantity to buy', () => {
  let state = emptyInventory();
  state = must(setOnHand(state, 'river:coffee-beans', 2));
  state = must(setOnHand(state, 'river:coffee-filters', 0));
  state = must(setOnHand(state, 'ranch:hot-tub-sanitizer', 0));
  state = must(setOnHand(state, 'lindon:sidewalk-ice-melt', 0));
  const hidden = supplyRunList(state, { hideLindon: true, status: 'stocked' });
  const expected = [
    'Utah Mountain Luxury',
    'Supply Run List',
    '',
    'River House',
    'Kitchen and coffee',
    `Coffee beans${DASH}2 bags`,
    `Coffee filters${DASH}2 boxes`,
    '',
    'Ranch House',
    'Spa water',
    `Hot tub sanitizer${DASH}1 bottle`,
    '',
    'Out: 2',
    'Low: 1',
    'Uncounted: 31',
    'Units to buy: 5',
  ].join('\n');
  assert.equal(hidden, `${expected}\n`);
  assert.equal(hidden.toLowerCase().includes('lindon'), false);
  assert.equal(/sauna/i.test(hidden), false);
  assert.equal(hidden.includes('$'), false);

  const owner = supplyRunList(state, { house: 'lindon' });
  assert.match(owner, /Lindon House/);
  assert.match(owner, new RegExp(`Sidewalk ice melt${DASH}1 bag`));
  assert.equal(/sauna|hot tub/i.test(owner), false);

  const lowOnly = restockRows(state, { hideLindon: true, status: 'low' });
  assert.deepEqual(lowOnly.map((row) => row.id), ['river:coffee-beans']);
  const needs = restockRows(state, { hideLindon: true, status: 'needs_restock' });
  assert.deepEqual(needs.map((row) => row.id), ['river:coffee-beans', 'river:coffee-filters', 'ranch:hot-tub-sanitizer']);
  assert.equal(restockRows(state, { hideLindon: true, house: 'lindon' }).length, 0);
  assert.equal(visibleHouses(true).includes('lindon' as RestockHouseId), false);
});

test('csv cells that start like formulas are escaped and exports omit hidden Lindon', () => {
  let state = must(
    addCustomItem(emptyInventory(), {
      house: 'river',
      category: 'kitchen_coffee',
      name: '+Spare filters',
      unit: 'box',
      parQty: 1,
      note: '=HYPERLINK("x")',
    }),
  );
  state = must(
    addCustomItem(state, {
      house: 'ranch',
      category: 'seasonal_entry',
      name: '-Boot brush',
      unit: 'each',
      parQty: 1,
      note: '@cmd',
    }),
  );
  state = must(setOnHand(state, 'lindon:bath-tissue', 1));
  const csv = exportRestockCsv(state, { hideLindon: true });
  const json = exportRestockJson(state, { hideLindon: true });
  assert.match(csv, /"'\+Spare filters"/);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.match(csv, /"'-Boot brush"/);
  assert.match(csv, /"'@cmd"/);
  assert.equal(/(^|,)=/.test(csv), false);
  assert.equal(csv.includes('$') || json.includes('$'), false);
  assert.equal(csv.toLowerCase().includes('lindon'), false);
  assert.equal(json.toLowerCase().includes('lindon'), false);
  assert.equal(json.includes('"partnerView": true'), true);
  const ownerCsv = exportRestockCsv(state);
  assert.match(ownerCsv, /lindon,paper_cleaning,Bath tissue/);
  assert.equal(/sauna/i.test(exportRestockCsv(state, { house: 'ranch' })), false);
  assert.equal(/sauna|hot tub/i.test(exportRestockJson(state, { house: 'lindon' })), false);
});

test('a partner save keeps the owner Lindon inventory on disk', () => {
  const store = memory();
  let owner = must(setOnHand(emptyInventory(), 'lindon:coffee-beans', 5));
  const added = addCustomItem(owner, {
    house: 'lindon',
    category: 'kitchen_coffee',
    name: 'Cocoa tin',
    unit: 'tin',
    parQty: 2,
    note: 'Hall pantry',
  });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  owner = added.state;
  saveInventory(store, owner);
  const planted = JSON.parse(store.raw() ?? '{}') as { items: Array<Record<string, unknown>> };
  const cocoa = planted.items.find((row) => row.name === 'Cocoa tin');
  assert.ok(cocoa);
  cocoa.ownerMark = 'keep-me';
  store.setItem(RESTOCK_STORAGE_KEY, JSON.stringify(planted));

  const partnerView = loadInventory(store, { hideLindon: true });
  assert.equal(partnerView.items.some((row) => row.house === 'lindon'), false);
  const hiddenEdit = setOnHand(partnerView, 'lindon:coffee-beans', 0, { hideLindon: true });
  assert.equal(hiddenEdit.ok, false);
  assert.equal(hiddenEdit.ok ? '' : hiddenEdit.reason, 'hidden');
  assert.equal(hiddenEdit.state, partnerView);
  const hiddenAdd = addCustomItem(
    partnerView,
    { house: 'lindon', category: 'paper_cleaning', name: 'Secret bags', unit: 'box', parQty: 1 },
    { hideLindon: true },
  );
  assert.equal(hiddenAdd.ok, false);
  assert.equal(hiddenAdd.state, partnerView);

  const partner = must(setOnHand(partnerView, 'river:coffee-beans', 1, { hideLindon: true }));
  saveInventory(store, partner, { hideLindon: true });
  const after = JSON.parse(store.raw() ?? '{}') as { items: Array<Record<string, unknown>> };
  const lindon = after.items.filter((row) => row.house === 'lindon');
  assert.equal(lindon.length, 14);
  assert.equal(lindon.filter((row) => row.id === 'lindon:coffee-beans').length, 1);
  assert.equal(lindon.find((row) => row.id === 'lindon:coffee-beans')?.onHand, 5);
  assert.equal(lindon.find((row) => row.name === 'Cocoa tin')?.ownerMark, 'keep-me');
  assert.equal(lindon.find((row) => row.name === 'Cocoa tin')?.note, 'Hall pantry');
  assert.equal(after.items.find((row) => row.id === 'river:coffee-beans')?.onHand, 1);

  const reloaded = loadInventory(store);
  assert.equal(item(reloaded, 'lindon:coffee-beans').onHand, 5);
  assert.equal(item(reloaded, 'custom-lindon-1').name, 'Cocoa tin');
  assert.equal(supplyRunList(reloaded, { hideLindon: true }).toLowerCase().includes('lindon'), false);
  assert.equal(exportRestockJson(partner, { hideLindon: true }).toLowerCase().includes('cocoa'), false);

  const blocked = memory();
  blocked.setItem = () => {
    throw new Error('blocked');
  };
  assert.doesNotThrow(() => saveInventory(blocked, emptyInventory()));
  const broken = memory('{');
  assert.equal(loadInventory(broken).items.length, 47);
  assert.equal(loadInventory(broken).items.every((row) => row.onHand === null), true);
  const wrongVersion = memory(JSON.stringify({ version: 2, items: [{ id: 'lindon:coffee-beans', onHand: 9 }] }));
  assert.equal(item(loadInventory(wrongVersion), 'lindon:coffee-beans').onHand, null);
});

test('the desk is an Alpine Pine and Fresh Snow restock studio', () => {
  const desk = readFileSync(new URL('../components/RestockInventoryDesk.tsx', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('./restock-inventory.ts', import.meta.url), 'utf8');
  assert.equal(RESTOCK_STORAGE_KEY, 'uml-restock-inventory-v1');
  assert.match(desk, /data-bot="restock-inventory-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /export type RestockInventoryDeskProps/);
  assert.match(desk, /data-bot="restock-copy-run"/);
  assert.match(desk, /data-bot="restock-export-csv"/);
  assert.match(desk, /data-bot="restock-export-json"/);
  assert.match(desk, /data-bot="restock-run-list"/);
  assert.match(desk, /<textarea/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /prefers-reduced-motion/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /font-display/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /data-themes="alpine-pine fresh-snow"/);
  assert.match(desk, /visibleHouses\(hideLindon\)/);
  assert.match(desk, /Restock to par/);
  assert.match(desk, /data-bot=\{`restock-house-\$\{house\}`\}/);
  assert.match(desk, /data-bot="restock-house-all"/);
  assert.match(desk, /data-bot=\{`restock-status-\$\{status\}`\}/);
  assert.match(desk, /data-bot="restock-add-form"/);
  assert.doesNotMatch(desk, /\$\d/);
  assert.doesNotMatch(desk, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(desk, /435-\d{3}-\d{4}/);
  assert.doesNotMatch(desk, /AgentsHub/);
  assert.doesNotMatch(lib, /\$\d/);
  assert.doesNotMatch(lib, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(desk, /sauna/i);
});
