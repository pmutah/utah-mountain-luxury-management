import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { SLEEPS } from './house-stay.ts';
import { addDays } from './market/dates.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  AUDIT_WINDOW_DAYS,
  LINEN_CATEGORIES,
  LINEN_HOUSES,
  LINEN_STORAGE_KEY,
  TRIPLE_PAR,
  addHouseStarters,
  categoryApplies,
  emptyLedger,
  escapeLinenCsvCell,
  exportLinenCsv,
  exportLinenJson,
  linenBrief,
  linenCopyIsClean,
  linenCounts,
  linenDeskLead,
  linenReadiness,
  linenRows,
  listingBedCount,
  loadLedger,
  logCountAudit,
  projectLedger,
  publishedBathCount,
  publishedBedCount,
  publishedKitchenCount,
  publishedSpaStacks,
  publishesHotTub,
  publishesSauna,
  retireOneSet,
  saveLedger,
  scrubLinenNote,
  setBatchNotes,
  starterPar,
  starterPlan,
  upsertBatch,
  visibleLinenHouses,
  type LinenBatch,
  type LinenCategory,
  type LinenHouseId,
  type LinenLedger,
  type LinenResult,
  type LinenStarterResult,
  type LinenStore,
} from './linen-lifecycle.ts';

const TODAY = '2026-12-12';

