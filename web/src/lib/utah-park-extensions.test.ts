import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahParkExtensionsGuide, type UtahParkExtensionsGuideProps } from '../components/UtahParkExtensionsGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  BOTTLES_PER_TRAVELER,
  PARK_HOUSES,
  PARK_RANGE_LINE,
  PARK_SAFETY_NOTICE,
  PARK_SEASON_NOTE,
  PARK_STORAGE_PREFIX,
  SEATS_PER_VEHICLE,
  UTAH_PARK_STOPS,
  buildParkReadiness,
  clampParkTravelers,
  createParkState,
  formatParkExtensionSheet,
  isEasyDayTrip,
  loadParkState,
  monthToParkSeason,
  parkAmenityLeaks,
  parkById,
  parkCopyViolations,
  parkHousePublicCopy,
  parkSleeps,
  parkSleepsLine,
  parkStorageKey,
  parksForFormat,
  resetParkState,
  saveParkState,
  scrubParkNote,
  showsEvOvernightCharge,
  stripPublishedStayClocks,
  type ParkStorage,
  type ParksHouseScope,
} from './utah-park-extensions.ts';

const LIB = readFileSync(fileURLToPath(new URL('./utah-park-extensions.ts', import.meta.url)), 'utf8');
const UI = readFileSync(fileURLToPath(new URL('../components/UtahParkExtensionsGuide.tsx', import.meta.url)), 'utf8');

const MIGHTY = ['arches', 'canyonlands', 'bryce', 'zion'] as const;

function memory(): ParkStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function renderHouse(house: ParksHouseScope, month?: number): string {
  const props: UtahParkExtensionsGuideProps = { house, month };
  return renderToStaticMarkup(createElement(UtahParkExtensionsGuide, props));
}

