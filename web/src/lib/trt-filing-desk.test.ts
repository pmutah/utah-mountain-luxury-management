import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { TrtFilingDesk } from '../components/TrtFilingDesk.tsx';
import type { Reservation } from './api.ts';
import {
  HOUSE_AREA,
  TRT_CPA_NOTICE,
  TRT_DUE_SOON_DAYS,
  TRT_OBLIGATIONS,
  TRT_STORAGE_KEY,
  addTrtRemittance,
  addUtcDays,
  addUtcMonths,
  advanceTrtDue,
  classifyTrtChannel,
  deleteTrtRemittance,
  escapeTrtCsvCell,
  evaluateTrtDue,
  exportTrtCsv,
  exportTrtJson,
  formatTrtBriefText,
  loadTrtDesk,
  resetVisibleTrt,
  saveTrtDesk,
  scrubTrtText,
  starterTrtState,
  summarizeTrt,
  summarizeTrtStays,
  updateTrtObligation,
  type TrtCategory,
  type TrtHouseId,
  type TrtState,
  type TrtStore,
  type TrtWriteResult,
} from './trt-filing-desk.ts';

const LIB = readFileSync(new URL('./trt-filing-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/TrtFilingDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';

function memoryStore(): TrtStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(TRT_STORAGE_KEY) ? (data.get(TRT_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: TrtWriteResult): Extract<TrtWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function obligationId(house: TrtHouseId, category: TrtCategory): string {
  const row = TRT_OBLIGATIONS.find((item) => item.house === house && item.category === category);
  if (!row) throw new Error(`${house} ${category}`);
  return row.id;
}

function categories(house: TrtHouseId): TrtCategory[] {
  return TRT_OBLIGATIONS.filter((row) => row.house === house).map((row) => row.category);
}

function stay(partial: {
  id: string;
  propertyId: string;
  checkIn: string;
  checkOut: string;
  source?: string;
  status?: string;
  guestName?: string;
  payout?: number;
}): Reservation {
  return {
    id: partial.id,
    guestName: partial.guestName ?? 'Guest',
    propertyId: partial.propertyId,
    checkIn: partial.checkIn,
    checkOut: partial.checkOut,
    payout: partial.payout ?? 0,
    source: partial.source ?? 'direct',
    status: partial.status,
  };
}

function lindonSlice(raw: string): { obligations: unknown[]; remittances: unknown[] } {
  const parsed = JSON.parse(raw) as {
    obligations: Array<{ house?: string }>;
    remittances: Array<{ house?: string }>;
  };
  return {
    obligations: parsed.obligations.filter((row) => row.house === 'lindon'),
    remittances: parsed.remittances.filter((row) => row.house === 'lindon'),
  };
}

function stayAttrs(html: string): { direct: string; marketplace: string; other: string; cancelled: string } {
  const match = html.match(
    /data-bot="trt-stay-split"[^>]*data-direct="(\d+)"[^>]*data-marketplace="(\d+)"[^>]*data-other="(\d+)"[^>]*data-cancelled="(\d+)"/,
  );
  if (!match) throw new Error('stay split missing');
  return {
    direct: match[1] ?? '',
    marketplace: match[2] ?? '',
    other: match[3] ?? '',
    cancelled: match[4] ?? '',
  };
}

test('starter obligations are unlogged and the remittance log is empty', () => {
  assert.equal(TRT_STORAGE_KEY, 'uml-trt-filing-desk-v1');
  assert.equal(TRT_DUE_SOON_DAYS, 21);
  assert.equal(TRT_OBLIGATIONS.length, 10);
  const fresh = starterTrtState();
  assert.deepEqual(fresh.remittances, []);
  assert.equal(fresh.obligations.length, TRT_OBLIGATIONS.length);
  for (const row of TRT_OBLIGATIONS) {
    assert.equal(row.lastFiledIso, null);
    assert.equal(row.nextDueIso, '');
    assert.equal(row.confirmationRef, '');
    assert.equal(row.cadence, null);
    assert.equal(evaluateTrtDue(row, TODAY), 'unscheduled');
    const blob = `${row.label} ${row.detail}`;
    assert.doesNotMatch(blob, /\d{4}-\d{2}-\d{2}/);
    assert.doesNotMatch(blob, /801-/);
    assert.doesNotMatch(blob, /\$\d/);
    assert.doesNotMatch(blob, /\d+(?:\.\d+)?%/);
    assert.doesNotMatch(blob, /\b\d{2}-\d{7}\b/);
    assert.doesNotMatch(blob, /\b\d{3}-\d{2}-\d{4}\b/);
    assert.doesNotMatch(blob, /\b\d{3}-\d{3}-\d{4}\b/);
    assert.doesNotMatch(blob, /@/);
  }
  assert.deepEqual(categories('river').sort(), ['county_permit', 'marketplace_reconcile', 'utah_tap_trt']);
  assert.deepEqual(categories('ranch').sort(), ['county_permit', 'marketplace_reconcile', 'municipal_license', 'utah_tap_trt']);
  assert.deepEqual(categories('lindon').sort(), ['marketplace_reconcile', 'municipal_license', 'utah_tap_trt']);
  assert.match(HOUSE_AREA.river, /Provo Canyon/);
  assert.match(HOUSE_AREA.river, /Utah County/);
  assert.match(HOUSE_AREA.ranch, /[Ff]oothill/);
  assert.doesNotMatch(HOUSE_AREA.ranch, /lindon/i);
  assert.match(HOUSE_AREA.lindon, /Lindon House/);
  assert.match(HOUSE_AREA.lindon, /Municipal/);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(DESK, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(DESK, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(DESK, /partner contribution/i);
  const owner = summarizeTrt(fresh, { hideLindon: false, todayIso: TODAY });
  const partner = summarizeTrt(fresh, { hideLindon: true, todayIso: TODAY });
  assert.equal(owner.total, 10);
  assert.equal(owner.unscheduled, 10);
  assert.equal(owner.current, 0);
  assert.equal(owner.dueSoon, 0);
  assert.equal(owner.overdue, 0);
  assert.equal(partner.total, 7);
  assert.equal(partner.unscheduled, 7);
  assert.equal(partner.houses.some((row) => row.house === 'lindon'), false);
  const empty = loadTrtDesk(memoryStore(), { todayIso: TODAY });
  assert.equal(empty.remittances.length, 0);
  assert.equal(empty.obligations.every((row) => row.lastFiledIso === null && row.nextDueIso === '' && row.cadence === null), true);
});

test('CPA and Utah TAP verification notice is always present', () => {
  const owner = formatTrtBriefText(starterTrtState(), { hideLindon: false, todayIso: TODAY });
  const partner = formatTrtBriefText(starterTrtState(), { hideLindon: true, todayIso: TODAY });
  const csv = exportTrtCsv(starterTrtState(), { hideLindon: true, todayIso: TODAY });
  const json = exportTrtJson(starterTrtState(), { hideLindon: false, todayIso: TODAY });
  for (const text of [owner, partner, csv, json, TRT_CPA_NOTICE]) {
    assert.match(text, /tap\.utah\.gov/);
    assert.match(text, /CPA/);
    assert.match(text, /marketplace-facilitator/i);
    assert.match(text, /not tax or legal advice/i);
    assert.match(text, /filing frequency/i);
  }
  assert.match(owner, /Direct stays: 0/);
  assert.match(owner, /Marketplace stays: 0/);
  assert.match(partner, /No counted stays are in this reservation list/);
  assert.doesNotMatch(partner, /lindon/i);
});

test('stay split separates direct and marketplace and skips cancelled stays', () => {
  assert.equal(classifyTrtChannel('Airbnb'), 'marketplace');
  assert.equal(classifyTrtChannel('airbnb.com'), 'marketplace');
  assert.equal(classifyTrtChannel('VRBO'), 'marketplace');
  assert.equal(classifyTrtChannel('HomeAway'), 'marketplace');
  assert.equal(classifyTrtChannel('Home Away'), 'marketplace');
  assert.equal(classifyTrtChannel('direct'), 'direct');
  assert.equal(classifyTrtChannel('book direct'), 'direct');
  assert.equal(classifyTrtChannel('Website'), 'direct');
  assert.equal(classifyTrtChannel('UML'), 'direct');
  assert.equal(classifyTrtChannel('indirect'), 'other');
  assert.equal(classifyTrtChannel('Hospitable'), 'other');
  assert.equal(classifyTrtChannel(''), 'other');
  assert.equal(classifyTrtChannel(undefined), 'other');

  const blank = summarizeTrtStays([], { todayIso: TODAY });
  assert.deepEqual(blank, { directStays: 0, marketplaceStays: 0, otherStays: 0, cancelledSkipped: 0, rows: [] });
  assert.deepEqual(summarizeTrtStays(undefined, { hideLindon: true }), blank);
  assert.deepEqual(summarizeTrtStays(null, { hideLindon: false }), blank);

  const rows = [
    stay({ id: 'air', propertyId: 'river', checkIn: '2026-06-01', checkOut: '2026-06-04', source: 'Airbnb', payout: 99999 }),
    stay({ id: 'dir', propertyId: 'river', checkIn: '2026-03-02', checkOut: '2026-03-05', source: 'book direct' }),
    stay({ id: 'nix', propertyId: 'river', checkIn: '2026-06-01', checkOut: '2026-06-08', source: 'Airbnb', status: 'cancelled' }),
    stay({ id: 'us', propertyId: 'ranch', checkIn: '2026-04-01', checkOut: '2026-04-03', source: 'direct', status: 'Canceled' }),
    stay({ id: 'utc', propertyId: 'ranch', checkIn: '2025-12-31T20:00:00-07:00', checkOut: '2026-01-03T00:00:00Z', source: 'owner' }),
    stay({ id: 'zone', propertyId: 'river', checkIn: '2026-06-01T10:00:00', checkOut: '2026-06-03T10:00:00', source: 'direct' }),
    stay({ id: 'other', propertyId: 'ranch', checkIn: '2026-05-01', checkOut: '2026-05-03', source: 'Hospitable' }),
    stay({ id: 'web', propertyId: 'lindon', checkIn: '2026-07-01', checkOut: '2026-07-05', source: 'Website', guestName: 'Lindon Guest' }),
    stay({ id: 'shop', propertyId: 'shop', checkIn: '2026-07-01', checkOut: '2026-07-02', source: 'direct' }),
    stay({ id: 'old', propertyId: 'river', checkIn: '2025-11-01', checkOut: '2025-11-04', source: 'VRBO' }),
  ];
  const owner = summarizeTrtStays(rows, { hideLindon: false, todayIso: TODAY });
  assert.equal(owner.marketplaceStays, 2);
  assert.equal(owner.directStays, 3);
  assert.equal(owner.otherStays, 1);
  assert.equal(owner.cancelledSkipped, 2);
  assert.doesNotMatch(JSON.stringify(owner), /99999/);
  assert.doesNotMatch(JSON.stringify(owner), /Lindon Guest/);
  const river2026 = owner.rows.find((row) => row.house === 'river' && row.year === 2026);
  const river2025 = owner.rows.find((row) => row.house === 'river' && row.year === 2025);
  const ranch2026 = owner.rows.find((row) => row.house === 'ranch' && row.year === 2026);
  const lindon2026 = owner.rows.find((row) => row.house === 'lindon' && row.year === 2026);
  assert.equal(river2026?.marketplaceStays, 1);
  assert.equal(river2026?.marketplaceNights, 3);
  assert.equal(river2026?.directStays, 1);
  assert.equal(river2025?.marketplaceStays, 1);
  assert.equal(river2025?.marketplaceNights, 3);
  assert.equal(ranch2026?.directStays, 1);
  assert.equal(ranch2026?.directNights, 2);
  assert.equal(ranch2026?.otherStays, 1);
  assert.equal(lindon2026?.directStays, 1);
  assert.equal(lindon2026?.directNights, 4);

  const partner = summarizeTrtStays(rows, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.directStays, 2);
  assert.equal(partner.marketplaceStays, 2);
  assert.equal(partner.rows.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(JSON.stringify(partner), /lindon/i);
});

test('UTC due status marks unscheduled, current, due soon, and overdue', () => {
  assert.equal(addUtcDays(TODAY, 21), '2026-07-06');
  assert.equal(addUtcDays(TODAY, 22), '2026-07-07');
  assert.equal(addUtcDays(TODAY, -1), '2026-06-14');
  assert.equal(addUtcDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addUtcDays('2024-02-28', 2), '2024-03-01');
  assert.equal(evaluateTrtDue({ nextDueIso: '' }, TODAY), 'unscheduled');
  assert.equal(evaluateTrtDue({ nextDueIso: '2026-02-31' }, TODAY), 'unscheduled');
  assert.equal(evaluateTrtDue({ nextDueIso: '2026-02-29' }, TODAY), 'unscheduled');
  assert.equal(evaluateTrtDue({ nextDueIso: '2026-07-07' }, TODAY), 'current');
  assert.equal(evaluateTrtDue({ nextDueIso: '2026-07-06' }, TODAY), 'due_soon');
  assert.equal(evaluateTrtDue({ nextDueIso: TODAY }, TODAY), 'due_soon');
  assert.equal(evaluateTrtDue({ nextDueIso: '2026-06-14' }, TODAY), 'overdue');

  const opts = { hideLindon: false, todayIso: TODAY };
  const id = obligationId('river', 'utah_tap_trt');
  const current = must(updateTrtObligation(starterTrtState(), id, { nextDueIso: '2026-07-07' }, opts));
  assert.equal(evaluateTrtDue(current.obligation, TODAY), 'current');
  assert.equal(summarizeTrt(current.state, opts).current, 1);
  const soon = must(updateTrtObligation(current.state, id, { nextDueIso: '2026-07-06' }, opts));
  assert.equal(evaluateTrtDue(soon.obligation, TODAY), 'due_soon');
  assert.equal(summarizeTrt(soon.state, opts).dueSoon, 1);
  const dueToday = must(updateTrtObligation(soon.state, id, { nextDueIso: TODAY }, opts));
  assert.equal(evaluateTrtDue(dueToday.obligation, TODAY), 'due_soon');
  const overdue = must(updateTrtObligation(dueToday.state, id, { nextDueIso: '2026-06-14' }, opts));
  assert.equal(evaluateTrtDue(overdue.obligation, TODAY), 'overdue');
  assert.equal(summarizeTrt(overdue.state, opts).overdue, 1);
  const cleared = must(updateTrtObligation(overdue.state, id, { nextDueIso: '' }, opts));
  assert.equal(evaluateTrtDue(cleared.obligation, TODAY), 'unscheduled');
  assert.equal(summarizeTrt(cleared.state, opts).unscheduled, 10);
});

test('hideLindon omits the house from counts, briefs, and exports', () => {
  const opts = { hideLindon: false, todayIso: TODAY };
  const partnerOpts = { hideLindon: true, todayIso: TODAY };
  const lindonId = obligationId('lindon', 'municipal_license');
  const riverId = obligationId('river', 'utah_tap_trt');
  let state = starterTrtState();
  state = must(updateTrtObligation(state, lindonId, { nextDueIso: '2026-11-19', confirmationRef: 'keep-this-ref' }, opts)).state;
  state = must(
    updateTrtObligation(state, riverId, { confirmationRef: 'copy filed with Lindon office' }, opts),
  ).state;
  const reservations = [
    stay({ id: 'hide', propertyId: 'lindon', checkIn: '2026-07-01', checkOut: '2026-07-04', source: 'direct', guestName: 'Lindon Guest' }),
    stay({ id: 'show', propertyId: 'river', checkIn: '2026-07-02', checkOut: '2026-07-04', source: 'Airbnb' }),
  ];
  const brief = formatTrtBriefText(state, { ...partnerOpts, reservations });
  const csv = exportTrtCsv(state, { ...partnerOpts, reservations });
  const json = exportTrtJson(state, { ...partnerOpts, reservations });
  const summary = summarizeTrt(state, partnerOpts);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.doesNotMatch(brief, /keep-this-ref/);
  assert.doesNotMatch(csv, /2026-11-19/);
  assert.doesNotMatch(JSON.stringify(summary), /lindon/i);
  assert.equal(summary.houses.some((row) => row.house === 'lindon'), false);
  assert.match(brief, /Marketplace stays: 1/);
  assert.match(brief, /Direct stays: 0/);
  assert.match(brief, /tap\.utah\.gov/);
  assert.match(json, /"partnerView": true/);
  const ownerBrief = formatTrtBriefText(state, { ...opts, reservations });
  const ownerCsv = exportTrtCsv(state, opts);
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /keep-this-ref/);
  assert.match(ownerBrief, /Direct stays: 1/);
  assert.match(ownerCsv, /lindon/i);
});

test('hideLindon save and reset preserve hidden rows and refuse hidden writes', () => {
  const store = memoryStore();
  const ownerOpts = { hideLindon: false, todayIso: TODAY };
  const partnerOpts = { hideLindon: true, todayIso: TODAY };
  const lindonId = obligationId('lindon', 'utah_tap_trt');
  const riverId = obligationId('river', 'utah_tap_trt');
  let state = starterTrtState();
  state = must(
    updateTrtObligation(state, lindonId, { cadence: 'annual', nextDueIso: '2026-11-19', confirmationRef: 'keep-this-ref' }, ownerOpts),
  ).state;
  state = must(
    addTrtRemittance(
      state,
      {
        house: 'lindon',
        category: 'utah_tap_trt',
        obligationId: lindonId,
        periodLabel: 'keep-period',
        filedIso: '2026-11-01',
        directReconciled: true,
        otaReconciled: false,
        remittedUsd: null,
        advanceDue: false,
      },
      ownerOpts,
    ),
  ).state;
  saveTrtDesk(store, state, ownerOpts);
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerView = loadTrtDesk(store, partnerOpts);
  assert.equal(partnerView.obligations.some((row) => row.house === 'lindon'), false);
  assert.equal(partnerView.remittances.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(JSON.stringify(partnerView), /lindon/i);

  const riverUpdated = must(updateTrtObligation(partnerView, riverId, { nextDueIso: '2026-08-20' }, partnerOpts));
  saveTrtDesk(store, riverUpdated.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const mid = loadTrtDesk(store, ownerOpts);
  assert.equal(mid.obligations.find((row) => row.id === riverId)?.nextDueIso, '2026-08-20');
  assert.equal(mid.obligations.find((row) => row.id === lindonId)?.nextDueIso, '2026-11-19');
  assert.equal(mid.obligations.find((row) => row.id === lindonId)?.confirmationRef, 'keep-this-ref');

  const latestPartner = loadTrtDesk(store, partnerOpts);
  const refusedUpdate = updateTrtObligation(latestPartner, lindonId, { nextDueIso: '2027-01-01' }, partnerOpts);
  assert.equal(refusedUpdate.ok, false);
  if (!refusedUpdate.ok) assert.equal(refusedUpdate.reason, 'hidden');
  saveTrtDesk(store, refusedUpdate.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const refusedAdd = addTrtRemittance(
    latestPartner,
    {
      house: 'lindon',
      category: 'utah_tap_trt',
      obligationId: lindonId,
      periodLabel: 'nope',
      filedIso: '2026-12-01',
    },
    partnerOpts,
  );
  assert.equal(refusedAdd.ok, false);
  if (!refusedAdd.ok) assert.equal(refusedAdd.reason, 'hidden');

  const refusedDelete = deleteTrtRemittance(latestPartner, 'lindon:remit-1', partnerOpts);
  assert.equal(refusedDelete.ok, false);
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  saveTrtDesk(store, refusedDelete.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const reset = resetVisibleTrt(loadTrtDesk(store, partnerOpts), partnerOpts);
  saveTrtDesk(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const ownerAgain = loadTrtDesk(store, ownerOpts);
  assert.equal(ownerAgain.obligations.find((row) => row.id === lindonId)?.nextDueIso, '2026-11-19');
  assert.equal(ownerAgain.obligations.find((row) => row.id === lindonId)?.cadence, 'annual');
  assert.equal(ownerAgain.remittances.some((row) => row.house === 'lindon' && row.periodLabel === 'keep-period'), true);
  assert.equal(ownerAgain.obligations.find((row) => row.id === riverId)?.nextDueIso, '');
  assert.equal(ownerAgain.remittances.some((row) => row.house === 'river'), false);
});

test('scrubber removes SSN, EIN, passwords, phones, emails, and wrong-house amenities', () => {
  const dirty =
    'SSN 123-45-6789 EIN 12-3456789 portal password is hunter2 door code is 4455 wifi password is canyon-net call 801-555-0199 and (801) 555-0100 email ada@example.com pool table TAP-44821';
  const cleaned = scrubTrtText(dirty, 'river');
  assert.doesNotMatch(cleaned, /123-45-6789/);
  assert.doesNotMatch(cleaned, /12-3456789/);
  assert.doesNotMatch(cleaned, /hunter2/i);
  assert.doesNotMatch(cleaned, /4455/);
  assert.doesNotMatch(cleaned, /canyon-net/i);
  assert.doesNotMatch(cleaned, /801/);
  assert.doesNotMatch(cleaned, /ada@example.com/i);
  assert.doesNotMatch(cleaned, /pool table/i);
  assert.match(cleaned, /TAP-44821/);
  assert.doesNotMatch(scrubTrtText('barrel sauna night', 'ranch'), /sauna/i);
  assert.match(scrubTrtText('pool table felt', 'ranch'), /pool table/i);
  assert.doesNotMatch(scrubTrtText('hot tub night', 'lindon'), /hot tub/i);
  assert.equal(scrubTrtText(42, 'river'), '');

  const opts = { hideLindon: false, todayIso: TODAY };
  const id = obligationId('river', 'marketplace_reconcile');
  const logged = must(
    addTrtRemittance(
      starterTrtState(),
      {
        house: 'river',
        category: 'marketplace_reconcile',
        obligationId: id,
        periodLabel: 'Q1 return',
        filedIso: '2026-04-15',
        confirmationNote: dirty,
        remittedUsd: null,
      },
      opts,
    ),
  );
  assert.match(logged.remittance?.periodLabel ?? '', /Q1 return/);
  assert.doesNotMatch(logged.remittance?.confirmationNote ?? '', /hunter2|123-45-6789|12-3456789|801|ada@example.com|pool table/i);
  assert.match(logged.remittance?.confirmationNote ?? '', /TAP-44821/);
  const saved = loadTrtDesk(
    (() => {
      const store = memoryStore();
      saveTrtDesk(store, logged.state, opts);
      return store;
    })(),
    opts,
  );
  assert.doesNotMatch(saved.remittances[0]?.confirmationNote ?? '', /123-45-6789/);
});

test('CSV neutralizes formula prefixes', () => {
  assert.equal(escapeTrtCsvCell('Hello'), 'Hello');
  assert.equal(escapeTrtCsvCell('May, 2026'), '"May, 2026"');
  assert.equal(escapeTrtCsvCell('=1,2'), `"'=1,2"`);
  assert.equal(escapeTrtCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeTrtCsvCell('-1'), "'-1");
  assert.equal(escapeTrtCsvCell('@cmd'), "'@cmd");

  const opts = { hideLindon: false, todayIso: TODAY };
  const id = obligationId('river', 'utah_tap_trt');
  let state = starterTrtState();
  state = must(updateTrtObligation(state, id, { confirmationRef: '-2+2' }, opts)).state;
  state = must(
    addTrtRemittance(
      state,
      {
        house: 'river',
        category: 'utah_tap_trt',
        obligationId: id,
        periodLabel: '=SUM(A1)',
        filedIso: '2026-06-01',
        confirmationNote: '+1+1',
        directReconciled: false,
        otaReconciled: true,
        remittedUsd: null,
      },
      opts,
    ),
  ).state;
  const csv = exportTrtCsv(state, opts);
  assert.match(csv, /'=SUM\(A1\)/);
  assert.match(csv, /'\+1\+1/);
  assert.match(csv, /'-2\+2/);
  assert.match(csv, /tap\.utah\.gov/);
  assert.doesNotMatch(csv, /(^|\n)=/);
});

test('corrupt storage recovers to the empty starter', () => {
  const opts = { hideLindon: false, todayIso: TODAY };
  const broken = memoryStore();
  broken.setItem(TRT_STORAGE_KEY, '{');
  const fromBroken = loadTrtDesk(broken, opts);
  assert.equal(fromBroken.remittances.length, 0);
  assert.equal(
    fromBroken.obligations.every((row) => row.lastFiledIso === null && row.nextDueIso === '' && row.cadence === null && row.confirmationRef === ''),
    true,
  );

  const wrongVersion = memoryStore();
  wrongVersion.setItem(TRT_STORAGE_KEY, JSON.stringify({ version: 2, obligations: [], remittances: [] }));
  assert.equal(loadTrtDesk(wrongVersion, opts).remittances.length, 0);
  assert.equal(loadTrtDesk(wrongVersion, opts).obligations.every((row) => row.nextDueIso === ''), true);

  const wrongShape = memoryStore();
  wrongShape.setItem(TRT_STORAGE_KEY, JSON.stringify({ version: 1, obligations: {}, remittances: [] }));
  assert.equal(loadTrtDesk(wrongShape, opts).obligations.every((row) => row.cadence === null), true);

  const throwing: TrtStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadTrtDesk(throwing, opts).remittances.length, 0);
  assert.doesNotThrow(() => saveTrtDesk(throwing, starterTrtState(), opts));

  const corrupt = memoryStore();
  corrupt.setItem(TRT_STORAGE_KEY, '{not json');
  saveTrtDesk(corrupt, starterTrtState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(corrupt.raw(), '{not json');

  const riverId = obligationId('river', 'utah_tap_trt');
  const ranchId = obligationId('ranch', 'utah_tap_trt');
  const partial = memoryStore();
  partial.setItem(
    TRT_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      obligations: [
        { id: riverId, house: 'river', cadence: 'monthly', nextDueIso: '2026-07-01', lastFiledIso: null, confirmationRef: 'OK-REF' },
        { id: 'nope', house: 'river' },
        { id: riverId, house: 'ranch', cadence: 'annual' },
        { id: ranchId, house: 'ranch', cadence: 'weekly', nextDueIso: 'nope' },
      ],
      remittances: [
        { id: 'bad' },
        {
          id: 'river:remit-9',
          house: 'river',
          category: 'utah_tap_trt',
          obligationId: riverId,
          periodLabel: '2026 May',
          filedIso: '2026-06-01',
          directReconciled: true,
          otaReconciled: false,
          remittedUsd: 10,
          confirmationNote: 'kept',
        },
      ],
    }),
  );
  const recovered = loadTrtDesk(partial, opts);
  const river = recovered.obligations.find((row) => row.id === riverId);
  const ranch = recovered.obligations.find((row) => row.id === ranchId);
  assert.equal(river?.cadence, 'monthly');
  assert.equal(river?.nextDueIso, '2026-07-01');
  assert.equal(river?.confirmationRef, 'OK-REF');
  assert.equal(ranch?.cadence, null);
  assert.equal(ranch?.nextDueIso, '');
  assert.equal(recovered.remittances.length, 1);
  assert.equal(recovered.remittances[0]?.periodLabel, '2026 May');
  assert.equal(recovered.remittances[0]?.remittedUsd, 10);
});

test('server render works for the owner and the partner', () => {
  assert.match(
    DESK,
    /export type TrtFilingDeskProps = \{\s*reservations\?: Reservation\[\];\s*hideLindon\?: boolean;\s*todayIso\?: string;\s*\}/,
  );
  assert.match(
    DESK,
    /export function TrtFilingDesk\(\{\s*reservations = \[\],\s*hideLindon = false,\s*todayIso,\s*\}: TrtFilingDeskProps\)/,
  );

  const emptyOwner = renderToStaticMarkup(createElement(TrtFilingDesk, { reservations: [], hideLindon: false, todayIso: TODAY }));
  assert.match(emptyOwner, /data-bot="trt-filing-desk"/);
  assert.match(emptyOwner, /data-bot="trt-cpa-notice"/);
  assert.match(emptyOwner, /tap\.utah\.gov/);
  assert.match(emptyOwner, /not tax or legal advice/i);
  assert.match(emptyOwner, /Lindon House/);
  assert.match(emptyOwner, /data-status="unscheduled"/);
  assert.doesNotMatch(emptyOwner, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(emptyOwner, /\$\d/);
  assert.deepEqual(stayAttrs(emptyOwner), { direct: '0', marketplace: '0', other: '0', cancelled: '0' });

  const reservations = [
    stay({ id: 'a', propertyId: 'river', checkIn: '2026-06-01', checkOut: '2026-06-03', source: 'Airbnb' }),
    stay({ id: 'b', propertyId: 'river', checkIn: '2026-06-10', checkOut: '2026-06-12', source: 'direct' }),
    stay({ id: 'c', propertyId: 'river', checkIn: '2026-05-01', checkOut: '2026-05-04', source: 'direct', status: 'cancelled' }),
    stay({ id: 'd', propertyId: 'lindon', checkIn: '2026-07-01', checkOut: '2026-07-04', source: 'Website', guestName: 'Lindon Guest' }),
    stay({ id: 'e', propertyId: 'ranch', checkIn: '2026-08-01', checkOut: '2026-08-04', source: 'VRBO' }),
  ];
  const partner = renderToStaticMarkup(
    createElement(TrtFilingDesk, { reservations, hideLindon: true, todayIso: TODAY }),
  );
  const owner = renderToStaticMarkup(
    createElement(TrtFilingDesk, { reservations, hideLindon: false, todayIso: TODAY }),
  );
  assert.doesNotMatch(partner, /lindon/i);
  assert.match(partner, /Provo Canyon/);
  assert.match(partner, /[Ff]oothill/);
  assert.match(partner, /tap\.utah\.gov/);
  assert.match(partner, /data-house="river"/);
  assert.match(partner, /data-house="ranch"/);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.deepEqual(stayAttrs(partner), { direct: '1', marketplace: '2', other: '0', cancelled: '1' });
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, /tap\.utah\.gov/);
  assert.deepEqual(stayAttrs(owner), { direct: '2', marketplace: '2', other: '0', cancelled: '1' });
  assert.doesNotMatch(owner, /Lindon Guest/);
  assert.doesNotMatch(partner, /50\s*\/\s*50/);
  assert.doesNotMatch(owner, /50\s*\/\s*50/);
});

test('owners can set cadence, log a filing, and delete it', () => {
  const opts = { hideLindon: false, todayIso: TODAY };
  const id = obligationId('river', 'utah_tap_trt');
  let state = starterTrtState();
  state = must(
    updateTrtObligation(state, id, { cadence: 'quarterly', nextDueIso: '2026-09-30', confirmationRef: 'TAP-OK' }, opts),
  ).state;
  const logged = must(
    addTrtRemittance(
      state,
      {
        house: 'river',
        category: 'utah_tap_trt',
        obligationId: id,
        periodLabel: '2026 Q3',
        filedIso: '2026-10-02',
        directReconciled: true,
        otaReconciled: true,
        remittedUsd: '125.50',
        confirmationNote: 'owner note',
        advanceDue: true,
      },
      opts,
    ),
  );
  assert.equal(logged.obligation?.cadence, 'quarterly');
  assert.equal(logged.obligation?.lastFiledIso, '2026-10-02');
  assert.equal(logged.obligation?.nextDueIso, '2027-01-02');
  assert.equal(logged.obligation?.confirmationRef, 'TAP-OK');
  assert.equal(logged.remittance?.remittedUsd, 125.5);
  assert.equal(logged.remittance?.directReconciled, true);
  assert.equal(logged.remittance?.otaReconciled, true);
  assert.equal(logged.state.remittances.length, 1);
  const removed = must(deleteTrtRemittance(logged.state, logged.remittance?.id ?? '', opts));
  assert.equal(removed.state.remittances.length, 0);
  assert.equal(removed.state.obligations.find((row) => row.id === id)?.lastFiledIso, '2026-10-02');
  assert.equal(removed.state.obligations.find((row) => row.id === id)?.nextDueIso, '2027-01-02');

  const needsCadence = addTrtRemittance(
    starterTrtState(),
    {
      house: 'river',
      category: 'utah_tap_trt',
      obligationId: id,
      periodLabel: '2026 Q1',
      filedIso: '2026-04-01',
      advanceDue: true,
    },
    opts,
  );
  assert.equal(needsCadence.ok, false);
  if (!needsCadence.ok) assert.equal(needsCadence.reason, 'invalid');
});

test('filing advance uses UTC month math and keeps owner-entered amounts', () => {
  assert.equal(addUtcMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addUtcMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(addUtcMonths('2026-01-31', 3), '2026-04-30');
  assert.equal(addUtcMonths('2026-10-02', 3), '2027-01-02');
  assert.equal(advanceTrtDue('2026-06-15', 'monthly'), '2026-07-15');
  assert.equal(advanceTrtDue('2026-06-15', 'quarterly'), '2026-09-15');
  assert.equal(advanceTrtDue('2026-06-15', 'annual'), '2027-06-15');
  assert.equal(advanceTrtDue('2026-02-31', 'monthly'), null);

  const opts = { hideLindon: false, todayIso: TODAY };
  const id = obligationId('ranch', 'county_permit');
  let state = must(updateTrtObligation(starterTrtState(), id, { cadence: 'monthly' }, opts)).state;
  const zero = must(
    addTrtRemittance(
      state,
      {
        house: 'ranch',
        category: 'county_permit',
        obligationId: id,
        periodLabel: '2026 June',
        filedIso: '2026-06-30',
        remittedUsd: '0',
        advanceDue: true,
      },
      opts,
    ),
  );
  assert.equal(zero.remittance?.remittedUsd, 0);
  assert.equal(zero.obligation?.nextDueIso, '2026-07-30');
  const comma = must(
    addTrtRemittance(
      zero.state,
      {
        house: 'ranch',
        category: 'county_permit',
        obligationId: id,
        periodLabel: '2026 July',
        filedIso: '2026-07-31',
        remittedUsd: '1,250.50',
        advanceDue: false,
      },
      opts,
    ),
  );
  assert.equal(comma.remittance?.remittedUsd, 1250.5);
  assert.equal(comma.obligation?.nextDueIso, '2026-07-30');
  const blank = must(
    addTrtRemittance(
      comma.state,
      {
        house: 'ranch',
        category: 'county_permit',
        obligationId: id,
        periodLabel: '2026 August',
        filedIso: '2026-08-15',
        remittedUsd: '',
      },
      opts,
    ),
  );
  assert.equal(blank.remittance?.remittedUsd, null);
  const bad = addTrtRemittance(
    blank.state,
    {
      house: 'ranch',
      category: 'county_permit',
      obligationId: id,
      periodLabel: '2026 September',
      filedIso: '2026-09-01',
      remittedUsd: 'nope',
    },
    opts,
  );
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.equal(bad.reason, 'amount');
    assert.equal(bad.state.remittances.length, blank.state.remittances.length);
  }
});
