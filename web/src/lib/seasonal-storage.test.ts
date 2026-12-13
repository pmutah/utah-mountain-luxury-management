import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SeasonalStorageDesk } from '../components/SeasonalStorageDesk';
import {
  HOUSE_AREA,
  HOUSE_LABEL,
  SEASONAL_SLOTS,
  SEASONAL_STORAGE_KEY,
  addSeasonalTote,
  currentSeasonalSnapshot,
  escapeSeasonalCsvCell,
  exportSeasonalCsv,
  exportSeasonalJson,
  focusSeasonForCue,
  formatSeasonalBriefText,
  isRealSeasonalDay,
  listSeasonalSlots,
  loadSeasonalState,
  removeSeasonalTote,
  resetVisibleSeasonal,
  resolveSeasonalToday,
  saveSeasonalState,
  scrubSeasonalNote,
  seasonalAmenityForbidden,
  seasonalChangeoverCue,
  seasonalKpis,
  seasonsForCue,
  setSeasonalBinState,
  setSeasonalLocation,
  setSeasonalNote,
  slotOnChangeover,
  starterSeasonalState,
  type ChangeoverCue,
  type SeasonalHouseId,
  type SeasonalStorageState,
  type SeasonalStore,
  type SeasonalWriteResult,
} from './seasonal-storage';

const TODAY = '2026-12-12';
const DIR = dirname(fileURLToPath(import.meta.url));
const UI = readFileSync(join(DIR, '../components/SeasonalStorageDesk.tsx'), 'utf8');

function memory(initial: string | null = null): SeasonalStore & { snapshot(): string | null } {
  let raw = initial;
  return {
    getItem(key: string) {
      return key === SEASONAL_STORAGE_KEY ? raw : null;
    },
    setItem(key: string, value: string) {
      if (key === SEASONAL_STORAGE_KEY) raw = value;
    },
    snapshot() {
      return raw;
    },
  };
}

