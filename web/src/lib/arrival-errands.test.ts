import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArrivalErrandsPlanner } from '../components/ArrivalErrandsPlanner.tsx';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { DINING_SPOTS } from './canyon-dining.ts';
import { PROVISION_HOUSE_LABEL, SUNDAY_HOURS_REMINDER, googleMapsSearchUrl } from './canyon-provisions.ts';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  ARRIVAL_CORRIDORS,
  ARRIVAL_DAYS,
  ARRIVAL_ERRAND_STORAGE_LIMIT,
  ARRIVAL_ERRAND_STORAGE_PREFIX,
  ARRIVAL_HOUSES,
  ARRIVAL_SEASONS,
  CANYON_GROCERY_GAP,
  CAR_LABEL_LIMIT,
  DABS_SUNDAY_ALERT,
  ERRAND_ANCHORS,
  ERRAND_CATEGORIES,
  LINDON_VALLEY_GROCERY,
  SHEET_CLOSING,
  SHEET_HEADING,
  VALLEY_FINISH,
  arrivalErrandSheet,
  arrivalErrandStops,
  arrivalErrandStorageKey,
  arrivalErrandViolations,
  arrivalHouseLabel,
  arrivalHouses,
  arrivalSetting,
  corridorRoute,
  corridorRouteLine,
  createArrivalErrands,
  defaultArrivalSeason,
  describeArrivalErrands,
  evChargingHonesty,
  groceryGeography,
  isArrivalHouse,
  isErrandAnchor,
  loadArrivalErrands,
  publicCarLabel,
  resetArrivalErrands,
  saveArrivalErrands,
  setArrivalSeason,
  setCarLabel,
  setStopChecked,
  type ArrivalCorridor,
  type ArrivalDay,
  type ArrivalErrandStorage,
  type ArrivalHouse,
  type ArrivalSeason,
} from './arrival-errands.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'arrival-errands.ts');
const ui = read('src', 'components', 'ArrivalErrandsPlanner.tsx');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const dollar = String.fromCharCode(36);

function markup(house?: ArrivalHouse) {
  return renderToStaticMarkup(createElement(ArrivalErrandsPlanner, house ? { house } : {}));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: ArrivalErrandStorage & { data: Record<string, string> } = {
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
  return store;
}

function origin(id: 'slc' | 'pvu' | 'byu') {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!row) throw new Error(`missing origin ${id}`);
  return row;
}

test('storage keys and house labels match the published names', () => {
  assert.equal(ARRIVAL_ERRAND_STORAGE_PREFIX, 'uml-arrival-errands-v1');
  for (const house of ARRIVAL_HOUSES) {
    assert.equal(arrivalErrandStorageKey(house), `uml-arrival-errands-v1:${house}`);
    assert.equal(arrivalHouseLabel(house), PROVISION_HOUSE_LABEL[house]);
    assert.equal(isArrivalHouse(house), true);
  }
  assert.deepEqual(arrivalHouses('together'), ['ranch', 'river']);
  assert.deepEqual(arrivalHouses('lindon'), ['lindon']);
  assert.equal(isArrivalHouse('heber'), false);
  assert.equal(isErrandAnchor('Orem'), true);
  assert.equal(isErrandAnchor('Heber'), false);
});

