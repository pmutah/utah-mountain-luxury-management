import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  CATEGORY_LABEL,
  DEVICE_CATEGORIES,
  DEVICE_HOUSES,
  DEVICE_STATUSES,
  DEVICE_STORAGE_KEY,
  DUE_SOON_DAYS,
  HOUSE_LABEL,
  LEDGER_VERSION,
  MAX_CYCLE_DAYS,
  SERVICE_CYCLE_DAYS,
  STATUS_LABEL,
  applyDeviceTemplate,
  applyHouseStarter,
  categoryAllowed,
  defaultServiceCycleDays,
  deviceStatus,
  deviceSummary,
  deviceTemplates,
  emptyLedger,
  escapeCsvCell,
  exportDevicesCsv,
  exportDevicesJson,
  listDevices,
  loadLedger,
  logServicedToday,
  projectLedger,
  refusalMessage,
  removeDevice,
  saveLedger,
  serviceTiming,
  shiftIsoDay,
  starterGap,
  containsDeviceSecret,
  stripDeviceSecrets,
  technicianChecklist,
  upsertDevice,
  visibleHouses,
  resolveToday,
  type DeviceCategory,
  type DeviceHouseId,
  type DeviceLedger,
  type DeviceStore,
  type DeviceWriteResult,
} from './device-health.ts';

const TODAY = '2026-06-15';

function memory(initial?: string): DeviceStore {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(DEVICE_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
  };
}

function must(result: DeviceWriteResult): DeviceLedger {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected the device watch to save');
  return result.ledger;
}

function publishedBlob(house: DeviceHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
    stay.arrival,
    stay.parking,
  ]
    .join('\n')
    .toLowerCase();
}

test('storage key, houses, and the empty start', () => {
  assert.equal(DEVICE_STORAGE_KEY, 'uml-device-health-v1');
  assert.equal(LEDGER_VERSION, 1);
  assert.equal(DUE_SOON_DAYS, 30);
  assert.equal(MAX_CYCLE_DAYS, 3650);
  assert.deepEqual(DEVICE_HOUSES, ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleHouses(), ['river', 'ranch', 'lindon']);
  const copy = visibleHouses(true);
  copy.push('lindon');
  assert.deepEqual(visibleHouses(true), ['river', 'ranch']);
  const first = emptyLedger();
  assert.deepEqual(first, { version: 1, devices: [] });
  first.devices.push({} as never);
  assert.equal(emptyLedger().devices.length, 0);
  assert.equal(SERVICE_CYCLE_DAYS.smart_lock, 180);
  assert.equal(SERVICE_CYCLE_DAYS.safety_detector, 365);
  assert.equal(SERVICE_CYCLE_DAYS.spa_sauna, 90);
  assert.equal(SERVICE_CYCLE_DAYS.network, 90);
  assert.equal(defaultServiceCycleDays('thermostat'), 180);
  assert.equal(defaultServiceCycleDays('ev_charger'), 365);
  assert.equal(defaultServiceCycleDays('septic_water'), 180);
  assert.equal(resolveToday('2024-02-29'), '2024-02-29');
  assert.notEqual(resolveToday('2025-02-29'), '2025-02-29');
  assert.notEqual(resolveToday('2026-02-31'), '2026-02-31');
  assert.match(resolveToday('nope', new Date(2026, 5, 15)), /^2026-06-15$/);
});

