import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InsuranceVaultDesk } from '../components/InsuranceVaultDesk.tsx';
import {
  INSURANCE_HONESTY,
  INSURANCE_STORAGE_KEY,
  addInsuranceRecord,
  addOneYear,
  computeCoverageStatus,
  deleteInsuranceRecord,
  escapeCsvCell,
  exportInsuranceCsv,
  exportInsuranceJson,
  formatInsuranceBinderText,
  insuranceHouseBoundary,
  insuranceStarters,
  listInsurance,
  listRenewalAlerts,
  loadInsuranceVault,
  renewInsuranceRecord,
  resetVisibleInsurance,
  saveInsuranceVault,
  scrubInsuranceText,
  starterInsuranceVault,
  summarizeInsurance,
  updateInsuranceRecord,
  type InsuranceStore,
  type InsuranceVault,
  type InsuranceWriteResult,
} from './insurance-vault.ts';

const DAY = '2026-12-12';
const PHONE = /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/;
const PARTNER_LEDGER = /partner spend|partner contribution|construction partner/i;

const deskSource = readFileSync(new URL('../components/InsuranceVaultDesk.tsx', import.meta.url), 'utf8');

function memory(initial?: string): InsuranceStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(INSURANCE_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(INSURANCE_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: InsuranceWriteResult): InsuranceVault {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected the insurance vault to save');
  return result.vault;
}

function kept(result: InsuranceWriteResult): InsuranceWriteResult {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected the insurance row to save');
  return result;
}

function prose(house: 'river' | 'ranch' | 'lindon' | 'portfolio'): string {
  return [insuranceHouseBoundary(house), ...insuranceStarters({ house }).map((starter) => starter.label)].join('\n');
}

test('starter rows are unrecorded and carry no fabricated policy facts', () => {
  const vault = starterInsuranceVault();
  assert.equal(vault.records.length, 14);
  assert.equal(insuranceStarters().length, 14);
  const blob = vault.records
    .flatMap((row) => [row.label, row.carrier, row.policyRef, row.effectiveDate, row.renewalDate, row.coverageNote, row.agentContact])
    .join('\n');
  assert.doesNotMatch(blob, PHONE);
  assert.doesNotMatch(blob, /\$\s?\d/);
  assert.doesNotMatch(blob, /\b(?:801|385|435)-\d/);
  assert.doesNotMatch(blob, PARTNER_LEDGER);
  for (const row of vault.records) {
    assert.equal(row.carrier, '');
    assert.equal(row.policyRef, '');
    assert.equal(row.effectiveDate, '');
    assert.equal(row.renewalDate, '');
    assert.equal(row.coverageNote, '');
    assert.equal(row.agentContact, '');
    assert.equal(row.starterId, row.id);
    const math = computeCoverageStatus(row, DAY);
    assert.equal(math.status, 'unrecorded');
    assert.equal(math.daysUntilRenewal, null);
    assert.equal(scrubInsuranceText(row.label), row.label);
  }
  const loaded = loadInsuranceVault(memory());
  assert.equal(loaded.records.length, 14);
  assert.equal(loaded.records.every((row) => row.carrier === '' && row.policyRef === ''), true);
});

test('house-true slots keep each amenity on the house that has it', () => {
  assert.deepEqual(
    insuranceStarters({ house: 'river' }).map((starter) => starter.slot),
    ['str_dwelling', 'flood_canyon_runoff', 'hot_tub_sauna_rider', 'vendor_coi_snow_plow', 'vendor_coi_cleaning'],
  );
  assert.deepEqual(
    insuranceStarters({ house: 'ranch' }).map((starter) => starter.slot),
    ['str_dwelling', 'hot_tub_sauna_rider', 'vendor_coi_cleaning', 'vendor_coi_snow_plow'],
  );
  assert.deepEqual(
    insuranceStarters({ house: 'lindon' }).map((starter) => starter.slot),
    ['str_dwelling', 'vendor_coi_contractor', 'vendor_coi_cleaning'],
  );
  assert.deepEqual(
    insuranceStarters({ house: 'portfolio' }).map((starter) => starter.slot),
    ['liability_umbrella', 'vendor_coi_contractor'],
  );

  const river = prose('river');
  assert.match(river, /STR dwelling and liability/);
  assert.match(river, /canyon river and runoff flood/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /three EV chargers/i);
  assert.match(river, /septic and snow-plow/i);
  assert.match(river, /cleaning vendor/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);

  const ranch = prose('ranch');
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /lawn and snow/i);
  assert.match(ranch, /cleaning vendor/i);
  assert.doesNotMatch(ranch, /sauna|septic|EV charger|riverfront|river frontage|canyon river/i);

  const lindon = prose('lindon');
  assert.match(lindon, /Dwelling and liability/);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /grill/i);
  assert.match(lindon, /cleaning vendor/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|EV charger|game room|pool table|arcade/i);

  const portfolio = prose('portfolio');
  assert.match(portfolio, /umbrella and excess liability/i);
  assert.match(portfolio, /host operations/i);
  assert.doesNotMatch(portfolio, /hot tub|sauna|septic|EV charger|pool table|arcade|flood/i);
  assert.doesNotMatch(portfolio, PARTNER_LEDGER);

  const catalog = (['river', 'ranch', 'lindon', 'portfolio'] as const).map((house) => prose(house)).join('\n');
  assert.doesNotMatch(catalog, PARTNER_LEDGER);

  const vault = starterInsuranceVault();
  const ranchSauna = addInsuranceRecord(vault, {
    house: 'ranch',
    slot: 'hot_tub_sauna_rider',
    label: 'Barrel sauna rider',
  });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');

  const riverArcade = addInsuranceRecord(vault, {
    house: 'river',
    slot: 'vendor_coi_contractor',
    label: 'Arcade vendor COI',
  });
  assert.equal(riverArcade.ok, false);
  if (!riverArcade.ok) assert.equal(riverArcade.reason, 'amenity');

  const lindonTub = addInsuranceRecord(vault, {
    house: 'lindon',
    slot: 'vendor_coi_contractor',
    label: 'Hot tub service COI',
  });
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'amenity');

  const flood = addInsuranceRecord(vault, {
    house: 'ranch',
    slot: 'flood_canyon_runoff',
    label: 'Canyon river flood policy',
  });
  assert.equal(flood.ok, false);
  if (!flood.ok) assert.equal(flood.reason, 'slot');

  const spend = addInsuranceRecord(vault, {
    house: 'portfolio',
    slot: 'vendor_coi_contractor',
    label: 'Construction partner spend log',
  });
  assert.equal(spend.ok, false);
  if (!spend.ok) assert.equal(spend.reason, 'amenity');
});

