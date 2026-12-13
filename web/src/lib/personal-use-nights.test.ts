import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PersonalUseNightsDesk } from '../components/PersonalUseNightsDesk.tsx';
import type { Reservation } from './api.ts';
import { addDays } from './market/dates.ts';
import {
  PERSONAL_USE_DISCLAIMER,
  PERSONAL_USE_STORAGE_KEY,
  addOwnerBlock,
  buildPersonalUseView,
  computeYearSafeHarbor,
  deleteOwnerBlock,
  emptyPersonalUse,
  exportPersonalUseCsv,
  exportPersonalUseJson,
  formatPersonalUseSummaryText,
  loadPersonalUse,
  nightsInCalendarYear,
  resetVisibleBlocks,
  savePersonalUse,
  scrubBlockNote,
  type OwnerStayBlock,
  type PersonalUseState,
  type PersonalUseStorage,
} from './personal-use-nights.ts';

function memory(initial: string | null = null): PersonalUseStorage & { raw(): string | null } {
  let value = initial;
  return {
    getItem(key: string) {
      return key === PERSONAL_USE_STORAGE_KEY ? value : null;
    },
    setItem(key: string, next: string) {
      if (key === PERSONAL_USE_STORAGE_KEY) value = next;
    },
    raw() {
      return value;
    },
  };
}

function stay(
  overrides: Partial<Reservation> & Pick<Reservation, 'propertyId' | 'checkIn' | 'checkOut'>,
): Reservation {
  return {
    id: overrides.id ?? `${overrides.propertyId}-${overrides.checkIn}`,
    guestName: 'Guest',
    payout: 0,
    source: 'airbnb',
    status: 'confirmed',
    ...overrides,
  };
}

function block(
  overrides: Partial<OwnerStayBlock> & Pick<OwnerStayBlock, 'checkIn' | 'checkOut'>,
): OwnerStayBlock {
  return {
    id: overrides.id ?? `${overrides.house ?? 'river'}-${overrides.kind ?? 'owner_personal'}-${overrides.checkIn}`,
    house: 'river',
    kind: 'owner_personal',
    note: '',
    ...overrides,
  };
}

test('starts empty with zero personal nights and a 14-night threshold', () => {
  assert.deepEqual(emptyPersonalUse().blocks, []);
  assert.deepEqual(loadPersonalUse(memory()).blocks, []);
  const card = computeYearSafeHarbor('river', 2026, [], []);
  assert.equal(card.fairMarketRentalNights, 0);
  assert.equal(card.personalUseNights, 0);
  assert.equal(card.maintenanceNights, 0);
  assert.equal(card.charityNights, 0);
  assert.equal(card.thresholdNights, 14);
  assert.equal(card.remainingBeforeThreshold, 14);
  assert.equal(card.status, 'zero_personal');
  const missing = computeYearSafeHarbor('ranch', 2026, undefined, undefined);
  assert.equal(missing.fairMarketRentalNights, 0);
  assert.equal(missing.personalUseNights, 0);
  assert.equal(missing.thresholdNights, 14);
  const view = buildPersonalUseView({ year: 2026, reservations: [], blocks: [] });
  assert.equal(view.rows.length, 0);
  assert.equal(view.cards.length, 3);
});