test('categories follow the house that actually has the gear', () => {
  for (const category of DEVICE_CATEGORIES) assert.equal(categoryAllowed('river', category), true);
  for (const category of ['smart_lock', 'thermostat', 'network', 'safety_detector', 'spa_sauna'] as const) {
    assert.equal(categoryAllowed('ranch', category), true);
  }
  assert.equal(categoryAllowed('ranch', 'ev_charger'), false);
  assert.equal(categoryAllowed('ranch', 'septic_water'), false);
  for (const category of ['smart_lock', 'thermostat', 'network', 'safety_detector'] as const) {
    assert.equal(categoryAllowed('lindon', category), true);
  }
  assert.equal(categoryAllowed('lindon', 'spa_sauna'), false);
  assert.equal(categoryAllowed('lindon', 'ev_charger'), false);
  assert.equal(categoryAllowed('lindon', 'septic_water'), false);
  const ranchSauna = upsertDevice(emptyLedger(), {
    house: 'ranch',
    category: 'spa_sauna',
    label: 'Barrel sauna heater controller',
    location: 'Outside',
  });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');
  const ranchEv = upsertDevice(emptyLedger(), {
    house: 'ranch',
    category: 'ev_charger',
    label: 'EV charger 1',
    location: 'Parking',
  });
  assert.equal(ranchEv.ok, false);
  if (!ranchEv.ok) assert.equal(ranchEv.reason, 'amenity');
  const ranchSeptic = upsertDevice(emptyLedger(), {
    house: 'ranch',
    category: 'septic_water',
    label: 'Septic alarm float',
    location: 'Septic',
  });
  assert.equal(ranchSeptic.ok, false);
  if (!ranchSeptic.ok) assert.equal(ranchSeptic.reason, 'amenity');
  const lindonTub = upsertDevice(emptyLedger(), {
    house: 'lindon',
    category: 'smart_lock',
    label: 'Hot tub entry',
    location: 'Main level',
  });
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'amenity');
  const lindonSpa = upsertDevice(emptyLedger(), {
    house: 'lindon',
    category: 'spa_sauna',
    label: 'Controller',
    location: 'Outside',
  });
  assert.equal(lindonSpa.ok, false);
  if (!lindonSpa.ok) assert.equal(lindonSpa.reason, 'amenity');
});

test('starter templates are house-accurate, grounded, and carry no secrets or dates', () => {
  assert.deepEqual(
    deviceTemplates({ house: 'river' }).map((template) => template.id),
    [
      'river-lock-main-lodge',
      'river-lock-recreation-wing',
      'river-thermostat-main-lodge',
      'river-thermostat-recreation-wing',
      'river-router-main-lodge',
      'river-mesh-recreation-wing',
      'river-ev-charger-1',
      'river-ev-charger-2',
      'river-ev-charger-3',
      'river-sauna-controller',
      'river-hot-tub-controller',
      'river-septic-alarm-float',
      'river-detector-main-lodge',
      'river-detector-recreation-wing',
      'river-detector-garage-suite',
    ],
  );
  assert.deepEqual(
    deviceTemplates({ house: 'ranch' }).map((template) => template.id),
    [
      'ranch-lock-main-house',
      'ranch-lock-casita',
      'ranch-thermostat-main-house',
      'ranch-router-main-house',
      'ranch-mesh-casita',
      'ranch-hot-tub-controller',
      'ranch-detector-main-house',
      'ranch-detector-casita',
    ],
  );
  assert.deepEqual(
    deviceTemplates({ house: 'lindon' }).map((template) => template.id),
    [
      'lindon-lock-entry',
      'lindon-thermostat-hvac',
      'lindon-router',
      'lindon-mesh-lower',
      'lindon-detector-main',
      'lindon-detector-lower',
    ],
  );
  assert.equal(deviceTemplates().length, 29);
  assert.equal(deviceTemplates({ hideLindon: true }).length, 23);
  assert.equal(deviceTemplates({ hideLindon: true, house: 'lindon' }).length, 0);
  assert.equal(deviceTemplates({ house: 'nope' as DeviceHouseId }).length, 0);
  const mutated = deviceTemplates();
  mutated[0]!.label = 'mutated';
  assert.notEqual(deviceTemplates()[0]!.label, 'mutated');

  for (const template of deviceTemplates()) {
    assert.equal(template.serviceCycleDays, SERVICE_CYCLE_DAYS[template.category]);
    assert.equal('lastServicedIso' in template, false);
    assert.equal('notes' in template, false);
    assert.equal('serial' in template, false);
    assert.equal('mac' in template, false);
    const text = `${template.label} ${template.location} ${template.grounds}`;
    assert.equal(text.includes('$'), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(text), false);
    assert.equal(/password|\bSSID\b|\bpin\b|door code|mac address/i.test(text), false);
    assert.equal(/partner contribution|\bTodd\b|50\/50/.test(text), false);
    if (template.house !== 'river') {
      assert.equal(/\bsauna\b/i.test(text), false, template.id);
      assert.equal(/\bev\s+chargers?\b/i.test(text), false, template.id);
      assert.equal(/\bseptic\b/i.test(text), false, template.id);
    }
    if (template.house === 'lindon') assert.equal(/\bhot[\s-]?tub/i.test(text), false, template.id);
    const published = publishedBlob(template.house);
    for (const phrase of template.grounds.split(' · ')) {
      assert.equal(published.includes(phrase.toLowerCase()), true, `${template.id} missing ${phrase}`);
    }
  }

  const river = deviceTemplates({ house: 'river' });
  assert.equal(river.filter((template) => template.category === 'ev_charger').length, 3);
  assert.equal(river.filter((template) => template.category === 'smart_lock').length, 2);
  assert.equal(river.some((template) => /barrel sauna/i.test(template.label)), true);
  assert.equal(river.some((template) => template.id === 'river-septic-alarm-float'), true);
  const ranch = deviceTemplates({ house: 'ranch' });
  assert.equal(ranch.filter((template) => template.category === 'thermostat').length, 1);
  assert.equal(ranch.some((template) => /pergola hot-tub/i.test(template.label)), true);
  assert.equal(ranch.some((template) => template.category === 'ev_charger' || template.category === 'septic_water'), false);
  const lindon = deviceTemplates({ house: 'lindon' });
  assert.equal(lindon.filter((template) => template.category === 'smart_lock').length, 1);
  assert.equal(lindon.some((template) => template.label === 'HVAC thermostat'), true);
  assert.equal(lindon.some((template) => template.category === 'spa_sauna'), false);
});

