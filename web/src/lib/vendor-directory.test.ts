import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DIRECTORY_VERSION,
  HOUSE_LABEL,
  VENDOR_HOUSES,
  VENDOR_STORAGE_KEY,
  VENDOR_TRADES,
  coverageGaps,
  coverageMatrix,
  emptyDirectory,
  filterVendors,
  gapLabel,
  loadDirectory,
  projectDirectory,
  removeVendor,
  requiredTrades,
  saveDirectory,
  setVendorRank,
  stripDispatchSecrets,
  tradeFit,
  tradesForHouse,
  upsertVendor,
  vendorsToCsv,
  vendorsToJson,
  visibleHouses,
  workOrderBrief,
  type CoverageCell,
  type DirectoryWriteOptions,
  type KeyValueStore,
  type VendorDirectory,
  type VendorDraft,
  type VendorHouseId,
  type VendorTrade,
} from './vendor-directory.ts';

const AT = '2026-12-12T18:00:00.000Z';
const AT_LATER = '2026-12-12T19:00:00.000Z';
const PHONE = /\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b/;
const EMAIL = /@[a-z0-9.-]+\.[a-z]{2,}/i;
const RATE = /\$\s?\d/;

function memory(): KeyValueStore {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => {
      bag.set(key, value);
    },
  };
}

