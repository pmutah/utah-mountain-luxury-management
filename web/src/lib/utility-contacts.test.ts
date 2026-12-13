import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtilityContactsDesk } from '../components/UtilityContactsDesk.tsx';
import {
  UTILITY_SECURITY_BANNER,
  UTILITY_STARTER_SLOTS,
  UTILITY_STORAGE_KEY,
  addCustomUtilitySlot,
  deleteCustomUtilitySlot,
  escapeUtilityCsvCell,
  evaluateUtilitySlot,
  exportUtilityCsv,
  exportUtilityJson,
  formatUtilityDispatchText,
  listUtilitySlots,
  loadUtilityDirectory,
  resetVisibleUtilities,
  saveUtilityDirectory,
  scrubUtilityField,
  starterUtilityDirectory,
  summarizeUtilities,
  updateUtilitySlot,
  utilityHouseBoundary,
  utilityKindsForHouse,
  verifyUtilitySlot,
  type UtilityDirectory,
  type UtilityHouseId,
  type UtilityStore,
  type UtilityWriteResult,
} from './utility-contacts.ts';

const DAY = '2026-12-12';
const PHONE = /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/;
const PARTNER_LEDGER = /partner spend|partner contribution|construction partner/i;

function memory(initial?: string): UtilityStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(UTILITY_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(UTILITY_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: UtilityWriteResult): UtilityDirectory {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected the utility directory to save');
  return result.directory;
}

function mustSlot(result: UtilityWriteResult): { directory: UtilityDirectory; id: string } {
  assert.equal(result.ok, true);
  if (!result.ok || !result.slot) throw new Error('expected a utility slot');
  return { directory: result.directory, id: result.slot.id };
}

function prose(house: UtilityHouseId): string {
  const labels = UTILITY_STARTER_SLOTS.filter((slot) => slot.house === house).map((slot) => slot.label);
  return [utilityHouseBoundary(house), ...labels].join('\n');
}

function kinds(house: UtilityHouseId): string[] {
  return UTILITY_STARTER_SLOTS.filter((slot) => slot.house === house).map((slot) => slot.kind);
}

test('starter slots are unrecorded and carry no fabricated provider facts', () => {
  assert.equal(UTILITY_STARTER_SLOTS.length, 23);
  assert.equal(starterUtilityDirectory().slots.length, 23);
  const blob = UTILITY_STARTER_SLOTS.flatMap((slot) => [
    slot.label,
    slot.providerName,
    slot.portalRef,
    slot.bitwardenItemLabel,
    slot.notes,
    slot.lastVerifiedIso ?? '',
  ]).join('\n');
  assert.doesNotMatch(blob, PHONE);
  assert.doesNotMatch(blob, /\$\s?\d/);
  assert.doesNotMatch(blob, /\b(?:801|385|435)-\d/);
  assert.doesNotMatch(blob, /\b\d{8,}\b/);
  assert.doesNotMatch(blob, PARTNER_LEDGER);
  assert.doesNotMatch(blob, /password|account number|pin\b/i);
  for (const slot of UTILITY_STARTER_SLOTS) {
    assert.equal(slot.providerName, '');
    assert.equal(slot.portalRef, '');
    assert.equal(slot.bitwardenItemLabel, '');
    assert.equal(slot.notes, '');
    assert.equal(slot.lastVerifiedIso, null);
    assert.equal(slot.starterId, slot.id);
    assert.equal(evaluateUtilitySlot(slot, DAY), 'unrecorded');
  }
  const loaded = loadUtilityDirectory(memory());
  assert.equal(loaded.slots.length, 23);
  assert.equal(loaded.slots.every((slot) => slot.providerName === '' && slot.lastVerifiedIso === null), true);
});

test('house-true slots keep septic on the river and spa off the Lindon house', () => {
  assert.deepEqual(kinds('river'), [
    'electric',
    'gas',
    'water',
    'septic',
    'internet',
    'trash',
    'snow_grounds',
    'spa_service',
  ]);
  assert.deepEqual(utilityKindsForHouse('river'), kinds('river'));
  assert.deepEqual(kinds('ranch'), [
    'electric',
    'gas',
    'water',
    'sewer',
    'internet',
    'trash',
    'snow_grounds',
    'spa_service',
  ]);
  assert.deepEqual(kinds('lindon'), ['electric', 'gas', 'water', 'sewer', 'internet', 'trash', 'snow_grounds']);
  assert.equal(UTILITY_STARTER_SLOTS.some((slot) => slot.house !== 'river' && slot.kind === 'septic'), false);
  assert.equal(UTILITY_STARTER_SLOTS.some((slot) => slot.house === 'lindon' && slot.kind === 'spa_service'), false);
  assert.equal(UTILITY_STARTER_SLOTS.some((slot) => slot.house === 'river' && slot.kind === 'sewer'), false);

  const river = prose('river');
  assert.match(river, /gas and propane/i);
  assert.match(river, /canyon water/i);
  assert.match(river, /septic pumping and service/i);
  assert.match(river, /internet and fiber/i);
  assert.match(river, /wildlife-safe trash haul/i);
  assert.match(river, /canyon snow plow/i);
  assert.match(river, /hot tub and barrel sauna service/i);
  assert.doesNotMatch(river, /fenced yard|municipal sewer|pool table|arcade/i);

  const ranch = prose('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /municipal water and sewer/i);
  assert.match(ranch, /curbside trash and recycling/i);
  assert.match(ranch, /driveway snow and lawn and irrigation/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.doesNotMatch(ranch, /barrel sauna|septic|EV charger|electric vehicle charger|riverfront|river frontage/i);
  assert.doesNotMatch(utilityHouseBoundary('ranch', { hideLindon: true }), /lindon/i);

  const lindon = prose('lindon');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /municipal water and sewer/i);
  assert.match(lindon, /curbside trash and recycling/i);
  assert.match(lindon, /lawn and snow service/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|EV charger|game room|pool table|arcade/i);
  assert.doesNotMatch([river, ranch, lindon].join('\n'), PARTNER_LEDGER);

  const directory = starterUtilityDirectory();
  const septicRanch = addCustomUtilitySlot(directory, { house: 'ranch', kind: 'septic', label: 'Septic pumping' });
  assert.equal(septicRanch.ok, false);
  if (!septicRanch.ok) assert.equal(septicRanch.reason, 'kind');

  const sewerRiver = addCustomUtilitySlot(directory, { house: 'river', kind: 'sewer', label: 'City sewer lateral' });
  assert.equal(sewerRiver.ok, false);
  if (!sewerRiver.ok) assert.equal(sewerRiver.reason, 'kind');

  const spaLindon = addCustomUtilitySlot(directory, { house: 'lindon', kind: 'spa_service', label: 'Spa visit' });
  assert.equal(spaLindon.ok, false);
  if (!spaLindon.ok) assert.equal(spaLindon.reason, 'kind');

  const tub = addCustomUtilitySlot(directory, { house: 'lindon', kind: 'electric', label: 'Hot tub disconnect' });
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');

  const sauna = addCustomUtilitySlot(directory, { house: 'ranch', kind: 'electric', label: 'Barrel sauna breaker' });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');

  const arcade = addCustomUtilitySlot(directory, { house: 'river', kind: 'electric', label: 'Arcade cabinet circuit' });
  assert.equal(arcade.ok, false);
  if (!arcade.ok) assert.equal(arcade.reason, 'amenity');

  const ev = addCustomUtilitySlot(directory, { house: 'ranch', kind: 'electric', label: 'EV charger subpanel' });
  assert.equal(ev.ok, false);
  if (!ev.ok) assert.equal(ev.reason, 'amenity');

  const game = addCustomUtilitySlot(directory, { house: 'lindon', kind: 'internet', label: 'Game room access point' });
  assert.equal(game.ok, false);
  if (!game.ok) assert.equal(game.reason, 'amenity');

  const spend = addCustomUtilitySlot(directory, {
    house: 'river',
    kind: 'electric',
    label: 'Construction partner spend',
  });
  assert.equal(spend.ok, false);
  if (!spend.ok) assert.equal(spend.reason, 'amenity');

  assert.equal(
    addCustomUtilitySlot(directory, { house: 'river', kind: 'spa_service', label: 'Extra hot tub visit' }).ok,
    true,
  );
  assert.equal(
    addCustomUtilitySlot(directory, { house: 'ranch', kind: 'spa_service', label: 'Pergola tub visit' }).ok,
    true,
  );
  assert.equal(
    addCustomUtilitySlot(directory, { house: 'river', kind: 'septic', label: 'Extra septic pump-out' }).ok,
    true,
  );
});

test('verification status uses UTC calendar days', () => {
  assert.equal(evaluateUtilitySlot({ providerName: '', lastVerifiedIso: null }, DAY), 'unrecorded');
  assert.equal(evaluateUtilitySlot({ providerName: '   ', lastVerifiedIso: DAY }, DAY), 'unrecorded');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: null }, DAY), 'stale');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: '2026-02-31' }, DAY), 'stale');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: '2026-12-13' }, DAY), 'stale');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: '2026-06-14' }, DAY), 'stale');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: '2026-06-15' }, DAY), 'verified');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: DAY }, DAY), 'verified');
  assert.equal(evaluateUtilitySlot({ providerName: 'Canyon Electric Co', lastVerifiedIso: null }, 'not-a-day'), 'stale');

  const recorded = must(
    updateUtilitySlot(starterUtilityDirectory(), 'river-electric', { providerName: 'Canyon Electric Co' }, { todayIso: DAY }),
  );
  assert.equal(evaluateUtilitySlot(recorded.slots.find((slot) => slot.id === 'river-electric') ?? {}, DAY), 'stale');
  const verified = must(verifyUtilitySlot(recorded, 'river-electric', { todayIso: '2026-06-15' }));
  assert.equal(evaluateUtilitySlot(verified.slots.find((slot) => slot.id === 'river-electric') ?? {}, DAY), 'verified');
  const aged = must(verifyUtilitySlot(recorded, 'river-electric', { todayIso: '2026-06-14' }));
  assert.equal(evaluateUtilitySlot(aged.slots.find((slot) => slot.id === 'river-electric') ?? {}, DAY), 'stale');
  const blank = verifyUtilitySlot(starterUtilityDirectory(), 'river-electric', { todayIso: DAY });
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.reason, 'unrecorded');
});