test('house starters add blank service dates and do not duplicate or mutate', () => {
  const start = emptyLedger();
  const river = applyHouseStarter(start, 'river');
  assert.equal(river.ok, true);
  if (!river.ok) return;
  assert.equal(river.added, 15);
  assert.equal(start.devices.length, 0);
  assert.equal(river.ledger.devices.length, 15);
  for (const device of river.ledger.devices) {
    assert.equal(device.lastServicedIso, '');
    assert.equal(device.notes, '');
    assert.equal(deviceStatus(device, TODAY), 'unrecorded');
  }
  const again = applyHouseStarter(river.ledger, 'river');
  assert.equal(again.ok, true);
  if (!again.ok) return;
  assert.equal(again.added, 0);
  assert.equal(again.ledger.devices.length, 15);
  assert.equal(starterGap(again.ledger, 'river').length, 0);

  const withLindon = must(applyHouseStarter(river.ledger, 'lindon'));
  assert.equal(withLindon.devices.some((device) => device.house === 'lindon'), true);
  const hidden = applyHouseStarter(withLindon, 'lindon', { hideLindon: true });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.ledger.devices.some((device) => device.house === 'lindon'), false);
  assert.equal(withLindon.devices.some((device) => device.house === 'lindon'), true);
  const unknown = applyHouseStarter(start, 'cabin');
  assert.equal(unknown.ok, false);
  if (!unknown.ok) assert.equal(unknown.reason, 'house');

  const one = applyDeviceTemplate(emptyLedger(), 'ranch-hot-tub-controller');
  assert.equal(one.ok, true);
  if (!one.ok) return;
  assert.equal(one.added, 1);
  assert.equal(one.device?.lastServicedIso, '');
  assert.equal(one.device?.notes, '');
  const duplicate = applyDeviceTemplate(one.ledger, 'ranch-hot-tub-controller');
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.reason, 'duplicate');
  const hiddenTemplate = applyDeviceTemplate(emptyLedger(), 'lindon-lock-entry', { hideLindon: true });
  assert.equal(hiddenTemplate.ok, false);
  if (!hiddenTemplate.ok) assert.equal(hiddenTemplate.reason, 'hidden');
});

