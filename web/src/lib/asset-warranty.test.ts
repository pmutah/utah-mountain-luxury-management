import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ASSET_STORAGE_KEY,
  LEDGER_VERSION,
  assetTemplates,
  assetsToCsv,
  assetsToJson,
  buildRegister,
  categoriesForHouse,
  categoryFit,
  emptyLedger,
  loadLedger,
  maintenanceSummary,
  removeAsset,
  saveLedger,
  stripAssetSecrets,
  upsertAsset,
  visibleHouses,
  warrantyAlerts,
  warrantyDaysRemaining,
  warrantyStatus,
  warrantySummary,
  type AssetDraft,
  type AssetLedger,
  type KeyValueStore,
  type LedgerOptions,
} from './asset-warranty.ts';

const TODAY = '2026-06-01';
const AT = '2026-06-01T15:00:00.000Z';
const PHONE = /\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b/;
const EMAIL = /@[a-z0-9.-]+\.[a-z]{2,}/i;
const PRICE = /\$\s?\d/;
const BRAND = /\b(?:Sub-Zero|Thermador|Wolf|Cove|Miele|Bosch|Samsung|Whirlpool|LG|GE|Speed Queen|Rheem|Rinnai|Navien|Bradford|Nest|Ecobee|Schlage|Yale|August|Tesla|ChargePoint|Wallbox|Span)\b/;

function memory(): KeyValueStore & { raw(): string | null } {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => {
      bag.set(key, value);
    },
    raw: () => bag.get(ASSET_STORAGE_KEY) ?? null,
  };
}