test('the planner module stays free of DOM, prices, and copied shop facts', () => {
  assert.match(lib, /SUNDAY_HOURS_REMINDER/);
  assert.match(lib, /googleMapsSearchUrl/);
  assert.match(lib, /TRAVEL_ORIGINS/);
  assert.match(lib, /houseProfile/);
  assert.match(lib, /houseStay/);
  assert.equal(lib.includes('Hours change seasonally'), false);
  assert.equal(lib.includes('870 E 800 N'), false);
  assert.equal(lib.includes('4801 N University'), false);
  assert.equal(lib.includes('Exit 272'), false);
  assert.equal(lib.includes('Exit 273'), false);
  assert.equal(lib.includes('Exit 275'), false);
  assert.equal(lib.includes('801-'), false);
  assert.equal(lib.includes('435-'), false);
  assert.equal(lib.replace(/\$\{/g, '').includes(dollar), false);
  assert.doesNotMatch(lib, /\b(?:document|localStorage|sessionStorage|navigator|window|fetch)\b/);
  assert.match(ui, /data-bot="arrival-errands-planner"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /Copy Arrival Errand Plan/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /<textarea/);
  assert.match(ui, /loadArrivalErrands\(window\.localStorage/);
  assert.match(ui, /saveArrivalErrands\(window\.localStorage/);
  assert.match(ui, /resetArrivalErrands\(window\.localStorage/);
  assert.equal(ui.includes('801-'), false);
  assert.equal(ui.includes('435-'), false);
  assert.equal(ui.replace(/\$\{/g, '').includes(dollar), false);
  assert.doesNotMatch(ui, /book now|instantly book|pay now/i);
});

test('every stop is a valley map search before the canyon', () => {
  for (const season of ARRIVAL_SEASONS) {
    const stops = arrivalErrandStops(season);
    assert.deepEqual(
      stops.map((stop) => stop.category),
      [...ERRAND_CATEGORIES],
    );
    const anchors = new Set(stops.map((stop) => stop.anchor));
    assert.deepEqual([...anchors].sort(), [...ERRAND_ANCHORS].sort());
    for (const stop of stops) {
      assert.equal(stop.mapsUrl, googleMapsSearchUrl(stop.query));
      const url = new URL(stop.mapsUrl);
      assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
      assert.equal(url.searchParams.get('api'), '1');
      assert.equal(url.searchParams.get('query'), stop.query);
      assert.equal(stop.query.includes(stop.anchor), true);
      assert.match(stop.query, /Orem|Lindon|Provo/);
      assert.doesNotMatch(stop.query, /Vivian Park|Heber|Lehi/i);
      assert.deepEqual(arrivalErrandViolations(stop.detail), []);
      assert.deepEqual(arrivalErrandViolations(stop.title), []);
    }
  }
  const harmons = DINING_SPOTS.find((spot) => spot.id === 'harmons-orem');
  const riverwoods = CANYON_PINS.find((pin) => pin.id === 'riverwoods');
  if (!harmons || !riverwoods) throw new Error('missing published valley stops');
  const winter = arrivalErrandStops('winter');
  const warm = arrivalErrandStops('warm');
  assert.equal(winter[0]?.query, harmons.mapsQuery);
  assert.equal(winter[0]?.title, harmons.name);
  assert.equal(winter[1]?.query, riverwoods.mapsQuery);
  assert.ok(winter[1]?.detail.includes(riverwoods.note));
  assert.equal(winter.find((stop) => stop.category === 'pharmacy_essentials')?.query, 'pharmacy Lindon UT');
  assert.equal(winter.find((stop) => stop.category === 'wine_spirits')?.query, 'Utah DABS state liquor store Orem UT');
  assert.equal(winter.find((stop) => stop.category === 'ev_fuel_topoff')?.query, 'EV fast charging station Orem UT');
  assert.equal(winter.find((stop) => stop.category === 'gear_rentals')?.query, 'ski and snowboard rental Orem UT');
  assert.equal(warm.find((stop) => stop.category === 'gear_rentals')?.query, 'river float gear rental Provo UT');
  assert.equal(warm.find((stop) => stop.category === 'gear_rentals')?.anchor, 'Provo');
});

test('corridor lines use the published SLC, PVU, and valley routes', () => {
  const expected = {
    from_slc_north: 'slc',
    from_pvu_south: 'pvu',
    local_valley: 'byu',
  } as const;
  for (const corridor of ARRIVAL_CORRIDORS) {
    const row = origin(expected[corridor]);
    for (const house of houses) {
      assert.equal(corridorRoute(corridor, house), row.routeTo[house]);
      const line = corridorRouteLine(house, corridor);
      assert.ok(line.includes(row.routeTo[house]));
      assert.ok(line.includes(row.label));
      assert.match(line, /before US-189/);
      assert.match(line, /not live traffic/);
    }
    const together = corridorRouteLine('together', corridor);
    assert.ok(together.includes(rowRoute(expected[corridor], 'ranch')));
    assert.ok(together.includes(rowRoute(expected[corridor], 'river')));
    assert.equal(together.includes(rowRoute(expected[corridor], 'lindon')), false);
  }
  assert.match(corridorRouteLine('river', 'from_slc_north'), /I-15 south from Salt Lake City Airport/);
  assert.match(corridorRouteLine('ranch', 'from_pvu_south'), /Provo Airport and south Utah Valley/);
  assert.match(corridorRouteLine('lindon', 'local_valley'), /Orem, Lindon, and Provo valley approach/);
});

function rowRoute(id: 'slc' | 'pvu' | 'byu', house: HouseId): string {
  return origin(id).routeTo[house];
}

test('geography follows the house, and only River publishes chargers', () => {
  const grocery = houseStay('river').nearby.find((place) => place.name === 'Groceries');
  const ranchPin = CANYON_PINS.find((pin) => pin.id === 'ranch');
  const lindonPin = CANYON_PINS.find((pin) => pin.id === 'lindon');
  if (!grocery || !ranchPin || !lindonPin) throw new Error('missing published geography');
  assert.equal(
    houseProfile('river').amenityGroups.flatMap((group) => group.items).find((item) => /EV charger/i.test(item)),
    'Three EV chargers',
  );
  for (const house of ['ranch', 'lindon'] as const) {
    const blob = [...houseProfile(house).amenityGroups.flatMap((group) => group.items), ...houseProfile(house).story].join('\n');
    assert.equal(/EV charger/i.test(blob), false);
  }

  const riverGeo = groceryGeography('river');
  assert.ok(riverGeo.includes(CANYON_GROCERY_GAP));
  assert.ok(riverGeo.includes(grocery.note));
  assert.ok(riverGeo.includes(VALLEY_FINISH));
  assert.equal(riverGeo.includes(LINDON_VALLEY_GROCERY), false);

  const ranchGeo = groceryGeography('ranch');
  assert.ok(ranchGeo.includes(ranchPin.note));
  assert.ok(ranchGeo.includes(CANYON_GROCERY_GAP));
  assert.ok(ranchGeo.includes(VALLEY_FINISH));

  const lindonGeo = groceryGeography('lindon');
  assert.ok(lindonGeo.includes(LINDON_VALLEY_GROCERY));
  assert.ok(lindonGeo.includes(lindonPin.note));
  assert.equal(lindonGeo.includes(CANYON_GROCERY_GAP), false);
  assert.equal(lindonGeo.includes('Vivian Park'), false);

  const togetherGeo = groceryGeography('together');
  assert.ok(togetherGeo.includes(CANYON_GROCERY_GAP));
  assert.ok(togetherGeo.includes(grocery.note));
  assert.equal(/Lindon House/.test(togetherGeo), false);

  assert.match(evChargingHonesty('river'), /The River House has 3 EV chargers on site/);
  assert.match(evChargingHonesty('river'), /Three EV chargers/);
  assert.doesNotMatch(evChargingHonesty('river'), /does not publish/);
  assert.doesNotMatch(evChargingHonesty('river'), /sauna|hot tub|pergola/i);
  for (const house of ['ranch', 'lindon'] as const) {
    assert.match(evChargingHonesty(house), /does not publish an on-site EV charger/);
    assert.match(evChargingHonesty(house), /Utah Valley fast-charge stop if you are arriving low/);
    assert.doesNotMatch(evChargingHonesty(house), /3 EV chargers|Three EV chargers/);
  }
  const togetherEv = evChargingHonesty('together');
  assert.match(togetherEv, /3 EV chargers on site/);
  assert.match(togetherEv, /Ranch House does not publish an on-site EV charger/);
  assert.doesNotMatch(togetherEv, /Lindon House/);

  for (const house of ARRIVAL_HOUSES) {
    assert.equal(arrivalSetting(house).includes('Wi-Fi') || arrivalSetting(house).includes('wifi'), false);
    for (const id of arrivalHouses(house)) {
      assert.ok(arrivalSetting(house).includes(houseProfile(id).setting));
    }
  }
});

test('Sunday arrival highlights shop hours and the DABS closure', () => {
  assert.match(DABS_SUNDAY_ALERT, /closed Sundays and state holidays/);
  assert.match(DABS_SUNDAY_ALERT, /Saturday or earlier/);
  const sunday = describeArrivalErrands({ house: 'river', day: 'sunday_arrival', season: 'winter' });
  const weekday = describeArrivalErrands({ house: 'river', day: 'mon_sat', season: 'winter' });
  assert.equal(sunday.sundayHours, SUNDAY_HOURS_REMINDER);
  assert.equal(sunday.dabsAlert, DABS_SUNDAY_ALERT);
  assert.ok(sunday.sheet.includes(SUNDAY_HOURS_REMINDER));
  assert.ok(sunday.sheet.includes(DABS_SUNDAY_ALERT));
  assert.equal(weekday.sundayHours, null);
  assert.equal(weekday.dabsAlert, null);
  assert.equal(weekday.sheet.includes(SUNDAY_HOURS_REMINDER), false);
  assert.ok(weekday.sheet.includes(DABS_SUNDAY_ALERT));
  assert.equal(sunday.sheet.includes(SHEET_HEADING), true);
  assert.ok(sunday.sheet.endsWith(SHEET_CLOSING));
});

test('winter adds ski gear and washer-fluid prep, warm months add river-float gear', () => {
  const winter = describeArrivalErrands({ house: 'ranch', season: 'winter', corridor: 'from_slc_north' });
  const warm = describeArrivalErrands({ house: 'ranch', season: 'warm', corridor: 'from_pvu_south' });
  assert.match(winter.sheet, /ski and snowboard rental/);
  assert.match(winter.sheet, /washer fluid/);
  assert.match(winter.sheet, /chain prep/);
  assert.doesNotMatch(winter.sheet, /river-float|\bcooler\b|\bice\b/i);
  assert.match(warm.sheet, /cooler, ice, and river-float gear/);
  assert.doesNotMatch(warm.sheet, /washer fluid|chain prep|snowboard/);
  const winterGear = winter.stops.find((stop) => stop.id === 'gear-rentals');
  const warmGear = warm.stops.find((stop) => stop.id === 'gear-rentals');
  assert.equal(winterGear?.id, warmGear?.id);
  assert.notEqual(winterGear?.query, warmGear?.query);
});

test('sheets for every house, corridor, day, and season stay public', () => {
  for (const house of ARRIVAL_HOUSES) {
    for (const corridor of ARRIVAL_CORRIDORS) {
      for (const day of ARRIVAL_DAYS) {
        for (const season of ARRIVAL_SEASONS) {
          const brief = describeArrivalErrands({ house, corridor, day, season });
          assert.equal(brief.stops.length, ERRAND_CATEGORIES.length);
          assert.equal(brief.sheet, arrivalErrandSheet(brief.plan));
          assert.deepEqual(arrivalErrandViolations(brief.sheet), []);
          assert.equal(brief.sheet.includes(dollar), false);
          assert.equal(brief.sheet.includes('801-'), false);
          assert.equal(brief.sheet.includes('435-'), false);
          assert.doesNotMatch(brief.sheet, /book now|instantly book|pay now|door code|password|wi-?fi|\bstars?\b/i);
          for (const stop of brief.stops) assert.ok(brief.sheet.includes(stop.mapsUrl));
        }
      }
    }
  }
});

test('car labels keep a driver name and drop secrets, prices, and ratings', () => {
  assert.equal(publicCarLabel("Sarah's SUV"), "Sarah's SUV");
  assert.equal(publicCarLabel('  Car 1  '), 'Car 1');
  assert.equal(publicCarLabel(`Car${String.fromCharCode(0)}1`), 'Car 1');
  assert.equal(publicCarLabel('A'.repeat(CAR_LABEL_LIMIT + 10)).length, CAR_LABEL_LIMIT);
  const dropped = [
    'Car 1 $20',
    'Call 801-555-0100',
    'Text 435-555-0199',
    '(801) 555-0199',
    '801.555.0199',
    'door code 4821',
    'wifi alpine',
    'Wi-Fi password',
    'password',
    'book now',
    'Instantly book',
    'pay now',
    '5 stars',
    '4.8 stars',
    '5-star',
  ];
  for (const label of dropped) assert.equal(publicCarLabel(label), '', label);
  assert.equal(publicCarLabel(42), '');

  let plan = createArrivalErrands({ house: 'river', season: 'winter', day: 'sunday_arrival' });
  plan = setStopChecked(plan, 'bulk-grocery', true);
  plan = setCarLabel(plan, 'bulk-grocery', "Sarah's SUV");
  plan = setCarLabel(plan, 'wine-spirits', 'Call 801-555-0100');
  plan = setArrivalSeason(plan, 'warm');
  const grocery = plan.assignments.find((row) => row.stopId === 'bulk-grocery');
  const wine = plan.assignments.find((row) => row.stopId === 'wine-spirits');
  assert.equal(grocery?.checked, true);
  assert.equal(grocery?.carLabel, "Sarah's SUV");
  assert.equal(wine?.carLabel, '');
  const sheet = arrivalErrandSheet(plan);
  assert.match(sheet, /Sarah's SUV/);
  assert.match(sheet, /river-float/);
  assert.match(sheet, /Checked: 1 of 6/);
  assert.equal(sheet.includes('801-'), false);
  const untouched = setStopChecked(plan, 'nope', true);
  assert.deepEqual(
    untouched.assignments.map((row) => row.checked),
    plan.assignments.map((row) => row.checked),
  );
});

test('invalid planner input falls back without inventing a corridor', () => {
  const plan = createArrivalErrands({
    house: 'east',
    corridor: 'from_heber',
    day: 'friday',
    season: 'autumn',
  });
  assert.equal(plan.house, 'river');
  assert.equal(plan.corridor, 'from_slc_north');
  assert.equal(plan.day, 'mon_sat');
  assert.equal(plan.season, 'winter');
  assert.equal(plan.assignments.length, ERRAND_CATEGORIES.length);
  assert.equal(plan.assignments.every((row) => row.checked === false && row.carLabel === ''), true);
});

test('default season follows the Denver winter window', () => {
  assert.equal(defaultArrivalSeason(new Date('2026-01-15T18:00:00Z')), 'winter');
  assert.equal(defaultArrivalSeason(new Date('2026-04-15T18:00:00Z')), 'winter');
  assert.equal(defaultArrivalSeason(new Date('2026-11-15T18:00:00Z')), 'winter');
  assert.equal(defaultArrivalSeason(new Date('2026-12-12T18:00:00Z')), 'winter');
  assert.equal(defaultArrivalSeason(new Date('2026-05-15T18:00:00Z')), 'warm');
  assert.equal(defaultArrivalSeason(new Date('2026-07-15T18:00:00Z')), 'warm');
  assert.equal(defaultArrivalSeason(new Date('2026-10-15T18:00:00Z')), 'warm');
  assert.equal(createArrivalErrands({ now: new Date('2026-07-15T18:00:00Z') }).season, 'warm');
  assert.equal(defaultArrivalSeason(new Date('not-a-date')), 'winter');
});

test('plans persist per house and ignore corrupt storage', () => {
  const store = memory();
  const river = setCarLabel(
    createArrivalErrands({
      house: 'river',
      corridor: 'from_pvu_south',
      day: 'sunday_arrival',
      season: 'warm',
    }),
    'gear-rentals',
    "Sarah's SUV",
  );
  const ranch = setStopChecked(createArrivalErrands({ house: 'ranch', season: 'winter', day: 'mon_sat' }), 'pharmacy-essentials', true);
  saveArrivalErrands(store, river);
  saveArrivalErrands(store, ranch);
  const loadedRiver = loadArrivalErrands(store, 'river');
  const loadedRanch = loadArrivalErrands(store, 'ranch');
  assert.equal(loadedRiver.corridor, 'from_pvu_south');
  assert.equal(loadedRiver.day, 'sunday_arrival');
  assert.equal(loadedRiver.season, 'warm');
  assert.equal(loadedRiver.assignments.find((row) => row.stopId === 'gear-rentals')?.carLabel, "Sarah's SUV");
  assert.equal(loadedRanch.assignments.find((row) => row.stopId === 'pharmacy-essentials')?.checked, true);
  assert.equal(loadedRiver.house, 'river');
  assert.equal(store.data[arrivalErrandStorageKey('river')]?.includes(dollar), false);
  assert.equal(store.data[arrivalErrandStorageKey('ranch')]?.includes("Sarah's SUV"), false);

  const scrubbed = memory({
    [arrivalErrandStorageKey('lindon')]: JSON.stringify({
      v: 1,
      house: 'lindon',
      corridor: 'local_valley',
      day: 'mon_sat',
      season: 'warm',
      assignments: [
        { stopId: 'bulk-grocery', checked: true, carLabel: "Sarah's SUV" },
        { stopId: 'wine-spirits', checked: 'yes', carLabel: 'Car 1' },
        { stopId: 'ev-fuel-topoff', checked: true, carLabel: 'Call 435-555-0199' },
        { stopId: 'not-a-stop', checked: true, carLabel: 'Ghost' },
      ],
    }),
  });
  const lindon = loadArrivalErrands(scrubbed, 'lindon');
  assert.equal(lindon.assignments.find((row) => row.stopId === 'bulk-grocery')?.carLabel, "Sarah's SUV");
  assert.equal(lindon.assignments.find((row) => row.stopId === 'wine-spirits')?.checked, false);
  assert.equal(lindon.assignments.find((row) => row.stopId === 'wine-spirits')?.carLabel, 'Car 1');
  assert.equal(lindon.assignments.find((row) => row.stopId === 'ev-fuel-topoff')?.carLabel, '');
  assert.equal(lindon.assignments.some((row) => row.stopId === 'not-a-stop'), false);
  assert.equal(lindon.assignments.length, ERRAND_CATEGORIES.length);

  const riverKey = arrivalErrandStorageKey('river');
  const badStore = memory({
    [riverKey]: JSON.stringify({ v: 1, house: 'river', season: 'autumn', day: 'sunday_arrival', corridor: 'local_valley' }),
  });
  const autumn = loadArrivalErrands(badStore, 'river');
  assert.equal(autumn.season, 'winter');
  assert.equal(autumn.day, 'sunday_arrival');
  assert.equal(autumn.corridor, 'local_valley');

  const cases = ['', '   ', '{', '[]', 'null', JSON.stringify({ v: 2, house: 'river' }), JSON.stringify({ v: 1, house: 'ranch' })];
  for (const raw of cases) {
    const broken = memory({ [riverKey]: raw });
    const fallback = loadArrivalErrands(broken, 'river');
    assert.equal(fallback.day, 'mon_sat');
    assert.equal(fallback.corridor, 'from_slc_north');
  }
  const huge = memory({ [riverKey]: 'x'.repeat(ARRIVAL_ERRAND_STORAGE_LIMIT + 1) });
  assert.equal(loadArrivalErrands(huge, 'river').day, 'mon_sat');

  const blocked = memory();
  blocked.getItem = () => {
    throw new Error('blocked');
  };
  assert.equal(loadArrivalErrands(blocked, 'ranch').house, 'ranch');
  blocked.setItem = () => {
    throw new Error('quota');
  };
  assert.doesNotThrow(() => saveArrivalErrands(blocked, createArrivalErrands({ house: 'ranch' })));
  blocked.removeItem = () => {
    throw new Error('blocked');
  };
  const kept = resetArrivalErrands(blocked, 'ranch');
  assert.equal(kept.day, 'mon_sat');
  assert.equal(kept.season, defaultArrivalSeason());

  saveArrivalErrands(null, river);
  assert.equal(loadArrivalErrands(null, 'together').house, 'together');
  const resetStore = memory();
  saveArrivalErrands(resetStore, river);
  saveArrivalErrands(resetStore, ranch);
  const fresh = resetArrivalErrands(resetStore, 'river');
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.day, 'mon_sat');
  assert.equal(fresh.assignments.every((row) => !row.checked && row.carLabel === ''), true);
  assert.equal(resetStore.data[arrivalErrandStorageKey('river')], undefined);
  assert.equal(typeof resetStore.data[arrivalErrandStorageKey('ranch')], 'string');
});

test('the planner renders the errand sheet for Alpine Pine and Fresh Snow', () => {
  const html = markup('river');
  assert.match(html, /data-bot="arrival-errands-planner"/);
  assert.match(html, /data-themes="alpine-pine fresh-snow"/);
  assert.match(html, /data-house="river"/);
  assert.match(html, /data-controlled="yes"/);
  assert.match(html, /data-day="mon_sat"/);
  assert.match(html, /data-sunday="no"/);
  assert.match(html, /Stop before the canyon/);
  assert.match(html, /Copy Arrival Errand Plan/);
  assert.match(html, /data-bot="arrival-errands-reset"/);
  assert.match(html, /Reset/);
  assert.match(html, /<textarea/);
  assert.match(html, /google\.com\/maps\/search\//);
  assert.match(html, /3 EV chargers on site/);
  assert.match(html, /Three EV chargers/);
  assert.match(html, new RegExp(CANYON_GROCERY_GAP.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(html, /Utah DABS state liquor stores are closed Sundays and state holidays/);
  assert.equal(html.includes(SUNDAY_HOURS_REMINDER), false);
  assert.equal(html.includes('data-checked="yes"'), false);
  assert.match(html, /data-checked="no"/);
  assert.equal(html.includes('arrival-errands-house-lindon'), false);
  assert.equal(html.includes(dollar), false);
  if (defaultArrivalSeason() === 'winter') {
    assert.match(html, /washer fluid/);
    assert.match(html, /chain prep/);
    assert.doesNotMatch(html, /river-float/);
  } else {
    assert.match(html, /river-float/);
    assert.match(html, /cooler/);
    assert.doesNotMatch(html, /washer fluid/);
  }

  const ranch = markup('ranch');
  assert.match(ranch, /does not publish an on-site EV charger/);
  assert.match(ranch, /Utah Valley fast-charge/);
  assert.match(ranch, new RegExp(CANYON_GROCERY_GAP.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(ranch.includes('3 EV chargers'), false);

  const lindon = markup('lindon');
  assert.match(lindon, /The Lindon House sits in Utah Valley, minutes from valley groceries/);
  assert.equal(lindon.includes(CANYON_GROCERY_GAP), false);
  assert.equal(lindon.includes('3 EV chargers'), false);

  const together = markup('together');
  assert.match(together, /3 EV chargers on site/);
  assert.match(together, /Ranch House does not publish an on-site EV charger/);
  assert.equal(together.includes('Lindon House'), false);

  const open = markup();
  assert.match(open, /data-controlled="no"/);
  assert.match(open, /data-bot="arrival-errands-house-lindon"/);
  assert.match(open, /data-bot="arrival-errands-day-sunday_arrival"/);
  assert.match(open, /data-bot="arrival-errands-season-winter"/);
  assert.match(open, /data-bot="arrival-errands-season-warm"/);
  assert.match(open, /Sarah&#x27;s SUV|Sarah's SUV/);
});