test('renewal status math stays on the UTC calendar', () => {
  assert.deepEqual(computeCoverageStatus({ carrier: '', renewalDate: '2027-01-27' }, DAY), {
    status: 'unrecorded',
    daysUntilRenewal: 46,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: '   ', renewalDate: DAY }, DAY), {
    status: 'unrecorded',
    daysUntilRenewal: 0,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: 'State Farm', renewalDate: '' }, DAY), {
    status: 'unrecorded',
    daysUntilRenewal: null,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: 'State Farm', renewalDate: '2026-13-40' }, DAY), {
    status: 'unrecorded',
    daysUntilRenewal: null,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: 'State Farm', renewalDate: '2026-12-11' }, DAY), {
    status: 'expired',
    daysUntilRenewal: -1,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: 'State Farm', renewalDate: DAY }, DAY), {
    status: 'expiring_soon',
    daysUntilRenewal: 0,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: 'State Farm', renewalDate: '2027-01-26' }, DAY), {
    status: 'expiring_soon',
    daysUntilRenewal: 45,
  });
  assert.deepEqual(computeCoverageStatus({ carrier: 'State Farm', renewalDate: '2027-01-27' }, DAY), {
    status: 'active',
    daysUntilRenewal: 46,
  });
  assert.equal(addOneYear('2026-12-12'), '2027-12-12');
  assert.equal(addOneYear('2024-02-29'), '2025-02-28');
  assert.equal(addOneYear('not-a-day'), null);
});