test('applies the section 280A threshold and the status boundaries', () => {
  const rental100 = [stay({ propertyId: 'river', checkIn: '2026-01-01', checkOut: addDays('2026-01-01', 100) })];
  const rental180 = [stay({ propertyId: 'river', checkIn: '2026-01-01', checkOut: addDays('2026-01-01', 180) })];
  const open = computeYearSafeHarbor('river', 2026, rental180, []);
  assert.equal(open.fairMarketRentalNights, 180);
  assert.equal(open.thresholdNights, 18);
  assert.equal(open.personalUseNights, 0);
  assert.equal(open.status, 'zero_personal');
  assert.equal(open.remainingBeforeThreshold, 18);

  const low = computeYearSafeHarbor('river', 2026, rental100, []);
  assert.equal(low.fairMarketRentalNights, 100);
  assert.equal(low.thresholdNights, 14);

  const within = computeYearSafeHarbor('river', 2026, rental180, [
    block({ id: 'own', kind: 'owner_personal', checkIn: '2026-09-01', checkOut: '2026-09-11' }),
    block({ id: 'fam', kind: 'family_discounted', checkIn: '2026-09-06', checkOut: '2026-09-16' }),
  ]);
  assert.equal(within.personalUseNights, 15);
  assert.equal(within.thresholdNights, 18);
  assert.equal(within.status, 'within_safe_harbor');
  assert.equal(within.remainingBeforeThreshold, 3);

  const approachingEdge = computeYearSafeHarbor('river', 2026, rental180, [
    block({ id: 'ap', checkIn: '2026-09-01', checkOut: '2026-09-17' }),
  ]);
  assert.equal(approachingEdge.personalUseNights, 16);
  assert.equal(approachingEdge.status, 'approaching_limit');

  const onLine = computeYearSafeHarbor('river', 2026, rental180, [
    block({ id: 'line', checkIn: '2026-09-01', checkOut: '2026-09-19' }),
  ]);
  assert.equal(onLine.personalUseNights, 18);
  assert.equal(onLine.status, 'approaching_limit');
  assert.equal(onLine.remainingBeforeThreshold, 0);

  const over = computeYearSafeHarbor('river', 2026, rental180, [
    block({ id: 'over', checkIn: '2026-09-01', checkOut: '2026-09-20' }),
  ]);
  assert.equal(over.personalUseNights, 19);
  assert.equal(over.status, 'over_threshold');

  const capWithin = computeYearSafeHarbor('river', 2026, rental100, [
    block({ id: 'w14', checkIn: '2026-10-01', checkOut: '2026-10-12' }),
  ]);
  assert.equal(capWithin.personalUseNights, 11);
  assert.equal(capWithin.status, 'within_safe_harbor');

  const capApproach = computeYearSafeHarbor('river', 2026, rental100, [
    block({ id: 'a14', checkIn: '2026-10-01', checkOut: '2026-10-13' }),
  ]);
  assert.equal(capApproach.personalUseNights, 12);
  assert.equal(capApproach.status, 'approaching_limit');

  const capLine = computeYearSafeHarbor('river', 2026, rental100, [
    block({ id: 'l14', checkIn: '2026-10-01', checkOut: '2026-10-15' }),
  ]);
  assert.equal(capLine.personalUseNights, 14);
  assert.equal(capLine.status, 'approaching_limit');

  const capOver = computeYearSafeHarbor('river', 2026, rental100, [
    block({ id: 'o14', checkIn: '2026-10-01', checkOut: '2026-10-16' }),
  ]);
  assert.equal(capOver.personalUseNights, 15);
  assert.equal(capOver.status, 'over_threshold');
});

test('clamps a Dec 29 through Jan 3 stay onto each calendar year in UTC', () => {
  assert.deepEqual(nightsInCalendarYear('2025-12-29', '2026-01-03', 2025), ['2025-12-29', '2025-12-30', '2025-12-31']);
  assert.deepEqual(nightsInCalendarYear('2025-12-29', '2026-01-03', 2026), ['2026-01-01', '2026-01-02']);
  assert.deepEqual(nightsInCalendarYear('2024-02-28', '2024-03-01', 2024), ['2024-02-28', '2024-02-29']);

  const reservations = [stay({ id: 'span', propertyId: 'ranch', checkIn: '2025-12-29', checkOut: '2026-01-03' })];
  const blocks = [block({ id: 'span-b', house: 'ranch', checkIn: '2025-12-29', checkOut: '2026-01-03' })];
  const first = computeYearSafeHarbor('ranch', 2025, reservations, blocks);
  const second = computeYearSafeHarbor('ranch', 2026, reservations, blocks);
  assert.equal(first.fairMarketRentalNights, 3);
  assert.equal(first.personalUseNights, 3);
  assert.equal(second.fairMarketRentalNights, 2);
  assert.equal(second.personalUseNights, 2);
  assert.equal(computeYearSafeHarbor('river', 2025, reservations, blocks).fairMarketRentalNights, 0);
});

test('counts maintenance and charity nights apart from personal use', () => {
  const card = computeYearSafeHarbor('river', 2026, [], [
    block({ id: 'personal', kind: 'owner_personal', checkIn: '2026-06-01', checkOut: '2026-06-11' }),
    block({ id: 'work', kind: 'maintenance_full_day', checkIn: '2026-07-01', checkOut: '2026-07-21' }),
    block({ id: 'gift', kind: 'charity_or_promo', checkIn: '2026-08-01', checkOut: '2026-08-09' }),
  ]);
  assert.equal(card.personalUseNights, 10);
  assert.equal(card.maintenanceNights, 20);
  assert.equal(card.charityNights, 8);
  assert.equal(card.thresholdNights, 14);
  assert.equal(card.status, 'within_safe_harbor');
  assert.notEqual(card.status, 'over_threshold');
  assert.equal(card.remainingBeforeThreshold, 4);
});