function mustAdd(ledger: AssetLedger, draft: AssetDraft, opts?: LedgerOptions) {
  const result = upsertAsset(ledger, draft, { at: AT, ...opts });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function lindonRows(store: KeyValueStore): unknown[] {
  const raw = store.getItem(ASSET_STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw) as { assets?: Array<{ house?: string }> };
  return (parsed.assets ?? []).filter((row) => row.house === 'lindon');
}

test('the register starts empty and ships no fabricated plates', () => {
  assert.equal(ASSET_STORAGE_KEY, 'uml-asset-warranty-v1');
  assert.equal(LEDGER_VERSION, 1);
  const blank = emptyLedger();
  assert.equal(blank.assets.length, 0);
  assert.equal(blank.version, 1);
  const other = emptyLedger();
  blank.assets.push({} as never);
  assert.equal(other.assets.length, 0);

  const plateKeys = ['brand', 'model', 'serial', 'purchasePrice', 'purchasedOn', 'warrantyEnds'];
  for (const template of assetTemplates()) {
    const keys = Object.keys(template);
    for (const key of plateKeys) assert.equal(keys.includes(key), false, template.id);
    assert.equal(categoryFit(template.house, template.category).allowed, true, template.id);
  }

  const src = readFileSync(new URL('./asset-warranty.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/AssetWarrantyVault.tsx', import.meta.url), 'utf8');
  for (const file of [src, ui]) {
    assert.equal(PHONE.test(file), false);
    assert.equal(EMAIL.test(file), false);
    assert.equal(PRICE.test(file), false);
    assert.equal(BRAND.test(file), false);
    assert.equal(file.includes('SN-'), false);
  }
  assert.match(src, /uml-asset-warranty-v1/);
  assert.match(ui, /export function AssetWarrantyVault/);
  assert.match(ui, /data-bot="asset-warranty-vault"/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(ui, /todayIso\?: string/);
  assert.match(ui, /Copy summary/);
  assert.match(ui, /saveLedger\(window\.localStorage, ledger, \{ hideLindon \}\)/);
  assert.match(ui, /loadLedger/);
  assert.match(ui, /assetsToCsv/);
  assert.match(ui, /assetsToJson/);
  assert.match(ui, /maintenanceSummary/);

  const exported = JSON.parse(assetsToJson(emptyLedger(), { today: TODAY })) as {
    assets: unknown[];
    alerts: Array<Record<string, unknown>>;
    summary: { active: number; unrecorded: number };
  };
  assert.equal(exported.assets.length, 0);
  assert.equal(exported.summary.active, 0);
  assert.equal(exported.summary.unrecorded, assetTemplates().length);
  assert.equal(exported.alerts.length, assetTemplates().length);
  for (const alert of exported.alerts) {
    assert.equal(alert.status, 'unrecorded');
    assert.equal(alert.warrantyEnds, '');
    assert.equal(alert.daysRemaining, null);
    assert.equal('serial' in alert, false);
    assert.equal('brand' in alert, false);
    assert.equal('purchasePrice' in alert, false);
  }
  assert.equal(assetsToCsv(emptyLedger(), { today: TODAY }).split('\n').length, 1);
});

test('templates follow the published house', () => {
  assert.deepEqual(categoriesForHouse('river'), [
    'hvac',
    'water_heater',
    'kitchen_appliance',
    'smart_lock',
    'hot_tub',
    'barrel_sauna',
    'ev_charger',
    'fire_pit',
    'washer_dryer',
    'fireplace',
  ]);
  assert.deepEqual(categoriesForHouse('ranch'), [
    'hvac',
    'water_heater',
    'kitchen_appliance',
    'smart_lock',
    'hot_tub',
    'fire_pit',
    'washer_dryer',
    'fireplace',
    'yard_patio',
  ]);
  assert.deepEqual(categoriesForHouse('lindon'), [
    'hvac',
    'water_heater',
    'kitchen_appliance',
    'smart_lock',
    'washer_dryer',
    'fireplace',
    'yard_patio',
  ]);
  assert.deepEqual(visibleHouses(), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleHouses(true), ['river', 'ranch']);

  assert.deepEqual(
    assetTemplates('river').filter((item) => item.category === 'ev_charger').map((item) => item.id),
    ['river-ev-charger-1', 'river-ev-charger-2', 'river-ev-charger-3'],
  );
  assert.equal(assetTemplates('river').filter((item) => item.category === 'barrel_sauna').length, 1);
  assert.equal(assetTemplates('lindon').find((item) => item.category === 'fireplace')?.label, 'Stone fireplace');
  assert.equal(assetTemplates('ranch').find((item) => item.category === 'fireplace')?.label, 'Brick fireplace');
  assert.equal(assetTemplates('river').find((item) => item.category === 'fireplace')?.label, 'Great room fireplace');
  assert.equal(assetTemplates('lindon').some((item) => item.category === 'yard_patio' && item.label === 'Barbecue grill'), true);
  assert.equal(assetTemplates('ranch').some((item) => item.label === 'Hot tub under a pergola'), true);
  assert.equal(assetTemplates('ranch').some((item) => item.label === 'Gas fire pit'), true);

  for (const template of assetTemplates()) {
    if (template.category === 'barrel_sauna' || template.category === 'ev_charger') {
      assert.equal(template.house, 'river', template.id);
    }
    if (template.category === 'hot_tub' || template.category === 'fire_pit') {
      assert.notEqual(template.house, 'lindon', template.id);
    }
  }
  assert.equal(assetTemplates('ranch').some((item) => item.category === 'barrel_sauna' || item.category === 'ev_charger'), false);
  assert.equal(assetTemplates('lindon').some((item) => item.category === 'barrel_sauna' || item.category === 'ev_charger' || item.category === 'hot_tub' || item.category === 'fire_pit'), false);
  assert.equal(assetTemplates('river').some((item) => item.category === 'yard_patio'), false);

  assert.equal(categoryFit('river', 'ev_charger').allowed, true);
  assert.equal(categoryFit('river', 'ev_charger').slots, 3);
  assert.equal(categoryFit('ranch', 'ev_charger').allowed, false);
  assert.equal(categoryFit('ranch', 'ev_charger').refusal, 'ev_not_on_house');
  assert.equal(categoryFit('lindon', 'ev_charger').refusal, 'ev_not_on_house');
  assert.equal(categoryFit('ranch', 'barrel_sauna').refusal, 'sauna_not_on_house');
  assert.equal(categoryFit('lindon', 'barrel_sauna').refusal, 'sauna_not_on_house');
  assert.equal(categoryFit('lindon', 'hot_tub').refusal, 'hot_tub_not_on_house');
  assert.equal(categoryFit('lindon', 'fire_pit').refusal, 'fire_pit_not_on_house');
  assert.equal(categoryFit('ranch', 'hot_tub').allowed, true);
  assert.equal(categoryFit('ranch', 'fire_pit').allowed, true);
  assert.equal(categoryFit('river', 'yard_patio').allowed, false);
  assert.equal(categoryFit('lindon', 'fireplace').allowed, true);
  assert.equal(categoryFit('lindon', 'yard_patio').allowed, true);
  assert.equal(categoryFit('lindon', 'smart_lock').allowed, true);
  assert.equal(categoryFit('lindon', 'hvac').allowed, true);
  assert.equal(categoryFit('lindon', 'kitchen_appliance').allowed, true);
});

test('unpublished equipment and a fourth charger are refused', () => {
  const ranchSauna = upsertAsset(emptyLedger(), { house: 'ranch', category: 'barrel_sauna', label: 'Barrel sauna' }, { at: AT });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'sauna_not_on_house');

  const lindonEv = upsertAsset(emptyLedger(), { house: 'lindon', category: 'ev_charger', label: 'EV charger 1' }, { at: AT });
  assert.equal(lindonEv.ok, false);
  if (!lindonEv.ok) assert.equal(lindonEv.reason, 'ev_not_on_house');

  const ranchEv = upsertAsset(emptyLedger(), { house: 'ranch', category: 'ev_charger', label: 'EV charger 1' }, { at: AT });
  assert.equal(ranchEv.ok, false);
  if (!ranchEv.ok) assert.equal(ranchEv.reason, 'ev_not_on_house');

  const lindonTub = upsertAsset(emptyLedger(), { house: 'lindon', category: 'hot_tub', label: 'Hot tub' }, { at: AT });
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'hot_tub_not_on_house');

  const lindonPit = upsertAsset(emptyLedger(), { house: 'lindon', category: 'fire_pit', label: 'Fire pit' }, { at: AT });
  assert.equal(lindonPit.ok, false);
  if (!lindonPit.ok) assert.equal(lindonPit.reason, 'fire_pit_not_on_house');

  const hidden = upsertAsset(emptyLedger(), { house: 'lindon', category: 'hvac', label: 'Air conditioning' }, { hideLindon: true, at: AT });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');

  let ledger = emptyLedger();
  for (let n = 1; n <= 3; n += 1) {
    const added = mustAdd(ledger, { house: 'river', category: 'ev_charger', label: `EV charger ${n}` });
    ledger = added.ledger;
  }
  assert.equal(ledger.assets.filter((asset) => asset.category === 'ev_charger').length, 3);
  const fourth = upsertAsset(ledger, { house: 'river', category: 'ev_charger', label: 'EV charger 4' }, { at: AT });
  assert.equal(fourth.ok, false);
  if (!fourth.ok) assert.equal(fourth.reason, 'slot');

  const sauna = mustAdd(emptyLedger(), { house: 'river', category: 'barrel_sauna', label: 'Barrel sauna' });
  const second = upsertAsset(sauna.ledger, { house: 'river', category: 'barrel_sauna', label: 'Second barrel' }, { at: AT });
  assert.equal(second.ok, false);
  if (!second.ok) assert.equal(second.reason, 'slot');

  const grill = mustAdd(emptyLedger(), { house: 'lindon', category: 'yard_patio', label: 'Barbecue grill' });
  assert.equal(grill.asset.house, 'lindon');
  assert.equal(grill.asset.brand, '');
  assert.equal(grill.asset.serial, '');
  assert.equal(grill.asset.purchasePrice, null);
  assert.equal(grill.asset.warrantyEnds, '');
  assert.equal(warrantyStatus(grill.asset.warrantyEnds, TODAY), 'unrecorded');

  const badPrice = upsertAsset(emptyLedger(), { house: 'river', category: 'hvac', label: 'Air conditioning', purchasePrice: '-5' }, { at: AT });
  assert.equal(badPrice.ok, false);
  if (!badPrice.ok) assert.equal(badPrice.reason, 'price');
  const badMoney = upsertAsset(emptyLedger(), { house: 'river', category: 'hvac', label: 'Air conditioning', purchasePrice: '$1400' }, { at: AT });
  assert.equal(badMoney.ok, false);
  const badDate = upsertAsset(emptyLedger(), { house: 'river', category: 'hvac', label: 'Air conditioning', warrantyEnds: '2026-02-31' }, { at: AT });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'date');
});