test('hideLindon removes that house from the list, counts, alerts, and exports', () => {
  let vault = starterInsuranceVault();
  vault = must(
    updateInsuranceRecord(vault, 'lindon-dwelling', {
      carrier: 'Owner file marker',
      renewalDate: '2020-01-01',
      policyRef: 'LINDON-KEEP',
    }),
  );
  vault = must(
    updateInsuranceRecord(vault, 'river-str-dwelling', {
      carrier: 'State Farm',
      renewalDate: '2027-01-26',
      policyRef: 'STR-RIV-01',
    }, { todayIso: DAY }),
  );

  const partnerRows = listInsurance(vault, { hideLindon: true, todayIso: DAY });
  assert.equal(partnerRows.length, 11);
  assert.equal(partnerRows.some((row) => row.house === 'lindon'), false);
  assert.equal(partnerRows.some((row) => row.policyRef === 'LINDON-KEEP'), false);
  assert.equal(partnerRows.some((row) => row.id === 'river-str-dwelling' && row.status === 'expiring_soon'), true);

  const summary = summarizeInsurance(vault, { hideLindon: true, todayIso: DAY });
  assert.equal(summary.total, 11);
  assert.equal(summary.partnerView, true);
  assert.equal(summary.expiringSoon, 1);
  assert.equal(summary.expired, 0);
  assert.equal(summary.unrecorded, 10);
  assert.equal(summary.active, 0);

  const owner = summarizeInsurance(vault, { hideLindon: false, todayIso: DAY });
  assert.equal(owner.total, 14);
  assert.equal(owner.expired, 1);

  const alerts = listRenewalAlerts(vault, { hideLindon: true, todayIso: DAY });
  assert.equal(alerts.some((row) => row.house === 'lindon'), false);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0]?.id, 'river-str-dwelling');

  const binder = formatInsuranceBinderText(vault, { hideLindon: true, todayIso: DAY });
  const csv = exportInsuranceCsv(vault, { hideLindon: true, todayIso: DAY });
  const json = exportInsuranceJson(vault, { hideLindon: true, todayIso: DAY });
  for (const body of [binder, csv, json]) {
    assert.match(body, /STR-RIV-01/);
    assert.ok(body.includes(INSURANCE_HONESTY));
    assert.doesNotMatch(body, /Lindon/);
    assert.doesNotMatch(body, /LINDON-KEEP/);
    assert.doesNotMatch(body, /Owner file marker/);
    assert.doesNotMatch(body, /lindon/i);
  }
  const parsed = JSON.parse(json) as { records: { house: string }[]; honesty: string; partnerView: boolean };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.honesty, INSURANCE_HONESTY);
  assert.equal(parsed.records.some((row) => row.house === 'lindon'), false);
});

