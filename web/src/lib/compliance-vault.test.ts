import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  COMPLIANCE_HOUSES,
  COMPLIANCE_ITEMS,
  COMPLIANCE_STORAGE_KEY,
  complianceAlerts,
  complianceCatalog,
  complianceCounts,
  complianceRows,
  complianceStatusSummary,
  daysUntilRenewal,
  emptyVault,
  exportComplianceCsv,
  exportComplianceJson,
  isIsoDate,
  itemApplies,
  itemLabel,
  loadVault,
  publishesHotTub,
  publishesSauna,
  publishesSeptic,
  renewalStatus,
  saveVault,
  scrubComplianceNote,
  setRenewal,
  type ComplianceHouseId,
  type ComplianceItemId,
  type ComplianceQuery,
  type ComplianceVaultState,
  type KeyValueStore,
  type RenewalStatus,
} from './compliance-vault.ts';

const TODAY = '2026-01-01';
const DASH = ' \u2014 ';

function memory(initial?: string): KeyValueStore {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(COMPLIANCE_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
  };
}

function publishedBlob(house: ComplianceHouseId): string {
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

function mustSet(
  state: ComplianceVaultState,
  input: { house: ComplianceHouseId; item: ComplianceItemId; renewsOn: string | null; note?: string },
  opts?: { hideLindon?: boolean },
): ComplianceVaultState {
  const result = setRenewal(state, input, opts);
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved renewal');
  return result.state;
}

function query(partial: Partial<ComplianceQuery> & { todayIso?: string } = {}): ComplianceQuery {
  return { todayIso: TODAY, ...partial };
}

function itemsFor(house: ComplianceHouseId): ComplianceItemId[] {
  return complianceCatalog()
    .filter((slot) => slot.house === house)
    .map((slot) => slot.item);
}

test('amenity items follow the published house and never attach a sauna or septic to Lindon', () => {
  const core: ComplianceItemId[] = [
    'str_permit_license',
    'utah_trt_tax_filing',
    'property_liability_insurance',
    'smoke_co_detectors',
    'fire_extinguishers',
  ];
  for (const house of COMPLIANCE_HOUSES) {
    const blob = publishedBlob(house);
    const expectSpa = /\bhot tub\b/i.test(blob) || /\bsauna\b/i.test(blob);
    const expectSeptic = /\bseptic\b/i.test(blob);
    assert.equal(itemApplies(house, 'hot_tub_sauna_safety'), expectSpa);
    assert.equal(itemApplies(house, 'septic_inspection'), expectSeptic);
    assert.equal(publishesHotTub(house), /\bhot tub\b/i.test(blob));
    assert.equal(publishesSauna(house), /\bsauna\b/i.test(blob));
    assert.equal(publishesSeptic(house), expectSeptic);
    for (const item of core) assert.equal(itemApplies(house, item), true);
  }

  assert.equal(/\bhot tub\b/i.test(publishedBlob('river')) && /\bsauna\b/i.test(publishedBlob('river')), true);
  assert.equal(/\bseptic\b/i.test(publishedBlob('river')), true);
  assert.equal(/\bhot tub\b/i.test(publishedBlob('ranch')), true);
  assert.equal(/\bsauna\b/i.test(publishedBlob('ranch')), false);
  assert.equal(/\bseptic\b/i.test(publishedBlob('ranch')), false);
  assert.equal(/\bhot tub\b|\bsauna\b|\bseptic\b/i.test(publishedBlob('lindon')), false);

  assert.deepEqual(itemsFor('river'), [...core, 'hot_tub_sauna_safety', 'septic_inspection']);
  assert.deepEqual(itemsFor('ranch'), [...core, 'hot_tub_sauna_safety']);
  assert.deepEqual(itemsFor('lindon'), core);
  assert.equal(complianceCatalog().length, 18);
  assert.equal(complianceCatalog({ hideLindon: true }).length, 13);
  assert.equal(complianceCatalog({ hideLindon: true }).some((slot) => slot.house === 'lindon'), false);
  assert.equal(itemLabel('river', 'hot_tub_sauna_safety'), 'Hot tub and sauna safety');
  assert.equal(itemLabel('ranch', 'hot_tub_sauna_safety'), 'Hot tub safety');
  assert.equal(/sauna/i.test(itemLabel('ranch', 'hot_tub_sauna_safety')), false);
  assert.equal(/sauna|septic|hot tub/i.test(itemLabel('lindon', 'str_permit_license')), false);

  const ranchSeptic = setRenewal(emptyVault(), { house: 'ranch', item: 'septic_inspection', renewsOn: '2026-07-01' });
  const lindonSpa = setRenewal(emptyVault(), { house: 'lindon', item: 'hot_tub_sauna_safety', renewsOn: '2026-07-01' });
  const lindonSeptic = setRenewal(emptyVault(), { house: 'lindon', item: 'septic_inspection', renewsOn: '2026-07-01' });
  assert.equal(ranchSeptic.ok, false);
  assert.equal(ranchSeptic.ok ? '' : ranchSeptic.reason, 'not_applicable');
  assert.equal(lindonSpa.ok, false);
  assert.equal(lindonSeptic.ok, false);
  const fresh = emptyVault();
  assert.equal(setRenewal(fresh, { house: 'ranch', item: 'septic_inspection', renewsOn: '2026-07-01' }).state, fresh);
  assert.equal(setRenewal(fresh, { house: 'lindon', item: 'hot_tub_sauna_safety', renewsOn: '2026-07-01' }).state, fresh);
});

test('a new vault is unrecorded and does not invent dates, permit ids, or premiums', () => {
  const state = emptyVault();
  assert.equal(state.version, 1);
  assert.equal(state.records.length, 18);
  assert.equal(state.records.every((record) => record.renewsOn === null && record.note === ''), true);
  const rows = complianceRows(state, query());
  assert.equal(rows.length, 18);
  assert.equal(rows.every((row) => row.status === 'unrecorded' && row.renewsOn === null && row.daysUntil === null), true);
  const counts = complianceCounts(rows);
  assert.deepEqual(counts, { overdue: 0, due_30_days: 0, due_90_days: 0, current: 0, unrecorded: 18 });
  const summary = complianceStatusSummary(state, query());
  const csv = exportComplianceCsv(state, query());
  const json = exportComplianceJson(state, query());
  for (const body of [summary, csv, json]) {
    assert.equal(body.includes('$'), false);
    assert.doesNotMatch(body, /\b\d{3}-\d{2}-\d{4}\b/);
    assert.doesNotMatch(body, /\b(?:POL|PERMIT|LIC)[- ]?\d+/i);
    assert.doesNotMatch(body, /\bpremium\b/i);
    assert.doesNotMatch(body, /\bpolicy\s*(?:number|no|#)/i);
    assert.doesNotMatch(body, /\bpermit\s*(?:number|id|#)/i);
  }
  const parsed = JSON.parse(json) as { rows: Array<Record<string, unknown>>; counts: { unrecorded: number } };
  assert.equal(parsed.counts.unrecorded, 18);
  for (const row of parsed.rows) {
    assert.equal(row.renewsOn, null);
    assert.equal('policyNumber' in row, false);
    assert.equal('permitId' in row, false);
    assert.equal('premium' in row, false);
    assert.equal('price' in row, false);
  }
  const lib = readFileSync(new URL('./compliance-vault.ts', import.meta.url), 'utf8');
  assert.equal(lib.includes(COMPLIANCE_STORAGE_KEY), true);
  assert.doesNotMatch(lib, /\$\s?\d{2,}(?:\.\d{2})?/);
  assert.doesNotMatch(lib, /\bPOL-\d+/);
  assert.doesNotMatch(lib, /\b(?:policy|permit)\s*(?:number|#)\s*[:=]\s*\S+/i);
});

test('countdown buckets are overdue, due within 30, due within 90, and current', () => {
  const today = '2026-01-01';
  const cases: Array<{ date: string | null; status: RenewalStatus; days: number | null }> = [
    { date: null, status: 'unrecorded', days: null },
    { date: '2025-12-31', status: 'overdue', days: -1 },
    { date: '2026-01-01', status: 'due_30_days', days: 0 },
    { date: '2026-01-31', status: 'due_30_days', days: 30 },
    { date: '2026-02-01', status: 'due_90_days', days: 31 },
    { date: '2026-04-01', status: 'due_90_days', days: 90 },
    { date: '2026-04-02', status: 'current', days: 91 },
  ];
  for (const entry of cases) {
    assert.equal(renewalStatus(entry.date, today), entry.status);
    assert.equal(daysUntilRenewal(entry.date, today), entry.days);
  }
  assert.equal(renewalStatus('2026-02-31', today), 'unrecorded');
  assert.equal(renewalStatus('01/01/2026', today), 'unrecorded');
  assert.equal(renewalStatus('2026-01-01T00:00:00Z', today), 'unrecorded');
  assert.equal(isIsoDate('2024-02-29'), true);
  assert.equal(isIsoDate('2025-02-29'), false);
  assert.equal(isIsoDate('2026-1-01'), false);

  let state = emptyVault();
  state = mustSet(state, { house: 'river', item: 'str_permit_license', renewsOn: '2025-12-31' });
  state = mustSet(state, { house: 'river', item: 'utah_trt_tax_filing', renewsOn: '2026-01-01' });
  state = mustSet(state, { house: 'river', item: 'property_liability_insurance', renewsOn: '2026-01-31' });
  state = mustSet(state, { house: 'river', item: 'smoke_co_detectors', renewsOn: '2026-02-01' });
  state = mustSet(state, { house: 'river', item: 'fire_extinguishers', renewsOn: '2026-04-01' });
  state = mustSet(state, { house: 'river', item: 'hot_tub_sauna_safety', renewsOn: '2026-04-02' });
  const rows = complianceRows(state, query({ house: 'river', todayIso: today }));
  const byItem = new Map(rows.map((row) => [row.item, row]));
  assert.equal(byItem.get('str_permit_license')?.status, 'overdue');
  assert.equal(byItem.get('str_permit_license')?.daysUntil, -1);
  assert.equal(byItem.get('utah_trt_tax_filing')?.status, 'due_30_days');
  assert.equal(byItem.get('utah_trt_tax_filing')?.daysUntil, 0);
  assert.equal(byItem.get('property_liability_insurance')?.status, 'due_30_days');
  assert.equal(byItem.get('smoke_co_detectors')?.status, 'due_90_days');
  assert.equal(byItem.get('smoke_co_detectors')?.daysUntil, 31);
  assert.equal(byItem.get('fire_extinguishers')?.status, 'due_90_days');
  assert.equal(byItem.get('fire_extinguishers')?.daysUntil, 90);
  assert.equal(byItem.get('hot_tub_sauna_safety')?.status, 'current');
  assert.equal(byItem.get('hot_tub_sauna_safety')?.daysUntil, 91);
  assert.equal(byItem.get('septic_inspection')?.status, 'unrecorded');
  const counts = complianceCounts(rows);
  assert.equal(counts.overdue, 1);
  assert.equal(counts.due_30_days, 2);
  assert.equal(counts.due_90_days, 2);
  assert.equal(counts.current, 1);
  assert.equal(counts.unrecorded, 1);
  assert.equal(counts.overdue + counts.due_30_days + counts.due_90_days + counts.current + counts.unrecorded, rows.length);

  const dueToday = complianceStatusSummary(state, query({ house: 'river', todayIso: today }));
  assert.match(dueToday, /Utah transient room tax filing — Due within 30 days — 2026-01-01 — due today/);
  assert.match(dueToday, /STR permit or license — Overdue — 2025-12-31 — 1 day overdue/);
  const alerts = complianceAlerts(rows);
  assert.equal(alerts[0]?.status, 'overdue');
  assert.equal(alerts.some((alert) => alert.status === 'current'), false);
  assert.equal(alerts.some((alert) => alert.item === 'septic_inspection' && alert.status === 'unrecorded'), true);
  assert.equal(alerts.some((alert) => alert.item === 'hot_tub_sauna_safety'), false);
});

test('an invalid date is refused and clearing a date returns to unrecorded', () => {
  const start = emptyVault();
  const bad = setRenewal(start, { house: 'river', item: 'smoke_co_detectors', renewsOn: '2026-13-40', note: 'Hall' });
  assert.equal(bad.ok, false);
  assert.equal(bad.ok ? '' : bad.reason, 'invalid_date');
  assert.equal(bad.state, start);
  const slash = setRenewal(start, { house: 'river', item: 'smoke_co_detectors', renewsOn: '12/01/2026' });
  assert.equal(slash.ok, false);
  assert.equal(slash.state, start);
  const stamped = setRenewal(start, { house: 'ranch', item: 'fire_extinguishers', renewsOn: '2026-08-01T00:00:00.000Z' });
  assert.equal(stamped.ok, false);

  const dated = mustSet(start, { house: 'river', item: 'smoke_co_detectors', renewsOn: ' 2026-12-01 ', note: 'Upstairs' });
  const kept = complianceRows(dated, query({ house: 'river' })).find((row) => row.item === 'smoke_co_detectors');
  assert.equal(kept?.renewsOn, '2026-12-01');
  assert.equal(kept?.note, 'Upstairs');
  const cleared = mustSet(dated, { house: 'river', item: 'smoke_co_detectors', renewsOn: '   ', note: 'Upstairs' });
  const open = complianceRows(cleared, query({ house: 'river' })).find((row) => row.item === 'smoke_co_detectors');
  assert.equal(open?.renewsOn, null);
  assert.equal(open?.status, 'unrecorded');
  assert.equal(open?.daysUntil, null);
  assert.equal(open?.note, 'Upstairs');
  const sibling = complianceRows(cleared, query({ house: 'ranch' })).find((row) => row.item === 'fire_extinguishers');
  assert.equal(sibling?.status, 'unrecorded');
  assert.equal(sibling?.renewsOn, null);
});

test('notes lose SSNs, account numbers, door codes, and Wi-Fi passwords', () => {
  assert.equal(scrubComplianceNote('Hall extinguisher tagged for service.'), 'Hall extinguisher tagged for service.');
  assert.equal(scrubComplianceNote('SSN 123-45-6789 on the form'), 'SSN [removed] on the form');
  assert.equal(scrubComplianceNote('ssn 123 45 6789'), 'ssn [removed]');
  assert.equal(scrubComplianceNote('123-\u200B45-6789'), '[removed]');
  assert.equal(scrubComplianceNote('Call about account number 123456789012 tomorrow'), 'Call about [removed] tomorrow');
  assert.equal(scrubComplianceNote('routing 124000054'), '[removed]');
  assert.equal(scrubComplianceNote('acct # 99887766'), '[removed]');
  assert.equal(scrubComplianceNote('Door code: 4481 stays private'), '[removed] stays private');
  assert.equal(scrubComplianceNote('door code is 9999'), '[removed]');
  assert.equal(scrubComplianceNote('Wi-Fi password: Alpine-Trail'), '[removed]');
  assert.equal(scrubComplianceNote('wifi password is secret123'), '[removed]');
  assert.doesNotMatch(scrubComplianceNote('password is hunter2'), /hunter2/);

  const poisoned = 'SSN 123-45-6789 account number 123456789012 door code 4481 Wi-Fi password: Alpine-Trail';
  const state = mustSet(emptyVault(), { house: 'river', item: 'fire_extinguishers', renewsOn: '2026-03-02', note: poisoned });
  const view = query({ house: 'river' });
  const row = complianceRows(state, view).find((item) => item.item === 'fire_extinguishers');
  const packed = `${row?.note}\n${complianceStatusSummary(state, view)}\n${exportComplianceCsv(state, view)}\n${exportComplianceJson(state, view)}`;
  assert.match(row?.note ?? '', /\[removed\]/);
  assert.doesNotMatch(packed, /123-45-6789|123456789012|4481|Alpine-Trail|secret123/i);
  assert.match(complianceStatusSummary(state, view), /Fire extinguishers — Due within 90 days — 2026-03-02 — 60 days/);
});

test('hideLindon drops Lindon rows, counts, alerts, and exports', () => {
  let state = emptyVault();
  state = mustSet(state, { house: 'lindon', item: 'property_liability_insurance', renewsOn: '2020-01-01', note: 'Owner binder' });
  state = mustSet(state, { house: 'river', item: 'str_permit_license', renewsOn: '2026-06-11', note: 'Canyon file' });
  state = mustSet(state, { house: 'ranch', item: 'hot_tub_sauna_safety', renewsOn: '2026-08-15', note: 'Pergola' });
  const today = '2026-06-01';
  const ownerRows = complianceRows(state, query({ todayIso: today }));
  const partnerRows = complianceRows(state, query({ todayIso: today, hideLindon: true }));
  assert.equal(ownerRows.some((row) => row.house === 'lindon'), true);
  assert.equal(partnerRows.some((row) => row.house === 'lindon'), false);
  assert.equal(partnerRows.length, 13);
  assert.equal(ownerRows.length, 18);

  const ownerCounts = complianceCounts(ownerRows);
  const partnerCounts = complianceCounts(partnerRows);
  assert.equal(ownerCounts.overdue, 1);
  assert.equal(partnerCounts.overdue, 0);
  assert.equal(partnerCounts.due_30_days, 1);
  assert.equal(partnerCounts.due_90_days, 1);
  assert.equal(partnerCounts.current, 0);
  assert.equal(partnerCounts.unrecorded, 11);
  assert.equal(ownerCounts.unrecorded + ownerCounts.overdue + ownerCounts.due_30_days + ownerCounts.due_90_days + ownerCounts.current, 18);

  const partnerAlerts = complianceAlerts(partnerRows);
  assert.equal(partnerAlerts.some((alert) => alert.house === 'lindon'), false);
  assert.equal(partnerAlerts.some((alert) => alert.note !== undefined), false);
  assert.equal(JSON.stringify(partnerAlerts).toLowerCase().includes('lindon'), false);
  assert.equal(JSON.stringify(partnerAlerts).includes('Owner binder'), false);

  const partnerQuery = query({ todayIso: today, hideLindon: true });
  for (const body of [
    complianceStatusSummary(state, partnerQuery),
    exportComplianceCsv(state, partnerQuery),
    exportComplianceJson(state, partnerQuery),
    JSON.stringify(partnerRows),
    JSON.stringify(partnerCounts),
  ]) {
    assert.equal(body.toLowerCase().includes('lindon'), false);
    assert.equal(body.includes('Owner binder'), false);
    assert.equal(body.includes('2020-01-01'), false);
  }

  const forced = exportComplianceJson(state, query({ todayIso: today, hideLindon: true, house: 'lindon' }));
  const forcedCsv = exportComplianceCsv(state, query({ todayIso: today, hideLindon: true, house: 'lindon' }));
  assert.equal(forced.toLowerCase().includes('lindon'), false);
  assert.equal(forcedCsv.toLowerCase().includes('lindon'), false);
  assert.equal((JSON.parse(forced) as { rows: unknown[] }).rows.length, 0);
  assert.equal(complianceRows(state, query({ todayIso: today, hideLindon: true, house: 'lindon' })).length, 0);

  const ranchOnly = complianceStatusSummary(state, query({ todayIso: today, hideLindon: true, house: 'ranch' }));
  assert.match(ranchOnly, /Ranch House/);
  assert.equal(/River House|sauna|septic/i.test(ranchOnly), false);
  assert.match(ranchOnly, /Hot tub safety/);
});

test('a partner save leaves Lindon entries on disk untouched', () => {
  const seeded = {
    version: 1,
    records: [
      {
        house: 'lindon',
        item: 'str_permit_license',
        renewsOn: '2027-11-01',
        note: 'City file, not a secret.',
        source: 'clerk',
      },
      { house: 'river', item: 'str_permit_license', renewsOn: null, note: 'Old river note' },
    ],
  };
  const store = memory(JSON.stringify(seeded));
  const partner = loadVault(store, { hideLindon: true });
  assert.equal(JSON.stringify(partner).toLowerCase().includes('lindon'), false);
  assert.equal(partner.records.some((record) => record.house === 'lindon'), false);
  assert.equal(JSON.stringify(partner).includes('City file, not a secret.'), false);
  assert.equal(JSON.stringify(partner).includes('clerk'), false);

  const hidden = setRenewal(
    partner,
    { house: 'lindon', item: 'fire_extinguishers', renewsOn: '2026-07-01', note: 'should not stick' },
    { hideLindon: true },
  );
  assert.equal(hidden.ok, false);
  assert.equal(hidden.ok ? '' : hidden.reason, 'hidden');
  assert.equal(hidden.state, partner);

  const edited = mustSet(
    partner,
    { house: 'ranch', item: 'smoke_co_detectors', renewsOn: '2026-08-15', note: 'Upstairs hall' },
    { hideLindon: true },
  );
  saveVault(store, edited, { hideLindon: true });
  const raw = JSON.parse(store.getItem(COMPLIANCE_STORAGE_KEY) ?? '{}') as {
    records: Array<Record<string, unknown>>;
  };
  const lindon = raw.records.find((record) => record.house === 'lindon' && record.item === 'str_permit_license');
  assert.ok(lindon);
  assert.equal(lindon?.renewsOn, '2027-11-01');
  assert.equal(lindon?.note, 'City file, not a secret.');
  assert.equal(lindon?.source, 'clerk');
  const ranch = raw.records.find((record) => record.house === 'ranch' && record.item === 'smoke_co_detectors');
  assert.equal(ranch?.renewsOn, '2026-08-15');
  assert.equal(ranch?.note, 'Upstairs hall');
  assert.equal(store.getItem(COMPLIANCE_STORAGE_KEY)?.includes('should not stick'), false);

  const again = loadVault(store, { hideLindon: true });
  assert.equal(again.records.some((record) => record.house === 'lindon'), false);
  assert.equal(JSON.stringify(again).includes('City file'), false);
  const owner = loadVault(store);
  const ownerLindon = owner.records.find((record) => record.house === 'lindon' && record.item === 'str_permit_license');
  assert.equal(ownerLindon?.renewsOn, '2027-11-01');
  assert.equal(ownerLindon?.note, 'City file, not a secret.');
  const ownerRanch = owner.records.find((record) => record.house === 'ranch' && record.item === 'smoke_co_detectors');
  assert.equal(ownerRanch?.renewsOn, '2026-08-15');

  const forgottenFlag = memory(JSON.stringify(seeded));
  saveVault(forgottenFlag, partner);
  const still = JSON.parse(forgottenFlag.getItem(COMPLIANCE_STORAGE_KEY) ?? '{}') as {
    records: Array<Record<string, unknown>>;
  };
  const kept = still.records.find((record) => record.house === 'lindon');
  assert.equal(kept?.note, 'City file, not a secret.');
  assert.equal(kept?.source, 'clerk');
});

test('the status summary, CSV, and JSON stay house-scoped and copyable', () => {
  const state = mustSet(emptyVault(), {
    house: 'ranch',
    item: 'fire_extinguishers',
    renewsOn: '2026-01-31',
    note: 'Kitchen, hall',
  });
  const ranchQuery = query({ house: 'ranch', hideLindon: true });
  const expected = [
    'Utah Mountain Luxury',
    'Compliance Status Summary',
    'As of 2026-01-01',
    '',
    'Ranch House',
    `STR permit or license${DASH}Unrecorded`,
    `Utah transient room tax filing${DASH}Unrecorded`,
    `Property liability insurance${DASH}Unrecorded`,
    `Smoke and CO detectors${DASH}Unrecorded`,
    `Fire extinguishers${DASH}Due within 30 days${DASH}2026-01-31${DASH}30 days${DASH}Kitchen, hall`,
    `Hot tub safety${DASH}Unrecorded`,
    '',
    'Counts',
    'Unrecorded: 5',
    'Overdue: 0',
    'Due within 30 days: 1',
    'Due within 90 days: 0',
    'Current: 0',
  ].join('\n') + '\n';
  assert.equal(complianceStatusSummary(state, ranchQuery), expected);
  assert.equal(/sauna|septic|lindon/i.test(expected), false);

  const csv = exportComplianceCsv(state, ranchQuery);
  assert.match(csv, /^house,item,label,status,renews_on,days_until,note\n/);
  assert.match(csv, /ranch,fire_extinguishers,Fire extinguishers,due_30_days,2026-01-31,30,"Kitchen, hall"/);
  assert.equal(csv.split('\n').filter((line) => line.startsWith('ranch,')).length, 6);
  assert.equal(/lindon|river,/i.test(csv), false);
  assert.equal(csv.includes('Septic inspection'), false);
  assert.equal(csv.includes('Hot tub and sauna safety'), false);
  assert.match(csv, /Hot tub safety/);
  assert.equal(csv.includes('$'), false);

  const parsed = JSON.parse(exportComplianceJson(state, ranchQuery)) as {
    version: number;
    asOf: string;
    partnerView: boolean;
    house: string;
    counts: { due_30_days: number; unrecorded: number };
    rows: Array<{ item: string; renewsOn: string | null }>;
  };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.asOf, TODAY);
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.house, 'ranch');
  assert.equal(parsed.counts.due_30_days, 1);
  assert.equal(parsed.counts.unrecorded, 5);
  assert.equal(parsed.rows.length, 6);
  assert.equal(parsed.rows.filter((row) => row.renewsOn === '2026-01-31').length, 1);
  assert.equal(JSON.stringify(parsed).toLowerCase().includes('lindon'), false);
  assert.equal('hideLindon' in parsed, false);
});

test('corrupt storage opens as an empty unrecorded vault', () => {
  for (const raw of ['{', 'null', '[]', '{"version":2,"records":[]}', '{"version":1}', '{"version":1,"records":{}}']) {
    const loaded = loadVault(memory(raw));
    assert.equal(loaded.records.length, 18);
    assert.equal(loaded.records.every((record) => record.renewsOn === null), true);
    const counts = complianceCounts(complianceRows(loaded, query()));
    assert.equal(counts.unrecorded, 18);
    assert.equal(counts.overdue, 0);
  }
  const dropped = loadVault(
    memory(
      JSON.stringify({
        version: 1,
        records: [
          { house: 'lindon', item: 'septic_inspection', renewsOn: '2026-05-01', note: 'does not belong' },
          { house: 'lindon', item: 'hot_tub_sauna_safety', renewsOn: '2026-05-01', note: 'no spa' },
          { house: 'ranch', item: 'septic_inspection', renewsOn: '2026-05-01', note: 'no septic' },
          { house: 'river', item: 'not_a_real_item', renewsOn: '2026-05-01', note: 'nope' },
        ],
      }),
    ),
  );
  assert.equal(dropped.records.some((record) => record.item === 'septic_inspection' && record.house !== 'river' && record.renewsOn), false);
  assert.equal(dropped.records.find((record) => record.house === 'lindon' && record.item === 'septic_inspection'), undefined);
  assert.equal(dropped.records.find((record) => record.house === 'lindon' && record.item === 'str_permit_license')?.renewsOn, null);
  const store = memory();
  assert.equal(loadVault(store).records.length, 18);
  saveVault(store, emptyVault());
  assert.equal(store.getItem(COMPLIANCE_STORAGE_KEY)?.includes('"version":1'), true);
  const blocked = memory();
  blocked.setItem = () => {
    throw new Error('blocked');
  };
  assert.doesNotThrow(() => saveVault(blocked, emptyVault()));
});

test('an owner save records a Lindon renewal the partner view still cannot see', () => {
  const store = memory();
  const saved = mustSet(emptyVault(), {
    house: 'lindon',
    item: 'smoke_co_detectors',
    renewsOn: '2027-01-15',
    note: 'Hall',
  });
  saveVault(store, saved);
  const owner = loadVault(store);
  assert.equal(owner.records.find((record) => record.house === 'lindon' && record.item === 'smoke_co_detectors')?.renewsOn, '2027-01-15');
  const partner = loadVault(store, { hideLindon: true });
  assert.equal(partner.records.some((record) => record.house === 'lindon'), false);
  assert.equal(exportComplianceJson(partner, query({ hideLindon: true })).toLowerCase().includes('lindon'), false);
  assert.equal(complianceStatusSummary(owner, query({ house: 'lindon' })).includes('2027-01-15'), true);
  assert.equal(/sauna|septic|hot tub/i.test(complianceStatusSummary(owner, query({ house: 'lindon' }))), false);
});

test('the desk exposes the summary, house filters, editor, and exports', () => {
  const desk = readFileSync(new URL('../components/ComplianceVaultDesk.tsx', import.meta.url), 'utf8');
  assert.match(desk, /data-bot="compliance-vault-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /data-bot="compliance-copy-summary"/);
  assert.match(desk, /data-bot="compliance-export-csv"/);
  assert.match(desk, /data-bot="compliance-export-json"/);
  assert.match(desk, /data-bot=\{`compliance-house-\$\{house\}`\}/);
  assert.match(desk, /type="date"/);
  assert.match(desk, /data-bot=\{`compliance-note-/);
  assert.match(desk, /visibleHouses\(hideLindon\)/);
  assert.match(desk, /compliance-badge-/);
  assert.doesNotMatch(desk, /from ['"].*App['"]/);
  assert.doesNotMatch(desk, /AgentsHub/);
  assert.equal(COMPLIANCE_ITEMS.length, 7);
  assert.equal(COMPLIANCE_STORAGE_KEY, 'uml-compliance-vault-v1');
});