test('warranty buckets use calendar days through the 90-day edge', () => {
  assert.equal(warrantyDaysRemaining('2026-08-30', '2026-06-01'), 90);
  assert.equal(warrantyStatus('2026-08-30', '2026-06-01'), 'expiring_90d');
  assert.equal(warrantyDaysRemaining('2026-08-31', '2026-06-01'), 91);
  assert.equal(warrantyStatus('2026-08-31', '2026-06-01'), 'active');
  assert.equal(warrantyDaysRemaining('2026-06-01', '2026-06-01'), 0);
  assert.equal(warrantyStatus('2026-06-01', '2026-06-01'), 'expiring_90d');
  assert.equal(warrantyDaysRemaining('2026-05-31', '2026-06-01'), -1);
  assert.equal(warrantyStatus('2026-05-31', '2026-06-01'), 'expired');
  assert.equal(warrantyStatus('', '2026-06-01'), 'unrecorded');
  assert.equal(warrantyDaysRemaining('', '2026-06-01'), null);
  assert.equal(warrantyStatus('2026-02-31', '2026-06-01'), 'unrecorded');
  assert.equal(warrantyStatus('06/01/2026', '2026-06-01'), 'unrecorded');
  assert.equal(warrantyStatus('2023-02-29', '2023-02-28'), 'unrecorded');
  assert.equal(warrantyDaysRemaining('2024-02-29', '2024-02-28'), 1);
  assert.equal(warrantyStatus('2024-02-29', '2024-02-28'), 'expiring_90d');
  assert.equal(warrantyDaysRemaining('2024-05-01', '2024-02-01'), 90);
  assert.equal(warrantyStatus('2024-05-01', '2024-02-01'), 'expiring_90d');
  assert.equal(warrantyStatus('2024-05-02', '2024-02-01'), 'active');
  assert.equal(warrantyDaysRemaining('2025-05-02', '2025-02-01'), 90);
  assert.equal(warrantyStatus('2025-05-02', '2025-02-01'), 'expiring_90d');
  assert.equal(warrantyDaysRemaining('2025-05-01', '2025-02-01'), 89);
  assert.equal(warrantyStatus('2025-05-01', '2025-02-01'), 'expiring_90d');
  assert.equal(warrantyDaysRemaining('2027-03-12', '2026-12-12'), 90);
  assert.equal(warrantyStatus('2027-03-12', '2026-12-12'), 'expiring_90d');
  assert.equal(warrantyStatus('2027-03-13', '2026-12-12'), 'active');
});