test('hideLindon saves and resets keep stored rows and block edits', () => {
  const store = memory();
  let vault = loadInsuranceVault(store);
  vault = must(
    updateInsuranceRecord(vault, 'lindon-dwelling', {
      carrier: 'Owner file marker',
      renewalDate: '2020-01-01',
    }),
  );
  const added = kept(
    addInsuranceRecord(vault, {
      house: 'lindon',
      slot: 'vendor_coi_cleaning',
      label: 'Holiday cleaner certificate',
    }),
  );
  vault = added.vault;
  const customId = added.record?.id ?? '';
  assert.match(customId, /^custom-/);
  saveInsuranceVault(store, vault);
  const seeded = JSON.parse(store.raw() ?? '{}') as { records: Array<Record<string, unknown>> };
  const seededLindon = seeded.records.find((row) => row.id === 'lindon-dwelling');
  assert.ok(seededLindon);
  seededLindon.auditMark = 'keep-me';
  store.setItem(INSURANCE_STORAGE_KEY, JSON.stringify(seeded));

  const partner = loadInsuranceVault(store, { hideLindon: true });
  assert.equal(partner.records.some((row) => row.house === 'lindon'), false);
  const edited = must(
    updateInsuranceRecord(
      partner,
      'river-str-dwelling',
      { carrier: 'Canyon Mutual', policyRef: 'STR-RIV-01', renewalDate: '2027-08-01' },
      { hideLindon: true, todayIso: DAY },
    ),
  );
  saveInsuranceVault(store, edited, { hideLindon: true });

  const raw = JSON.parse(store.raw() ?? '{}') as { records: Array<Record<string, unknown>> };
  const keptLindon = raw.records.find((row) => row.id === 'lindon-dwelling');
  assert.equal(keptLindon?.carrier, 'Owner file marker');
  assert.equal(keptLindon?.renewalDate, '2020-01-01');
  assert.equal(keptLindon?.auditMark, 'keep-me');
  assert.equal(raw.records.find((row) => row.id === 'river-str-dwelling')?.carrier, 'Canyon Mutual');
  assert.equal(raw.records.some((row) => row.id === customId && row.house === 'lindon'), true);

  const reset = resetVisibleInsurance(partner, { hideLindon: true, todayIso: DAY });
  assert.equal(reset.records.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.records.find((row) => row.id === 'river-str-dwelling')?.carrier, '');
  saveInsuranceVault(store, reset, { hideLindon: true });
  const afterReset = JSON.parse(store.raw() ?? '{}') as { records: Array<Record<string, unknown>> };
  assert.equal(afterReset.records.find((row) => row.id === 'lindon-dwelling')?.auditMark, 'keep-me');
  assert.equal(afterReset.records.find((row) => row.id === 'lindon-dwelling')?.carrier, 'Owner file marker');
  assert.equal(afterReset.records.find((row) => row.id === customId)?.label, 'Holiday cleaner certificate');
  assert.equal(afterReset.records.find((row) => row.id === 'river-str-dwelling')?.carrier, '');

  const hiddenAdd = addInsuranceRecord(
    partner,
    { house: 'lindon', slot: 'vendor_coi_cleaning', label: 'Extra cleaner certificate' },
    { hideLindon: true, todayIso: DAY },
  );
  assert.equal(hiddenAdd.ok, false);
  if (!hiddenAdd.ok) assert.equal(hiddenAdd.reason, 'hidden');

  const hiddenEdit = updateInsuranceRecord(vault, 'lindon-dwelling', { carrier: 'Changed' }, { hideLindon: true });
  assert.equal(hiddenEdit.ok, false);
  if (!hiddenEdit.ok) assert.equal(hiddenEdit.reason, 'hidden');

  const hiddenDelete = deleteInsuranceRecord(vault, customId, { hideLindon: true });
  assert.equal(hiddenDelete.ok, false);
  if (!hiddenDelete.ok) assert.equal(hiddenDelete.reason, 'hidden');
  saveInsuranceVault(store, hiddenDelete.vault, { hideLindon: true });
  const still = JSON.parse(store.raw() ?? '{}') as { records: Array<Record<string, unknown>> };
  assert.equal(still.records.find((row) => row.id === customId)?.label, 'Holiday cleaner certificate');
  assert.equal(still.records.find((row) => row.id === 'lindon-dwelling')?.auditMark, 'keep-me');
});

test('scrubber strips secrets and keeps clean carrier and reference notes', () => {
  assert.equal(scrubInsuranceText('State Farm'), 'State Farm');
  assert.equal(scrubInsuranceText('STR-RIV-01'), 'STR-RIV-01');
  assert.equal(scrubInsuranceText('On file in Bitwarden'), 'On file in Bitwarden');
  const dirty = scrubInsuranceText(
    'Carrier line 801-555-0199 and (385) 555-0100 SSN 123-45-6789 card 4111 1111 1111 1111 routing 021000021 account 123456789 door code 4821 wifi password canyon-guest Bearer abcdefghijklmnop',
  );
  assert.match(dirty, /Carrier line/);
  assert.doesNotMatch(dirty, /801-555-0199|385|555-0100|123-45-6789|4111|021000021|123456789|4821|canyon-guest|abcdefghijklmnop/);
  assert.equal(scrubInsuranceText(dirty), dirty);
  assert.equal(scrubInsuranceText('call 801-'), 'call');

  const vault = starterInsuranceVault();
  const saved = kept(
    updateInsuranceRecord(vault, 'river-str-dwelling', {
      carrier: 'State Farm 801-555-0199',
      policyRef: 'STR-RIV-01',
      agentContact: 'On file in Bitwarden',
      coverageNote: 'wifi password canyon-guest',
    }),
  );
  assert.equal(saved.record?.carrier, 'State Farm');
  assert.equal(saved.record?.policyRef, 'STR-RIV-01');
  assert.equal(saved.record?.agentContact, 'On file in Bitwarden');
  assert.doesNotMatch(saved.record?.coverageNote ?? '', /canyon-guest/);
});