test('monthToParkSeason maps winter, spring, summer, autumn, and the summer fallback', () => {
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToParkSeason(month), 'winter', String(month));
  for (const month of [4, 5]) assert.equal(monthToParkSeason(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToParkSeason(month), 'summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToParkSeason(month), 'autumn', String(month));
  assert.equal(monthToParkSeason(), 'summer');
  assert.equal(monthToParkSeason(undefined), 'summer');
  assert.equal(monthToParkSeason(0), 'summer');
  assert.equal(monthToParkSeason(13), 'summer');
  assert.equal(monthToParkSeason(-4), 'summer');
  assert.equal(monthToParkSeason(1.5), 'summer');
  assert.equal(monthToParkSeason(Number.NaN), 'summer');
  assert.match(PARK_SEASON_NOTE.winter, /Bryce/i);
  assert.match(PARK_SEASON_NOTE.winter, /Timpanogos Cave/i);
  assert.match(PARK_SEASON_NOTE.winter, /8,000/);
  assert.match(PARK_SEASON_NOTE.summer, /100°F/);
  assert.match(PARK_SEASON_NOTE.summer, /Moab/);
  assert.match(PARK_SEASON_NOTE.summer, /Zion/);
  assert.match(PARK_SEASON_NOTE.summer, /Goblin Valley/);
  assert.match(PARK_SEASON_NOTE.summer, /flash-flood/);
});

test('clampParkTravelers uses SLEEPS and SLEEPS_TOGETHER and leaves Lindon out of together', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(parkSleeps('river'), SLEEPS.river);
  assert.equal(parkSleeps('ranch'), SLEEPS.ranch);
  assert.equal(parkSleeps('lindon'), SLEEPS.lindon);
  assert.equal(parkSleeps('together'), SLEEPS_TOGETHER);
  assert.notEqual(parkSleeps('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(parkSleeps('nope'), SLEEPS_TOGETHER);
  assert.match(parkSleepsLine('together'), /River House/);
  assert.match(parkSleepsLine('together'), /Ranch House/);
  assert.match(parkSleepsLine('together'), /leaves Lindon out/);
  assert.doesNotMatch(parkSleepsLine('together'), /Lindon House/);

  assert.equal(clampParkTravelers('river', undefined), 4);
  assert.equal(clampParkTravelers('river', null), 4);
  assert.equal(clampParkTravelers('river', Number.NaN), 4);
  assert.equal(clampParkTravelers('river', 0), 1);
  assert.equal(clampParkTravelers('river', -2), 1);
  assert.equal(clampParkTravelers('river', 5.8), 5);
  assert.equal(clampParkTravelers('river', '9'), 9);
  assert.equal(clampParkTravelers('river', 100), SLEEPS.river);
  assert.equal(clampParkTravelers('ranch', '21'), SLEEPS.ranch);
  assert.equal(clampParkTravelers('lindon', 80), SLEEPS.lindon);
  assert.equal(clampParkTravelers('together', 500), SLEEPS_TOGETHER);
  assert.equal(clampParkTravelers('lindon-house', 500), SLEEPS_TOGETHER);

  const sheet = formatParkExtensionSheet({ house: 'lindon', travelers: 500, month: 8 });
  assert.match(sheet, new RegExp(`Travelers: ${SLEEPS.lindon} of ${SLEEPS.lindon}`));
  assert.doesNotMatch(sheet, /\b500\b/);
  assert.match(formatParkExtensionSheet({ house: 'river', travelers: 0, month: 6 }), /Travelers: 1 of/);
});

test('trip formats keep Zion, Arches, Bryce, and Canyonlands off easy day trips', () => {
  const easy = UTAH_PARK_STOPS.filter((park) => park.format === 'easy_day_trip').map((park) => park.id).sort();
  assert.deepEqual(easy, ['antelope-island', 'timpanogos-cave']);
  assert.equal(parkById('timpanogos-cave')?.format, 'easy_day_trip');
  assert.equal(parkById('antelope-island')?.format, 'easy_day_trip');
  assert.equal(isEasyDayTrip(parkById('timpanogos-cave')!), true);
  assert.match(parkById('timpanogos-cave')!.detail, /steep paved trail/i);
  assert.match(parkById('timpanogos-cave')!.detail, /timed cave-tour reservation/i);
  assert.match(parkById('antelope-island')!.detail, /bison/i);
  assert.equal(parkById('goblin-valley')?.format, 'long_day_or_overnight');
  assert.equal(parkById('capitol-reef')?.format, 'long_day_or_overnight');
  assert.match(parkById('goblin-valley')!.detail, /flash-flood/i);
  assert.match(parkById('capitol-reef')!.detail, /Fruita/i);

  for (const id of MIGHTY) {
    const park = parkById(id);
    assert.ok(park, id);
    assert.equal(park?.format, 'multi_night_extension', id);
    assert.notEqual(park?.format, 'easy_day_trip', id);
    assert.equal(isEasyDayTrip(park!), false, id);
    assert.match(park!.caution, /not realistic same-day round trips from Utah County/i);
  }
  assert.equal(
    UTAH_PARK_STOPS.some((park) => /zion|arches|bryce|canyonlands/i.test(park.name) && park.format === 'easy_day_trip'),
    false,
  );
  assert.equal(parksForFormat('easy_day_trip').some((park) => park.format !== 'easy_day_trip'), false);
  assert.equal(parksForFormat('multi_night_extension').some((park) => park.format === 'easy_day_trip'), false);
  assert.match(PARK_RANGE_LINE, /not realistic same-day round trips from Utah County/i);
});

test('EV overnight charging is River and together only', () => {
  assert.equal(showsEvOvernightCharge('river'), true);
  assert.equal(showsEvOvernightCharge('together'), true);
  assert.equal(showsEvOvernightCharge('ranch'), false);
  assert.equal(showsEvOvernightCharge('lindon'), false);

  for (const house of ['river', 'together'] as const) {
    const plan = buildParkReadiness(house, 4);
    assert.equal(plan.evOvernight, true, house);
    assert.equal(plan.checks.some((check) => check.id === 'ev-overnight'), true, house);
    assert.match(plan.checks.map((check) => check.label).join('\n'), /three EV chargers/i, house);
    assert.match(parkHousePublicCopy(house), /three EV chargers/i, house);
    assert.match(parkHousePublicCopy(house), /heated game garage/i, house);
  }

  for (const house of ['ranch', 'lindon'] as const) {
    const plan = buildParkReadiness(house, 4);
    assert.equal(plan.evOvernight, false, house);
    assert.equal(plan.checks.some((check) => check.id === 'ev-overnight'), false, house);
    const text = [parkHousePublicCopy(house), plan.checks.map((check) => check.label).join('\n')].join('\n');
    assert.doesNotMatch(text, /\bEV chargers?\b/i, house);
    assert.doesNotMatch(text, /heated game garage/i, house);
  }

  const ranchState = createParkState({ house: 'ranch', checkIds: ['ev-overnight', 'water'], month: 6 });
  assert.equal(ranchState.checkIds.includes('ev-overnight'), false);
  assert.equal(ranchState.checkIds.includes('water'), true);
  const riverState = createParkState({ house: 'river', checkIds: ['ev-overnight'], month: 6 });
  assert.equal(riverState.checkIds.includes('ev-overnight'), true);
});

test('Lindon has no hot tub or sauna, and together is River plus Ranch only', () => {
  const lindon = parkHousePublicCopy('lindon');
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /kitchen coffee station/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /I-15/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|\bEV chargers?\b|game room/i);
  assert.deepEqual(parkAmenityLeaks('lindon', lindon), []);

  const ranch = parkHousePublicCopy('ranch');
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /I-15/);
  assert.match(ranch, /US-6/);
  assert.doesNotMatch(ranch, /\bsauna\b|\bEV chargers?\b|riverfront|riverbank|heated game garage/i);

  const river = parkHousePublicCopy('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /launchpad/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.doesNotMatch(river, /fenced yard|pool table|\barcade\b/i);

  const together = parkHousePublicCopy('together');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /leaves Lindon out/);
  assert.match(together, /Lindon foothills/);
  assert.doesNotMatch(together, /Lindon House/);
  assert.doesNotMatch(together, /covered porch|stone fireplace|fenced yard|pool table|\barcade\b|game room/i);
  assert.equal(parkSleeps('together'), SLEEPS.river + SLEEPS.ranch);
});

