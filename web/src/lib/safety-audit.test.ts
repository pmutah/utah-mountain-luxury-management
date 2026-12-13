import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SafetyAuditDesk } from '../components/SafetyAuditDesk.tsx';
import {
  DUE_SOON_DAYS,
  EXPIRY_SOON_DAYS,
  SAFETY_CADENCE_DAYS,
  SAFETY_CHECKPOINTS,
  SAFETY_HONESTY_NOTICE,
  SAFETY_STORAGE_KEY,
  addSafetyCheckpoint,
  evaluateSafetyDevice,
  exportSafetyAuditCsv,
  exportSafetyAuditJson,
  formatSafetyAuditText,
  loadSafetyAudit,
  recordSafetyTest,
  removeSafetyCheckpoint,
  resetVisibleSafety,
  safetyKpis,
  saveSafetyAudit,
  scrubSafetyNote,
  setSafetyExpiration,
  setSafetyNote,
  starterSafetyDevices,
  type SafetyDevice,
  type SafetyHouseId,
  type SafetyKind,
  type SafetyStore,
  type SafetyWriteResult,
} from './safety-audit.ts';

const TODAY = '2026-06-01';
const libSource = readFileSync(new URL('./safety-audit.ts', import.meta.url), 'utf8');

function memory(initial?: string): SafetyStore & { raw(): string | null } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(SAFETY_STORAGE_KEY, initial);
  return {
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    raw() {
      return data.get(SAFETY_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: SafetyWriteResult): { devices: SafetyDevice[]; id: string } {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved checkpoint');
  return result;
}

function houseText(house: SafetyHouseId): string {
  return SAFETY_CHECKPOINTS.filter((device) => device.house === house)
    .map((device) => `${device.zone} ${device.label}`)
    .join('\n');
}

function shift(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const stamp = new Date(Date.UTC(year!, month! - 1, day!) + days * 86_400_000);
  return stamp.toISOString().slice(0, 10);
}

function sample(last: string | null, expires: string | null, cadence = 90, kind: SafetyKind = 'smoke_co'): SafetyDevice {
  return {
    id: 'river-lodge-smoke-co',
    house: 'river',
    kind,
    zone: 'Main Lodge sleeping wings and kitchen',
    label: 'Smoke and CO detector button test',
    cadenceDays: cadence,
    lastTestedIso: last,
    unitExpiresIso: expires,
    notes: '',
    starter: true,
  };
}

test('starter checkpoints are untested and carry no fake dates, phones, or prices', () => {
  assert.equal(SAFETY_STORAGE_KEY, 'uml-safety-audit-v1');
  assert.equal(SAFETY_CADENCE_DAYS.smoke_co, 90);
  assert.equal(SAFETY_CADENCE_DAYS.extinguisher, 90);
  assert.equal(SAFETY_CADENCE_DAYS.gfci, 90);
  assert.equal(SAFETY_CADENCE_DAYS.first_aid, 90);
  assert.equal(SAFETY_CADENCE_DAYS.egress, 180);
  assert.equal(DUE_SOON_DAYS, 14);
  assert.equal(EXPIRY_SOON_DAYS, 60);
  assert.ok(SAFETY_CHECKPOINTS.length >= 12);
  for (const device of SAFETY_CHECKPOINTS) {
    assert.equal(device.lastTestedIso, null);
    assert.equal(device.unitExpiresIso, null);
    assert.equal(device.notes, '');
    assert.equal(device.starter, true);
    assert.equal(device.cadenceDays, SAFETY_CADENCE_DAYS[device.kind]);
    const blob = `${device.zone} ${device.label} ${device.notes}`;
    assert.equal(blob.includes('$'), false);
    assert.equal(blob.includes('@'), false);
    assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
    assert.equal(/\b20\d{2}-\d{2}-\d{2}\b/.test(blob), false);
  }
  assert.equal(libSource.includes('uml-safety-audit-v1'), true);
  assert.equal(/partner spend|Todd\b|receipt total/i.test(libSource), false);
  const loaded = loadSafetyAudit(memory());
  assert.equal(loaded.length, SAFETY_CHECKPOINTS.length);
  assert.equal(loaded.every((device) => device.lastTestedIso === null && device.unitExpiresIso === null), true);
});

test('house zones stay on the house that actually has them', () => {
  const river = houseText('river');
  assert.match(river, /Main Lodge sleeping wings and kitchen/);
  assert.match(river, /Main Lodge kitchen/);
  assert.match(river, /Recreation Wing kitchenette and heated game garage/);
  assert.match(river, /Smoke and CO/);
  assert.match(river, /ABC fire extinguisher/);
  assert.match(river, /Hot tub and barrel sauna deck/);
  assert.match(river, /GFCI/);
  assert.match(river, /First-aid and canyon flashlight kit/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);

  const ranch = houseText('ranch');
  assert.match(ranch, /brick-fireplace/);
  assert.match(ranch, /Main kitchen/);
  assert.match(ranch, /Detached casita/);
  assert.match(ranch, /Detached casita kitchenette/);
  assert.match(ranch, /Game room/);
  assert.match(ranch, /Egress window latch/);
  assert.match(ranch, /Pergola hot tub/);
  assert.match(ranch, /First-aid kit/);
  assert.doesNotMatch(ranch, /barrel sauna|sauna|septic|ev charger|riverfront/i);

  const lindon = houseText('lindon');
  assert.match(lindon, /stone-fireplace/);
  assert.match(lindon, /barbecue grill patio/);
  assert.match(lindon, /Bathroom and kitchen/);
  assert.match(lindon, /GFCI/);
  assert.match(lindon, /First-aid kit/);
  assert.doesNotMatch(lindon, /hot tub|barrel sauna|sauna|septic|ev charger|game room/i);

  const kinds = (house: SafetyHouseId) => new Set(SAFETY_CHECKPOINTS.filter((device) => device.house === house).map((device) => device.kind));
  assert.equal(kinds('river').has('egress'), false);
  assert.equal(kinds('ranch').has('egress'), true);
  assert.equal(kinds('lindon').has('egress'), false);
  assert.equal(kinds('lindon').has('smoke_co'), true);
  assert.equal(kinds('river').has('gfci'), true);
});

test('UTC status math covers untested, verified, due soon, overdue, and expired hardware', () => {
  assert.equal(evaluateSafetyDevice(sample(null, null), TODAY), 'untested');
  assert.equal(evaluateSafetyDevice(sample(null, shift(TODAY, 10)), TODAY), 'untested');
  assert.equal(evaluateSafetyDevice(sample(null, shift(TODAY, -1)), TODAY), 'expired_hardware');
  assert.equal(evaluateSafetyDevice(sample(TODAY, null), TODAY), 'verified');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -11), null), TODAY), 'verified');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -(90 - 14)), null), TODAY), 'due_soon');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -90), null), TODAY), 'due_soon');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -91), null), TODAY), 'overdue');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -1), shift(TODAY, -1)), TODAY), 'expired_hardware');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -1), shift(TODAY, 60)), TODAY), 'due_soon');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -1), shift(TODAY, 61)), TODAY), 'verified');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -91), shift(TODAY, 10)), TODAY), 'overdue');
  assert.equal(evaluateSafetyDevice(sample(TODAY, TODAY), TODAY), 'due_soon');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -180), null, 180, 'egress'), TODAY), 'due_soon');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -181), null, 180, 'egress'), TODAY), 'overdue');
  assert.equal(evaluateSafetyDevice(sample(shift(TODAY, -165), null, 180, 'egress'), TODAY), 'verified');
  const bad = recordSafetyTest(starterSafetyDevices(), 'river-lodge-smoke-co', '2026-02-31');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'date');
});