test('deviceStatus is deterministic around the service cycle', () => {
  const cycle = 180;
  const dated = (daysAgo: number) => shiftIsoDay(TODAY, -daysAgo) ?? '';
  assert.equal(deviceStatus({ lastServicedIso: '', serviceCycleDays: cycle }, TODAY), 'unrecorded');
  assert.equal(deviceStatus({ lastServicedIso: '2026-02-31', serviceCycleDays: cycle }, TODAY), 'unrecorded');
  assert.equal(deviceStatus({ lastServicedIso: dated(0), serviceCycleDays: 0 }, TODAY), 'unrecorded');
  assert.equal(deviceStatus({ lastServicedIso: dated(0), serviceCycleDays: cycle }, TODAY), 'healthy');
  assert.equal(deviceStatus({ lastServicedIso: dated(cycle - 31), serviceCycleDays: cycle }, TODAY), 'healthy');
  assert.equal(deviceStatus({ lastServicedIso: dated(cycle - 30), serviceCycleDays: cycle }, TODAY), 'due_soon');
  assert.equal(deviceStatus({ lastServicedIso: dated(cycle), serviceCycleDays: cycle }, TODAY), 'due_soon');
  assert.equal(deviceStatus({ lastServicedIso: dated(cycle + 1), serviceCycleDays: cycle }, TODAY), 'overdue');
  assert.equal(deviceStatus({ lastServicedIso: dated(0), serviceCycleDays: 10 }, TODAY), 'due_soon');
  assert.equal(deviceStatus({ lastServicedIso: shiftIsoDay(TODAY, 5) ?? '', serviceCycleDays: cycle }, TODAY), 'healthy');

  const onTheLine = serviceTiming(dated(cycle - 30), cycle, TODAY);
  assert.equal(onTheLine.status, 'due_soon');
  assert.equal(onTheLine.daysRemaining, 30);
  assert.equal(onTheLine.daysSince, 150);
  const late = serviceTiming(dated(cycle + 1), cycle, TODAY);
  assert.equal(late.status, 'overdue');
  assert.equal(late.daysRemaining, -1);
  assert.equal(late.daysSince, 181);
});

test('log serviced today uses the desk date and partner mode cannot touch Lindon', () => {
  const ranch = must(applyHouseStarter(emptyLedger(), 'ranch'));
  const logged = logServicedToday(ranch, 'ranch-lock-main-house', { todayIso: '2026-04-01' });
  assert.equal(logged.ok, true);
  if (!logged.ok) return;
  assert.equal(logged.device?.lastServicedIso, '2026-04-01');
  assert.equal(deviceStatus(logged.device ?? {}, '2026-04-01'), 'healthy');
  const missing = logServicedToday(ranch, 'missing-device', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');

  const owner = must(applyHouseStarter(emptyLedger(), 'lindon'));
  const blocked = logServicedToday(owner, 'lindon-lock-entry', { hideLindon: true, todayIso: TODAY });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'hidden');
  assert.equal(owner.devices[0]?.lastServicedIso, '');
  assert.equal(blocked.ledger.devices.length, 0);
});

