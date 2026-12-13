import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GearCareGuideCard } from '../components/GearCareGuideCard.tsx';
import { formatQuietClock } from './gathering-layout.ts';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import { houseCheckout, houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  COPY_ROUTINE_TITLE,
  DRY_RULE,
  FLOOR_RULE,
  GEAR_CARE_STORAGE_PREFIX,
  GEAR_CARE_STORAGE_VERSION,
  GEAR_CHECKS,
  GEAR_GUIDE_TITLE,
  GEAR_HOUSES,
  GEAR_HOUSE_LABEL,
  GEAR_MAPS_NOTE,
  GEAR_QUIET_CLOCK,
  GEAR_SPORTS,
  GEAR_TUNE_MAPS_QUERY,
  LINDON_BOUNDARY,
  MAX_GEAR_CARE_CHARS,
  NO_INVENTED_GEAR,
  RANCH_BOUNDARY,
  RIVER_BOUNDARY,
  SOAK_RINSE_RULE,
  TOGETHER_BOUNDARY,
  WAX_RULE,
  emptyGearLog,
  gearCareGuide,
  gearCareStorageKey,
  gearChecksFor,
  gearCopyViolations,
  gearHousesIn,
  gearQuietSentences,
  gearStewardship,
  gearTuneMapsUrl,
  loadGearCare,
  normalizeCheckedIds,
  normalizeGearHouse,
  normalizeGearSport,
  resetGearCare,
  saveGearCare,
  soakRinseApplies,
  toggleGearCheck,
  type GearCareGuide,
  type GearHouse,
  type GearSport,
  type GearStorage,
} from './gear-care.ts';

const LIB = readFileSync(new URL('./gear-care.ts', import.meta.url), 'utf8');
const CARD = readFileSync(new URL('../components/GearCareGuideCard.tsx', import.meta.url), 'utf8');
const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

function memoryStorage(): GearStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
    removeItem(key) {
      delete data[key];
    },
  };
}

function blockedStorage(): GearStorage {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
}

function guide(house: GearHouse, sport: GearSport = 'ski_snowboard', checkedIds?: readonly string[]): GearCareGuide {
  return gearCareGuide({ house, sport, checkedIds });
}

function ids(house: GearHouse, sport: GearSport): string[] {
  return gearChecksFor(house, sport).map((item) => item.id);
}

function offers(card: GearCareGuide): string {
  return [...card.stations.flatMap((station) => station.guidance), ...card.sportCare].join('\n');
}

function stationGuidance(card: GearCareGuide): string {
  return card.stations.flatMap((station) => station.guidance).join('\n');
}

function html(house?: HouseId | 'together'): string {
  return renderToStaticMarkup(createElement(GearCareGuideCard, house ? { house } : {}));
}

function exactAmenity(house: HouseId, line: string): string {
  const hit = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((item) => item === line);
  assert.ok(hit, `${house} amenity ${line}`);
  return hit ?? line;
}