test('hideLindon drops Lindon from checkpoints, KPIs, the audit sheet, CSV, and JSON', () => {
  const marked = SAFETY_CHECKPOINTS.map((device) =>
    device.house === 'lindon' ? { ...device, notes: 'HIDDEN-LINDON-MARKER' } : device,
  );
  const owner = safetyKpis(marked, { hideLindon: false, todayIso: TODAY });
  const partner = safetyKpis(marked, { hideLindon: true, todayIso: TODAY });
  assert.equal(owner.total, SAFETY_CHECKPOINTS.length);
  assert.equal(partner.total, SAFETY_CHECKPOINTS.filter((device) => device.house !== 'lindon').length);
  assert.ok(partner.total < owner.total);
  assert.equal(partner.untested, partner.total);
  assert.equal(starterSafetyDevices({ hideLindon: true }).some((device) => device.house === 'lindon'), false);

  const sheet = formatSafetyAuditText(marked, { hideLindon: true, todayIso: TODAY });
  const csv = exportSafetyAuditCsv(marked, { hideLindon: true, todayIso: TODAY });
  const json = exportSafetyAuditJson(marked, { hideLindon: true, todayIso: TODAY });
  for (const body of [sheet, csv, json]) {
    assert.equal(body.includes(SAFETY_HONESTY_NOTICE), true);
    assert.equal(/lindon/i.test(body), false);
    assert.equal(body.includes('HIDDEN-LINDON-MARKER'), false);
    assert.equal(body.includes('stone-fireplace'), false);
  }
  assert.match(sheet, /Life-Safety Audit Sheet/);
  assert.match(sheet, /Utah Mountain Ranch/);
  assert.match(sheet, /barrel sauna/i);
  const parsed = JSON.parse(json) as { partnerView: boolean; devices: Array<{ house: string }>; honesty: string };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.honesty, SAFETY_HONESTY_NOTICE);
  assert.equal(parsed.devices.some((device) => device.house === 'lindon'), false);
});