test('hideLindon drops the Lindon house from counts and every export', () => {
  const directory = starterUtilityDirectory();
  const owner = summarizeUtilities(directory, { todayIso: DAY });
  const partner = summarizeUtilities(directory, { hideLindon: true, todayIso: DAY });
  assert.equal(owner.total, 23);
  assert.equal(owner.unrecorded, 23);
  assert.equal(partner.total, 16);
  assert.equal(partner.verified, 0);
  assert.equal(partner.stale, 0);
  assert.equal(partner.unrecorded, 16);
  assert.equal(partner.partnerView, true);

  const rows = listUtilitySlots(directory, { hideLindon: true, todayIso: DAY });
  assert.equal(rows.length, 16);
  assert.equal(rows.some((slot) => slot.house === 'lindon'), false);
  assert.equal(listUtilitySlots(directory, { hideLindon: true, house: 'lindon', todayIso: DAY }).length, 0);

  const dispatch = formatUtilityDispatchText(directory, { hideLindon: true, todayIso: DAY });
  const csv = exportUtilityCsv(directory, { hideLindon: true, todayIso: DAY });
  const json = exportUtilityJson(directory, { hideLindon: true, todayIso: DAY });
  for (const body of [dispatch, csv, json]) {
    assert.equal(body.includes(UTILITY_SECURITY_BANNER), true);
    assert.doesNotMatch(body, /lindon/i);
  }
  assert.match(formatUtilityDispatchText(directory, { todayIso: DAY }), /Lindon House/);
  assert.match(exportUtilityCsv(directory, { todayIso: DAY }), /lindon/);
  assert.match(exportUtilityJson(directory, { todayIso: DAY }), /lindon/);
  assert.equal(exportUtilityJson(directory, { hideLindon: true, todayIso: DAY }).includes('"partnerView": true'), true);
});