test('notes drop codes, PINs, network secrets, MAC addresses, and phone numbers', () => {
  assert.equal(containsDeviceSecret('Door code is 4821'), true);
  assert.equal(containsDeviceSecret('Checked the Recreation Wing lock.'), false);
  assert.equal(stripDeviceSecrets('Door code is 4821'), '');
  assert.equal(stripDeviceSecrets('PIN 1234'), '');
  assert.equal(stripDeviceSecrets('wifi password AlpineSnow1'), '');
  assert.equal(stripDeviceSecrets('SSID CanyonGuest'), '');
  assert.equal(stripDeviceSecrets('Call 801-555-0199 tomorrow'), 'Call tomorrow');
  assert.equal(stripDeviceSecrets('MAC AA:BB:CC:DD:EE:FF'), 'MAC');
  assert.equal(stripDeviceSecrets('Checked the Recreation Wing lock.'), 'Checked the Recreation Wing lock');
  assert.equal(stripDeviceSecrets('Septic alarm float'), 'Septic alarm float');
  assert.equal(stripDeviceSecrets('Garage Suite'), 'Garage Suite');
  assert.equal(stripDeviceSecrets('Every 180 days'), 'Every 180 days');
  assert.equal(stripDeviceSecrets('Battery tray\u200B was dusty'), 'Battery tray was dusty');
  assert.equal(stripDeviceSecrets('a'.repeat(700)).length, 700);

  const added = must(applyHouseStarter(emptyLedger(), 'river'));
  const saved = upsertDevice(added, {
    id: 'river-lock-main-lodge',
    house: 'river',
    category: 'smart_lock',
    label: 'Main Lodge smart lock',
    location: 'Main Lodge',
    notes: 'Latch sticks. Door code is 4821. Call 801-555-0199.',
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const notes = saved.device?.notes ?? '';
  assert.match(notes, /Latch sticks/);
  assert.equal(notes.includes('4821'), false);
  assert.equal(notes.includes('801'), false);
  assert.equal(/\d/.test(notes), false);

  const blankLabel = upsertDevice(emptyLedger(), {
    house: 'river',
    category: 'smart_lock',
    label: 'Door code is 9999',
    location: 'Main Lodge',
  });
  assert.equal(blankLabel.ok, false);
  if (!blankLabel.ok) assert.equal(blankLabel.reason, 'label');

  const longNote = must(
    upsertDevice(emptyLedger(), {
      house: 'river',
      category: 'network',
      label: 'Main Lodge router',
      location: 'Main Lodge',
      notes: 'a'.repeat(700),
    }),
  );
  assert.equal(longNote.devices[0]?.notes.length, 600);
});

test('filters, summary, and the walk-through keep Lindon off a partner desk', () => {
  let ledger = must(applyHouseStarter(emptyLedger(), 'river'));
  ledger = must(applyHouseStarter(ledger, 'ranch'));
  ledger = must(applyHouseStarter(ledger, 'lindon'));
  const overdue = must(
    upsertDevice(ledger, {
      id: 'river-lock-main-lodge',
      house: 'river',
      category: 'smart_lock',
      label: 'Main Lodge smart lock',
      location: 'Main Lodge',
      lastServicedIso: shiftIsoDay(TODAY, -181) ?? '',
    }),
  );
  const summary = deviceSummary(overdue, { todayIso: TODAY, status: 'overdue' });
  assert.equal(summary.asOf, TODAY);
  assert.equal(summary.total, 29);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.unrecorded, 28);
  assert.equal(summary.byHouse.river, 15);
  assert.equal(summary.byHouse.ranch, 8);
  assert.equal(summary.byHouse.lindon, 6);
  const onlyLate = listDevices(overdue, { todayIso: TODAY, status: 'overdue' });
  assert.equal(onlyLate.length, 1);
  assert.equal(onlyLate[0]?.id, 'river-lock-main-lodge');
  const locks = listDevices(overdue, { todayIso: TODAY, house: 'ranch', category: 'smart_lock' });
  assert.deepEqual(
    locks.map((device) => device.id),
    ['ranch-lock-main-house', 'ranch-lock-casita'],
  );
  assert.equal(listDevices(overdue, { house: 'nope' as DeviceHouseId }).length, 0);

  const partner = deviceSummary(overdue, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.total, 23);
  assert.equal(partner.byHouse.lindon, undefined);
  assert.equal(listDevices(overdue, { hideLindon: true, house: 'lindon' }).length, 0);
  const walk = technicianChecklist(overdue, { hideLindon: true, todayIso: TODAY });
  assert.equal(walk.includes('Lindon'), false);
  assert.match(walk, /Main Lodge smart lock/);
  assert.match(walk, /Recreation Wing smart lock/);
  assert.match(walk, /EV charger 1/);
  assert.match(walk, /EV charger 3/);
  assert.match(walk, /Barrel sauna heater controller/);
  assert.match(walk, /Septic alarm float/);
  assert.match(walk, /Garage Suite smoke and CO detector/);
  assert.match(walk, /Pergola hot-tub controller/);
  assert.match(walk, /Casita smart lock/);
  assert.equal(/\bsauna\b/i.test(walk.split('Ranch House')[1]?.split('Counts')[0] ?? ''), false);
  assert.match(walk, /Overdue by 1 day/);
  assert.match(walk, /Not recorded 22/);
  assert.match(walk, /Overdue 1/);
  assert.match(walk, /Charge levels stay off this list/);
  assert.equal(walk.includes('$'), false);
  assert.equal(walk.includes('%'), false);
  assert.equal(/801-|password|\bSSID\b/i.test(walk), false);

  const emptyWalk = technicianChecklist(emptyLedger(), { todayIso: TODAY });
  assert.match(emptyWalk, /River House/);
  assert.match(emptyWalk, /Ranch House/);
  assert.match(emptyWalk, /Lindon House/);
  assert.match(emptyWalk, /Nothing on this walk/);
  const partnerEmpty = technicianChecklist(emptyLedger(), { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerEmpty.includes('Lindon'), false);
});

test('csv and json exports are formula safe and omit a hidden house', () => {
  assert.equal(escapeCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeCsvCell('+1'), "'+1");
  assert.equal(escapeCsvCell('-1'), "'-1");
  assert.equal(escapeCsvCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('=a,b'), `"'=a,b"`);
  assert.equal(escapeCsvCell('plain'), 'plain');

  const header = exportDevicesCsv(emptyLedger(), { todayIso: TODAY });
  assert.equal(
    header,
    'id,house,house_label,category,category_label,label,location,service_cycle_days,last_serviced,status,days_since,days_remaining,next_due,notes,template_id,grounds\n',
  );
  let ledger = must(applyHouseStarter(emptyLedger(), 'river'));
  ledger = must(applyHouseStarter(ledger, 'lindon'));
  ledger = must(
    upsertDevice(ledger, {
      id: 'river-lock-main-lodge',
      house: 'river',
      category: 'smart_lock',
      label: '=HYPERLINK("http://example.test")',
      location: 'Main Lodge',
      notes: 'See a, b\nsecond',
      lastServicedIso: shiftIsoDay(TODAY, -181) ?? '',
    }),
  );
  const csv = exportDevicesCsv(ledger, { hideLindon: true, todayIso: TODAY });
  assert.equal(csv.includes('lindon'), false);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/example\.test""\)"/);
  assert.match(csv, /"See a, b\nsecond"/);
  assert.match(csv, /overdue,181,'-1,/);
  assert.equal(csv.includes('$'), false);

  const json = exportDevicesJson(ledger, { hideLindon: true, todayIso: TODAY });
  assert.equal(json.endsWith('\n'), true);
  const parsed = JSON.parse(json) as { partnerView: boolean; devices: Array<{ house: string; notes: string }> };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.devices.some((device) => device.house === 'lindon'), false);
  assert.equal(json.includes('"serial"'), false);
  assert.equal(json.includes('"mac"'), false);
  assert.equal(json.includes('$'), false);
  assert.equal(json.includes('4821'), false);
  const ownerJson = exportDevicesJson(ledger, { todayIso: TODAY });
  assert.match(ownerJson, /Lindon House/);
});

test('a partner save preserves Lindon rows already in Storage', () => {
  const secret = 'Door code is 4821';
  const stored = {
    version: 1,
    devices: [
      {
        id: 'shared-id',
        house: 'lindon',
        category: 'smart_lock',
        label: 'Smart entry lock',
        location: 'Main level',
        serviceCycleDays: 180,
        lastServicedIso: '2026-01-02',
        notes: secret,
        templateId: 'lindon-lock-entry',
        extra: 'keep-me',
      },
    ],
  };
  const store = memory(JSON.stringify(stored));
  const loaded = loadLedger(store, { hideLindon: true });
  assert.equal(loaded.devices.length, 0);
  assert.equal(technicianChecklist(loaded, { hideLindon: true, todayIso: TODAY }).includes('4821'), false);
  const river = must(
    upsertDevice(emptyLedger(), {
      id: 'shared-id',
      house: 'river',
      category: 'network',
      label: 'Main Lodge router',
      location: 'Main Lodge',
    }),
  );
  saveLedger(store, river, { hideLindon: true });
  const raw = JSON.parse(store.getItem(DEVICE_STORAGE_KEY) ?? '{}') as {
    devices: Array<Record<string, unknown>>;
  };
  const lindon = raw.devices.find((row) => row.house === 'lindon');
  const visible = raw.devices.find((row) => row.house === 'river');
  assert.equal(lindon?.id, 'shared-id');
  assert.equal(lindon?.notes, secret);
  assert.equal(lindon?.extra, 'keep-me');
  assert.equal(visible?.id, 'shared-id-2');

  const ownerView = loadLedger(store);
  assert.equal(ownerView.devices.find((device) => device.house === 'lindon')?.notes.includes('4821'), false);
  assert.equal((store.getItem(DEVICE_STORAGE_KEY) ?? '').includes('4821'), true);
  saveLedger(store, ownerView);
  assert.equal((store.getItem(DEVICE_STORAGE_KEY) ?? '').includes('4821'), false);

  const illegal = memory(
    JSON.stringify({
      version: 1,
      devices: [
        {
          id: 'ranch-sauna',
          house: 'ranch',
          category: 'spa_sauna',
          label: 'Barrel sauna heater controller',
          location: 'Outside',
          serviceCycleDays: 90,
          lastServicedIso: '',
          notes: '',
          templateId: null,
        },
        {
          id: 'ranch-lock-main-house',
          house: 'ranch',
          category: 'smart_lock',
          label: 'Main House smart lock',
          location: 'Main House',
          serviceCycleDays: 180,
          lastServicedIso: '',
          notes: '',
          templateId: 'ranch-lock-main-house',
        },
      ],
    }),
  );
  const cleaned = loadLedger(illegal);
  assert.deepEqual(
    cleaned.devices.map((device) => device.id),
    ['ranch-lock-main-house'],
  );
});

test('blocked or corrupt storage does not wipe the watch', () => {
  const broken: DeviceStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadLedger(broken), emptyLedger());
  assert.doesNotThrow(() => saveLedger(broken, emptyLedger()));

  const corrupt = memory('{not json');
  const river = must(applyHouseStarter(emptyLedger(), 'river'));
  saveLedger(corrupt, river, { hideLindon: true });
  assert.equal(corrupt.getItem(DEVICE_STORAGE_KEY), '{not json');

  const fresh = memory();
  saveLedger(fresh, river);
  const roundTrip = loadLedger(fresh);
  assert.equal(roundTrip.devices.length, 15);
  assert.equal(roundTrip.version, 1);
  assert.equal(projectLedger(roundTrip, { hideLindon: true }).devices.length, 15);
});