test('hideLindon save and reset keep Lindon rows and refuse Lindon edits', () => {
  const dated = starterSafetyDevices().map((device) =>
    device.id === 'lindon-hearth-smoke-co' ? { ...device, lastTestedIso: '2026-01-15', notes: 'hearth checked' } : device,
  );
  const added = must(
    addSafetyCheckpoint(dated, {
      house: 'lindon',
      kind: 'egress',
      zone: 'Bedroom window',
      label: 'Owner egress latch',
    }),
  );
  const store = memory();
  saveSafetyAudit(store, added.devices);
  const partner = loadSafetyAudit(store, { hideLindon: true });
  assert.equal(partner.some((device) => device.house === 'lindon'), false);

  const refusedTest = recordSafetyTest(partner, 'lindon-hearth-smoke-co', TODAY, { hideLindon: true });
  const refusedNote = setSafetyNote(added.devices, 'lindon-hearth-smoke-co', 'overwrite', { hideLindon: true });
  const refusedExpiry = setSafetyExpiration(added.devices, 'lindon-hearth-smoke-co', TODAY, { hideLindon: true });
  const refusedAdd = addSafetyCheckpoint(partner, { house: 'lindon', kind: 'gfci', zone: 'Bath', label: 'GFCI' }, { hideLindon: true });
  const refusedRemove = removeSafetyCheckpoint(added.devices, 'lindon-hearth-smoke-co', { hideLindon: true });
  const refusedCustom = removeSafetyCheckpoint(added.devices, added.id, { hideLindon: true });
  for (const result of [refusedTest, refusedNote, refusedExpiry, refusedAdd, refusedRemove, refusedCustom]) {
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'hidden');
  }

  const recorded = must(recordSafetyTest(partner, 'river-lodge-smoke-co', TODAY, { hideLindon: true }));
  saveSafetyAudit(store, recorded.devices, { hideLindon: true });
  resetVisibleSafety(store, { hideLindon: true });

  const raw = store.raw();
  assert.ok(raw);
  const file = JSON.parse(raw!) as { devices: Array<Record<string, unknown>> };
  const lindon = file.devices.filter((device) => device.house === 'lindon');
  const hearth = lindon.find((device) => device.id === 'lindon-hearth-smoke-co');
  assert.ok(hearth);
  assert.equal(hearth?.lastTestedIso, '2026-01-15');
  assert.equal(hearth?.notes, 'hearth checked');
  assert.equal(lindon.some((device) => device.id === added.id && device.label === 'Owner egress latch'), true);
  const river = file.devices.find((device) => device.id === 'river-lodge-smoke-co');
  assert.equal(river?.lastTestedIso, null);
  assert.equal(file.devices.some((device) => device.house === 'lindon' && device.lastTestedIso === TODAY), false);
});