test('hideLindon removes Lindon assets, alerts, and exports', () => {
  let ledger = emptyLedger();
  ledger = mustAdd(ledger, { house: 'river', category: 'hot_tub', label: 'Hot tub', warrantyEnds: '2027-06-01' }).ledger;
  ledger = mustAdd(ledger, { house: 'lindon', category: 'hvac', label: 'Air conditioning', warrantyEnds: '2027-06-01' }).ledger;

  const full = warrantySummary(ledger, { today: TODAY });
  const hidden = warrantySummary(ledger, { hideLindon: true, today: TODAY });
  assert.equal(full.active, hidden.active + 1);
  assert.ok(full.unrecorded > hidden.unrecorded);
  assert.equal(projectHasLindon(ledger, false), true);
  assert.equal(projectHasLindon(ledger, true), false);

  assert.equal(warrantyAlerts(emptyLedger(), { today: TODAY }).some((alert) => alert.house === 'lindon'), true);
  assert.equal(warrantyAlerts(ledger, { hideLindon: true, today: TODAY }).some((alert) => alert.house === 'lindon'), false);
  assert.equal(warrantyAlerts(emptyLedger(), { hideLindon: true, today: TODAY }).some((alert) => alert.house === 'lindon'), false);

  const shownSummary = maintenanceSummary(ledger, { hideLindon: true, today: TODAY });
  const fullSummary = maintenanceSummary(ledger, { today: TODAY });
  assert.equal(shownSummary.includes('Lindon'), false);
  assert.match(fullSummary, /Lindon House/);
  assert.match(shownSummary, /River House/);
  assert.match(shownSummary, /Ranch House/);

  assert.match(assetsToCsv(ledger, { today: TODAY }), /lindon/);
  assert.equal(assetsToCsv(ledger, { hideLindon: true, today: TODAY }).toLowerCase().includes('lindon'), false);
  const hiddenJson = assetsToJson(ledger, { hideLindon: true, today: TODAY });
  assert.equal(hiddenJson.toLowerCase().includes('lindon'), false);
  const parsed = JSON.parse(hiddenJson) as { assets: Array<{ house: string }>; alerts: Array<{ house: string }> };
  assert.equal(parsed.assets.some((asset) => asset.house === 'lindon'), false);
  assert.equal(parsed.alerts.some((alert) => alert.house === 'lindon'), false);
});