function memory(initial?: string): LinenStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(LINEN_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(LINEN_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: LinenResult): LinenLedger {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error(result.reason);
  return result.ledger;
}

function mustAdd(result: LinenStarterResult): LinenStarterResult & { ok: true } {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function batchOf(ledger: LinenLedger, id: string): LinenBatch {
  const found = ledger.batches.find((batch) => batch.id === id);
  assert.ok(found, id);
  return found;
}

function planBatch(house: LinenHouseId, category: LinenCategory): LinenBatch {
  const found = starterPlan().find((batch) => batch.house === house && batch.category === category);
  assert.ok(found, `${house}:${category}`);
  return found;
}

function sample(overrides: Partial<LinenBatch> = {}): LinenBatch {
  return {
    id: 'river:sheets',
    house: 'river',
    category: 'sheets',
    label: 'Sheet sets',
    parTargetSets: 6,
    activeGoodSets: 6,
    retiredSets: 0,
    condition: 'crisp',
    lastInspectedIso: TODAY,
    notes: '',
    ...overrides,
  };
}

test('the ledger starts empty and starter batches stay uncounted', () => {
  assert.equal(LINEN_STORAGE_KEY, 'uml-linen-lifecycle-v1');
  assert.equal(TRIPLE_PAR, 3);
  assert.deepEqual(emptyLedger(), { version: 1, batches: [] });
  assert.deepEqual(visibleLinenHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleLinenHouses(true), ['river', 'ranch']);

  for (const house of LINEN_HOUSES) {
    assert.equal(publishesHotTub(house), house !== 'lindon');
    assert.equal(publishesSauna(house), house === 'river');
    assert.equal(categoryApplies(house, 'spa_towels'), house !== 'lindon');
    for (const category of LINEN_CATEGORIES) {
      if (category !== 'spa_towels') assert.equal(categoryApplies(house, category), true);
    }
  }

  const plan = starterPlan();
  const partner = starterPlan({ hideLindon: true });
  assert.equal(plan.length, 17);
  assert.equal(partner.length, 12);
  assert.equal(partner.some((batch) => batch.house === 'lindon'), false);
  assert.equal(plan.filter((batch) => batch.house === 'lindon').some((batch) => batch.category === 'spa_towels'), false);
  assert.equal(plan.some((batch) => batch.house === 'river' && batch.category === 'spa_towels'), true);
  assert.equal(plan.some((batch) => batch.house === 'ranch' && batch.category === 'spa_towels'), true);

  for (const batch of plan) {
    assert.equal(batch.activeGoodSets, null);
    assert.equal(batch.retiredSets, 0);
    assert.equal(batch.condition, 'uninspected');
    assert.equal(batch.lastInspectedIso, null);
    assert.equal(batch.notes, '');
    assert.equal(batch.parTargetSets > 0 && Number.isInteger(batch.parTargetSets), true);
    const text = `${batch.label}\n${batch.notes}`;
    assert.equal(linenCopyIsClean(text), true);
    assert.equal(/\bthread\b|\bgsm\b|\$/i.test(text), false);
    if (batch.house === 'lindon') assert.equal(/\b(?:sauna|hot tub)\b/i.test(batch.label), false);
    if (batch.house === 'ranch') assert.equal(/\bsauna\b/i.test(batch.label), false);
  }

  const riverSheets = planBatch('river', 'sheets');
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.equal(riverSheets.label.includes(unit.name.replace(/^River\s+/, '')), true);
  }
  assert.match(planBatch('river', 'duvets').label, /duvet covers$/);
  assert.match(planBatch('river', 'protectors').label, /mattress protectors$/);
  assert.equal(planBatch('river', 'bath_towels').label, 'Bath towel sets');
  assert.equal(planBatch('river', 'kitchen_linens').label, 'Kitchen linens');
  const riverSpaTitle = houseProfile('river').highlights.find((item) => /sauna/i.test(item.title))?.title;
  assert.equal(planBatch('river', 'spa_towels').label, `${riverSpaTitle} oversized towels`);
  assert.match(planBatch('river', 'spa_towels').label, /hot tub/i);
  assert.match(planBatch('river', 'spa_towels').label, /barrel sauna/i);

  assert.equal(planBatch('ranch', 'sheets').label, 'Main House and detached casita sheet sets');
  assert.match(planBatch('ranch', 'duvets').label, /detached casita duvet covers/);
  assert.match(planBatch('ranch', 'protectors').label, /detached casita mattress protectors/);
  assert.equal(planBatch('ranch', 'spa_towels').label, 'Pergola hot tub towels');
  assert.doesNotMatch(planBatch('ranch', 'spa_towels').label, /sauna/i);

  assert.equal(planBatch('lindon', 'sheets').label, 'Bedroom sheet sets');
  assert.equal(planBatch('lindon', 'duvets').label, 'Bedroom duvet covers');
  assert.equal(planBatch('lindon', 'protectors').label, 'Bedroom mattress protectors');
  assert.equal(planBatch('lindon', 'bath_towels').label, 'Bath towel sets');
  assert.equal(planBatch('lindon', 'kitchen_linens').label, 'Kitchen linens');
  assert.equal(starterPlan().some((batch) => batch.house === 'lindon' && batch.category === 'spa_towels'), false);

  assert.doesNotMatch(linenDeskLead(true), /lindon/i);
  assert.match(linenDeskLead(false), /Lindon House/);
  assert.equal(linenCopyIsClean(linenDeskLead(false)), true);
});

test('par targets are triple the published beds, baths, kitchens, and spa stacks', () => {
  assert.equal(listingBedCount('1 king'), 1);
  assert.equal(listingBedCount('1 queen'), 1);
  assert.equal(listingBedCount('1 queen futon'), 1);
  assert.equal(listingBedCount('1 king and 1 queen sofa bed'), 2);
  assert.equal(listingBedCount('2 twin bunks'), 4);
  assert.equal(listingBedCount('4 full baths'), 0);

  assert.equal(
    publishedBedCount('river'),
    RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.beds, 0),
  );
  assert.equal(
    publishedBathCount('river'),
    RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.baths, 0),
  );
  assert.equal(publishedBedCount('lindon') * 2, SLEEPS.lindon);

  const ranchRooms = houseProfile('ranch').rooms.filter((room) => !/bath/i.test(room.name));
  let ranchBeds = 0;
  for (const room of ranchRooms) {
    if (/twin bunk/i.test(room.beds)) {
      assert.match(room.note ?? '', /sleeps four/i, room.name);
      const listed = /(\d+)\s+twin bunks?/i.exec(room.beds);
      assert.ok(listed, room.beds);
      ranchBeds += Number(listed[1]) * 2;
    } else {
      const kings = /(\d+)\s+king/i.exec(room.beds);
      assert.ok(kings, room.beds);
      ranchBeds += Number(kings[1]);
    }
  }
  assert.equal(publishedBedCount('ranch'), ranchBeds);

  for (const house of ['ranch', 'lindon'] as const) {
    const baths = houseProfile(house).rooms.find((room) => room.name === 'Baths');
    const count = /(\d+)\s+full baths/i.exec(baths?.beds ?? '');
    assert.ok(count, house);
    assert.equal(publishedBathCount(house), Number(count[1]));
  }

  const riverAmenities = houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n');
  assert.match(riverAmenities, /\bTwo kitchens\b/);
  assert.equal(publishedKitchenCount('river'), 2);
  assert.match(houseProfile('ranch').rooms.map((room) => room.note ?? '').join('\n'), /kitchenette/i);
  assert.equal(publishedKitchenCount('ranch'), 2);
  assert.equal(publishedKitchenCount('lindon'), 1);
  assert.equal(publishedSpaStacks('river'), 2);
  assert.equal(publishedSpaStacks('ranch'), 1);
  assert.equal(publishedSpaStacks('lindon'), 0);

  for (const house of LINEN_HOUSES) {
    for (const category of ['sheets', 'duvets', 'protectors'] as const) {
      assert.equal(starterPar(house, category), publishedBedCount(house) * TRIPLE_PAR);
      assert.equal(planBatch(house, category).parTargetSets, publishedBedCount(house) * TRIPLE_PAR);
    }
    assert.equal(starterPar(house, 'bath_towels'), publishedBathCount(house) * TRIPLE_PAR);
    assert.equal(starterPar(house, 'kitchen_linens'), publishedKitchenCount(house) * TRIPLE_PAR);
    assert.equal(planBatch(house, 'bath_towels').parTargetSets, publishedBathCount(house) * TRIPLE_PAR);
    assert.equal(planBatch(house, 'kitchen_linens').parTargetSets, publishedKitchenCount(house) * TRIPLE_PAR);
    if (house === 'lindon') assert.equal(starterPar(house, 'spa_towels'), null);
    else {
      assert.equal(starterPar(house, 'spa_towels'), publishedSpaStacks(house) * TRIPLE_PAR);
      assert.equal(planBatch(house, 'spa_towels').parTargetSets, publishedSpaStacks(house) * TRIPLE_PAR);
    }
  }
});