test('the scrubber strips phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const phone = scrubSafetyNote('Call (801) 555-0199 after the button test', 'river');
  assert.equal(phone.includes('555-0199'), false);
  assert.match(phone, /button test/);

  const email = scrubSafetyNote('Send the log to desk@example.com tonight', 'ranch');
  assert.equal(email.includes('desk@example.com'), false);
  assert.equal(email.includes('@'), false);

  const price = scrubSafetyNote('Replacement quote is $42.50 plus 15 dollars', 'lindon');
  assert.equal(price.includes('$'), false);
  assert.equal(/42\.50|15 dollars/i.test(price), false);

  const code = scrubSafetyNote('door code 4481 stays off the card', 'river');
  assert.equal(code.includes('4481'), false);
  assert.equal(/door code/i.test(code), false);

  const wifi = scrubSafetyNote('wifi password CanyonGuest is not for this log', 'ranch');
  assert.equal(/CanyonGuest|password/i.test(wifi), false);

  assert.equal(/fenced yard/i.test(scrubSafetyNote('Meet at the fenced yard', 'river')), false);
  assert.equal(/pool table/i.test(scrubSafetyNote('Move the pool table', 'river')), false);
  assert.equal(/arcade/i.test(scrubSafetyNote('Unplug the arcade cabinet', 'river')), false);
  assert.match(scrubSafetyNote('barrel sauna deck GFCI', 'river'), /barrel sauna/i);

  assert.equal(/sauna/i.test(scrubSafetyNote('Check the barrel sauna', 'ranch')), false);
  assert.equal(/septic/i.test(scrubSafetyNote('septic alarm chirped', 'ranch')), false);
  assert.equal(/ev charger/i.test(scrubSafetyNote('EV charger breaker', 'ranch')), false);
  assert.equal(/riverfront/i.test(scrubSafetyNote('Walk the riverfront path', 'ranch')), false);
  assert.match(scrubSafetyNote('pergola hot tub GFCI', 'ranch'), /pergola hot tub/i);

  assert.equal(/hot tub/i.test(scrubSafetyNote('The hot tub GFCI tripped', 'lindon')), false);
  assert.equal(/game room/i.test(scrubSafetyNote('game room latch sticks', 'lindon')), false);
  assert.equal(/sauna/i.test(scrubSafetyNote('barrel sauna door', 'lindon')), false);
  assert.match(scrubSafetyNote('stone-fireplace hearth', 'lindon'), /stone-fireplace/);
});

test('corrupt JSON in localStorage recovers to starter defaults', () => {
  const samples = ['{', 'null', '[]', '{"devices":{}}', 'not-json', '{"version":1,"devices":[1, "nope", null]}'];
  for (const bad of samples) {
    const store = memory(bad);
    const loaded = loadSafetyAudit(store);
    assert.equal(loaded.length, SAFETY_CHECKPOINTS.length);
    assert.equal(
      loaded.every((device) => device.lastTestedIso === null && device.unitExpiresIso === null && device.notes === ''),
      true,
    );
    assert.equal(store.raw(), bad);
    const partner = loadSafetyAudit(store, { hideLindon: true });
    assert.equal(partner.some((device) => device.house === 'lindon'), false);
    assert.equal(partner.length, SAFETY_CHECKPOINTS.filter((device) => device.house !== 'lindon').length);
    assert.equal(store.raw(), bad);
  }
});