function must(result: SeasonalWriteResult): SeasonalStorageState {
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function houseText(house: SeasonalHouseId): string {
  return [
    HOUSE_LABEL[house],
    HOUSE_AREA[house],
    ...SEASONAL_SLOTS.filter((slot) => slot.house === house).map((slot) => `${slot.zone} ${slot.label}`),
  ].join('\n');
}

test('starter slots are unverified with blank locations and no fabricated secrets', () => {
  assert.equal(SEASONAL_STORAGE_KEY, 'uml-seasonal-storage-v1');
  assert.equal(new Set(SEASONAL_SLOTS.map((slot) => slot.id)).size, SEASONAL_SLOTS.length);
  assert.equal(SEASONAL_SLOTS.length, 18);
  const catalog = JSON.stringify(SEASONAL_SLOTS);
  assert.equal(
    SEASONAL_SLOTS.every(
      (slot) =>
        slot.locationLabel === '' &&
        slot.lastVerifiedIso === null &&
        slot.state === 'unverified' &&
        slot.notes === '' &&
        slot.custom === false,
    ),
    true,
  );
  assert.doesNotMatch(catalog, /\d/);
  assert.doesNotMatch(catalog, /801-/);
  assert.doesNotMatch(catalog, /\$/);
  assert.doesNotMatch(catalog, /@/);
  assert.doesNotMatch(catalog, /\bcode\b/i);
  assert.doesNotMatch(catalog, /\bbin\s*#?\s*\d/i);
  const fresh = starterSeasonalState();
  assert.equal(fresh.slots.length, SEASONAL_SLOTS.length);
  assert.equal(
    fresh.slots.every((slot) => slot.locationLabel === '' && slot.lastVerifiedIso === null && slot.state === 'unverified'),
    true,
  );
  const loaded = loadSeasonalState(memory());
  assert.equal(loaded.slots.length, SEASONAL_SLOTS.length);
  assert.equal(loaded.slots.every((slot) => slot.state === 'unverified' && slot.locationLabel === ''), true);
  const partner = starterSeasonalState({ hideLindon: true });
  assert.equal(partner.slots.length, 13);
  assert.equal(partner.slots.some((slot) => slot.house === 'lindon'), false);
});

test('house boundaries keep heated game garage, pergola, casita, and covered porch on the right houses', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');

  assert.match(river, /Heated Game Garage/);
  assert.match(river, /Patio cushion covers/);
  assert.match(river, /snow shovels/);
  assert.match(river, /traction tubs/);
  assert.match(river, /Canyon winter blankets/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Holiday decor/);
  assert.match(river, /pack-n-play/);
  assert.match(river, /high-chair/);
  assert.match(river, /locked owner closet/i);
  assert.doesNotMatch(
    river,
    /fenced\s+yard|pool[-\s]?table|\barcade\b|pergola|casita|covered\s+porch|hot\s*tub|sauna|septic|ev\s+charger|game\s+room/i,
  );

  assert.match(ranch, /Pergola/);
  assert.match(ranch, /patio furniture covers/);
  assert.match(ranch, /Detached Casita/);
  assert.match(ranch, /Seasonal blankets/);
  assert.match(ranch, /Spare family gear/);
  assert.match(ranch, /ice-melt/);
  assert.match(ranch, /Winter shovel/);
  assert.match(ranch, /Holiday decor/);
  assert.doesNotMatch(
    ranch,
    /barrel\s+sauna|\bsauna\b|septic|ev\s+charger|riverbank|riverfront|heated\s+game\s+garage|covered\s+porch|main\s+lodge|recreation\s+wing|hot\s*tub|fenced\s+yard|lindon/i,
  );

  assert.match(lindon, /Covered porch/);
  assert.match(lindon, /cushion/);
  assert.match(lindon, /furniture covers/);
  assert.match(lindon, /sidewalk shovel/);
  assert.match(lindon, /ice-melt/);
  assert.match(lindon, /Holiday decor/);
  assert.match(lindon, /baby gear/);
  assert.match(lindon, /Spare family/);
  assert.doesNotMatch(
    lindon,
    /hot\s*tub|sauna|septic|ev\s+charger|game\s+room|pool[-\s]?table|\barcade\b|heated\s+game\s+garage|fenced\s+yard|pergola|casita|riverfront|riverbank|main\s+lodge|recreation\s+wing/i,
  );

  for (const slot of SEASONAL_SLOTS) {
    assert.equal(seasonalAmenityForbidden(slot.house, `${slot.zone}\n${slot.label}`), false, slot.id);
  }
  assert.equal(seasonalAmenityForbidden('river', HOUSE_AREA.river), false);
  assert.equal(seasonalAmenityForbidden('ranch', HOUSE_AREA.ranch), false);
  assert.equal(seasonalAmenityForbidden('lindon', HOUSE_AREA.lindon), false);
});

test('changeover cue is a pure function of todayIso', () => {
  const cases: Array<[string, ChangeoverCue]> = [
    ['2026-01-01', 'holiday_winter'],
    ['2026-01-15', 'holiday_winter'],
    ['2026-02-28', 'holiday_winter'],
    ['2024-02-29', 'holiday_winter'],
    ['2026-03-01', 'spring_changeover'],
    ['2026-04-15', 'spring_changeover'],
    ['2026-05-31', 'spring_changeover'],
    ['2026-06-01', 'summer_hold'],
    ['2026-07-04', 'summer_hold'],
    ['2026-08-31', 'summer_hold'],
    ['2026-09-01', 'autumn_winterize'],
    ['2026-10-02', 'autumn_winterize'],
    ['2026-11-30', 'autumn_winterize'],
    ['2026-12-01', 'holiday_winter'],
    ['2026-12-12', 'holiday_winter'],
  ];
  for (const [iso, cue] of cases) {
    assert.equal(isRealSeasonalDay(iso), true, iso);
    assert.equal(seasonalChangeoverCue(iso), cue, iso);
    assert.equal(seasonalChangeoverCue(iso), seasonalChangeoverCue(iso));
  }
  assert.equal(isRealSeasonalDay('2026-02-29'), false);
  assert.equal(seasonalChangeoverCue('2026-02-29'), 'holiday_winter');
  assert.equal(seasonalChangeoverCue('not-a-day'), 'holiday_winter');
  assert.equal(resolveSeasonalToday('2026-12-12'), '2026-12-12');
  assert.match(resolveSeasonalToday(), /^\d{4}-\d{2}-\d{2}$/);

  assert.deepEqual([...seasonsForCue('spring_changeover')], ['spring_out', 'summer_active', 'autumn_store', 'year_round']);
  assert.deepEqual([...seasonsForCue('summer_hold')], ['summer_active', 'spring_out', 'year_round']);
  assert.deepEqual([...seasonsForCue('autumn_winterize')], [
    'autumn_store',
    'spring_out',
    'summer_active',
    'winter_ready',
    'year_round',
  ]);
  assert.deepEqual([...seasonsForCue('holiday_winter')], ['winter_ready', 'year_round']);
  assert.equal(focusSeasonForCue('spring_changeover'), 'spring_out');
  assert.equal(focusSeasonForCue('summer_hold'), 'summer_active');
  assert.equal(focusSeasonForCue('autumn_winterize'), 'autumn_store');
  assert.equal(focusSeasonForCue('holiday_winter'), 'winter_ready');
  assert.equal(slotOnChangeover('spring_out', 'spring_changeover'), true);
  assert.equal(slotOnChangeover('winter_ready', 'spring_changeover'), false);
  assert.equal(slotOnChangeover('winter_ready', 'holiday_winter'), true);
  assert.equal(slotOnChangeover('autumn_store', 'summer_hold'), false);
  assert.equal(slotOnChangeover('year_round', 'summer_hold'), true);

  const starter = starterSeasonalState();
  const spring = new Set(listSeasonalSlots(starter, { todayIso: '2026-04-01', onCue: true }).map((slot) => slot.id));
  assert.equal(spring.has('river:garage-patio-covers'), true);
  assert.equal(spring.has('ranch:pergola-covers'), true);
  assert.equal(spring.has('ranch:pergola-summer'), true);
  assert.equal(spring.has('lindon:porch-covers'), true);
  assert.equal(spring.has('river:garage-snow-tools'), false);

  const summer = new Set(listSeasonalSlots(starter, { todayIso: '2026-07-04', onCue: true }).map((slot) => slot.id));
  assert.equal(summer.has('ranch:pergola-summer'), true);
  assert.equal(summer.has('river:garage-patio-covers'), true);
  assert.equal(summer.has('ranch:pergola-covers'), false);
  assert.equal(summer.has('river:garage-snow-tools'), false);

  const autumn = listSeasonalSlots(starter, { todayIso: '2026-10-01', onCue: true });
  assert.equal(autumn.length, SEASONAL_SLOTS.length);
  assert.equal(autumn.some((slot) => slot.id === 'river:garage-snow-tools'), true);

  const winter = new Set(listSeasonalSlots(starter, { todayIso: TODAY, onCue: true }).map((slot) => slot.id));
  assert.equal(winter.has('river:lodge-holiday'), true);
  assert.equal(winter.has('river:garage-snow-tools'), true);
  assert.equal(winter.has('ranch:casita-blankets'), true);
  assert.equal(winter.has('river:lodge-family'), true);
  assert.equal(winter.has('river:garage-patio-covers'), false);
  assert.equal(winter.has('lindon:porch-covers'), false);

  const again = listSeasonalSlots(starter, { todayIso: '2026-09-15', onCue: true }).map((slot) => slot.id).join('|');
  assert.equal(again, listSeasonalSlots(starter, { todayIso: '2026-09-15', onCue: true }).map((slot) => slot.id).join('|'));
  assert.equal(
    formatSeasonalBriefText(starter, { todayIso: '2026-04-15' }),
    formatSeasonalBriefText(starter, { todayIso: '2026-04-15' }),
  );
});

test('KPI counts follow bin state and the changeover cue', () => {
  const starter = starterSeasonalState();
  const owner = currentSeasonalSnapshot(starter, { todayIso: TODAY });
  const partner = currentSeasonalSnapshot(starter, { todayIso: TODAY, hideLindon: true });
  assert.equal(owner.cue, 'holiday_winter');
  assert.equal(owner.focusSeason, 'winter_ready');
  assert.equal(owner.cueLabel, 'Holiday winter');
  assert.equal(owner.kpis.total, 18);
  assert.equal(owner.kpis.unverified, 18);
  assert.equal(owner.kpis.blankLocation, 18);
  assert.equal(owner.kpis.inStorage, 0);
  assert.equal(owner.kpis.stagedForGuests, 0);
  assert.equal(owner.kpis.needsReplacement, 0);
  assert.equal(owner.kpis.onThisChangeover, listSeasonalSlots(starter, { todayIso: TODAY, onCue: true }).length);
  assert.ok(owner.kpis.onThisChangeover < owner.kpis.total);
  assert.equal(partner.kpis.total, 13);
  assert.equal(partner.kpis.onThisChangeover, listSeasonalSlots(starter, { todayIso: TODAY, hideLindon: true, onCue: true }).length);
  assert.ok(partner.kpis.total < owner.kpis.total);

  let state = must(setSeasonalBinState(starter, 'river:garage-snow-tools', 'in_storage', { todayIso: TODAY }));
  assert.equal(state.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.state, 'in_storage');
  assert.equal(state.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.lastVerifiedIso, TODAY);
  assert.equal(seasonalKpis(state, { todayIso: TODAY }).inStorage, 1);
  assert.equal(seasonalKpis(state, { todayIso: TODAY }).unverified, 17);

  state = must(setSeasonalBinState(state, 'ranch:casita-family', 'staged_for_guests', { todayIso: '2026-07-04' }));
  assert.equal(state.slots.find((slot) => slot.id === 'ranch:casita-family')?.lastVerifiedIso, '2026-07-04');
  assert.equal(seasonalKpis(state, { todayIso: '2026-07-04' }).stagedForGuests, 1);
  assert.equal(currentSeasonalSnapshot(state, { todayIso: '2026-07-04' }).cue, 'summer_hold');

  state = must(setSeasonalBinState(state, 'river:garage-winter-blankets', 'needs_replacement', { todayIso: TODAY }));
  assert.equal(seasonalKpis(state, { todayIso: TODAY }).needsReplacement, 1);

  state = must(setSeasonalBinState(state, 'river:garage-snow-tools', 'unverified', { todayIso: TODAY }));
  assert.equal(state.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.state, 'unverified');
  assert.equal(state.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.lastVerifiedIso, null);
});

test('hideLindon drops Lindon from the sheet, brief, and exports', () => {
  const starter = starterSeasonalState();
  const partnerRows = listSeasonalSlots(starter, { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerRows.some((slot) => slot.house === 'lindon'), false);
  assert.equal(partnerRows.some((slot) => slot.id === 'lindon:porch-covers'), false);
  assert.equal(listSeasonalSlots(starter, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
  const winterPartner = listSeasonalSlots(starter, { hideLindon: true, todayIso: TODAY, onCue: true });
  assert.equal(winterPartner.some((slot) => slot.id === 'lindon:sidewalk-tools'), false);
  assert.equal(winterPartner.some((slot) => slot.id === 'river:garage-snow-tools'), true);

  const brief = formatSeasonalBriefText(starter, { hideLindon: true, todayIso: TODAY });
  const ownerBrief = formatSeasonalBriefText(starter, { hideLindon: false, todayIso: TODAY });
  assert.match(brief, /Holiday winter/);
  assert.match(brief, /On this changeover/);
  assert.match(brief, /Heated Game Garage/);
  assert.match(brief, /Pergola/);
  assert.match(brief, /Detached Casita/);
  assert.match(brief, /Total slots: 13/);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(brief, /Covered porch/);
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /Covered porch/);

  const csv = exportSeasonalCsv(starter, { hideLindon: true, todayIso: TODAY });
  const ownerCsv = exportSeasonalCsv(starter, { hideLindon: false, todayIso: TODAY });
  assert.match(csv, /^id,house,houseLabel,category,categoryLabel,swapSeason,swapLabel,zone,label,locationLabel,lastVerifiedIso,state,stateLabel,inCue,notes\r\n/);
  assert.doesNotMatch(csv, /lindon/i);
  assert.match(ownerCsv, /lindon/);
  assert.match(ownerCsv, /Lindon House/);

  const json = exportSeasonalJson(starter, { hideLindon: true, todayIso: TODAY });
  const ownerJson = exportSeasonalJson(starter, { hideLindon: false, todayIso: TODAY });
  assert.match(json, /"partnerView": true/);
  assert.match(json, /"cue": "holiday_winter"/);
  assert.doesNotMatch(json, /lindon/i);
  assert.doesNotMatch(json, /Covered porch/);
  assert.match(json, /Pergola shade/);
  assert.match(ownerJson, /"house": "lindon"/);
  assert.match(ownerJson, /Covered porch/);
  assert.doesNotMatch(`${brief}\n${csv}\n${json}`, /50\s*\/\s*50|partner contribution|management fee/i);
});

test('hideLindon save and reset preserve Lindon rows and refuse mutations', () => {
  const store = memory(
    JSON.stringify({
      version: 1,
      slots: [
        {
          id: 'lindon:porch-covers',
          house: 'lindon',
          category: 'patio_covers',
          swapSeason: 'spring_out',
          zone: 'Garage',
          label: 'Covered porch cushion and furniture covers',
          locationLabel: 'East garage shelf',
          lastVerifiedIso: '2026-01-02',
          state: 'in_storage',
          notes: 'Keep this porch row',
          custom: false,
          ownerMark: 'keep-porch',
        },
        {
          id: 'custom:lindon:9',
          house: 'lindon',
          category: 'holiday_decor',
          swapSeason: 'winter_ready',
          zone: 'Locked owner closet',
          label: 'Extra holiday tote',
          locationLabel: 'Top shelf',
          lastVerifiedIso: '2026-03-02',
          state: 'staged_for_guests',
          notes: 'Keep this custom row',
          custom: true,
          ownerMark: 'keep-custom',
        },
      ],
    }),
  );

  let writes = 0;
  const counting: SeasonalStore = {
    getItem: (key) => store.getItem(key),
    setItem: (key, value) => {
      writes += 1;
      store.setItem(key, value);
    },
  };
  const partner = loadSeasonalState(counting, { hideLindon: true });
  assert.equal(writes, 0);
  assert.equal(partner.slots.some((slot) => slot.house === 'lindon'), false);

  const full = loadSeasonalState(store);
  assert.equal(full.slots.find((slot) => slot.id === 'lindon:porch-covers')?.locationLabel, 'East garage shelf');
  assert.equal(full.slots.find((slot) => slot.id === 'lindon:porch-covers')?.lastVerifiedIso, '2026-01-02');
  assert.equal(full.slots.find((slot) => slot.id === 'custom:lindon:9')?.notes, 'Keep this custom row');

  const deniedLocation = setSeasonalLocation(full, 'lindon:porch-covers', 'Moved', { hideLindon: true, todayIso: TODAY });
  const deniedState = setSeasonalBinState(full, 'lindon:porch-covers', 'needs_replacement', { hideLindon: true, todayIso: TODAY });
  const deniedNote = setSeasonalNote(full, 'lindon:porch-covers', 'Changed on the partner desk', { hideLindon: true, todayIso: TODAY });
  const deniedAdd = addSeasonalTote(
    partner,
    {
      house: 'lindon',
      category: 'holiday_decor',
      swapSeason: 'winter_ready',
      zone: 'Garage',
      label: 'Partner tote',
    },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedRemove = removeSeasonalTote(full, 'custom:lindon:9', { hideLindon: true, todayIso: TODAY });
  for (const denied of [deniedLocation, deniedState, deniedNote, deniedAdd, deniedRemove]) {
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, 'hidden');
    assert.equal(denied.state.slots.some((slot) => slot.house === 'lindon'), false);
  }
  assert.equal(full.slots.find((slot) => slot.id === 'lindon:porch-covers')?.locationLabel, 'East garage shelf');
  assert.equal(full.slots.find((slot) => slot.id === 'custom:lindon:9')?.notes, 'Keep this custom row');

  const checked = must(setSeasonalBinState(partner, 'river:garage-snow-tools', 'in_storage', { hideLindon: true, todayIso: TODAY }));
  saveSeasonalState(store, checked, { hideLindon: true });
  const afterEdit = JSON.parse(store.snapshot() ?? '{}') as { slots: Array<Record<string, unknown>> };
  const kept = afterEdit.slots.find((slot) => slot.id === 'lindon:porch-covers');
  const keptCustom = afterEdit.slots.find((slot) => slot.id === 'custom:lindon:9');
  assert.ok(kept);
  assert.equal(kept.ownerMark, 'keep-porch');
  assert.equal(kept.locationLabel, 'East garage shelf');
  assert.equal(kept.lastVerifiedIso, '2026-01-02');
  assert.equal(kept.notes, 'Keep this porch row');
  assert.ok(keptCustom);
  assert.equal(keptCustom.ownerMark, 'keep-custom');
  assert.equal(keptCustom.locationLabel, 'Top shelf');
  assert.equal(keptCustom.notes, 'Keep this custom row');
  assert.equal(afterEdit.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.state, 'in_storage');
  assert.equal(afterEdit.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.lastVerifiedIso, TODAY);

  const reset = resetVisibleSeasonal(loadSeasonalState(store, { hideLindon: true }), { hideLindon: true });
  saveSeasonalState(store, reset, { hideLindon: true });
  const afterReset = JSON.parse(store.snapshot() ?? '{}') as { slots: Array<Record<string, unknown>> };
  const keptAfter = afterReset.slots.find((slot) => slot.id === 'lindon:porch-covers');
  const keptCustomAfter = afterReset.slots.find((slot) => slot.id === 'custom:lindon:9');
  assert.ok(keptAfter);
  assert.equal(keptAfter.locationLabel, 'East garage shelf');
  assert.equal(keptAfter.lastVerifiedIso, '2026-01-02');
  assert.equal(keptAfter.notes, 'Keep this porch row');
  assert.equal(keptAfter.ownerMark, 'keep-porch');
  assert.ok(keptCustomAfter);
  assert.equal(keptCustomAfter.ownerMark, 'keep-custom');
  assert.equal(keptCustomAfter.notes, 'Keep this custom row');
  assert.equal(afterReset.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.state, 'unverified');
  assert.equal(afterReset.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.lastVerifiedIso, null);
  assert.equal(afterReset.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.locationLabel, '');

  const keptInMemory = resetVisibleSeasonal(loadSeasonalState(store), { hideLindon: true });
  assert.equal(keptInMemory.slots.find((slot) => slot.id === 'lindon:porch-covers')?.locationLabel, 'East garage shelf');
  assert.equal(keptInMemory.slots.find((slot) => slot.id === 'river:garage-patio-covers')?.locationLabel, '');
  assert.equal(keptInMemory.slots.find((slot) => slot.id === 'river:garage-patio-covers')?.state, 'unverified');

  let corruptWrites = 0;
  const corrupt: SeasonalStore = {
    getItem: () => '{',
    setItem: () => {
      corruptWrites += 1;
    },
  };
  saveSeasonalState(corrupt, starterSeasonalState({ hideLindon: true }), { hideLindon: true });
  assert.equal(corruptWrites, 0);
});

test('scrubber strips phones, emails, prices, door codes, lockbox PINs, wifi passwords, and wrong-house amenities', () => {
  const river = scrubSeasonalNote(
    'Call 801-555-0199 or tech@example.com about $1,250.00. Door code is 4412. Closet lockbox pin is 8821. Wi-Fi password canyon-guest. Pool table in the arcade by the fenced yard. East shelf stays.',
    'river',
  );
  assert.doesNotMatch(river, /801-555-0199|tech@example\.com|1,250|4412|8821|canyon-guest|pool table|arcade|fenced yard/i);
  assert.match(river, /East shelf stays/);

  const ranch = scrubSeasonalNote('Barrel sauna, septic, EV charger, and the riverfront Provo River.', 'ranch');
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|provo river/i);
  assert.match(scrubSeasonalNote('The detached casita blanket is folded.', 'ranch'), /casita blanket is folded/i);
  assert.match(scrubSeasonalNote('Pergola shade is folded in the garage.', 'ranch'), /Pergola shade is folded/i);

  const lindon = scrubSeasonalNote('Hot tub and barrel sauna, septic, EV charger, game room, pool table, arcade.', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room|pool table|arcade/i);
  assert.match(scrubSeasonalNote('Covered porch cushions are dry.', 'lindon'), /Covered porch cushions are dry/);
  assert.equal(scrubSeasonalNote(42, 'river'), '');
  assert.doesNotMatch(scrubSeasonalNote('USD 80 dollars and (801) 555-0100', 'ranch'), /80|801/);
  assert.match(scrubSeasonalNote('Heated Game Garage bay is clear.', 'river'), /Heated Game Garage bay is clear/);

  const starter = starterSeasonalState();
  const located = must(
    setSeasonalLocation(starter, 'river:garage-patio-covers', 'South bay, call 801-555-0142', { todayIso: TODAY }),
  );
  const south = located.slots.find((slot) => slot.id === 'river:garage-patio-covers');
  assert.match(south?.locationLabel ?? '', /South bay/);
  assert.doesNotMatch(south?.locationLabel ?? '', /801/);

  const yard = setSeasonalLocation(starter, 'river:garage-patio-covers', 'Behind the fenced yard', { todayIso: TODAY });
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');
  assert.equal(starter.slots.find((slot) => slot.id === 'river:garage-patio-covers')?.locationLabel, '');

  const tub = setSeasonalNote(starter, 'lindon:porch-covers', 'Hot tub cover in the game room', { todayIso: TODAY });
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');
  const sauna = setSeasonalNote(starter, 'ranch:pergola-covers', 'Barrel sauna cover', { todayIso: TODAY });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');
  const porch = must(setSeasonalLocation(starter, 'lindon:porch-covers', 'Covered porch cushions are dry.', { todayIso: TODAY }));
  assert.match(porch.slots.find((slot) => slot.id === 'lindon:porch-covers')?.locationLabel ?? '', /Covered porch cushions are dry/);
  const garage = must(setSeasonalNote(starter, 'river:garage-snow-tools', 'Heated Game Garage bay is clear.', { todayIso: TODAY }));
  assert.match(garage.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.notes ?? '', /Heated Game Garage bay is clear/);
});

test('CSV quoting neutralizes formula prefixes and still hides Lindon', () => {
  assert.equal(escapeSeasonalCsvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeSeasonalCsvCell('+1'), "'+1");
  assert.equal(escapeSeasonalCsvCell('-bolt'), "'-bolt");
  assert.equal(escapeSeasonalCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeSeasonalCsvCell('say "hi", then go'), '"say ""hi"", then go"');

  let state = starterSeasonalState();
  state = must(
    addSeasonalTote(
      state,
      {
        house: 'river',
        category: 'owner_closet_bins',
        swapSeason: 'year_round',
        zone: '+Main, "east"',
        label: '=HYPERLINK("http://x")',
        notes: '@cmd',
      },
      { todayIso: TODAY },
    ),
  );
  state = must(
    addSeasonalTote(
      state,
      {
        house: 'ranch',
        category: 'winter_tools',
        swapSeason: 'winter_ready',
        zone: 'Foothill garage and utility storage',
        label: '-bolt',
        notes: 'say "hi", then go',
      },
      { todayIso: TODAY },
    ),
  );
  const csv = exportSeasonalCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(
    csv,
    /^id,house,houseLabel,category,categoryLabel,swapSeason,swapLabel,zone,label,locationLabel,lastVerifiedIso,state,stateLabel,inCue,notes\r\n/,
  );
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'+Main, ""east"""`));
  assert.ok(csv.includes("'@cmd"));
  assert.ok(csv.includes("'-bolt"));
  assert.ok(csv.includes('"say ""hi"", then go"'));
  assert.doesNotMatch(csv, /lindon/i);
});

test('corrupt JSON in storage recovers to starter defaults', () => {
  for (const raw of ['not json', '{', '[]', 'null', '{"slots":"nope"}', '{"version":1}']) {
    const loaded = loadSeasonalState(memory(raw));
    assert.equal(loaded.slots.length, SEASONAL_SLOTS.length, raw);
    assert.equal(
      loaded.slots.every((slot) => slot.locationLabel === '' && slot.lastVerifiedIso === null && slot.state === 'unverified' && slot.notes === ''),
      true,
      raw,
    );
  }
  const blocked: SeasonalStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadSeasonalState(blocked).slots.length, SEASONAL_SLOTS.length);
  assert.doesNotThrow(() => saveSeasonalState(blocked, starterSeasonalState()));

  const partial = loadSeasonalState(
    memory(
      JSON.stringify({
        version: 1,
        slots: [
          {
            id: 'river:garage-patio-covers',
            locationLabel: 'South shelf',
            state: 'in_storage',
            lastVerifiedIso: '2026-11-01',
            notes: 'Call 801-555-0199 after the swap',
          },
        ],
      }),
    ),
  );
  const patio = partial.slots.find((slot) => slot.id === 'river:garage-patio-covers');
  assert.equal(patio?.locationLabel, 'South shelf');
  assert.equal(patio?.state, 'in_storage');
  assert.equal(patio?.lastVerifiedIso, '2026-11-01');
  assert.match(patio?.notes ?? '', /swap/);
  assert.doesNotMatch(patio?.notes ?? '', /801/);
  assert.match(patio?.label ?? '', /Patio cushion covers/);
  assert.equal(
    partial.slots.filter((slot) => slot.house === 'lindon').every((slot) => slot.state === 'unverified' && slot.locationLabel === ''),
    true,
  );
});

test('custom totes can be added and removed while starter slots stay protected', () => {
  let state = starterSeasonalState();
  state = must(
    addSeasonalTote(
      state,
      {
        house: 'river',
        category: 'family_baby_gear',
        swapSeason: 'year_round',
        zone: 'Main Lodge locked owner closet',
        label: 'Spare crib sheet tote',
        locationLabel: 'Call 801-555-0100 about the tote',
      },
      { todayIso: TODAY },
    ),
  );
  const added = state.slots.find((slot) => slot.label === 'Spare crib sheet tote');
  assert.ok(added);
  assert.equal(added.custom, true);
  assert.equal(added.state, 'unverified');
  assert.equal(added.lastVerifiedIso, null);
  assert.match(added.locationLabel, /tote/);
  assert.doesNotMatch(added.locationLabel, /801/);

  const blocked = removeSeasonalTote(state, 'river:garage-patio-covers', { todayIso: TODAY });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'protected');
  assert.equal(state.slots.some((slot) => slot.id === 'river:garage-patio-covers'), true);

  const arcade = addSeasonalTote(
    state,
    {
      house: 'river',
      category: 'owner_closet_bins',
      swapSeason: 'year_round',
      zone: 'Recreation Wing',
      label: 'Arcade cabinet cover',
    },
    { todayIso: TODAY },
  );
  assert.equal(arcade.ok, false);
  if (!arcade.ok) assert.equal(arcade.reason, 'amenity');

  const store = memory();
  saveSeasonalState(store, state);
  const reloaded = loadSeasonalState(store);
  assert.equal(reloaded.slots.some((slot) => slot.id === added.id), true);
  assert.equal(reloaded.slots.find((slot) => slot.id === 'river:garage-snow-tools')?.state, 'unverified');

  const removed = must(removeSeasonalTote(reloaded, added.id, { todayIso: TODAY }));
  saveSeasonalState(store, removed);
  const after = loadSeasonalState(store);
  assert.equal(after.slots.some((slot) => slot.id === added.id), false);
  assert.equal(after.slots.filter((slot) => !slot.custom).length, SEASONAL_SLOTS.length);
  assert.equal(after.slots.some((slot) => slot.id === 'river:garage-patio-covers'), true);
});