test('safety notice is on every sheet with NPS, timed entry, heat, and flash-flood', () => {
  assert.match(PARK_SAFETY_NOTICE, /NPS/);
  assert.match(PARK_SAFETY_NOTICE, /Utah State Parks/);
  assert.match(PARK_SAFETY_NOTICE, /Alpine Loop/);
  assert.match(PARK_SAFETY_NOTICE, /Bryce/);
  assert.match(PARK_SAFETY_NOTICE, /Timpanogos Cave/);
  assert.match(PARK_SAFETY_NOTICE, /recreation\.gov/);
  assert.match(PARK_SAFETY_NOTICE, /nps\.gov/);
  assert.match(PARK_SAFETY_NOTICE, /timed-entry/);
  assert.match(PARK_SAFETY_NOTICE, /desert heat/);
  assert.match(PARK_SAFETY_NOTICE, /flash-flood/);
  assert.match(PARK_SAFETY_NOTICE, /charging corridors/);
  for (const house of PARK_HOUSES) {
    const sheet = formatParkExtensionSheet({ house, month: 7 });
    assert.equal(sheet.includes(PARK_SAFETY_NOTICE), true, house);
    assert.match(sheet, /not realistic same-day round trips from Utah County/i, house);
    assert.match(sheet, /flash-flood/i, house);
    assert.match(sheet, /100°F/, house);
    assert.equal(sheet.includes(houseStay(house === 'together' ? 'river' : house).checkIn), true, house);
    assert.equal(sheet.includes(houseStay(house === 'together' ? 'ranch' : house).checkOut), true, house);
    assert.equal(sheet.includes(quietHoursSentence(house === 'together' ? 'river' : house)), true, house);
  }
});