function mustAdd(directory: VendorDirectory, draft: VendorDraft, opts?: DirectoryWriteOptions) {
  const result = upsertVendor(directory, draft, { at: AT, ...opts });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function cell(cells: readonly CoverageCell[], house: VendorHouseId, trade: VendorTrade): CoverageCell {
  const found = cells.find((item) => item.house === house && item.trade === trade);
  if (!found) throw new Error(`${house} ${trade}`);
  return found;
}

function keys(directory: VendorDirectory, opts?: { hideLindon?: boolean }): string[] {
  return coverageGaps(directory, opts)
    .map((item) => `${item.house}:${item.trade}`)
    .sort();
}

test('the roster starts empty and the source ships no fabricated contacts', () => {
  assert.equal(VENDOR_STORAGE_KEY, 'uml-vendor-directory-v1');
  assert.equal(DIRECTORY_VERSION, 1);
  assert.equal(emptyDirectory().vendors.length, 0);
  assert.equal(emptyDirectory().version, 1);
  const blank = JSON.stringify(emptyDirectory());
  assert.equal(PHONE.test(blank), false);
  assert.equal(EMAIL.test(blank), false);
  assert.equal(RATE.test(blank), false);
  assert.equal(PHONE.test(vendorsToJson(emptyDirectory())), false);
  assert.equal(PHONE.test(vendorsToCsv(emptyDirectory())), false);

  const src = readFileSync(new URL('./vendor-directory.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/VendorDispatchDesk.tsx', import.meta.url), 'utf8');
  assert.equal(PHONE.test(src), false);
  assert.equal(PHONE.test(ui), false);
  assert.equal(EMAIL.test(src), false);
  assert.equal(EMAIL.test(ui), false);
  assert.equal(RATE.test(src), false);
  assert.equal(RATE.test(ui), false);
  assert.match(ui, /data-bot="vendor-dispatch-desk"/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(src, /uml-vendor-directory-v1/);
  assert.equal(src.includes('Door code 4491'), false);
  assert.equal(ui.includes('Door code 4491'), false);
});

test('trade coverage follows the published house and refuses sauna, septic, and EV where they are not published', () => {
  assert.deepEqual([...requiredTrades('river')].sort(), ['electrical_ev', 'plumbing_septic', 'snow_plow', 'spa_sauna']);
  assert.deepEqual([...requiredTrades('ranch')].sort(), ['snow_plow', 'spa_sauna']);
  assert.deepEqual([...requiredTrades('lindon')].sort(), ['housekeeping', 'hvac', 'landscaping']);

  assert.equal(tradesForHouse('river').includes('electrical_ev'), true);
  assert.equal(tradesForHouse('river').includes('plumbing_septic'), true);
  assert.equal(tradesForHouse('river').includes('spa_sauna'), true);
  assert.equal(tradesForHouse('ranch').includes('spa_sauna'), true);
  assert.equal(tradesForHouse('ranch').includes('electrical_ev'), false);
  assert.equal(tradesForHouse('ranch').includes('plumbing_septic'), false);
  assert.equal(tradesForHouse('lindon').includes('landscaping'), true);
  assert.equal(tradesForHouse('lindon').includes('hvac'), true);
  assert.equal(tradesForHouse('lindon').includes('housekeeping'), true);
  assert.equal(tradesForHouse('lindon').includes('spa_sauna'), false);
  assert.equal(tradesForHouse('lindon').includes('electrical_ev'), false);
  assert.equal(tradesForHouse('lindon').includes('plumbing_septic'), false);

  const riverSpa = tradeFit('river', 'spa_sauna');
  assert.equal(riverSpa.required, true);
  assert.match(riverSpa.focus, /barrel sauna/i);
  assert.match(riverSpa.focus, /hot tub/i);
  assert.match(tradeFit('river', 'plumbing_septic').focus, /septic/i);
  assert.match(tradeFit('river', 'electrical_ev').focus, /Three EV chargers/);

  const ranchSpa = tradeFit('ranch', 'spa_sauna');
  assert.equal(ranchSpa.allowed, true);
  assert.equal(ranchSpa.required, true);
  assert.match(ranchSpa.focus, /hot tub/i);
  assert.match(ranchSpa.grounds, /pergola/i);
  assert.doesNotMatch(`${ranchSpa.focus} ${ranchSpa.grounds}`, /sauna/i);
  assert.equal(tradeFit('ranch', 'electrical_ev').allowed, false);
  assert.equal(tradeFit('ranch', 'electrical_ev').focus, '');
  assert.equal(tradeFit('ranch', 'electrical_ev').refusal, 'ev_not_published');
  assert.equal(tradeFit('ranch', 'plumbing_septic').refusal, 'septic_not_published');
  assert.equal(tradeFit('lindon', 'spa_sauna').refusal, 'sauna_not_published');
  assert.equal(tradeFit('lindon', 'electrical_ev').refusal, 'ev_not_published');
  assert.equal(tradeFit('lindon', 'landscaping').focus, 'Fenced yard');

  const refused = [
    { house: 'ranch', trade: 'electrical_ev', name: 'Charge Co', reason: 'ev_not_published' },
    { house: 'lindon', trade: 'electrical_ev', name: 'Charge Co', reason: 'ev_not_published' },
    { house: 'lindon', trade: 'spa_sauna', name: 'Heat Co', reason: 'sauna_not_published' },
    { house: 'ranch', trade: 'plumbing_septic', name: 'Tank Co', reason: 'septic_not_published' },
    { house: 'lindon', trade: 'plumbing_septic', name: 'Tank Co', reason: 'septic_not_published' },
  ] as const;
  for (const draft of refused) {
    const result = upsertVendor(emptyDirectory(), { ...draft, rank: 'primary', phone: '801-420-1888' }, { at: AT });
    assert.equal(result.ok, false);
    if (result.ok) continue;
    assert.equal(result.reason, draft.reason);
    assert.equal(result.directory.vendors.length, 0);
    assert.equal(JSON.stringify(result).includes('801-420-1888'), false);
  }

  const ranchTub = mustAdd(emptyDirectory(), {
    house: 'ranch',
    trade: 'spa_sauna',
    name: 'Pergola Hot Tub',
    rank: 'primary',
    notes: 'Skim the hot tub. Service the barrel sauna too.',
    rateNote: '85 per visit',
  });
  assert.equal(ranchTub.vendor.house, 'ranch');
  assert.equal(ranchTub.vendor.trade, 'spa_sauna');
  assert.match(ranchTub.vendor.notes, /hot tub/i);
  assert.doesNotMatch(ranchTub.vendor.notes, /sauna/i);
  assert.equal(ranchTub.vendor.rateNote, '85 per visit');
  assert.doesNotMatch(`${ranchTub.vendor.name} ${tradeFit('ranch', 'spa_sauna').focus}`, /sauna/i);

  const riverNotes = mustAdd(emptyDirectory(), {
    house: 'river',
    trade: 'spa_sauna',
    name: 'Canyon Spa',
    rank: 'primary',
    notes: 'Brush the barrel sauna. Door code 4491.',
  });
  assert.match(riverNotes.vendor.notes, /barrel sauna/i);
  assert.doesNotMatch(riverNotes.vendor.notes, /4491|door code/i);
});

test('an empty roster flags River sauna, septic, and EV, Ranch hot tub and snow, and Lindon yard, air, and housekeeping', () => {
  const cells = coverageMatrix(emptyDirectory());
  assert.equal(cells.length, VENDOR_HOUSES.length * VENDOR_TRADES.length);
  assert.deepEqual(keys(emptyDirectory()), [
    'lindon:housekeeping',
    'lindon:hvac',
    'lindon:landscaping',
    'ranch:snow_plow',
    'ranch:spa_sauna',
    'river:electrical_ev',
    'river:plumbing_septic',
    'river:snow_plow',
    'river:spa_sauna',
  ]);

  const ranchSpa = cell(cells, 'ranch', 'spa_sauna');
  assert.equal(ranchSpa.status, 'gap');
  assert.match(gapLabel(ranchSpa), /Ranch House needs Hot tub under the pergola/);
  assert.doesNotMatch(gapLabel(ranchSpa), /sauna/i);
  assert.equal(cell(cells, 'ranch', 'snow_plow').status, 'gap');
  assert.equal(cell(cells, 'ranch', 'housekeeping').status, 'optional');
  assert.equal(cell(cells, 'ranch', 'electrical_ev').status, 'not_applicable');
  assert.equal(cell(cells, 'ranch', 'electrical_ev').required, false);
  assert.equal(cell(cells, 'ranch', 'plumbing_septic').status, 'not_applicable');
  assert.doesNotMatch(gapLabel(cell(cells, 'ranch', 'electrical_ev')), /needs/i);
  assert.equal(cell(cells, 'ranch', 'electrical_ev').focus, '');

  const lindonSpa = cell(cells, 'lindon', 'spa_sauna');
  const lindonEv = cell(cells, 'lindon', 'electrical_ev');
  assert.equal(lindonSpa.status, 'not_applicable');
  assert.equal(lindonEv.status, 'not_applicable');
  assert.equal(lindonSpa.focus, '');
  assert.equal(lindonEv.focus, '');
  assert.equal(cell(cells, 'lindon', 'landscaping').status, 'gap');
  assert.equal(cell(cells, 'lindon', 'hvac').focus, 'Air conditioning');
  assert.equal(cell(cells, 'lindon', 'housekeeping').status, 'gap');
  assert.equal(cell(cells, 'lindon', 'snow_plow').status, 'optional');
  for (const item of coverageGaps(emptyDirectory()).filter((item) => item.house === 'lindon')) {
    assert.doesNotMatch(`${item.focus} ${item.grounds} ${gapLabel(item)}`, /sauna|charger/i);
  }

  const riverEv = cell(cells, 'river', 'electrical_ev');
  assert.equal(riverEv.status, 'gap');
  assert.match(riverEv.focus, /Three EV chargers/);
  assert.match(cell(cells, 'river', 'spa_sauna').focus, /sauna/i);
  assert.match(cell(cells, 'river', 'plumbing_septic').grounds, /septic/i);
  assert.equal(cell(cells, 'river', 'housekeeping').status, 'optional');

  const covered = mustAdd(emptyDirectory(), {
    house: 'river',
    trade: 'electrical_ev',
    name: 'Canyon Charge',
    rank: 'primary',
    phone: '801-420-1888',
  });
  const next = coverageMatrix(covered.directory);
  assert.equal(cell(next, 'river', 'electrical_ev').status, 'covered');
  assert.equal(cell(next, 'river', 'electrical_ev').primaryName, 'Canyon Charge');
  assert.equal(keys(covered.directory).includes('river:electrical_ev'), false);
  assert.equal(keys(covered.directory).includes('river:spa_sauna'), true);
  assert.equal(cell(next, 'ranch', 'electrical_ev').status, 'not_applicable');
});

test('primary outranks backup and a new primary demotes only the same house and trade', () => {
  let directory = emptyDirectory();
  directory = mustAdd(directory, { house: 'river', trade: 'snow_plow', name: 'Alpine Plow', rank: 'primary', phone: '801-420-1001' }).directory;
  directory = mustAdd(directory, { house: 'ranch', trade: 'snow_plow', name: 'Ranch Plow', rank: 'primary', phone: '801-420-1002' }).directory;
  directory = mustAdd(directory, { house: 'river', trade: 'snow_plow', name: 'Cedar Plow', rank: 'primary', phone: '801-420-1003' }).directory;
  directory = mustAdd(directory, { house: 'river', trade: 'snow_plow', name: 'Birch Plow', rank: 'backup', phone: '801-420-1004' }).directory;

  const river = filterVendors(directory, { house: 'river', trade: 'snow_plow' });
  assert.deepEqual(
    river.map((row) => `${row.name}:${row.rank}`),
    ['Cedar Plow:primary', 'Alpine Plow:backup', 'Birch Plow:backup'],
  );
  assert.equal(filterVendors(directory, { house: 'ranch', trade: 'snow_plow' })[0]?.rank, 'primary');
  assert.equal(filterVendors(directory, { house: 'ranch', trade: 'snow_plow' })[0]?.name, 'Ranch Plow');

  const onlyBackup = mustAdd(emptyDirectory(), { house: 'river', trade: 'snow_plow', name: 'Second Plow', rank: 'backup' });
  assert.equal(cell(coverageMatrix(onlyBackup.directory), 'river', 'snow_plow').status, 'backup_only');
  assert.match(gapLabel(cell(coverageMatrix(onlyBackup.directory), 'river', 'snow_plow')), /no primary/);

  const omitted = upsertVendor(emptyDirectory(), { house: 'river', trade: 'handyman', name: 'Fix It' }, { at: AT });
  assert.equal(omitted.ok, true);
  if (!omitted.ok) return;
  assert.equal(omitted.vendor.rank, 'backup');

  const demoted = setVendorRank(directory, river[0]!.id, 'backup', { at: AT_LATER });
  assert.equal(filterVendors(demoted, { house: 'river', trade: 'snow_plow' }).some((row) => row.rank === 'primary'), false);
  const restored = setVendorRank(demoted, river[0]!.id, 'primary', { at: AT_LATER });
  assert.equal(filterVendors(restored, { house: 'river', trade: 'snow_plow', rank: 'primary' }).length, 1);
});

test('blank names, bad phones, and bad emails are refused without saving a row', () => {
  const phone = upsertVendor(emptyDirectory(), { house: 'river', trade: 'handyman', name: 'Fix It', phone: 'call me' }, { at: AT });
  assert.equal(phone.ok, false);
  if (!phone.ok) assert.equal(phone.reason, 'phone');
  assert.equal(phone.directory.vendors.length, 0);

  const email = upsertVendor(emptyDirectory(), { house: 'river', trade: 'handyman', name: 'Fix It', email: 'not-an-email' }, { at: AT });
  assert.equal(email.ok, false);
  if (!email.ok) assert.equal(email.reason, 'email');

  const name = upsertVendor(emptyDirectory(), { house: 'river', trade: 'handyman', name: ' ' }, { at: AT });
  assert.equal(name.ok, false);
  if (!name.ok) assert.equal(name.reason, 'name');

  const trade = upsertVendor(emptyDirectory(), { house: 'river', trade: 'roofing', name: 'Fix It' }, { at: AT });
  assert.equal(trade.ok, false);
  if (!trade.ok) assert.equal(trade.reason, 'trade');

  const house = upsertVendor(emptyDirectory(), { house: 'park-city', trade: 'handyman', name: 'Fix It' }, { at: AT });
  assert.equal(house.ok, false);
  if (!house.ok) assert.equal(house.reason, 'house');

  const hidden = upsertVendor(
    emptyDirectory(),
    { house: 'lindon', trade: 'landscaping', name: 'Valley Yard', phone: '801-420-9090' },
    { hideLindon: true, at: AT },
  );
  assert.deepEqual(hidden, { ok: false, reason: 'hidden', directory: emptyDirectory() });
});

test('hideLindon removes Lindon vendors, Lindon gaps, and Lindon export rows', () => {
  let directory = emptyDirectory();
  directory = mustAdd(directory, {
    id: 'lindon-landscaping-valley',
    house: 'lindon',
    trade: 'landscaping',
    name: 'Valley Yard',
    rank: 'primary',
    phone: '801-420-9090',
    email: 'yard@owners-only.test',
    notes: 'LINDON-PRIVATE-NOTE',
  }).directory;
  directory = mustAdd(directory, {
    house: 'river',
    trade: 'snow_plow',
    name: 'Canyon Plow',
    rank: 'primary',
    phone: '801-420-1888',
  }).directory;

  const partner = projectDirectory(directory, { hideLindon: true });
  assert.equal(partner.vendors.some((row) => row.house === 'lindon'), false);
  assert.equal(JSON.stringify(partner).toLowerCase().includes('lindon'), false);
  assert.equal(JSON.stringify(partner).includes('LINDON-PRIVATE-NOTE'), false);
  assert.equal(partner.vendors.some((row) => row.name === 'Canyon Plow'), true);
  assert.deepEqual(visibleHouses(true), ['river', 'ranch']);
  assert.equal(visibleHouses(false).includes('lindon'), true);

  assert.equal(keys(directory, { hideLindon: true }).some((key) => key.startsWith('lindon:')), false);
  assert.equal(keys(directory, { hideLindon: true }).includes('ranch:spa_sauna'), true);
  assert.equal(coverageMatrix(directory, { hideLindon: true }).length, 18);
  assert.equal(coverageMatrix(directory, { hideLindon: true }).some((item) => item.house === 'lindon'), false);

  const csv = vendorsToCsv(directory, { hideLindon: true });
  const json = vendorsToJson(directory, { hideLindon: true });
  assert.equal(csv.toLowerCase().includes('lindon'), false);
  assert.equal(json.toLowerCase().includes('lindon'), false);
  assert.equal(csv.includes('LINDON-PRIVATE-NOTE'), false);
  assert.equal(json.includes('Valley Yard'), false);
  assert.match(csv, /Canyon Plow/);
  assert.match(json, /Canyon Plow/);
  const parsed = JSON.parse(json) as { version: number; vendors: unknown[]; gaps: Array<{ house: string }> };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.gaps.some((gap) => gap.house === 'lindon'), false);

  const ownerJson = vendorsToJson(directory);
  assert.match(ownerJson, /LINDON-PRIVATE-NOTE/);
  assert.match(ownerJson, /Valley Yard/);

  const hiddenBrief = workOrderBrief(directory, { vendorId: 'lindon-landscaping-valley', task: 'Door code 4491' }, { hideLindon: true });
  assert.deepEqual(hiddenBrief, { ok: false, reason: 'hidden' });
  assert.equal(JSON.stringify(hiddenBrief).toLowerCase().includes('lindon'), false);
  assert.equal(JSON.stringify(hiddenBrief).includes('4491'), false);
});

test('a partner save keeps Lindon rows untouched and an owner save can still edit them', () => {
  const store = memory();
  const seeded = mustAdd(emptyDirectory(), {
    id: 'lindon-hvac-valley',
    house: 'lindon',
    trade: 'hvac',
    name: 'Valley Air',
    rank: 'primary',
    phone: '801-420-9090',
    email: 'air@owners-only.test',
    notes: 'LINDON-PRIVATE-NOTE',
    rateNote: 'spring tune',
  });
  saveDirectory(store, seeded.directory);
  const before = loadDirectory(store).vendors.find((row) => row.id === 'lindon-hvac-valley');
  assert.ok(before);

  const partnerView = loadDirectory(store, { hideLindon: true });
  assert.equal(partnerView.vendors.length, 0);
  assert.equal(JSON.stringify(partnerView).toLowerCase().includes('lindon'), false);
  const ranch = mustAdd(partnerView, { house: 'ranch', trade: 'spa_sauna', name: 'Pergola Hot Tub', rank: 'primary' }, { hideLindon: true });
  saveDirectory(store, ranch.directory, { hideLindon: true });

  const attacked = {
    version: 1 as const,
    vendors: [
      ...ranch.directory.vendors,
      { ...before, name: 'Replaced', phone: '801-420-0000', notes: 'overwritten' },
    ],
  };
  saveDirectory(store, attacked, { hideLindon: true });
  const kept = loadDirectory(store).vendors.find((row) => row.id === 'lindon-hvac-valley');
  assert.deepEqual(kept, before);
  assert.equal(loadDirectory(store).vendors.some((row) => row.name === 'Pergola Hot Tub'), true);
  assert.equal(store.getItem(VENDOR_STORAGE_KEY)?.includes('LINDON-PRIVATE-NOTE'), true);
  assert.equal(vendorsToJson(loadDirectory(store), { hideLindon: true }).includes('LINDON-PRIVATE-NOTE'), false);

  const partnerAgain = loadDirectory(store, { hideLindon: true });
  const removed = removeVendor(partnerAgain, ranch.vendor.id, { hideLindon: true });
  saveDirectory(store, removed, { hideLindon: true });
  const afterRemove = loadDirectory(store);
  assert.equal(afterRemove.vendors.some((row) => row.id === 'lindon-hvac-valley'), true);
  assert.equal(afterRemove.vendors.some((row) => row.name === 'Pergola Hot Tub'), false);
  assert.equal(JSON.stringify(loadDirectory(store, { hideLindon: true })).includes('LINDON-PRIVATE-NOTE'), false);

  const edited = mustAdd(afterRemove, {
    id: 'lindon-hvac-valley',
    house: 'lindon',
    trade: 'hvac',
    name: 'Valley Air',
    rank: 'primary',
    phone: '801-420-9091',
    email: 'air@owners-only.test',
    notes: 'LINDON-PRIVATE-NOTE',
  });
  saveDirectory(store, edited.directory);
  assert.equal(loadDirectory(store).vendors.find((row) => row.id === 'lindon-hvac-valley')?.phone, '801-420-9091');
});

test('dispatch text drops entry codes and network passwords and keeps an ordinary phone', () => {
  const raw = 'Clear the driveway before 2026. Door code 4491. Wi-Fi password alpine-trail. Gate code 9988. Entry code 1102. pin 5521.';
  const cleaned = stripDispatchSecrets(raw);
  assert.match(cleaned, /Clear the driveway before 2026/);
  assert.doesNotMatch(cleaned, /4491|9988|1102|5521|alpine-trail|door code|gate code|entry code|wi-?fi|wifi|password|\bpin\b/i);
  assert.equal(stripDispatchSecrets(cleaned), cleaned);
  assert.equal(stripDispatchSecrets('Call 801-420-1888 before 2026'), 'Call 801-420-1888 before 2026');
  assert.equal(stripDispatchSecrets('Wifi password is alpine123. Salt the steps.'), 'Salt the steps.');
  const missing = workOrderBrief(emptyDirectory(), { vendorId: 'missing' });
  assert.deepEqual(missing, { ok: false, reason: 'missing' });
});

test('a work order names the vendor phone and leaves secrets off the handoff', () => {
  const added = mustAdd(emptyDirectory(), {
    house: 'river',
    trade: 'snow_plow',
    name: 'Canyon Plow',
    rank: 'primary',
    phone: '801-420-1888',
    email: 'plow@canyon-crew.test',
    notes: 'Call before arriving.',
    rateNote: '85 per visit',
  });
  const brief = workOrderBrief(added.directory, {
    vendorId: added.vendor.id,
    when: 'Tuesday after checkout',
    task: 'Clear the driveway before 2026. Door code: 4491. Wi-Fi password alpine-trail.',
  });
  assert.equal(brief.ok, true);
  if (!brief.ok) return;
  assert.match(brief.text, /River House/);
  assert.match(brief.text, /Canyon Plow/);
  assert.match(brief.text, /801-420-1888/);
  assert.match(brief.text, /plow@canyon-crew\.test/);
  assert.match(brief.text, /2026/);
  assert.match(brief.text, /Primary/);
  assert.match(brief.text, /Scope:/);
  assert.match(brief.text, /plows/i);
  assert.match(brief.text, /85 per visit/);
  assert.doesNotMatch(brief.text, /4491|alpine-trail|door code|wi-?fi|wifi|password/i);

  const spa = mustAdd(emptyDirectory(), { house: 'river', trade: 'spa_sauna', name: 'Canyon Spa', rank: 'primary' });
  const spaBrief = workOrderBrief(spa.directory, { vendorId: spa.vendor.id, task: 'Heat the barrel sauna.' });
  assert.equal(spaBrief.ok, true);
  if (!spaBrief.ok) return;
  assert.match(spaBrief.text, /barrel sauna/i);
  assert.match(spaBrief.text, /Three EV chargers|barrel sauna|Hot tub and barrel sauna/);
});

test('Ranch and Lindon handoffs stay on the hot tub and the yard', () => {
  const ranch = mustAdd(emptyDirectory(), {
    house: 'ranch',
    trade: 'spa_sauna',
    name: 'Pergola Hot Tub',
    rank: 'primary',
    phone: '801-420-3300',
  });
  const brief = workOrderBrief(ranch.directory, {
    vendorId: ranch.vendor.id,
    task: 'Skim the hot tub and service the barrel sauna. Check the EV charger.',
  });
  assert.equal(brief.ok, true);
  if (!brief.ok) return;
  assert.match(brief.text, /hot tub/i);
  assert.match(brief.text, /pergola/i);
  assert.match(brief.text, /Ranch House/);
  assert.doesNotMatch(brief.text, /sauna|\bEV\b|charger/i);
  assert.equal(brief.house, 'ranch');

  const lindon = mustAdd(emptyDirectory(), {
    house: 'lindon',
    trade: 'landscaping',
    name: 'Valley Yard',
    rank: 'primary',
  });
  const yard = workOrderBrief(lindon.directory, {
    vendorId: lindon.vendor.id,
    task: 'Mow the fenced yard, then the sauna and the EV charger.',
  });
  assert.equal(yard.ok, true);
  if (!yard.ok) return;
  assert.match(yard.text, /yard/i);
  assert.match(yard.text, /Fenced yard/);
  assert.doesNotMatch(yard.text, /sauna|\bEV\b|charger/i);
  assert.equal(HOUSE_LABEL.ranch, 'Ranch House');
  assert.equal(JSON.stringify(yard).toLowerCase().includes('sauna'), false);
});

test('filters, removal, and CSV export keep ranking and escape formula cells', () => {
  let directory = emptyDirectory();
  directory = mustAdd(directory, { house: 'river', trade: 'snow_plow', name: 'Cedar Plow', rank: 'primary', phone: '801-420-1888' }).directory;
  directory = mustAdd(directory, { house: 'ranch', trade: 'spa_sauna', name: 'Pergola Hot Tub', rank: 'primary', phone: '801-420-3300' }).directory;
  directory = mustAdd(directory, { house: 'river', trade: 'handyman', name: '=cmd', rank: 'backup' }).directory;
  directory = mustAdd(directory, { house: 'river', trade: 'handyman', name: 'Snow, Ice & Co', rank: 'backup' }).directory;

  assert.deepEqual(
    filterVendors(directory, { house: 'ranch' }).map((row) => row.name),
    ['Pergola Hot Tub'],
  );
  assert.equal(filterVendors(directory, { text: '420-1888' }).length, 1);
  assert.equal(filterVendors(directory, { text: '420-1888' })[0]?.name, 'Cedar Plow');
  assert.equal(filterVendors(directory, { house: 'lindon', hideLindon: true }).length, 0);

  const removed = removeVendor(directory, filterVendors(directory, { text: 'Cedar Plow' })[0]!.id);
  assert.equal(cell(coverageMatrix(removed), 'river', 'snow_plow').status, 'gap');

  const csv = vendorsToCsv(directory);
  assert.match(csv.split('\n')[0] ?? '', /^house,house_label,trade,trade_label,rank,name,phone,email,rate_note,notes,focus,grounds,updated_at$/);
  assert.match(csv, /'=cmd/);
  assert.match(csv, /"Snow, Ice & Co"/);
  const parsed = JSON.parse(vendorsToJson(directory)) as { vendors: Array<{ name: string }>; gaps: unknown[] };
  assert.equal(parsed.vendors.some((row) => row.name === 'Pergola Hot Tub'), true);
  assert.equal(Array.isArray(parsed.gaps), true);
});

test('poisoned storage drops closed trades, bad JSON, and entry secrets', () => {
  const store = memory();
  store.setItem(VENDOR_STORAGE_KEY, '{');
  assert.deepEqual(loadDirectory(store), emptyDirectory());

  store.setItem(VENDOR_STORAGE_KEY, JSON.stringify({ version: 2, vendors: [{ id: 'x', house: 'river', trade: 'handyman', name: 'Nope', rank: 'primary' }] }));
  assert.equal(loadDirectory(store).vendors.length, 0);

  store.setItem(
    VENDOR_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      vendors: [
        {
          id: 'bad-ev',
          house: 'ranch',
          trade: 'electrical_ev',
          name: 'Charge Co',
          rank: 'primary',
          phone: '801-420-1888',
          email: '',
          rateNote: '',
          notes: '',
          updatedAt: AT,
        },
        {
          id: 'river-snow_plow-canyon',
          house: 'river',
          trade: 'snow_plow',
          name: 'First Plow',
          rank: 'primary',
          phone: '801-420-1888',
          email: '',
          rateNote: '',
          notes: 'Meet the driver.',
          updatedAt: AT,
        },
        {
          id: 'river-snow_plow-canyon',
          house: 'river',
          trade: 'snow_plow',
          name: 'Canyon Plow',
          rank: 'primary',
          phone: '801-420-1888',
          email: '',
          rateNote: '',
          notes: 'Meet the driver. Door code 4491. Wi-Fi password alpine-trail.',
          updatedAt: AT,
        },
      ],
    }),
  );
  const loaded = loadDirectory(store);
  assert.equal(loaded.vendors.length, 1);
  assert.equal(loaded.vendors[0]?.name, 'Canyon Plow');
  assert.doesNotMatch(loaded.vendors[0]?.notes ?? '', /4491|alpine-trail|door code|wi-?fi|wifi|password/i);
  assert.match(loaded.vendors[0]?.notes ?? '', /Meet the driver/);
  assert.equal(loaded.vendors.some((row) => row.house === 'ranch'), false);
});