test('hideLindon saves and resets keep stored Lindon rows and refuse Lindon writes', () => {
  assert.equal(UTILITY_STORAGE_KEY, 'uml-utility-contacts-v1');
  let directory = starterUtilityDirectory();
  directory = must(
    updateUtilitySlot(
      directory,
      'lindon-electric',
      {
        providerName: 'City Power Cooperative',
        portalRef: 'City outage map',
        bitwardenItemLabel: 'Lindon electric portal',
        notes: 'Meter on the north wall',
      },
      { todayIso: DAY },
    ),
  );
  directory = must(verifyUtilitySlot(directory, 'lindon-electric', { todayIso: DAY }));
  const added = mustSlot(
    addCustomUtilitySlot(directory, { house: 'lindon', kind: 'electric', label: 'Shop meter' }, { todayIso: DAY }),
  );
  directory = added.directory;
  const store = memory();
  saveUtilityDirectory(store, directory);
  const seeded = JSON.parse(store.raw() ?? '{}') as { slots: Array<Record<string, unknown>> };
  const seededRow = seeded.slots.find((slot) => slot.id === 'lindon-electric');
  assert.ok(seededRow);
  seededRow.ownerScratch = 'keep-me';
  store.setItem(UTILITY_STORAGE_KEY, JSON.stringify(seeded));

  const refusedUpdate = updateUtilitySlot(
    directory,
    'lindon-electric',
    { providerName: 'Leak' },
    { hideLindon: true, todayIso: DAY },
  );
  assert.equal(refusedUpdate.ok, false);
  if (!refusedUpdate.ok) assert.equal(refusedUpdate.reason, 'hidden');
  const refusedAdd = addCustomUtilitySlot(
    directory,
    { house: 'lindon', kind: 'gas', label: 'Extra gas meter' },
    { hideLindon: true },
  );
  assert.equal(refusedAdd.ok, false);
  if (!refusedAdd.ok) assert.equal(refusedAdd.reason, 'hidden');
  const refusedDelete = deleteCustomUtilitySlot(directory, added.id, { hideLindon: true });
  assert.equal(refusedDelete.ok, false);
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  const refusedVerify = verifyUtilitySlot(directory, 'lindon-electric', { hideLindon: true, todayIso: DAY });
  assert.equal(refusedVerify.ok, false);
  if (!refusedVerify.ok) assert.equal(refusedVerify.reason, 'hidden');

  const partner = loadUtilityDirectory(store, { hideLindon: true });
  assert.equal(partner.slots.some((slot) => slot.house === 'lindon'), false);
  const edited = must(
    updateUtilitySlot(partner, 'river-electric', { providerName: 'Canyon Electric Co' }, { hideLindon: true, todayIso: DAY }),
  );
  saveUtilityDirectory(store, edited, { hideLindon: true });
  const saved = JSON.parse(store.raw() ?? '{}') as { slots: Array<Record<string, unknown>> };
  const lindon = saved.slots.find((slot) => slot.id === 'lindon-electric');
  assert.ok(lindon);
  assert.equal(lindon.providerName, 'City Power Cooperative');
  assert.equal(lindon.portalRef, 'City outage map');
  assert.equal(lindon.bitwardenItemLabel, 'Lindon electric portal');
  assert.equal(lindon.notes, 'Meter on the north wall');
  assert.equal(lindon.lastVerifiedIso, DAY);
  assert.equal(lindon.ownerScratch, 'keep-me');
  assert.equal(saved.slots.filter((slot) => slot.id === 'lindon-electric').length, 1);
  assert.ok(saved.slots.some((slot) => slot.label === 'Shop meter' && slot.house === 'lindon'));
  assert.equal(saved.slots.find((slot) => slot.id === 'river-electric')?.providerName, 'Canyon Electric Co');

  const partnerExport = exportUtilityJson(directory, { hideLindon: true, todayIso: DAY });
  assert.doesNotMatch(partnerExport, /lindon/i);
  assert.doesNotMatch(partnerExport, /City Power Cooperative/);
  assert.doesNotMatch(partnerExport, /Shop meter/);
  assert.doesNotMatch(formatUtilityDispatchText(directory, { hideLindon: true, todayIso: DAY }), /lindon/i);
  assert.doesNotMatch(exportUtilityCsv(directory, { hideLindon: true, todayIso: DAY }), /lindon/i);

  const reset = resetVisibleUtilities(edited, { hideLindon: true, todayIso: DAY });
  assert.equal(reset.slots.some((slot) => slot.house === 'lindon'), false);
  saveUtilityDirectory(store, reset, { hideLindon: true });
  const after = JSON.parse(store.raw() ?? '{}') as { slots: Array<Record<string, unknown>> };
  const kept = after.slots.find((slot) => slot.id === 'lindon-electric');
  assert.ok(kept);
  assert.equal(kept.providerName, 'City Power Cooperative');
  assert.equal(kept.bitwardenItemLabel, 'Lindon electric portal');
  assert.equal(kept.ownerScratch, 'keep-me');
  assert.equal(kept.lastVerifiedIso, DAY);
  assert.ok(after.slots.some((slot) => slot.label === 'Shop meter' && slot.house === 'lindon'));
  assert.equal(after.slots.find((slot) => slot.id === 'river-electric')?.providerName, '');
  assert.equal(after.slots.find((slot) => slot.id === 'river-electric')?.lastVerifiedIso, null);
});