test('a partner save preserves stored Lindon rows, including secrets and extra fields', () => {
  const store = memory();
  const lindon = {
    id: 'asset-lindon-fireplace-1',
    house: 'lindon',
    category: 'fireplace',
    templateId: 'lindon-fireplace',
    label: 'Stone fireplace',
    brand: '',
    model: '',
    serial: '',
    purchasedOn: '',
    purchasePrice: null,
    warrantyEnds: '',
    notes: 'PIN 4491 wifi AlpineGuest call 801-555-0148 when needed.',
    updatedAt: '2026-04-01T00:00:00.000Z',
    serviceVendor: 'kept-as-is',
  };
  const odd = {
    id: 'keep-lindon-sauna-row',
    house: 'lindon',
    category: 'barrel_sauna',
    notes: 'PIN 4491',
    unexpected: true,
  };
  const river = {
    id: 'asset-river-hvac-1',
    house: 'river',
    category: 'hvac',
    templateId: 'river-hvac',
    label: 'Air conditioning',
    brand: '',
    model: '',
    serial: 'SN-PLATE-1',
    purchasedOn: '',
    purchasePrice: null,
    warrantyEnds: '',
    notes: 'Service yearly. PIN 1111 wifi CabinNet call 801-555-0177 when needed.',
    updatedAt: '2026-04-01T00:00:00.000Z',
  };
  store.setItem(ASSET_STORAGE_KEY, JSON.stringify({ version: 1, assets: [lindon, odd, river] }));
  const before = lindonRows(store);

  const loaded = loadLedger(store, { hideLindon: true });
  assert.equal(loaded.assets.some((asset) => asset.house === 'lindon'), false);
  assert.equal(loaded.assets[0]?.serial, 'SN-PLATE-1');
  assert.doesNotMatch(loaded.assets[0]?.notes ?? '', /1111|CabinNet|801-555-0177|wifi|pin/i);
  assert.match(loaded.assets[0]?.notes ?? '', /Service yearly/);
  assert.deepEqual(lindonRows(store), before);

  saveLedger(store, loaded, { hideLindon: true });
  assert.deepEqual(lindonRows(store), before);
  const stored = JSON.parse(store.raw() ?? '{}') as { assets: Array<{ house: string; notes?: string; serial?: string }> };
  const storedRiver = stored.assets.find((asset) => asset.house === 'river');
  assert.equal(storedRiver?.serial, 'SN-PLATE-1');
  assert.doesNotMatch(storedRiver?.notes ?? '', /1111|CabinNet|801-555-0177/);
  assert.match(JSON.stringify(lindonRows(store)), /PIN 4491/);
  assert.match(JSON.stringify(lindonRows(store)), /kept-as-is/);
  assert.match(JSON.stringify(lindonRows(store)), /keep-lindon-sauna-row/);

  const summary = maintenanceSummary(loaded, { hideLindon: true, today: TODAY });
  assert.doesNotMatch(summary, /4491|1111|AlpineGuest|CabinNet|801-555/);
  assert.equal(summary.includes('Lindon'), false);
  assert.match(summary, /SN-PLATE-1/);

  const removed = removeAsset(loaded, 'asset-lindon-fireplace-1', { hideLindon: true });
  saveLedger(store, removed, { hideLindon: true });
  assert.deepEqual(lindonRows(store), before);

  const denied = upsertAsset(loaded, { house: 'lindon', category: 'hvac', label: 'Air conditioning' }, { hideLindon: true, at: AT });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, 'hidden');
  assert.deepEqual(lindonRows(store), before);

  const added = mustAdd(loaded, { house: 'river', category: 'hot_tub', label: 'Hot tub' }, { hideLindon: true });
  saveLedger(store, added.ledger, { hideLindon: true });
  assert.deepEqual(lindonRows(store), before);
  const after = JSON.parse(store.raw() ?? '{}') as { assets: Array<{ house: string; category: string }> };
  assert.equal(after.assets.some((asset) => asset.house === 'river' && asset.category === 'hot_tub'), true);
  assert.equal(loadLedger(store).assets.some((asset) => asset.id === 'keep-lindon-sauna-row'), false);
  assert.equal(lindonRows(store).some((row) => (row as { id?: string }).id === 'keep-lindon-sauna-row'), true);
});