test('SSR smoke render keeps the desk root and hides Lindon text in the partner view', () => {
  assert.match(UI, /export type SeasonalStorageDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function SeasonalStorageDesk\(\{ hideLindon = false, todayIso \}: SeasonalStorageDeskProps\)/);
  assert.match(UI, /data-bot="seasonal-storage-desk"/);

  const owner = renderToStaticMarkup(createElement(SeasonalStorageDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(SeasonalStorageDesk, { hideLindon: true, todayIso: TODAY }));
  for (const html of [owner, partner]) {
    assert.match(html, /data-bot="seasonal-storage-desk"/);
    assert.match(html, /data-cue="holiday_winter"/);
    assert.match(html, /Holiday winter/);
    assert.match(html, /Copy Brief/);
    assert.match(html, /Export CSV/);
    assert.match(html, /Export JSON/);
    assert.match(html, /Reset Visible/);
    assert.match(html, /Add Seasonal Tote/);
    assert.match(html, /On this changeover/);
    assert.match(html, /Unverified/);
    assert.match(html, /This changeover/);
    assert.match(html, /Heated Game Garage/);
    assert.match(html, /Pergola/);
    assert.match(html, /Detached Casita/);
    assert.doesNotMatch(html, /50\s*\/\s*50|partner contribution|management fee/i);
    assert.doesNotMatch(html, /fenced yard|hot tub|barrel sauna|game room/i);
  }
  assert.match(owner, /Lindon/);
  assert.match(owner, /Covered porch/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Covered porch/);
});