test('upsert and remove refuse a bad date, a bad cycle, and a missing row', () => {
  const badDate = upsertDevice(emptyLedger(), {
    house: 'river',
    category: 'thermostat',
    label: 'Main Lodge thermostat',
    location: 'Main Lodge',
    lastServicedIso: '2026-02-31',
  });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'date');
  const badCycle = upsertDevice(emptyLedger(), {
    house: 'river',
    category: 'network',
    label: 'Main Lodge router',
    location: 'Main Lodge',
    serviceCycleDays: '180.5',
  });
  assert.equal(badCycle.ok, false);
  if (!badCycle.ok) assert.equal(badCycle.reason, 'cycle');
  const tooLong = upsertDevice(emptyLedger(), {
    house: 'river',
    category: 'network',
    label: 'Main Lodge router',
    location: 'Main Lodge',
    serviceCycleDays: MAX_CYCLE_DAYS + 1,
  });
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.reason, 'cycle');
  const missingLocation = upsertDevice(emptyLedger(), {
    house: 'ranch',
    category: 'thermostat',
    label: 'Main House thermostat',
    location: '   ',
  });
  assert.equal(missingLocation.ok, false);
  if (!missingLocation.ok) assert.equal(missingLocation.reason, 'location');
  const hiddenAdd = upsertDevice(emptyLedger(), {
    house: 'lindon',
    category: 'thermostat',
    label: 'HVAC thermostat',
    location: 'Main level',
  }, { hideLindon: true });
  assert.equal(hiddenAdd.ok, false);
  if (!hiddenAdd.ok) assert.equal(hiddenAdd.reason, 'hidden');

  const added = must(
    upsertDevice(emptyLedger(), {
      house: 'ranch',
      category: 'thermostat',
      label: 'Main House thermostat',
      location: 'Main House',
      serviceCycleDays: '',
    }),
  );
  assert.equal(added.devices[0]?.serviceCycleDays, 180);
  assert.equal(added.devices[0]?.lastServicedIso, '');
  const removed = removeDevice(added, added.devices[0]?.id ?? '', { todayIso: TODAY });
  assert.equal(removed.ok, true);
  if (removed.ok) assert.equal(removed.ledger.devices.length, 0);
  const missing = removeDevice(added, 'missing', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');

  for (const reason of ['hidden', 'house', 'category', 'label', 'location', 'cycle', 'date', 'amenity', 'not_found', 'duplicate'] as const) {
    const message = refusalMessage(reason);
    assert.equal(message.length > 0, true);
    assert.equal(/\$|\b\d{3}-\d{3}-\d{4}\b|password|\bSSID\b/i.test(message), false);
  }
  for (const status of DEVICE_STATUSES) assert.equal(STATUS_LABEL[status].length > 0, true);
  for (const house of DEVICE_HOUSES) assert.equal(HOUSE_LABEL[house].includes('House'), true);
  for (const category of DEVICE_CATEGORIES) assert.equal(CATEGORY_LABEL[category].length > 0, true);
});