test('scrubber strips secrets and wrong-house amenities and keeps clean names', () => {
  assert.equal(scrubUtilityField('Rocky Mountain Power'), 'Rocky Mountain Power');
  assert.equal(scrubUtilityField('Bitwarden River Electric portal'), 'Bitwarden River Electric portal');
  assert.equal(scrubUtilityField('Dispatch 801-555-0199 after hours'), 'Dispatch after hours');
  assert.equal(scrubUtilityField('Call 385-555-0100'), 'Call');
  assert.equal(scrubUtilityField('Canyon desk 435-555-0148'), 'Canyon desk');
  assert.equal(scrubUtilityField('Mobile 8015550199 tonight'), 'Mobile tonight');
  assert.equal(scrubUtilityField('Desk (801) 555-0199'), 'Desk');
  assert.equal(scrubUtilityField('Account 123456789 on file'), 'Account on file');
  assert.equal(scrubUtilityField('Routing 021000021'), 'Routing');
  assert.equal(scrubUtilityField('Short 1234567 stays'), 'Short 1234567 stays');
  assert.equal(scrubUtilityField('password hunter2'), '');
  assert.equal(scrubUtilityField('portal password: Winter-Guest'), 'portal');
  assert.equal(scrubUtilityField('PIN 4321'), '');
  assert.equal(scrubUtilityField('SSN 123-45-6789'), '');
  assert.equal(scrubUtilityField('Bill is $240.00 this month'), 'Bill is this month');
  assert.equal(scrubUtilityField('Quoted $1,240.50'), 'Quoted');
  assert.equal(scrubUtilityField('door code 4455'), '');
  assert.equal(scrubUtilityField('gate code: 99881'), '');
  assert.equal(scrubUtilityField('Check the septic tank', 360, 'ranch'), 'Check the tank');
  assert.equal(scrubUtilityField('Barrel sauna heater', 360, 'ranch'), 'heater');
  assert.equal(scrubUtilityField('Pool table circuit', 360, 'river'), 'circuit');
  assert.equal(scrubUtilityField('Hot tub disconnect', 360, 'lindon'), 'disconnect');
  assert.equal(scrubUtilityField('septic tank'), 'septic tank');
  assert.doesNotMatch(scrubUtilityField('Canyon Electric Co 801-555-0199'), /801|555|0199/);
  assert.equal(scrubUtilityField('Canyon Electric Co 801-555-0199'), 'Canyon Electric Co');
});