test('readiness is deterministic against today', () => {
  const edge = addDays(TODAY, -AUDIT_WINDOW_DAYS);
  const stale = addDays(TODAY, -(AUDIT_WINDOW_DAYS + 1));
  assert.equal(linenReadiness(sample({ condition: 'retire_now', activeGoodSets: null }), TODAY), 'retire_action');
  assert.equal(linenReadiness(sample({ condition: 'retire_now', activeGoodSets: 1 }), TODAY), 'retire_action');
  assert.equal(linenReadiness(sample({ activeGoodSets: null, condition: 'crisp' }), TODAY), 'uncounted');
  assert.equal(linenReadiness(sample({ activeGoodSets: 1, lastInspectedIso: TODAY }), TODAY), 'below_par');
  assert.equal(linenReadiness(sample({ activeGoodSets: 1, lastInspectedIso: stale }), TODAY), 'below_par');
  assert.equal(linenReadiness(sample({ lastInspectedIso: edge }), TODAY), 'ready');
  assert.equal(linenReadiness(sample({ lastInspectedIso: stale }), TODAY), 'audit_due');
  assert.equal(linenReadiness(sample({ lastInspectedIso: null }), TODAY), 'audit_due');
  assert.equal(linenReadiness(sample({ activeGoodSets: 8, condition: 'watch_wear' }), TODAY), 'ready');
  assert.equal(linenReadiness(sample({ condition: 'uninspected' }), TODAY), 'ready');
});

test('log count, audit today, and retire one set keep the starter par', () => {
  const first = mustAdd(addHouseStarters(emptyLedger(), 'ranch', { todayIso: TODAY }));
  assert.equal(first.added, 6);
  const sheetId = 'ranch:sheets';
  const par = batchOf(first.ledger, sheetId).parTargetSets;
  assert.equal(batchOf(first.ledger, sheetId).activeGoodSets, null);

  const again = mustAdd(addHouseStarters(first.ledger, 'ranch', { todayIso: TODAY }));
  assert.equal(again.added, 0);
  assert.equal(again.ledger.batches.length, first.ledger.batches.length);

  const uncounted = retireOneSet(first.ledger, sheetId, { todayIso: TODAY });
  assert.equal(uncounted.ok, false);
  assert.equal(uncounted.ok ? '' : uncounted.reason, 'uncounted');

  const logged = must(logCountAudit(first.ledger, sheetId, par, { todayIso: TODAY }));
  assert.equal(batchOf(logged, sheetId).activeGoodSets, par);
  assert.equal(batchOf(logged, sheetId).lastInspectedIso, TODAY);
  assert.equal(batchOf(logged, sheetId).parTargetSets, par);
  assert.equal(linenReadiness(batchOf(logged, sheetId), TODAY), 'ready');

  const kept = mustAdd(addHouseStarters(logged, 'ranch', { todayIso: TODAY }));
  assert.equal(kept.added, 0);
  assert.equal(batchOf(kept.ledger, sheetId).activeGoodSets, par);

  const retired = must(retireOneSet(logged, sheetId, { todayIso: TODAY }));
  assert.equal(batchOf(retired, sheetId).activeGoodSets, par - 1);
  assert.equal(batchOf(retired, sheetId).retiredSets, 1);
  assert.equal(linenReadiness(batchOf(retired, sheetId), TODAY), 'below_par');

  const zero = must(logCountAudit(first.ledger, sheetId, 0, { todayIso: TODAY }));
  const none = retireOneSet(zero, sheetId, { todayIso: TODAY });
  assert.equal(none.ok, false);
  assert.equal(none.ok ? '' : none.reason, 'invalid');

  const missing = logCountAudit(first.ledger, 'ranch:missing', 1, { todayIso: TODAY });
  assert.equal(missing.ok, false);
  assert.equal(missing.ok ? '' : missing.reason, 'missing');
  const badCount = logCountAudit(first.ledger, sheetId, 1.5, { todayIso: TODAY });
  assert.equal(badCount.ok, false);
  assert.equal(badCount.ok ? '' : badCount.reason, 'invalid');
  const noDay = logCountAudit(first.ledger, sheetId, 1, {});
  assert.equal(noDay.ok, false);
  assert.equal(noDay.ok ? '' : noDay.reason, 'invalid');
});