test('notes lose codes, PINs, network passwords, and phone numbers while the serial stays', () => {
  assert.equal(stripAssetSecrets('Hot tub cover'), 'Hot tub cover');
  assert.match(stripAssetSecrets('Service yearly. PIN 4491 wifi AlpineGuest call 801-555-0148 when needed.'), /Service yearly/);
  assert.match(stripAssetSecrets('Service yearly. PIN 4491 wifi AlpineGuest call 801-555-0148 when needed.'), /when needed/);
  assert.doesNotMatch(stripAssetSecrets('Service yearly. PIN 4491 wifi AlpineGuest call 801-555-0148 when needed.'), /4491|AlpineGuest|801-555-0148|wifi|pin/i);
  assert.equal(stripAssetSecrets('door code 4491 and +18015550199 later').includes('later'), true);
  assert.doesNotMatch(stripAssetSecrets('door code 4491 and +18015550199 later'), /4491|\+18015550199|door code/i);
  assert.match(stripAssetSecrets('Call (801) 555-0199 tomorrow'), /Call tomorrow/);
  assert.doesNotMatch(stripAssetSecrets('Call (801) 555-0199 tomorrow'), /801|555-0199/);
  assert.match(stripAssetSecrets('The password AlpineGuest stays off the note.'), /note/);
  assert.doesNotMatch(stripAssetSecrets('The password AlpineGuest stays off the note.'), /AlpineGuest|password/i);

  const saved = mustAdd(emptyLedger(), {
    house: 'river',
    category: 'hot_tub',
    label: 'Hot tub',
    brand: 'Owner Brand',
    model: 'X1',
    serial: 'SN-PLATE-1',
    notes: 'Service yearly. PIN 4491 wifi AlpineGuest call 801-555-0148 when needed.',
    warrantyEnds: '2027-06-01',
  });
  assert.equal(saved.asset.serial, 'SN-PLATE-1');
  assert.equal(saved.asset.brand, 'Owner Brand');
  assert.match(saved.asset.notes, /Service yearly/);
  assert.doesNotMatch(saved.asset.notes, /4491|AlpineGuest|801-555-0148|wifi|pin/i);

  const summary = maintenanceSummary(saved.ledger, { today: TODAY, house: 'river' });
  const csv = assetsToCsv(saved.ledger, { today: TODAY, house: 'river' });
  const json = assetsToJson(saved.ledger, { today: TODAY, house: 'river' });
  for (const body of [summary, csv, json]) {
    assert.match(body, /SN-PLATE-1/);
    assert.doesNotMatch(body, /4491|AlpineGuest|801-555-0148|wifi|\bpin\b/i);
  }
});