test('corrupt storage recovers to blank starter slots', () => {
  for (const raw of ['{', 'not-json', '{"version":1,"slots":', '[]', 'null', '{"version":99,"slots":[]}']) {
    const loaded = loadUtilityDirectory(memory(raw));
    assert.equal(loaded.slots.length, 23);
    assert.equal(loaded.slots.every((slot) => slot.providerName === '' && slot.lastVerifiedIso === null), true);
  }
  const hostile = JSON.stringify({
    version: 1,
    slots: [
      {
        id: 'lindon-septic-fake',
        house: 'lindon',
        kind: 'septic',
        label: 'Septic pumping',
        providerName: 'Fake Septic Co',
        portalRef: '',
        bitwardenItemLabel: '',
        notes: '',
        lastVerifiedIso: null,
        starterId: null,
      },
      {
        id: 'river-electric',
        house: 'river',
        kind: 'electric',
        label: 'Arcade power',
        providerName: '801-555-0199',
        portalRef: 'password hunter2',
        bitwardenItemLabel: 'River electric portal',
        notes: 'PIN 4321',
        lastVerifiedIso: null,
        starterId: 'river-electric',
      },
    ],
  });
  const recovered = loadUtilityDirectory(memory(hostile));
  assert.equal(recovered.slots.length, 23);
  assert.equal(recovered.slots.some((slot) => slot.kind === 'septic' && slot.house === 'lindon'), false);
  assert.equal(recovered.slots.some((slot) => /fake septic/i.test(slot.providerName)), false);
  const river = recovered.slots.find((slot) => slot.id === 'river-electric');
  assert.ok(river);
  assert.equal(river.label, 'Electric');
  assert.equal(river.providerName, '');
  assert.equal(river.portalRef, '');
  assert.equal(river.notes, '');
  assert.equal(river.bitwardenItemLabel, 'River electric portal');
  assert.doesNotMatch(JSON.stringify(recovered), /801-555-0199|hunter2|4321|arcade/i);

  const exploding: UtilityStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadUtilityDirectory(exploding).slots.length, 23);
  assert.doesNotThrow(() => saveUtilityDirectory(exploding, starterUtilityDirectory()));
});