test('the engine and the desk invent no prices, secrets, or contribution tracking', () => {
  const engine = readFileSync(new URL('./device-health.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/DeviceHealthWatchDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution/i.test(source), false);
    assert.equal(/\bTodd\b/.test(source), false);
    assert.equal(/\$\d/.test(source), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(source), false);
    assert.equal(/50\/50/.test(source), false);
  }
  assert.equal(/\bdocument\b|\bwindow\b|\blocalStorage\b/.test(engine), false);
  assert.match(desk, /data-bot="device-health-watch-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /data-themes="alpine-pine fresh-snow"/);
  assert.match(desk, /data-bot="device-health-copy-checklist"/);
  assert.match(desk, /data-bot="device-health-export-csv"/);
  assert.match(desk, /data-bot="device-health-export-json"/);
  assert.match(desk, /data-bot="device-health-checklist"/);
  assert.match(desk, /data-bot="device-health-save"/);
  assert.match(desk, /data-bot=\{`device-health-starter-\$\{house\}`\}/);
  assert.match(desk, /data-bot=\{`device-health-house-\$\{house\}`\}/);
  assert.match(desk, /data-bot=\{`device-health-category-\$\{category\}`\}/);
  assert.match(desk, /data-bot=\{`device-health-status-\$\{status\}`\}/);
  assert.match(desk, /data-bot=\{`device-health-log-\$\{device\.id\}`\}/);
  assert.match(desk, /Log serviced today/);
  assert.match(desk, /visibleHouses\(hideLindon\)/);
  assert.match(desk, /<textarea/);
  assert.match(desk, /readOnly/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /font-display/);
  assert.match(desk, /--uml-ink/);
  assert.match(desk, /--uml-gold/);
  assert.match(desk, /--uml-danger/);
  assert.match(desk, /--uml-success/);
  assert.match(desk, /window\.localStorage/);
  assert.equal(desk.includes('AgentsHub'), false);
  assert.equal(/from ['"].*App['"]/.test(desk), false);
  assert.equal(/password|\bSSID\b/i.test(desk), false);
  for (const status of DEVICE_STATUSES) assert.equal(engine.includes(`'${status}'`), true);
});