test('hides Lindon from cards, blocks, and every export', () => {
  const reservations = [
    stay({ id: 'rv', propertyId: 'river', checkIn: '2026-02-01', checkOut: '2026-02-04', payout: 8800, guestName: 'Lindon Only' }),
    stay({ id: 'ln', propertyId: 'lindon', checkIn: '2026-03-01', checkOut: '2026-03-10', payout: 8800, guestName: 'Lindon Only' }),
  ];
  const blocks = [
    block({ id: 'rv-b', house: 'river', checkIn: '2026-05-01', checkOut: '2026-05-03', note: 'River faucet' }),
    block({ id: 'ln-b', house: 'lindon', checkIn: '2026-05-04', checkOut: '2026-05-06', note: 'Lindon secret weekend' }),
  ];
  const partner = buildPersonalUseView({ year: 2026, hideLindon: true, reservations, blocks });
  assert.deepEqual(
    partner.cards.map((card) => card.house),
    ['river', 'ranch'],
  );
  assert.equal(partner.rows.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.cards.find((card) => card.house === 'river')?.fairMarketRentalNights, 3);
  const owner = buildPersonalUseView({ year: 2026, hideLindon: false, reservations, blocks });
  assert.equal(owner.cards.some((card) => card.house === 'lindon'), true);
  assert.equal(owner.cards.find((card) => card.house === 'lindon')?.fairMarketRentalNights, 9);

  const summary = formatPersonalUseSummaryText({ year: 2026, hideLindon: true, reservations, blocks });
  const csv = exportPersonalUseCsv({ year: 2026, hideLindon: true, reservations, blocks });
  const json = exportPersonalUseJson({ year: 2026, hideLindon: true, reservations, blocks });
  assert.match(summary, /Provo Canyon River House/);
  assert.match(summary, /Utah Mountain Ranch/);
  for (const body of [summary, csv, json]) {
    assert.equal(body.includes(PERSONAL_USE_DISCLAIMER), true);
    assert.doesNotMatch(body, /lindon/i);
    assert.equal(body.includes('8800'), false);
    assert.equal(body.includes('$'), false);
    assert.equal(body.includes('Lindon secret'), false);
  }
  const ownerSummary = formatPersonalUseSummaryText({ year: 2026, hideLindon: false, reservations, blocks });
  assert.match(ownerSummary, /Lindon House/);
  const parsed = JSON.parse(json) as { houses: string[]; disclaimer: string; blocks: { house: string }[] };
  assert.equal(parsed.disclaimer, PERSONAL_USE_DISCLAIMER);
  assert.deepEqual(parsed.houses, ['river', 'ranch']);
  assert.equal(parsed.blocks.some((row) => row.house === 'lindon'), false);
});