test('CSV and JSON export recorded plates and leave a blank price blank', () => {
  const tricky = mustAdd(emptyLedger(), {
    house: 'ranch',
    category: 'hot_tub',
    label: 'Hot tub under a pergola',
    brand: '=HYPERLINK',
    model: 'Plain',
    serial: 'SN-PLATE-1',
    notes: 'Rinse, cover, and close',
    purchasePrice: '',
    warrantyEnds: '2026-08-30',
  });
  assert.equal(tricky.asset.purchasePrice, null);
  const csv = assetsToCsv(tricky.ledger, { today: TODAY, house: 'ranch' });
  assert.match(csv, /house,house_label,category/);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /"Rinse, cover, and close"/);
  assert.match(csv, /expiring_90d/);
  assert.match(csv, /SN-PLATE-1,,,2026-08-30/);
  assert.equal(csv.includes('lindon'), false);

  const priced = mustAdd(emptyLedger(), {
    house: 'lindon',
    category: 'kitchen_appliance',
    label: 'Full kitchen',
    purchasePrice: '1400.50',
    warrantyEnds: '2027-06-01',
  });
  assert.equal(priced.asset.purchasePrice, 1400.5);
  const parsed = JSON.parse(assetsToJson(priced.ledger, { today: TODAY, house: 'lindon' })) as {
    version: number;
    asOf: string;
    assets: Array<{ purchasePrice: number | null; warrantyStatus: string; serial: string; brand: string }>;
  };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.asOf, TODAY);
  assert.equal(parsed.assets.length, 1);
  assert.equal(parsed.assets[0]?.purchasePrice, 1400.5);
  assert.equal(parsed.assets[0]?.warrantyStatus, 'active');
  assert.equal(parsed.assets[0]?.serial, '');
  assert.equal(parsed.assets[0]?.brand, '');
  assert.match(assetsToCsv(priced.ledger, { today: TODAY, house: 'lindon' }), /1400\.5/);
  assert.equal(PRICE.test(assetsToCsv(priced.ledger, { today: TODAY, house: 'lindon' })), false);
});