test('spa towels and sauna wording are refused when the house does not publish them', () => {
  const hidden = addHouseStarters(emptyLedger(), 'lindon', { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.ok, false);
  assert.equal(hidden.added, 0);
  assert.equal(hidden.ok ? '' : hidden.reason, 'hidden');
  assert.equal(hidden.ledger.batches.length, 0);

  const spa = upsertBatch(emptyLedger(), {
    house: 'lindon',
    category: 'spa_towels',
    label: 'Bath towel sets',
    parTargetSets: TRIPLE_PAR,
  });
  assert.equal(spa.ok, false);
  assert.equal(spa.ok ? '' : spa.reason, 'amenity');

  const saunaSheets = upsertBatch(emptyLedger(), {
    house: 'ranch',
    category: 'sheets',
    label: 'Sauna sheet sets',
    parTargetSets: TRIPLE_PAR,
  });
  assert.equal(saunaSheets.ok, false);
  assert.equal(saunaSheets.ok ? '' : saunaSheets.reason, 'amenity');

  const ranch = mustAdd(addHouseStarters(emptyLedger(), 'ranch', { todayIso: TODAY }));
  const saunaNote = setBatchNotes(ranch.ledger, 'ranch:sheets', 'Check the sauna before arrival.', { todayIso: TODAY });
  assert.equal(saunaNote.ok, false);
  assert.equal(saunaNote.ok ? '' : saunaNote.reason, 'amenity');
  assert.equal(batchOf(ranch.ledger, 'ranch:sheets').notes, '');

  const tubNote = setBatchNotes(ranch.ledger, 'ranch:kitchen_linens', 'Hot tub cover is on the pergola.', { todayIso: TODAY });
  assert.equal(tubNote.ok, true);

  const lindon = mustAdd(addHouseStarters(emptyLedger(), 'lindon', { todayIso: TODAY }));
  const lindonTub = setBatchNotes(lindon.ledger, 'lindon:sheets', 'The hot tub is across the street.', { todayIso: TODAY });
  assert.equal(lindonTub.ok, false);
  assert.equal(lindonTub.ok ? '' : lindonTub.reason, 'amenity');

  const river = mustAdd(addHouseStarters(emptyLedger(), 'river', { todayIso: TODAY }));
  const riverNote = must(setBatchNotes(river.ledger, 'river:spa_towels', 'Barrel sauna stack looks thin.', { todayIso: TODAY }));
  assert.match(batchOf(riverNote, 'river:spa_towels').notes, /barrel sauna/i);

  const owner = mustAdd(addHouseStarters(emptyLedger(), 'lindon', { todayIso: TODAY }));
  const counted = must(logCountAudit(owner.ledger, 'lindon:sheets', 2, { todayIso: TODAY }));
  const denied = logCountAudit(counted, 'lindon:sheets', 9, { hideLindon: true, todayIso: TODAY });
  assert.equal(denied.ok, false);
  assert.equal(denied.ok ? '' : denied.reason, 'hidden');
  assert.equal(batchOf(counted, 'lindon:sheets').activeGoodSets, 2);
});

test('the scrubber removes secrets and unpublished spa words', () => {
  const dirty = 'Call 801-555-0199 about door code is 4491. Wi-Fi password is secret. SSN 123-45-6789. Price $40.';
  const clean = scrubLinenNote(dirty, 'river');
  assert.equal(clean.includes('$'), false);
  assert.equal(/801-/.test(clean), false);
  assert.equal(/123-45-6789/.test(clean), false);
  assert.equal(/door code/i.test(clean), false);
  assert.equal(/password/i.test(clean), false);
  assert.equal(linenCopyIsClean(clean), true);

  const river = mustAdd(addHouseStarters(emptyLedger(), 'river', { todayIso: TODAY }));
  const saved = must(setBatchNotes(river.ledger, 'river:sheets', dirty, { todayIso: TODAY }));
  const notes = batchOf(saved, 'river:sheets').notes;
  assert.equal(linenCopyIsClean(notes), true);
  assert.equal(linenBrief(saved, { todayIso: TODAY }).includes('$'), false);

  assert.equal(/sauna/i.test(scrubLinenNote('Fold the sauna towels.', 'ranch')), false);
  assert.equal(/hot tub/i.test(scrubLinenNote('Leave the hot tub towels.', 'lindon')), false);
  assert.match(scrubLinenNote('Barrel sauna towels stay by the tub.', 'river'), /barrel sauna/i);

  const forged = projectLedger({
    version: 1,
    batches: [
      {
        id: 'ranch:sheets',
        house: 'ranch',
        category: 'sheets',
        label: 'Main House and detached casita sheet sets',
        parTargetSets: TRIPLE_PAR,
        activeGoodSets: 2,
        retiredSets: 0,
        condition: 'crisp',
        lastInspectedIso: TODAY,
        notes: 'The sauna is not on this house.',
      },
      {
        id: 'lindon:spa_towels',
        house: 'lindon',
        category: 'spa_towels',
        label: 'Hot tub towels',
        parTargetSets: TRIPLE_PAR,
        activeGoodSets: 1,
        retiredSets: 0,
        condition: 'crisp',
        lastInspectedIso: TODAY,
        notes: '',
      },
    ],
  });
  assert.equal(forged.batches.length, 1);
  assert.equal(forged.batches[0]?.activeGoodSets, 2);
  assert.equal(/sauna/i.test(forged.batches[0]?.notes ?? 'sauna'), false);
});

test('briefs, csv, and json stay in the current view and are formula-safe', () => {
  const river = mustAdd(addHouseStarters(emptyLedger(), 'river', { todayIso: TODAY }));
  const both = mustAdd(addHouseStarters(river.ledger, 'ranch', { todayIso: TODAY }));
  const all = mustAdd(addHouseStarters(both.ledger, 'lindon', { todayIso: TODAY }));
  const rows = linenRows(all.ledger, { todayIso: TODAY });
  assert.equal(linenCounts(rows).uncounted, 17);
  assert.equal(linenCounts(rows).ready, 0);
  assert.equal(rows.every((row) => row.activeGoodSets === null), true);

  const partnerBrief = linenBrief(all.ledger, { hideLindon: true, todayIso: TODAY });
  assert.match(partnerBrief, /Housekeeping Linen Audit & Replacement Brief/);
  assert.match(partnerBrief, new RegExp(`sleeps ${SLEEPS.river}`));
  assert.match(partnerBrief, new RegExp(`sleeps ${SLEEPS.ranch}`));
  assert.doesNotMatch(partnerBrief, /lindon/i);
  assert.equal(partnerBrief.includes('$'), false);
  assert.equal(linenCopyIsClean(partnerBrief), true);

  const ranchBrief = linenBrief(all.ledger, { house: 'ranch', todayIso: TODAY });
  assert.match(ranchBrief, /Ranch House/);
  assert.match(ranchBrief, /Pergola hot tub/);
  assert.doesNotMatch(ranchBrief, /River House/);
  assert.doesNotMatch(ranchBrief, /sauna/i);
  assert.doesNotMatch(ranchBrief, /lindon/i);

  const riverBrief = linenBrief(all.ledger, { house: 'river', todayIso: TODAY });
  assert.match(riverBrief, /barrel sauna/i);
  assert.match(riverBrief, /Main Lodge/);

  const below = must(logCountAudit(all.ledger, 'ranch:kitchen_linens', 1, { todayIso: TODAY }));
  const belowRows = linenRows(below, { house: 'ranch', status: 'below_par', todayIso: TODAY });
  assert.equal(belowRows.length, 1);
  assert.equal(belowRows[0]?.id, 'ranch:kitchen_linens');
  assert.match(linenBrief(below, { house: 'ranch', status: 'below_par', todayIso: TODAY }), /Replace them before the next arrival/);

  const noted = must(setBatchNotes(below, 'river:sheets', '=HYPERLINK("x")', { todayIso: TODAY }));
  const csv = exportLinenCsv(noted, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /house,category,label,par_target_sets/);
  assert.match(csv, /'=HYPERLINK/);
  assert.doesNotMatch(csv, /(^|,)=HYPERLINK/);
  assert.doesNotMatch(csv, /^lindon,/m);
  assert.equal(csv.includes('$'), false);
  assert.equal(escapeLinenCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeLinenCsvCell('+1'), "'+1");
  assert.equal(escapeLinenCsvCell('-1'), "'-1");
  assert.equal(escapeLinenCsvCell('@cmd'), "'@cmd");

  const json = JSON.parse(exportLinenJson(noted, { hideLindon: true, todayIso: TODAY })) as {
    partnerView: boolean;
    rows: Array<{ house: string; activeGoodSets: number | null }>;
  };
  assert.equal(json.partnerView, true);
  assert.equal(json.rows.some((row) => row.house === 'lindon'), false);
  assert.equal(JSON.stringify(json).includes('$'), false);

  const ownerJson = JSON.parse(exportLinenJson(noted, { todayIso: TODAY })) as { rows: Array<{ house: string }> };
  assert.equal(ownerJson.rows.some((row) => row.house === 'lindon'), true);
});

test('a partner save keeps Lindon batches that are already in Storage', () => {
  const store = memory();
  const lindon = mustAdd(addHouseStarters(emptyLedger(), 'lindon', { todayIso: TODAY }));
  const counted = must(logCountAudit(lindon.ledger, 'lindon:sheets', 2, { todayIso: TODAY }));
  saveLedger(store, counted);
  const raw = JSON.parse(store.raw() ?? '{}') as { batches: Array<Record<string, unknown>> };
  const hidden = raw.batches.find((batch) => batch.house === 'lindon' && batch.id === 'lindon:sheets');
  assert.ok(hidden);
  hidden.ownerMark = 'keep';
  store.setItem(LINEN_STORAGE_KEY, JSON.stringify(raw));

  const partner = loadLedger(store, { hideLindon: true });
  assert.equal(partner.batches.some((batch) => batch.house === 'lindon'), false);
  const withRiver = mustAdd(addHouseStarters(partner, 'river', { hideLindon: true, todayIso: TODAY }));
  saveLedger(store, withRiver.ledger, { hideLindon: true });

  const again = JSON.parse(store.raw() ?? '{}') as { batches: Array<Record<string, unknown>> };
  const kept = again.batches.find((batch) => batch.id === 'lindon:sheets');
  assert.ok(kept);
  assert.equal(kept.ownerMark, 'keep');
  assert.equal(kept.activeGoodSets, 2);
  assert.equal(again.batches.some((batch) => batch.id === 'river:sheets'), true);
  assert.equal(loadLedger(store).batches.find((batch) => batch.id === 'lindon:sheets')?.activeGoodSets, 2);

  const broken: LinenStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadLedger(broken).batches, []);
  assert.doesNotThrow(() => saveLedger(broken, emptyLedger()));
  assert.deepEqual(loadLedger(memory('not json')).batches, []);
  assert.deepEqual(loadLedger(memory('{')).batches, []);
});

test('the desk source stays editorial', () => {
  const lib = readFileSync(join(process.cwd(), 'src/lib/linen-lifecycle.ts'), 'utf8');
  const desk = readFileSync(join(process.cwd(), 'src/components/LinenLifecycleDesk.tsx'), 'utf8');
  const bareDesk = desk.replace(/\$\{/g, '');
  assert.equal(bareDesk.includes('$'), false);
  assert.doesNotMatch(desk, /801-\d/);
  assert.match(desk, /data-bot="linen-lifecycle-desk"/);
  assert.match(desk, /prefers-reduced-motion/);
  assert.match(desk, /font-display/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /focus-visible/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.doesNotMatch(`${lib}\n${desk}`, /50\/50|partner contribution|management fee|\bTodd\b|\bBrandon\b/i);
  assert.doesNotMatch(lib, /\bwindow\b|\bdocument\b|\blocalStorage\b/);
  assert.match(lib, /uml-linen-lifecycle-v1/);
  assert.doesNotMatch(lib, /sleeps 2[0-9]/i);
});