test('houses, sports, labels, and storage keys stay on the published set', () => {
  assert.deepEqual(GEAR_HOUSES, ['river', 'ranch', 'lindon', 'together']);
  assert.deepEqual(GEAR_SPORTS, ['ski_snowboard', 'fly_fishing', 'mountain_bike', 'paddle_water']);
  assert.equal(GEAR_CARE_STORAGE_PREFIX, 'uml-gear-care-v1');
  assert.equal(GEAR_CARE_STORAGE_VERSION, 1);
  assert.equal(GEAR_GUIDE_TITLE, 'Ski, Wader, Bike & Paddle');
  assert.equal(COPY_ROUTINE_TITLE, 'Group Gear-Care & Entry Routine');
  assert.equal(normalizeGearHouse('river'), 'river');
  assert.equal(normalizeGearHouse('together'), 'together');
  assert.equal(normalizeGearHouse('lindon'), 'lindon');
  assert.equal(normalizeGearHouse('hotel'), 'together');
  assert.equal(normalizeGearHouse(undefined), 'together');
  assert.equal(normalizeGearSport('paddle_water'), 'paddle_water');
  assert.equal(normalizeGearSport('golf'), 'ski_snowboard');
  assert.equal(gearCareGuide().house, 'together');
  assert.equal(gearCareGuide().sport, 'ski_snowboard');
  assert.equal(GEAR_HOUSE_LABEL.together, 'River House & Ranch House');
  assert.deepEqual(gearHousesIn('together'), ['river', 'ranch']);
  assert.deepEqual(gearHousesIn('lindon'), ['lindon']);
  assert.equal(gearHousesIn('together').includes('lindon'), false);
  for (const house of GEAR_HOUSES) {
    assert.equal(gearCareStorageKey(house), `uml-gear-care-v1:${house}`);
  }
  assert.match(LIB, /quietHoursSentence/);
  assert.match(LIB, /formatQuietClock/);
  assert.match(LIB, /houseProfile/);
  assert.match(LIB, /houseStay/);
  assert.match(LIB, /houseCheckout/);
  assert.doesNotMatch(LIB, /\bdocument\b|\bwindow\b|\blocalStorage\b/);
  assert.doesNotMatch(LIB, /from ['"]react['"]/);
  assert.doesNotMatch(LIB, /801-|435-/);
  assert.doesNotMatch(LIB, /\$\d/);
});

test('Utah Valley tune map is a search link with no phone and no price', () => {
  const url = gearTuneMapsUrl();
  const parsed = new URL(url);
  assert.equal(`${parsed.origin}${parsed.pathname}`, 'https://www.google.com/maps/search/');
  assert.equal(parsed.searchParams.get('api'), '1');
  assert.equal(parsed.searchParams.get('query'), GEAR_TUNE_MAPS_QUERY);
  assert.match(GEAR_TUNE_MAPS_QUERY, /ski/i);
  assert.match(GEAR_TUNE_MAPS_QUERY, /bike/i);
  assert.match(GEAR_TUNE_MAPS_QUERY, /fly/i);
  assert.match(GEAR_TUNE_MAPS_QUERY, /Utah Valley/);
  assert.match(GEAR_TUNE_MAPS_QUERY, /tune/);
  assert.match(GEAR_TUNE_MAPS_QUERY, /rental/);
  assert.deepEqual(gearCopyViolations(url), []);
  assert.deepEqual(gearCopyViolations(GEAR_MAPS_NOTE), []);
  assert.match(GEAR_MAPS_NOTE, /No phone number and no price/);
  assert.throws(() => gearTuneMapsUrl('   '));
  assert.throws(() => gearTuneMapsUrl('Book now'));
});

test('quiet hours are the published 10:00 PM – 6:00 AM clock', () => {
  for (const house of HOUSES) {
    assert.equal(quietHoursSentence(house), 'Quiet hours 10 PM to 6 AM.');
    assert.equal(formatQuietClock(quietHoursSentence(house)), GEAR_QUIET_CLOCK);
  }
  assert.equal(GEAR_QUIET_CLOCK, '10:00 PM \u2013 6:00 AM');
  for (const house of GEAR_HOUSES) {
    const card = guide(house);
    assert.equal(card.quietClock, GEAR_QUIET_CLOCK);
    assert.ok(card.routine.includes(`Quiet hours: ${GEAR_QUIET_CLOCK}`));
    assert.ok(card.routine.includes('Quiet hours 10 PM to 6 AM.'));
    assert.ok(card.stewardship.some((line) => line.includes(GEAR_QUIET_CLOCK)));
    assert.ok(card.checks.some((item) => item.id === 'quiet-unload'));
  }
  assert.deepEqual(gearQuietSentences('together'), [quietHoursSentence('river')]);
  assert.equal(quietHoursSentence('river'), quietHoursSentence('ranch'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('lindon'));
});

test('river staging cites the heated game garage, spa, septic, cold water, and EV chargers', () => {
  const card = guide('river');
  const septic = houseStay('river').notes.find((note) => note.title === 'Septic');
  const water = houseStay('river').notes.find((note) => note.title === 'The river');
  assert.ok(septic);
  assert.ok(water);
  assert.equal(card.houseLabel, 'The River House');
  assert.deepEqual(
    card.stations.map((station) => station.id),
    ['river-game-garage'],
  );
  assert.equal(card.stations[0]?.house, 'river');
  assert.ok(card.routine.includes(exactAmenity('river', 'Heated game garage')));
  assert.ok(card.routine.includes('A heated game garage'));
  assert.ok(card.routine.includes('About 850 sq ft of games and river gear.'));
  assert.ok(card.routine.includes(exactAmenity('river', 'Hot tub')));
  assert.ok(card.routine.includes(exactAmenity('river', 'Barrel sauna')));
  assert.ok(card.routine.includes(exactAmenity('river', 'Three EV chargers')));
  assert.ok(card.routine.includes(exactAmenity('river', 'Provo River frontage')));
  assert.ok(card.routine.includes(septic.body));
  assert.ok(card.routine.includes(water.body));
  assert.match(card.routine, /Never wash heavy river mud or sand into the drains/);
  assert.match(card.routine, /never flush wipes/i);
  assert.match(card.routine, /No wipes, even flushable ones/);
  assert.match(card.routine, /cold and fast/i);
  assert.match(card.routine, /Clean-Drain-Dry/);
  assert.match(card.routine, /3 on-site EV chargers/);
  assert.match(card.boundary, /heated game garage/i);
  assert.match(card.boundary, /barrel sauna/i);
  assert.equal(card.boundary, RIVER_BOUNDARY);
  assert.match(card.routine, /not a built-in boot dryer and not a dedicated ski locker/);
  assert.match(card.routine, /There is no separate wash station/);
  assert.equal(card.routine.includes('pergola'), false);
  assert.equal(card.routine.includes('Covered front porch'), false);
  assert.equal(card.routine.includes('Stone fireplace'), false);
  assert.equal(card.routine.includes('Fenced yard'), false);
  assert.equal(card.routine.includes('The Ranch House'), false);
  assert.equal(card.routine.includes('The Lindon House'), false);
  assert.equal(card.routine.includes('Put the hot tub cover back on.'), false);
  assert.equal(card.routine.includes('no septic'), false);
  assert.equal(card.routine.includes('no EV chargers'), false);
  assert.match(stationGuidance(card), /Shower or rinse before the hot tub or the barrel sauna/);
});

test('ranch staging is the yard, the pergola tub, a dry game room, and the cover', () => {
  const card = guide('ranch');
  const game = houseProfile('ranch').highlights.find((item) => item.title === 'A game room for the group');
  assert.ok(game);
  assert.equal(card.boundary, RANCH_BOUNDARY);
  assert.match(card.boundary, /no barrel sauna/i);
  assert.match(card.boundary, /no septic/i);
  assert.match(card.boundary, /no EV chargers/i);
  assert.match(card.boundary, /no Provo River frontage/i);
  assert.ok(card.routine.includes(exactAmenity('ranch', 'Fenced yard and lawn')));
  assert.ok(card.routine.includes(exactAmenity('ranch', 'Hot tub under a pergola')));
  assert.ok(card.routine.includes('Under a timber pergola strung with lights, open year round.'));
  assert.ok(card.routine.includes(game.detail));
  assert.ok(card.routine.includes('Put the hot tub cover back on.'));
  assert.ok(houseCheckout('ranch').includes('Put the hot tub cover back on.'));
  assert.match(card.routine, /Keep the hot tub cover on when it is not in use/);
  assert.match(card.routine, /No glass in or near the tub/);
  assert.match(card.routine, /game room stays dry/i);
  assert.match(card.lead, /entry/i);
  assert.match(card.lead, /fenced yard/i);
  assert.equal(card.routine.includes('Heated game garage'), false);
  assert.equal(card.routine.includes('Barrel sauna'), false);
  assert.equal(card.routine.includes('Three EV chargers'), false);
  assert.equal(card.routine.includes('The house is on septic'), false);
  assert.equal(card.routine.includes('Covered front porch'), false);
  assert.equal(card.routine.includes('Stone fireplace'), false);
  assert.equal(card.routine.includes('The River House'), false);
  assert.equal(card.routine.includes('The Lindon House'), false);
  assert.equal(card.stations.some((station) => station.citations.includes('Provo River frontage')), false);
  assert.doesNotMatch(stationGuidance(card), /sauna|septic|EV charger|Provo River|heated game garage|stone fireplace|covered front porch/i);
  assert.equal(card.routine.includes('Clean-Drain-Dry'), false);
});

test('lindon staging is the porch, the fenced yard, and the stone fireplace', () => {
  const card = guide('lindon');
  assert.equal(card.boundary, LINDON_BOUNDARY);
  assert.match(card.boundary, /no hot tub/i);
  assert.match(card.boundary, /no barrel sauna/i);
  assert.match(card.boundary, /no septic/i);
  assert.match(card.boundary, /no EV chargers/i);
  assert.ok(card.routine.includes(exactAmenity('lindon', 'Covered front porch')));
  assert.ok(card.routine.includes(exactAmenity('lindon', 'Fenced yard')));
  assert.ok(card.routine.includes(exactAmenity('lindon', 'Stone fireplace')));
  assert.ok(card.routine.includes('stone fireplace in the living room'));
  assert.match(card.routine, /well back from the stone fireplace hearth/i);
  assert.match(card.routine, /Utah Valley map search/);
  assert.equal(card.routine.includes('Fenced yard and lawn'), false);
  assert.equal(card.routine.includes('Hot tub'), false);
  assert.equal(card.routine.includes('Barrel sauna'), false);
  assert.equal(card.routine.includes('Heated game garage'), false);
  assert.equal(card.routine.includes('pergola'), false);
  assert.equal(card.routine.includes('Three EV chargers'), false);
  assert.equal(card.routine.includes('The house is on septic'), false);
  assert.equal(card.routine.includes('Provo River'), false);
  assert.equal(card.routine.includes('before soaking'), false);
  assert.equal(card.routine.includes('The River House'), false);
  assert.equal(card.routine.includes('The Ranch House'), false);
  assert.doesNotMatch(stationGuidance(card), /hot tub|sauna|septic|EV|pergola|heated game garage|Provo River/i);
});

test('together keeps River and Ranch gear apart and leaves Lindon out', () => {
  const card = guide('together');
  assert.equal(card.boundary, TOGETHER_BOUNDARY);
  assert.match(card.boundary, /heated game garage/i);
  assert.match(card.boundary, /barrel sauna/i);
  assert.match(card.boundary, /3 EV chargers stay at the River House/);
  assert.match(card.boundary, /pergola hot tub/i);
  assert.match(card.boundary, /fenced lawn/i);
  assert.match(card.boundary, /The Lindon House is not part of this canyon compound/);
  assert.deepEqual(
    card.stations.map((station) => station.house),
    ['river', 'ranch'],
  );
  assert.equal(card.stations.some((station) => station.house === 'lindon'), false);
  assert.ok(card.routine.includes('Heated game garage'));
  assert.ok(card.routine.includes('Barrel sauna'));
  assert.ok(card.routine.includes('Three EV chargers'));
  assert.ok(card.routine.includes('Fenced yard and lawn'));
  assert.ok(card.routine.includes('Hot tub under a pergola'));
  assert.match(card.routine, /game room stays dry/i);
  assert.ok(card.routine.includes('Put the hot tub cover back on.'));
  assert.ok(card.routine.includes('The house is on septic'));
  assert.equal(card.routine.includes('Covered front porch'), false);
  assert.equal(card.routine.includes('Stone fireplace'), false);
  assert.equal(card.routine.includes('stone fireplace'), false);
  assert.doesNotMatch(card.routine, /At the Lindon House/);
  assert.doesNotMatch(card.sportCare.join('\n'), /Lindon|covered front porch|stone fireplace/i);
  assert.equal(ids('together', 'ski_snowboard').includes('lindon-hearth'), false);
  assert.equal(ids('together', 'ski_snowboard').includes('lindon-stage'), false);
  assert.equal(ids('together', 'fly_fishing').includes('lindon-day-water'), false);
  assert.equal(ids('together', 'ski_snowboard').includes('together-split'), true);
  assert.equal(ids('together', 'ski_snowboard').includes('river-stage'), true);
  assert.equal(ids('together', 'ski_snowboard').includes('ranch-game-dry'), true);
});

test('sport selector filters the return checklist and keeps other sports saved', () => {
  assert.deepEqual(ids('river', 'ski_snowboard'), [
    'quiet-unload',
    'no-indoor-wax',
    'wet-boots-off-floors',
    'river-stage',
    'river-septic',
    'river-rinse-soak',
    'river-ev',
  ]);
  assert.deepEqual(ids('river', 'fly_fishing'), [
    'quiet-unload',
    'dry-waders',
    'river-stage',
    'river-septic',
    'river-rinse-soak',
    'river-ais',
    'river-ev',
  ]);
  assert.deepEqual(ids('river', 'mountain_bike'), [
    'quiet-unload',
    'muddy-cleats-off-floors',
    'river-stage',
    'river-septic',
    'river-rinse-soak',
    'river-ev',
  ]);
  assert.deepEqual(ids('river', 'paddle_water'), [
    'quiet-unload',
    'dry-pfds',
    'river-stage',
    'river-septic',
    'river-rinse-soak',
    'river-ais',
    'river-ev',
  ]);
  assert.deepEqual(ids('ranch', 'mountain_bike'), [
    'quiet-unload',
    'muddy-cleats-off-floors',
    'ranch-stage',
    'ranch-game-dry',
    'ranch-rinse-cover',
  ]);
  assert.deepEqual(ids('ranch', 'fly_fishing'), [
    'quiet-unload',
    'dry-waders',
    'ranch-stage',
    'ranch-game-dry',
    'ranch-rinse-cover',
    'ranch-day-water',
  ]);
  assert.deepEqual(ids('lindon', 'ski_snowboard'), [
    'quiet-unload',
    'no-indoor-wax',
    'wet-boots-off-floors',
    'lindon-stage',
    'lindon-hearth',
  ]);
  assert.deepEqual(ids('lindon', 'paddle_water'), [
    'quiet-unload',
    'dry-pfds',
    'lindon-stage',
    'lindon-hearth',
    'lindon-day-water',
  ]);
  assert.equal(ids('lindon', 'fly_fishing').includes('river-ais'), false);
  assert.equal(ids('ranch', 'fly_fishing').includes('river-ais'), false);
  assert.equal(ids('together', 'fly_fishing').includes('river-ais'), true);
  assert.equal(ids('together', 'fly_fishing').includes('ranch-day-water'), true);
  assert.equal(ids('river', 'ski_snowboard').includes('river-ais'), false);

  const ski = guide('ranch', 'ski_snowboard');
  const fly = guide('ranch', 'fly_fishing');
  assert.equal(ski.routine.includes('Clean, Drain, and Dry'), false);
  assert.match(fly.routine, /Clean, Drain, and Dry/);
  assert.match(fly.sportCare.join('\n'), /Dry waders outdoors/);
  assert.match(guide('river', 'paddle_water').sportCare.join('\n'), /life jackets on the water/i);
  assert.match(guide('lindon', 'mountain_bike').sportCare.join('\n'), /covered front porch/i);

  let log = emptyGearLog('river');
  log = toggleGearCheck(log, 'dry-waders');
  log = toggleGearCheck(log, 'no-indoor-wax');
  log = toggleGearCheck(log, 'lindon-hearth');
  assert.deepEqual(log.checkedIds, ['dry-waders', 'no-indoor-wax']);
  assert.deepEqual(guide('river', 'ski_snowboard', log.checkedIds).checkedIds, ['no-indoor-wax']);
  assert.deepEqual(guide('river', 'fly_fishing', log.checkedIds).checkedIds, ['dry-waders']);
  log = toggleGearCheck(log, 'no-indoor-wax');
  assert.deepEqual(log.checkedIds, ['dry-waders']);
  assert.deepEqual(normalizeCheckedIds('river', ['quiet-unload', 'quiet-unload', 'nope', 4, ' river-ev ']), [
    'quiet-unload',
    'river-ev',
  ]);
});

test('stewardship covers wax, floors, drying, quiet hours, and rinse only where there is a soak', () => {
  for (const house of GEAR_HOUSES) {
    for (const sport of GEAR_SPORTS) {
      const lines = gearStewardship(house);
      const card = guide(house, sport);
      assert.ok(lines.includes(WAX_RULE));
      assert.ok(lines.includes(FLOOR_RULE));
      assert.ok(lines.includes(DRY_RULE));
      assert.ok(lines.includes(NO_INVENTED_GEAR));
      assert.ok(lines.some((line) => line.includes(GEAR_QUIET_CLOCK)));
      assert.deepEqual(card.stewardship, lines);
      assert.ok(card.routine.includes(WAX_RULE));
      assert.ok(card.routine.includes(FLOOR_RULE));
      assert.ok(card.routine.includes(DRY_RULE));
      if (soakRinseApplies(house)) {
        assert.ok(lines.includes(SOAK_RINSE_RULE));
        assert.ok(card.routine.includes(SOAK_RINSE_RULE));
      } else {
        assert.equal(lines.includes(SOAK_RINSE_RULE), false);
        assert.equal(card.routine.includes(SOAK_RINSE_RULE), false);
      }
    }
  }
  assert.equal(soakRinseApplies('lindon'), false);
  assert.equal(soakRinseApplies('river'), true);
  assert.equal(soakRinseApplies('ranch'), true);
  assert.equal(soakRinseApplies('together'), true);
  assert.equal(ids('lindon', 'ski_snowboard').includes('river-rinse-soak'), false);
  assert.equal(ids('lindon', 'ski_snowboard').includes('ranch-rinse-cover'), false);
  assert.equal(ids('river', 'mountain_bike').includes('river-rinse-soak'), true);
  assert.equal(ids('ranch', 'paddle_water').includes('ranch-rinse-cover'), true);
  assert.equal(ids('together', 'ski_snowboard').includes('river-rinse-soak'), true);
  assert.equal(ids('together', 'ski_snowboard').includes('ranch-rinse-cover'), true);
});

test('boot dryers, ski lockers, and bike wash stations are refused', () => {
  for (const house of GEAR_HOUSES) {
    const card = guide(house, 'mountain_bike');
    assert.ok(card.routine.includes(NO_INVENTED_GEAR));
    assert.match(card.routine, /built-in boot dryer/);
    assert.match(card.routine, /dedicated ski locker/);
    assert.match(card.routine, /bike wash station/);
    assert.doesNotMatch(card.routine, /boot dryers are|ski lockers are|bike wash station is at|our boot dryer/i);
  }
  assert.match(guide('river').routine, /not a built-in boot dryer and not a dedicated ski locker/);
  assert.match(guide('together').routine, /not a built-in boot dryer and not a dedicated ski locker/);
  assert.doesNotMatch(guide('ranch').routine, /not a built-in boot dryer and not a dedicated ski locker/);
  assert.doesNotMatch(guide('lindon').routine, /not a built-in boot dryer and not a dedicated ski locker/);
  assert.equal(offers(guide('ranch', 'mountain_bike')).includes('bike wash station'), false);
  assert.equal(stationGuidance(guide('lindon', 'ski_snowboard')).includes('boot dryer'), false);
});

test('storage round-trips per house and leaves the other houses alone', () => {
  const store = memoryStorage();
  const river = toggleGearCheck(emptyGearLog('river'), 'river-ev');
  const ranch = toggleGearCheck(emptyGearLog('ranch'), 'ranch-game-dry');
  saveGearCare(store, river);
  saveGearCare(store, ranch);
  assert.equal(store.data['uml-gear-care-v1:river']?.includes('river-ev'), true);
  assert.equal(store.data['uml-gear-care-v1:ranch']?.includes('ranch-game-dry'), true);
  assert.equal(store.data['uml-gear-care-v1:lindon'], undefined);
  assert.equal(store.data['uml-gear-care-v1:together'], undefined);
  assert.equal(store.data['uml-gear-care-v1:river']?.includes(String.fromCharCode(36)), false);
  assert.doesNotMatch(store.data['uml-gear-care-v1:river'] ?? '', /801-|435-/);
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, ['river-ev']);
  assert.deepEqual(loadGearCare(store, 'ranch').checkedIds, ['ranch-game-dry']);
  saveGearCare(store, {
    v: GEAR_CARE_STORAGE_VERSION,
    house: 'river',
    checkedIds: ['quiet-unload', 'river-ais', 'lindon-hearth', 'quiet-unload'],
  });
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, ['quiet-unload', 'river-ais']);
  assert.deepEqual(resetGearCare(store, 'river').checkedIds, []);
  assert.equal(store.data['uml-gear-care-v1:river'], undefined);
  assert.deepEqual(loadGearCare(store, 'ranch').checkedIds, ['ranch-game-dry']);
  saveGearCare(null, river);
  saveGearCare(undefined, river);
  assert.deepEqual(loadGearCare(null, 'together'), emptyGearLog('together'));
});

test('storage ignores corrupt, mismatched, oversized, and blocked payloads', () => {
  const store = memoryStorage();
  const key = gearCareStorageKey('river');
  store.data[key] = '{';
  assert.deepEqual(loadGearCare(store, 'river'), emptyGearLog('river'));
  store.data[key] = JSON.stringify({ v: 1, house: 'ranch', checkedIds: ['quiet-unload'] });
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, []);
  store.data[key] = JSON.stringify({ v: 2, house: 'river', checkedIds: ['quiet-unload'] });
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, []);
  store.data[key] = JSON.stringify({ v: '1', house: 'river', checkedIds: ['quiet-unload'] });
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, []);
  store.data[key] = JSON.stringify(['quiet-unload']);
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, []);
  store.data[key] = JSON.stringify({ v: 1, house: 'river', checkedIds: 'quiet-unload' });
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, []);
  store.data[key] = 'x'.repeat(MAX_GEAR_CARE_CHARS + 1);
  assert.deepEqual(loadGearCare(store, 'river'), emptyGearLog('river'));
  store.data[key] = '   ';
  assert.deepEqual(loadGearCare(store, 'river').checkedIds, []);

  const blocked = blockedStorage();
  assert.deepEqual(loadGearCare(blocked, 'lindon'), emptyGearLog('lindon'));
  assert.doesNotThrow(() => saveGearCare(blocked, toggleGearCheck(emptyGearLog('lindon'), 'lindon-hearth')));
  assert.deepEqual(resetGearCare(blocked, 'ranch').checkedIds, []);
  assert.equal(GEAR_CHECKS.length > 10, true);
});