test('edits, verification, custom slots, and starter protection persist', () => {
  const store = memory();
  let directory = must(
    updateUtilitySlot(
      starterUtilityDirectory(),
      'ranch-water',
      {
        providerName: 'Canyon Electric Co 801-555-0199',
        portalRef: 'Outage map search',
        bitwardenItemLabel: 'Ranch water portal',
        notes: 'Meter by the driveway',
      },
      { todayIso: DAY },
    ),
  );
  assert.equal(directory.slots.find((slot) => slot.id === 'ranch-water')?.providerName, 'Canyon Electric Co');
  directory = must(verifyUtilitySlot(directory, 'ranch-water', { todayIso: DAY }));
  assert.equal(evaluateUtilitySlot(directory.slots.find((slot) => slot.id === 'ranch-water') ?? {}, DAY), 'verified');
  const created = mustSlot(
    addCustomUtilitySlot(
      directory,
      { house: 'ranch', kind: 'water', label: 'Irrigation clock', providerName: 'Yard supply desk' },
      { todayIso: DAY },
    ),
  );
  directory = created.directory;
  const blocked = deleteCustomUtilitySlot(directory, 'ranch-water');
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'starter');
  assert.equal(directory.slots.some((slot) => slot.id === 'ranch-water'), true);
  saveUtilityDirectory(store, directory);
  const reloaded = loadUtilityDirectory(store);
  const water = reloaded.slots.find((slot) => slot.id === 'ranch-water');
  assert.ok(water);
  assert.equal(water.providerName, 'Canyon Electric Co');
  assert.equal(water.portalRef, 'Outage map search');
  assert.equal(water.bitwardenItemLabel, 'Ranch water portal');
  assert.equal(water.notes, 'Meter by the driveway');
  assert.equal(water.lastVerifiedIso, DAY);
  assert.equal(reloaded.slots.some((slot) => slot.id === created.id && slot.label === 'Irrigation clock'), true);
  assert.doesNotMatch(store.raw() ?? '', /801-555-0199/);

  const removed = must(deleteCustomUtilitySlot(reloaded, created.id));
  assert.equal(removed.slots.some((slot) => slot.id === created.id), false);
  assert.equal(removed.slots.some((slot) => slot.id === 'ranch-water'), true);
  saveUtilityDirectory(store, removed);
  const after = loadUtilityDirectory(store);
  assert.equal(after.slots.some((slot) => slot.id === created.id), false);
  assert.equal(after.slots.find((slot) => slot.id === 'ranch-water')?.providerName, 'Canyon Electric Co');
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  assert.equal(escapeUtilityCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeUtilityCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeUtilityCsvCell('-10'), "'-10");
  assert.equal(escapeUtilityCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeUtilityCsvCell('He said "hi", really'), '"He said ""hi"", really"');
  assert.equal(escapeUtilityCsvCell('Canyon Electric Co'), 'Canyon Electric Co');
  assert.equal(escapeUtilityCsvCell(UTILITY_SECURITY_BANNER), `"${UTILITY_SECURITY_BANNER}"`);

  let directory = must(
    updateUtilitySlot(starterUtilityDirectory(), 'river-electric', {
      providerName: '=1+1',
      portalRef: '+cmd',
      bitwardenItemLabel: '@SUM(A1)',
      notes: '-10, "a"',
    }),
  );
  directory = must(
    updateUtilitySlot(directory, 'ranch-gas', {
      providerName: 'He said "hi", really',
    }),
  );
  const csv = exportUtilityCsv(directory, { todayIso: DAY });
  assert.ok(csv.startsWith(`"${UTILITY_SECURITY_BANNER}"`));
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /"'-10, ""a"""/);
  assert.match(csv, /'@SUM\(A1\)/);
  assert.match(csv, /"He said ""hi"", really"/);
  assert.doesNotMatch(csv, /(^|\n|,)=1\+1/);
  assert.doesNotMatch(csv, /(^|\n|,)\+cmd/);
  assert.doesNotMatch(csv, /(^|\n|,)-10/);
  assert.doesNotMatch(csv, /(^|\n|,)@SUM/);
  assert.match(exportUtilityJson(directory, { todayIso: DAY }), /securityBanner/);
  assert.equal(exportUtilityJson(directory, { todayIso: DAY }).includes(UTILITY_SECURITY_BANNER), true);
});

test('the desk renders for the owner and hides the Lindon house from a partner', () => {
  const owner = renderToStaticMarkup(createElement(UtilityContactsDesk, { hideLindon: false, todayIso: DAY }));
  const partner = renderToStaticMarkup(createElement(UtilityContactsDesk, { hideLindon: true, todayIso: DAY }));
  assert.match(owner, /data-bot="utility-contacts-desk"/);
  assert.match(partner, /data-bot="utility-contacts-desk"/);
  assert.equal(owner.includes(UTILITY_SECURITY_BANNER), true);
  assert.equal(partner.includes(UTILITY_SECURITY_BANNER), true);
  assert.match(owner, /data-total="23"/);
  assert.match(partner, /data-total="16"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, /Total Utility Slots/);
  assert.match(owner, /Needs Refresh &gt;180d|Needs Refresh >180d/);
  assert.match(partner, /Copy Dispatch Card/);
  assert.match(partner, /Export CSV/);
  assert.match(partner, /Export JSON/);
  assert.match(partner, /Reset Visible/);
  assert.match(partner, /Add Custom Utility Slot/);
  assert.match(partner, /Verify Today/);
  assert.doesNotMatch(partner, /lindon/i);
});