test('corrupt storage falls back to starter rows', () => {
  for (const raw of ['{', '{"version":1', '[]', 'null', '{"version":2,"records":[]}', '{"version":1,"records":"nope"}']) {
    const store = memory(raw);
    const loaded = loadInsuranceVault(store);
    assert.equal(loaded.records.length, 14);
    assert.equal(loaded.records.every((row) => row.carrier === '' && row.renewalDate === '' && row.policyRef === ''), true);
    assert.equal(computeCoverageStatus(loaded.records[0] ?? { carrier: 'x' }, DAY).status, 'unrecorded');
  }
  const corrupt = memory('{"version":1');
  const loaded = loadInsuranceVault(corrupt, { hideLindon: true });
  saveInsuranceVault(corrupt, loaded, { hideLindon: true });
  assert.equal(corrupt.raw(), '{"version":1');
});

test('add, update, renew, and delete persist custom rows', () => {
  const store = memory();
  let vault = loadInsuranceVault(store, { todayIso: DAY });
  const created = kept(
    addInsuranceRecord(
      vault,
      {
        house: 'river',
        slot: 'vendor_coi_contractor',
        label: 'Septic pump vendor COI',
        carrier: 'On file in Bitwarden',
        policyRef: 'STR-RIV-01',
        effectiveDate: '2024-03-01',
        renewalDate: '2024-02-29',
        coverageNote: 'Follows the dwelling form',
        agentContact: 'On file in Bitwarden',
      },
      { todayIso: DAY },
    ),
  );
  const id = created.record?.id ?? '';
  vault = created.vault;
  assert.equal(created.record?.kind, 'vendor_coi');
  assert.equal(created.record?.renewalDate, '2024-02-29');

  const renamed = kept(
    updateInsuranceRecord(vault, 'river-str-dwelling', { label: 'Renamed policy', carrier: 'State Farm', renewalDate: '2027-01-27' }, { todayIso: DAY }),
  );
  assert.equal(renamed.record?.label, 'STR dwelling and liability');
  assert.equal(renamed.record?.carrier, 'State Farm');
  assert.equal(computeCoverageStatus(renamed.record ?? {}, DAY).status, 'active');
  vault = renamed.vault;

  const renewed = kept(renewInsuranceRecord(vault, id, { todayIso: DAY }));
  assert.equal(renewed.record?.renewalDate, '2025-02-28');
  vault = renewed.vault;

  const starterDelete = deleteInsuranceRecord(vault, 'river-str-dwelling', { todayIso: DAY });
  assert.equal(starterDelete.ok, false);
  if (!starterDelete.ok) assert.equal(starterDelete.reason, 'starter');

  const removed = must(deleteInsuranceRecord(vault, id, { todayIso: DAY }));
  assert.equal(removed.records.some((row) => row.id === id), false);
  assert.equal(removed.records.some((row) => row.id === 'river-str-dwelling'), true);
  saveInsuranceVault(store, removed);
  const again = loadInsuranceVault(store);
  assert.equal(again.records.some((row) => row.id === id), false);
  assert.equal(again.records.find((row) => row.id === 'river-str-dwelling')?.carrier, 'State Farm');
  assert.equal(again.records.find((row) => row.id === 'river-str-dwelling')?.renewalDate, '2027-01-27');
});