test('partner saves and resets keep stored Lindon blocks and refuse Lindon writes', () => {
  const lindon = block({
    id: 'ln-1',
    house: 'lindon',
    checkIn: '2026-04-01',
    checkOut: '2026-04-04',
    note: 'Family weekend',
  });
  const river = block({ id: 'rv-1', house: 'river', checkIn: '2026-05-01', checkOut: '2026-05-03', note: 'Owner stay' });
  const store = memory(JSON.stringify({ version: 1, blocks: [river, lindon] }));
  const partner = loadPersonalUse(store, { hideLindon: true });
  assert.deepEqual(
    partner.blocks.map((row) => row.house),
    ['river'],
  );

  const added = addOwnerBlock(
    partner,
    { house: 'ranch', kind: 'maintenance_full_day', checkIn: '2026-06-01', checkOut: '2026-06-02', note: 'Paint touch up' },
    { hideLindon: true },
  );
  assert.equal(added.ok, true);
  if (!added.ok) return;
  savePersonalUse(store, added.state, { hideLindon: true });
  const owner = loadPersonalUse(store);
  assert.equal(owner.blocks.find((row) => row.id === 'ln-1')?.note, 'Family weekend');
  assert.equal(owner.blocks.some((row) => row.house === 'ranch'), true);
  assert.equal(owner.blocks.some((row) => row.house === 'river'), true);

  const before = owner.blocks.length;
  const refusedAdd = addOwnerBlock(
    owner,
    { house: 'lindon', kind: 'owner_personal', checkIn: '2026-07-01', checkOut: '2026-07-03', note: 'Nope' },
    { hideLindon: true },
  );
  assert.equal(refusedAdd.ok, false);
  if (!refusedAdd.ok) assert.equal(refusedAdd.reason, 'hidden');
  assert.equal(refusedAdd.state.blocks.length, before);
  assert.equal(owner.blocks.length, before);

  const refusedPrefix = addOwnerBlock(
    owner,
    { house: 'lindon-house', kind: 'owner_personal', checkIn: '2026-07-04', checkOut: '2026-07-06', note: 'Nope' },
    { hideLindon: true },
  );
  assert.equal(refusedPrefix.ok, false);
  assert.equal(owner.blocks.length, before);

  const refusedDelete = deleteOwnerBlock(owner, 'ln-1', { hideLindon: true });
  assert.equal(refusedDelete.ok, false);
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  assert.equal(refusedDelete.state.blocks.some((row) => row.id === 'ln-1'), true);
  assert.equal(owner.blocks.some((row) => row.id === 'ln-1'), true);

  const resetMemory = resetVisibleBlocks(owner, { hideLindon: true });
  assert.deepEqual(
    resetMemory.blocks.map((row) => row.house),
    ['lindon'],
  );
  assert.equal(resetMemory.blocks[0]?.note, 'Family weekend');

  const visible = loadPersonalUse(store, { hideLindon: true });
  savePersonalUse(store, resetVisibleBlocks(visible, { hideLindon: true }), { hideLindon: true });
  const kept = loadPersonalUse(store);
  assert.equal(kept.blocks.length, 1);
  assert.equal(kept.blocks[0]?.id, 'ln-1');
  assert.equal(kept.blocks[0]?.house, 'lindon');
  assert.equal(kept.blocks[0]?.note, 'Family weekend');
});

test('refuses an invalid date range without changing blocks', () => {
  const river = block({ id: 'rv-1', checkIn: '2026-05-01', checkOut: '2026-05-03', note: 'Owner stay' });
  const state: PersonalUseState = { version: 1, blocks: [river] };
  const before = JSON.stringify(state);
  const drafts = [
    { house: 'river', kind: 'owner_personal', checkIn: '2026-05-10', checkOut: '2026-05-10' },
    { house: 'river', kind: 'owner_personal', checkIn: '2026-08-10', checkOut: '2026-08-01' },
    { house: 'river', kind: 'owner_personal', checkIn: '2026-02-31', checkOut: '2026-03-02' },
    { house: 'river', kind: 'owner_personal', checkIn: '01/02/2026', checkOut: '2026-03-02' },
    { house: 'river', kind: 'owner_personal', checkIn: '', checkOut: '' },
  ];
  for (const draft of drafts) {
    const result = addOwnerBlock(state, draft);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'date');
    assert.equal(result.state.blocks.length, 1);
    assert.equal(result.state.blocks[0]?.id, 'rv-1');
  }
  assert.equal(JSON.stringify(state), before);
  assert.equal(state.blocks.length, 1);
  assert.equal(state.blocks[0], river);
});

test('scrubs secrets out of a block note and keeps the purpose', () => {
  const note = scrubBlockNote(
    'Owner week SSN 123-45-6789 phone (801) 555-0199 email ada@example.com rate $1,250.00 door code 4412 wifi password Canyon-Pine Book now account 123456789012 Winterize 2026',
  );
  assert.match(note, /Owner week/);
  assert.match(note, /Winterize 2026/);
  assert.doesNotMatch(note, /123-45-6789/);
  assert.doesNotMatch(note, /801/);
  assert.doesNotMatch(note, /ada@example.com/i);
  assert.doesNotMatch(note, /@/);
  assert.doesNotMatch(note, /\$/);
  assert.doesNotMatch(note, /1,250/);
  assert.doesNotMatch(note, /4412/);
  assert.doesNotMatch(note, /Canyon-Pine/i);
  assert.doesNotMatch(note, /wifi/i);
  assert.doesNotMatch(note, /door code/i);
  assert.doesNotMatch(note, /book now/i);
  assert.doesNotMatch(note, /123456789012/);
  assert.equal(scrubBlockNote('Replace the kitchen faucet cartridge'), 'Replace the kitchen faucet cartridge');
  assert.equal(scrubBlockNote(42), '');
});