test('public copy invents no price, phone, hour, rating, or booking push', () => {
  assert.match(LIB, /from '\.\/house-stay'/);
  assert.match(LIB, /houseStay\(/);
  assert.match(LIB, /SLEEPS_TOGETHER/);
  assert.match(LIB, /quietHoursSentence\(/);
  assert.match(LIB, /from '\.\/market\/types'/);
  assert.doesNotMatch(LIB, /4:00\s*PM/);
  assert.doesNotMatch(UI, /4:00\s*PM/);
  assert.doesNotMatch(LIB, /11:00\s*AM/);
  assert.doesNotMatch(UI, /11:00\s*AM/);
  assert.doesNotMatch(`${LIB}\n${UI}`, /\bbook now\b/i);
  assert.doesNotMatch(`${LIB}\n${UI}`, /\$\d/);

  for (const house of PARK_HOUSES) {
    const text = parkHousePublicCopy(house);
    assert.deepEqual(parkCopyViolations(text), [], house);
    assert.deepEqual(parkAmenityLeaks(house, text), [], house);
    const stripped = stripPublishedStayClocks(text);
    assert.doesNotMatch(stripped, /\b\d{1,2}:\d{2}\b/, house);
    assert.doesNotMatch(stripped, /\b(?:a\.?m\.?|p\.?m\.?)\b/i, house);
    assert.doesNotMatch(stripped, /\$\s?\d/, house);
    assert.doesNotMatch(stripped, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/, house);
    assert.doesNotMatch(stripped, /\b\d+\s*(?:minutes?|hours?)\b/i, house);
    assert.doesNotMatch(stripped, /\bstar\s+ratings?\b|\b\d(?:\.\d)?\s*stars?\b/i, house);
    assert.doesNotMatch(stripped, /\bbook now\b|\bpay now\b|\binstantly book\b/i, house);
  }
});

test('scrubParkNote strips fees, phones, secrets, booking language, and wrong-house amenities', () => {
  const dirty = scrubParkNote('Book now. Entrance is $40. Call 801-555-0199. Door code is 4491. Rated 5 stars.', 'river');
  assert.doesNotMatch(dirty, /\$|801|book now|door code|stars/i);

  const secret = scrubParkNote('The Wi-Fi password is canyon and the door code is 1234. Pack water.', 'river');
  assert.doesNotMatch(secret, /wi-?fi|password|door code/i);
  assert.match(secret, /Pack water/);

  const river = scrubParkNote('Top off the three EV chargers, then the hot tub and barrel sauna. No pool table in the arcade by the fenced yard.', 'river');
  assert.match(river, /EV chargers/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.doesNotMatch(river, /pool table|\barcade\b|fenced yard/i);

  const ranch = scrubParkNote('Warm up in the barrel sauna. The EV charger is on the riverfront beside the riverbank.', 'ranch');
  assert.doesNotMatch(ranch, /sauna|\bEV chargers?\b|riverfront|riverbank/i);

  const lindon = scrubParkNote('The hot tub, barrel sauna, EV charger, and game room are not here. Pack the porch.', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|sauna|\bEV chargers?\b|game room/i);
  assert.match(lindon, /porch/);

  const together = scrubParkNote('Stop at the Lindon House, then use the River House EV chargers.', 'together');
  assert.doesNotMatch(together, /Lindon House/);
  assert.match(together, /EV chargers/);

  assert.equal(scrubParkNote(42, 'river'), '');
  assert.equal(scrubParkNote('   ', 'ranch'), '');
  const spaced = scrubParkNote('Pack the cooler ', 'lindon');
  assert.equal(spaced, 'Pack the cooler ');
});

test('localStorage is per house and corrupt JSON recovers', () => {
  const store = memory();
  saveParkState(
    store,
    createParkState({
      house: 'river',
      month: 1,
      season: 'summer',
      travelers: 8,
      timing: 'pre_stay',
      parkIds: ['timpanogos-cave'],
      note: 'River packs',
    }),
  );
  saveParkState(
    store,
    createParkState({
      house: 'ranch',
      month: 7,
      season: 'winter',
      travelers: 3,
      timing: 'post_stay',
      parkIds: ['capitol-reef'],
      note: 'Ranch packs',
    }),
  );
  assert.equal(PARK_STORAGE_PREFIX, 'uml-utah-park-extensions-v1');
  assert.equal(parkStorageKey('river'), 'uml-utah-park-extensions-v1:river');
  assert.equal(parkStorageKey('ranch'), 'uml-utah-park-extensions-v1:ranch');
  assert.equal(parkStorageKey('lindon'), 'uml-utah-park-extensions-v1:lindon');
  assert.equal(parkStorageKey('together'), 'uml-utah-park-extensions-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-park-extensions-v1:lindon'), false);

  const river = loadParkState(store, 'river', 1);
  assert.equal(river.season, 'summer');
  assert.equal(river.travelers, 8);
  assert.equal(river.timing, 'pre_stay');
  assert.deepEqual(river.parkIds, ['timpanogos-cave']);
  assert.equal(river.note, 'River packs');
  const ranch = loadParkState(store, 'ranch', 8);
  assert.equal(ranch.season, 'winter');
  assert.equal(ranch.note, 'Ranch packs');
  assert.notEqual(river.note, ranch.note);

  store.data.set('uml-utah-park-extensions-v1:lindon', '{');
  const broken = loadParkState(store, 'lindon', 8);
  assert.equal(broken.house, 'lindon');
  assert.equal(broken.season, 'summer');
  assert.equal(broken.note, '');
  assert.deepEqual(broken.parkIds, []);

  store.data.set('uml-utah-park-extensions-v1:lindon', '[]');
  assert.equal(loadParkState(store, 'lindon', 4).season, 'spring');
  store.data.set('uml-utah-park-extensions-v1:lindon', 'null');
  assert.equal(loadParkState(store, 'lindon', 11).season, 'winter');
  store.data.set('uml-utah-park-extensions-v1:lindon', JSON.stringify({ v: 2, house: 'lindon', season: 'summer' }));
  assert.equal(loadParkState(store, 'lindon', 10).season, 'autumn');
  store.data.set(
    'uml-utah-park-extensions-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter', note: 'Wrong house' }),
  );
  const wrongHouse = loadParkState(store, 'lindon', 6);
  assert.equal(wrongHouse.house, 'lindon');
  assert.equal(wrongHouse.season, 'summer');
  assert.equal(wrongHouse.note, '');

  const fresh = resetParkState(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-park-extensions-v1:river'), false);
  assert.equal(store.data.has('uml-utah-park-extensions-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter');
  assert.equal(loadParkState(store, 'ranch').note, 'Ranch packs');

  const blocked: ParkStorage = {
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
  assert.equal(loadParkState(blocked, 'river', 6).season, 'summer');
  saveParkState(blocked, createParkState({ house: 'river', month: 6 }));
  assert.equal(resetParkState(blocked, 'together', 2).season, 'winter');
});

test('readiness counts vehicles and water from the clamped party', () => {
  const river = buildParkReadiness('river', 999);
  assert.equal(river.travelers, SLEEPS.river);
  assert.equal(river.maxTravelers, SLEEPS.river);
  assert.equal(river.waterBottles, SLEEPS.river * BOTTLES_PER_TRAVELER);
  assert.equal(river.vehicles, Math.ceil(SLEEPS.river / SEATS_PER_VEHICLE));

  const together = buildParkReadiness('together', 1);
  assert.equal(together.travelers, 1);
  assert.equal(together.maxTravelers, SLEEPS_TOGETHER);
  assert.equal(together.vehicles, 1);
  assert.equal(together.waterBottles, BOTTLES_PER_TRAVELER);
  assert.equal(together.checks.some((check) => check.id === 'ev-overnight'), true);
  assert.equal(together.checks.some((check) => check.id === 'flood'), true);
  assert.equal(together.checks.some((check) => check.id === 'fuel'), true);

  const five = buildParkReadiness('ranch', 5);
  assert.equal(five.vehicles, 2);
  assert.equal(five.waterBottles, 10);
  assert.equal(five.evOvernight, false);
});

test('map links are Google searches and every stop stays on the sheet', () => {
  for (const park of UTAH_PARK_STOPS) {
    const parsed = new URL(park.url);
    assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
    assert.equal(parsed.searchParams.get('api'), '1');
    assert.equal(parsed.searchParams.get('query'), park.query);
    assert.equal(/\d/.test(park.query), false, park.id);
  }
  const sheet = formatParkExtensionSheet({
    house: 'together',
    month: 7,
    timing: 'pre_stay',
    format: 'multi_night_extension',
    parkIds: ['zion', 'arches', 'bryce', 'canyonlands'],
    note: 'South after checkout',
  });
  assert.match(sheet, /Pre-stay/);
  assert.match(sheet, /South after checkout/);
  assert.match(sheet, /Zion National Park/);
  assert.match(sheet, /Arches National Park/);
  assert.match(sheet, /Bryce Canyon National Park/);
  assert.match(sheet, /Canyonlands National Park/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.equal(sheet.includes(PARK_SAFETY_NOTICE), true);
  assert.match(formatParkExtensionSheet({ house: 'river', month: 1 }), /No stops selected yet/);
});

test('SSR renders all four house scopes with the safety notice and honest staging', () => {
  const months: Record<ParksHouseScope, number> = { river: 1, ranch: 4, lindon: 7, together: 10 };
  const seasons: Record<ParksHouseScope, string> = { river: 'winter', ranch: 'spring', lindon: 'summer', together: 'autumn' };
  for (const house of PARK_HOUSES) {
    const html = renderHouse(house, months[house]);
    assert.match(html, /data-bot="utah-park-extensions-guide"/, house);
    assert.match(html, new RegExp(`data-house="${house}"`), house);
    assert.match(html, new RegExp(`data-season="${seasons[house]}"`), house);
    assert.match(html, new RegExp(`data-storage-key="${PARK_STORAGE_PREFIX}:${house}"`), house);
    assert.match(html, new RegExp(`data-max="${parkSleeps(house)}"`), house);
    assert.equal(html.includes(PARK_SAFETY_NOTICE), true, house);
    assert.match(html, /recreation\.gov/, house);
    assert.match(html, /nps\.gov/, house);
    assert.match(html, /flash-flood/, house);
    assert.match(html, /not realistic same-day round trips from Utah County/i, house);
    assert.deepEqual(parkCopyViolations(html), [], house);
  }

  const river = renderHouse('river', 1);
  assert.match(river, /data-ev="yes"/);
  assert.match(river, /data-bot="utah-park-ev-check"/);
  assert.match(river, /three EV chargers/i);
  assert.match(river, /heated game garage/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /Timpanogos Cave is closed|closed for the season/i);
  assert.doesNotMatch(river, /fenced yard|pool table|\barcade\b/i);
  assert.equal(river.includes(houseStay('river').checkIn), true);
  assert.equal(river.includes(quietHoursSentence('river')), true);

  const ranch = renderHouse('ranch', 6);
  assert.match(ranch, /data-ev="no"/);
  assert.doesNotMatch(ranch, /data-bot="utah-park-ev-check"/);
  assert.doesNotMatch(ranch, /\bEV chargers?\b/i);
  assert.doesNotMatch(ranch, /\bsauna\b/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /brick fireplace/i);

  const lindon = renderHouse('lindon', 8);
  assert.match(lindon, /data-ev="no"/);
  assert.match(lindon, new RegExp(`data-max="${SLEEPS.lindon}"`));
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|\bEV chargers?\b|game room/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /100°F/);

  const together = renderHouse('together', 9);
  assert.match(together, /data-ev="yes"/);
  assert.match(together, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(together, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(together, /leaves Lindon out/);
  assert.doesNotMatch(together, /Lindon House/);
  assert.match(together, /data-bot="utah-park-ev-check"/);
  assert.match(UI, /data-bot="utah-park-extensions-guide"/);
});