test('csv quoting handles commas and quotes and omits the hidden house', () => {
  assert.equal(escapeCsvCell('Says "hello", fine'), '"Says ""hello"", fine"');
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('STR-RIV-01'), 'STR-RIV-01');

  let vault = starterInsuranceVault();
  vault = must(
    updateInsuranceRecord(vault, 'river-str-dwelling', {
      carrier: 'Acme, "Mutual"',
      policyRef: 'STR-RIV-01',
      coverageNote: 'Says "hello", fine',
      renewalDate: '2027-01-27',
    }),
  );
  vault = must(
    updateInsuranceRecord(vault, 'lindon-dwelling', {
      carrier: 'Owner file marker',
      coverageNote: 'Lindon private note',
    }),
  );

  const owner = exportInsuranceCsv(vault, { hideLindon: false, todayIso: DAY });
  assert.match(owner, /"Acme, ""Mutual"""/);
  assert.match(owner, /"Says ""hello"", fine"/);
  assert.match(owner, /STR-RIV-01/);
  assert.ok(owner.includes(INSURANCE_HONESTY));
  assert.match(owner, /lindon/);

  const partner = exportInsuranceCsv(vault, { hideLindon: true, todayIso: DAY });
  assert.match(partner, /"Acme, ""Mutual"""/);
  assert.match(partner, /"Says ""hello"", fine"/);
  assert.ok(partner.includes(INSURANCE_HONESTY));
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Lindon private note/);
  const header = partner.split('\n')[0] ?? '';
  assert.match(header, /carrier,policy_ref/);
  assert.equal(header.split(',').length, partner.trim().split('\n')[1]?.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).length);
});

test('the desk renders for the owner and for a partner session', () => {
  assert.match(deskSource, /data-bot="insurance-vault-desk"/);
  assert.match(deskSource, /export type InsuranceVaultDeskProps/);
  assert.match(deskSource, /export function InsuranceVaultDesk/);
  assert.match(deskSource, /hideLindon/);
  assert.match(deskSource, /todayIso/);
  assert.match(deskSource, /:focus-visible/);
  assert.match(deskSource, /prefers-reduced-motion/);
  assert.match(deskSource, /--uml-gold/);
  assert.match(deskSource, /--uml-ink/);
  assert.match(deskSource, /--uml-surface-2/);
  assert.match(deskSource, /\.select\(\)/);
  assert.match(deskSource, /navigator\.clipboard\?\.writeText/);
  assert.match(deskSource, /saveInsuranceVault\(window\.localStorage/);
  assert.match(deskSource, /Mark Renewed \(\+1 yr\)/);
  assert.match(deskSource, /Add Policy \/ COI/);
  assert.match(deskSource, /Copy Binder Summary/);
  assert.match(deskSource, /Export CSV/);
  assert.match(deskSource, /Export JSON/);
  assert.match(deskSource, /Reset Visible Defaults/);
  assert.match(deskSource, /Delete custom row/);
  assert.doesNotMatch(deskSource, PARTNER_LEDGER);

  const owner = renderToStaticMarkup(createElement(InsuranceVaultDesk, { hideLindon: false, todayIso: DAY }));
  assert.match(owner, /data-bot="insurance-vault-desk"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.ok(owner.includes(INSURANCE_HONESTY));
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Stone fireplace, yard, and grill vendor COI/);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /Pergola hot tub/);
  assert.match(owner, /Host operations COI checklist/);
  assert.match(owner, /Total Tracked/);
  assert.match(owner, /Expiring &lt;=45d/);
  assert.doesNotMatch(owner, PHONE);
  assert.doesNotMatch(owner, /\$\s?\d/);

  const partner = renderToStaticMarkup(createElement(InsuranceVaultDesk, { hideLindon: true, todayIso: DAY }));
  assert.match(partner, /data-bot="insurance-vault-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-houses="river,ranch,portfolio"/);
  assert.ok(partner.includes(INSURANCE_HONESTY));
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Portfolio/);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /Pergola hot tub/);
  assert.match(partner, /Host operations COI checklist/);
  assert.doesNotMatch(partner, /Lindon/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Stone fireplace/);
  assert.doesNotMatch(partner, /value="lindon"/);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, PHONE);
  assert.doesNotMatch(partner, PARTNER_LEDGER);
});