test('quotes CSV cells, neutralizes formulas, and recovers from corrupt JSON', () => {
  const csv = exportPersonalUseCsv({
    year: 2026,
    reservations: [],
    blocks: [
      block({
        id: 'formula',
        checkIn: '2026-03-01',
        checkOut: '2026-03-03',
        note: '=HYPERLINK("evil"), plus',
      }),
      block({ id: 'plus', house: 'ranch', kind: 'family_discounted', checkIn: '2026-04-01', checkOut: '2026-04-02', note: '+cmd' }),
      block({
        id: 'minus',
        kind: 'maintenance_full_day',
        checkIn: '2026-04-02',
        checkOut: '2026-04-03',
        note: '-cmd',
      }),
      block({ id: 'at', house: 'ranch', kind: 'charity_or_promo', checkIn: '2026-04-03', checkOut: '2026-04-04', note: '@cmd' }),
      block({ id: 'words', checkIn: '2026-04-05', checkOut: '2026-04-06', note: 'Say "hi", friend' }),
    ],
  });
  assert.equal(csv.includes(PERSONAL_USE_DISCLAIMER), true);
  assert.equal(csv.includes(`"'=HYPERLINK(""evil""), plus"`), true);
  assert.equal(csv.includes("'+cmd"), true);
  assert.equal(csv.includes("'-cmd"), true);
  assert.equal(csv.includes("'@cmd"), true);
  assert.equal(csv.includes('"Say ""hi"", friend"'), true);

  for (const raw of ['{', '{"version":1', '[]', 'null', '{"version":2,"blocks":[]}', '{"version":1,"blocks":"nope"}']) {
    const store = memory(raw);
    const loaded = loadPersonalUse(store);
    assert.deepEqual(loaded.blocks, []);
    savePersonalUse(store, loaded, { hideLindon: true });
    assert.equal(store.raw(), raw);
  }
});

test('counts overlapping confirmed rental nights once and skips cancelled rows', () => {
  const reservations = [
    stay({ id: 'a', propertyId: 'river', checkIn: '2026-01-01', checkOut: '2026-01-05' }),
    stay({ id: 'b', propertyId: 'river', checkIn: '2026-01-03', checkOut: '2026-01-07' }),
    stay({ id: 'c', propertyId: 'river', checkIn: '2026-02-01', checkOut: '2026-02-10', status: 'cancelled' }),
    stay({ id: 'd', propertyId: 'river', checkIn: '2026-03-01', checkOut: '2026-03-04', status: 'requested' }),
    stay({ id: 'e', propertyId: 'river-house', checkIn: '2026-04-01', checkOut: '2026-04-03', status: '' }),
    stay({ id: 'f', propertyId: 'ranch', checkIn: '2026-01-01', checkOut: '2026-01-04' }),
  ];
  const river = computeYearSafeHarbor('river', 2026, reservations, []);
  const ranch = computeYearSafeHarbor('ranch', 2026, reservations, []);
  assert.equal(river.fairMarketRentalNights, 8);
  assert.equal(ranch.fairMarketRentalNights, 3);
});

test('renders the desk for the owner and for the partner view', () => {
  const reservations = [
    stay({
      id: 'rv',
      propertyId: 'river',
      checkIn: '2026-02-01',
      checkOut: '2026-02-04',
      payout: 8800,
      guestName: 'Lindon Only',
    }),
    stay({
      id: 'ln',
      propertyId: 'lindon',
      checkIn: '2026-03-01',
      checkOut: '2026-03-10',
      payout: 8800,
      guestName: 'Lindon Only',
    }),
  ];
  const owner = renderToStaticMarkup(
    createElement(PersonalUseNightsDesk, { reservations, hideLindon: false, todayIso: '2026-08-15' }),
  );
  assert.match(owner, /data-bot="personal-use-nights-desk"/);
  assert.match(owner, /Confirm IRC §280A personal-use and maintenance-day classifications/);
  assert.match(owner, /Lindon House/);
  assert.equal(owner.includes('Lindon Only'), false);
  assert.equal(owner.includes('8800'), false);

  const partner = renderToStaticMarkup(
    createElement(PersonalUseNightsDesk, { reservations, hideLindon: true, todayIso: '2026-08-15' }),
  );
  assert.match(partner, /data-bot="personal-use-nights-desk"/);
  assert.match(partner, /Confirm IRC §280A personal-use and maintenance-day classifications/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.equal(partner.includes('8800'), false);
  assert.equal(partner.includes('$'), false);
});