test('recording a warranty fills that slot and lands in the right bucket', () => {
  let ledger = emptyLedger();
  ledger = mustAdd(ledger, { house: 'river', category: 'barrel_sauna', label: 'Barrel sauna', warrantyEnds: '2027-06-01' }).ledger;
  ledger = mustAdd(ledger, { house: 'river', category: 'hot_tub', label: 'Hot tub', warrantyEnds: '2026-08-30' }).ledger;
  ledger = mustAdd(ledger, { house: 'river', category: 'hvac', label: 'Air conditioning', warrantyEnds: '2026-05-31' }).ledger;
  ledger = mustAdd(ledger, { house: 'river', category: 'water_heater', label: 'Water heater' }).ledger;

  const summary = warrantySummary(ledger, { today: TODAY, house: 'river' });
  assert.equal(summary.active, 1);
  assert.equal(summary.expiring_90d, 1);
  assert.equal(summary.expired, 1);
  assert.equal(summary.unrecorded, assetTemplates('river').length - 3);
  assert.equal(summary.asOf, TODAY);

  const register = buildRegister(ledger, { today: TODAY, house: 'river' });
  assert.equal(register.filter((entry) => entry.kind === 'open' && entry.template.category === 'ev_charger').length, 3);
  assert.equal(register.filter((entry) => entry.kind === 'open' && entry.template.category === 'barrel_sauna').length, 0);
  assert.equal(register.some((entry) => entry.kind === 'asset' && entry.asset.category === 'barrel_sauna' && entry.status === 'active'), true);
  assert.equal(register.some((entry) => entry.kind === 'asset' && entry.asset.category === 'hot_tub' && entry.status === 'expiring_90d'), true);
  assert.equal(register.some((entry) => entry.kind === 'asset' && entry.asset.category === 'hvac' && entry.status === 'expired'), true);
  assert.equal(register.some((entry) => entry.kind === 'asset' && entry.asset.category === 'water_heater' && entry.status === 'unrecorded'), true);

  const open = buildRegister(emptyLedger(), { today: TODAY });
  assert.equal(open.every((entry) => entry.kind === 'open'), true);
  assert.equal(open.filter((entry) => entry.kind === 'open' && entry.template.category === 'ev_charger').length, 3);
  assert.equal(open.some((entry) => entry.kind === 'open' && entry.template.house !== 'river' && (entry.template.category === 'barrel_sauna' || entry.template.category === 'ev_charger')), false);
  assert.equal(open.some((entry) => entry.kind === 'open' && entry.template.house === 'lindon' && (entry.template.category === 'hot_tub' || entry.template.category === 'fire_pit')), false);
});

test('an owner save persists the scrubbed plate under the storage key', () => {
  const store = memory();
  const saved = mustAdd(emptyLedger(), {
    house: 'lindon',
    category: 'smart_lock',
    label: 'Smart lock',
    serial: 'SN-LOCK-1',
    notes: 'Service yearly. PIN 4491 wifi AlpineGuest call 801-555-0148 when needed.',
  });
  saveLedger(store, saved.ledger);
  assert.equal(store.raw(), store.getItem('uml-asset-warranty-v1'));
  const raw = JSON.parse(store.raw() ?? '{}') as { version: number; assets: Array<{ notes: string; serial: string; house: string }> };
  assert.equal(raw.version, 1);
  assert.equal(raw.assets.length, 1);
  assert.equal(raw.assets[0]?.house, 'lindon');
  assert.equal(raw.assets[0]?.serial, 'SN-LOCK-1');
  assert.match(raw.assets[0]?.notes ?? '', /Service yearly/);
  assert.doesNotMatch(raw.assets[0]?.notes ?? '', /4491|AlpineGuest|wifi|801-555-0148|pin/i);

  const loaded = loadLedger(store);
  assert.equal(loaded.assets.length, 1);
  assert.equal(loaded.assets[0]?.serial, 'SN-LOCK-1');
  assert.equal(loaded.assets[0]?.house, 'lindon');
  assert.doesNotMatch(loaded.assets[0]?.notes ?? '', /4491|AlpineGuest/);
});

function projectHasLindon(ledger: AssetLedger, hideLindon: boolean): boolean {
  return warrantyAlerts(ledger, { hideLindon, today: TODAY }).some((alert) => alert.house === 'lindon')
    || assetsToCsv(ledger, { hideLindon, today: TODAY }).toLowerCase().includes('lindon');
}