test('recording tests, adding checkpoints, and removing customs persist while starters stay', () => {
  const store = memory();
  const recorded = must(recordSafetyTest(starterSafetyDevices(), 'ranch-kitchen-extinguisher', '2026-06-01'));
  const dated = must(setSafetyExpiration(recorded.devices, 'ranch-kitchen-extinguisher', '2027-04-01'));
  const noted = must(setSafetyNote(dated.devices, 'ranch-kitchen-extinguisher', 'Gauge in the green'));
  assert.equal(noted.devices.find((device) => device.id === 'ranch-kitchen-extinguisher')?.notes, 'Gauge in the green');
  const scrubbed = must(setSafetyNote(noted.devices, 'river-first-aid', 'Call 801-555-0100 after restock', {}));
  assert.equal(scrubbed.devices.find((device) => device.id === 'river-first-aid')?.notes.includes('801'), false);
  const added = must(
    addSafetyCheckpoint(scrubbed.devices, {
      house: 'ranch',
      kind: 'gfci',
      zone: 'Garage utility sink',
      label: 'GFCI test button',
    }),
  );
  assert.equal(added.devices.find((device) => device.id === added.id)?.lastTestedIso, null);
  assert.equal(added.devices.find((device) => device.id === added.id)?.starter, false);
  saveSafetyAudit(store, added.devices);
  const blocked = removeSafetyCheckpoint(added.devices, 'ranch-kitchen-extinguisher');
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'starter');
  assert.equal(blocked.devices.some((device) => device.id === 'ranch-kitchen-extinguisher'), true);
  const removed = must(removeSafetyCheckpoint(added.devices, added.id));
  assert.equal(removed.devices.some((device) => device.id === added.id), false);
  saveSafetyAudit(store, removed.devices);
  const loaded = loadSafetyAudit(store, { todayIso: TODAY });
  const extinguisher = loaded.find((device) => device.id === 'ranch-kitchen-extinguisher');
  assert.equal(extinguisher?.lastTestedIso, '2026-06-01');
  assert.equal(extinguisher?.unitExpiresIso, '2027-04-01');
  assert.equal(extinguisher?.notes, 'Gauge in the green');
  assert.equal(extinguisher?.starter, true);
  assert.equal(loaded.some((device) => device.id === added.id), false);
  assert.equal(loaded.length, SAFETY_CHECKPOINTS.length);
  assert.equal(evaluateSafetyDevice(extinguisher!, TODAY), 'verified');
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  const quoted = must(
    addSafetyCheckpoint(starterSafetyDevices(), {
      house: 'river',
      kind: 'extinguisher',
      zone: 'Kitchen, "west wall"',
      label: '=HYPERLINK("http://evil.test")',
    }),
  );
  const withNote = must(setSafetyNote(quoted.devices, quoted.id, '+cmd'));
  const atRow = must(
    addSafetyCheckpoint(withNote.devices, {
      house: 'ranch',
      kind: 'egress',
      zone: '@loading dock',
      label: '-side latch',
    }),
  );
  const csv = exportSafetyAuditCsv(atRow.devices, { todayIso: TODAY, hideLindon: true });
  assert.match(csv, /"Kitchen, ""west wall"""/);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/evil\.test""\)"/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'@loading dock/);
  assert.match(csv, /'-side latch/);
  assert.equal(csv.includes(SAFETY_HONESTY_NOTICE), true);
  assert.equal(/lindon/i.test(csv), false);
  assert.equal(csv.startsWith('row_type,id,house,'), true);
  assert.equal(csv.includes('\r\n'), true);
});

test('the desk renders for the owner and hides Lindon in the partner view', () => {
  const owner = renderToStaticMarkup(createElement(SafetyAuditDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(SafetyAuditDesk, { hideLindon: true, todayIso: TODAY }));
  const ownerTotal = SAFETY_CHECKPOINTS.length;
  const partnerTotal = SAFETY_CHECKPOINTS.filter((device) => device.house !== 'lindon').length;

  assert.match(owner, /data-bot="safety-audit-desk"/);
  assert.match(owner, /data-partner="false"/);
  assert.match(owner, new RegExp(`data-kpi-total="${ownerTotal}"`));
  assert.match(owner, new RegExp(`data-kpi-untested="${ownerTotal}"`));
  assert.match(owner, /Lindon/);
  assert.match(owner, /stone-fireplace/);
  assert.equal(owner.includes(SAFETY_HONESTY_NOTICE), true);
  assert.match(owner, /Record Test Today/);
  assert.match(owner, /Add Safety Checkpoint/);
  assert.match(owner, /Copy Audit Sheet/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Total Checkpoints/);
  assert.match(owner, /Overdue\/Expired/);

  assert.match(partner, /data-bot="safety-audit-desk"/);
  assert.match(partner, /data-partner="true"/);
  assert.match(partner, new RegExp(`data-kpi-total="${partnerTotal}"`));
  assert.match(partner, new RegExp(`data-kpi-untested="${partnerTotal}"`));
  assert.equal(partner.includes(SAFETY_HONESTY_NOTICE), true);
  assert.equal(/lindon/i.test(partner), false);
  assert.equal(partner.includes('stone-fireplace'), false);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /brick-fireplace/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Record Test Today/);
  assert.doesNotMatch(partner, /fenced yard|pool table|arcade/i);
});