test('guest copy rejects prices, phones, codes, passwords, ratings, and booking lines', () => {
  const dollar = String.fromCharCode(36);
  assert.ok(gearCopyViolations(`Book now for ${dollar}20`).includes('price'));
  assert.ok(gearCopyViolations(`Book now for ${dollar}20`).includes('book-now'));
  assert.ok(gearCopyViolations('Call 801-000-0000').includes('phone'));
  assert.ok(gearCopyViolations('Call 435-000-0000').includes('phone'));
  assert.ok(gearCopyViolations('door code 4481').includes('door-code'));
  assert.ok(gearCopyViolations('The Wi-Fi password is hidden').includes('wifi'));
  assert.ok(gearCopyViolations('The Wi-Fi password is hidden').includes('password'));
  assert.ok(gearCopyViolations('Instantly book').includes('instantly-book'));
  assert.ok(gearCopyViolations('pay now').includes('pay-now'));
  assert.ok(gearCopyViolations('a 5 star rating').includes('rating'));
  assert.ok(gearCopyViolations('a 5 star rating').includes('stars'));
  assert.deepEqual(gearCopyViolations('Stage boots in the heated game garage.'), []);
});

test('every house and sport routine stays clean', () => {
  for (const house of GEAR_HOUSES) {
    for (const sport of GEAR_SPORTS) {
      const card = guide(house, sport, ['quiet-unload', 'no-indoor-wax']);
      assert.equal(card.routine.startsWith(COPY_ROUTINE_TITLE), true);
      assert.ok(card.routine.includes(GEAR_HOUSE_LABEL[house]));
      assert.ok(card.routine.includes(card.mapsUrl));
      assert.ok(card.routine.includes(GEAR_MAPS_NOTE));
      assert.ok(card.routine.includes('Saved checks from other sports stay on this house list.'));
      assert.deepEqual(gearCopyViolations(card.routine), []);
      assert.equal(card.routine.includes('801-'), false);
      assert.equal(card.routine.includes('435-'), false);
      assert.equal(card.routine.includes(String.fromCharCode(36)), false);
      assert.doesNotMatch(card.routine, /\bdoor\s*code\b/i);
      assert.doesNotMatch(card.routine, /\bwi-?fi\b/i);
      assert.doesNotMatch(card.routine, /\bpassword\b/i);
      assert.doesNotMatch(card.routine, /\bBook now\b/i);
      assert.doesNotMatch(card.routine, /\bInstantly book\b/i);
      assert.doesNotMatch(card.routine, /\bpay now\b/i);
      assert.doesNotMatch(card.routine, /\brating\b/i);
      assert.equal(card.mapsUrl, gearTuneMapsUrl());
    }
  }
});

test('the card renders the selector, checklist, reset, map, and copy fallback', () => {
  assert.match(CARD, /data-bot="gear-care-guide-card"/);
  assert.match(CARD, /font-display/);
  assert.match(CARD, /--font-display/);
  assert.match(CARD, /--uml-ink/);
  assert.match(CARD, /--uml-gold/);
  assert.match(CARD, /data-themes="alpine-pine fresh-snow"/);
  assert.match(CARD, /html\[data-theme="snow"\]/);
  assert.match(CARD, /:focus-visible/);
  assert.match(CARD, /prefers-reduced-motion:\s*reduce/);
  assert.match(CARD, /prefers-reduced-motion:\s*no-preference/);
  assert.match(CARD, /\.select\(\)/);
  assert.match(CARD, /navigator\.clipboard/);
  assert.match(CARD, /Copy Group Gear-Care & Entry Routine/);
  assert.match(CARD, /Reset checklist/);
  assert.match(CARD, /loadGearCare\(/);
  assert.match(CARD, /saveGearCare\(/);
  assert.match(CARD, /resetGearCare\(/);
  assert.match(CARD, /window\.localStorage/);
  assert.doesNotMatch(CARD, /801-|435-/);
  assert.doesNotMatch(CARD, /\$\d/);
  assert.doesNotMatch(CARD, /#[0-9a-fA-F]{3,8}/);
  assert.doesNotMatch(CARD, /Book now|Instantly book|pay now|door code|password|wi-?fi/i);

  const together = html();
  assert.match(together, /data-bot="gear-care-guide-card"/);
  assert.match(together, /data-house="together"/);
  assert.match(together, /data-sport="ski_snowboard"/);
  assert.match(together, /data-themes="alpine-pine fresh-snow"/);
  assert.match(together, /Copy Group Gear-Care &(?:amp;)? Entry Routine/);
  assert.match(together, /Reset checklist/);
  assert.match(together, /data-bot="gear-care-routine"/);
  assert.match(together, /data-bot="gear-care-reset"/);
  assert.match(together, /data-bot="gear-care-copy"/);
  assert.match(together, /data-bot="gear-care-maps"/);
  assert.match(together, /google\.com\/maps\/search/);
  assert.match(together, /Utah Valley ski, bike, and fly-shop search/);
  assert.match(together, /The Lindon House is not part of this canyon compound/);
  assert.match(together, /data-station-house="river"/);
  assert.match(together, /data-station-house="ranch"/);
  assert.doesNotMatch(together, /data-station-house="lindon"/);
  assert.match(together, /data-bot="gear-care-check-no-indoor-wax"/);
  assert.doesNotMatch(together, /data-bot="gear-care-check-dry-waders"/);
  assert.match(together, /prefers-reduced-motion/);
  assert.match(together, /font-display/);
  for (const sport of GEAR_SPORTS) {
    assert.match(together, new RegExp(`data-bot="gear-care-sport-${sport}"`));
  }
  for (const house of GEAR_HOUSES) {
    assert.match(together, new RegExp(`data-bot="gear-care-house-${house}"`));
  }
  assert.equal(together.includes('801-'), false);
  assert.equal(together.includes('435-'), false);
  assert.equal(together.includes(String.fromCharCode(36)), false);
  assert.doesNotMatch(together, /Book now|Instantly book|pay now|door code|password|wi-?fi|\brating\b/i);
});

test('each house card stays inside its published gear boundary', () => {
  const river = html('river');
  const ranch = html('ranch');
  const lindon = html('lindon');
  assert.match(river, /data-house="river"/);
  assert.match(river, /Heated game garage/);
  assert.match(river, /Barrel sauna/);
  assert.match(river, /Three EV chargers/);
  assert.match(river, /3 on-site EV chargers/);
  assert.match(river, /The house is on septic/);
  assert.match(river, /cold and fast/);
  assert.match(river, /Clean-Drain-Dry/);
  assert.match(river, /not a built-in boot dryer/);
  assert.doesNotMatch(river, /pergola|Covered front porch|Stone fireplace|The Ranch House|The Lindon House/i);

  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.match(ranch, /Hot tub under a pergola/);
  assert.match(ranch, /game room stays dry/i);
  assert.match(ranch, /Put the hot tub cover back on/);
  assert.match(ranch, /no barrel sauna/i);
  assert.match(ranch, /no septic/i);
  assert.match(ranch, /no EV chargers/i);
  assert.match(ranch, /no Provo River frontage/i);
  assert.equal(ranch.includes('Heated game garage'), false);
  assert.equal(ranch.includes('Barrel sauna'), false);
  assert.equal(ranch.includes('Three EV chargers'), false);
  assert.equal(ranch.includes('Covered front porch'), false);
  assert.equal(ranch.includes('Stone fireplace'), false);

  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /Covered front porch/);
  assert.match(lindon, /Stone fireplace/);
  assert.match(lindon, /stone fireplace hearth/i);
  assert.match(lindon, /no hot tub/i);
  assert.match(lindon, /no barrel sauna/i);
  assert.match(lindon, /no septic/i);
  assert.match(lindon, /no EV chargers/i);
  assert.match(lindon, /Utah Valley/);
  assert.doesNotMatch(lindon, /Heated game garage|pergola|before soaking|Three EV chargers/i);
});
