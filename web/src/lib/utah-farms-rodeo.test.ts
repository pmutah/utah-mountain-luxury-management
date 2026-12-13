import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahFarmsRodeoGuide } from '../components/UtahFarmsRodeoGuide.tsx';
import {
  FARMS_ACCESS_OPTIONS,
  FARMS_ANIMAL_NOTICE,
  FARMS_DEFAULT_GUESTS,
  FARMS_HOUSES,
  FARMS_NOTICE_TITLE,
  FARMS_SEASON_FALLBACK,
  FARMS_SEASON_PROFILE,
  FARMS_STORAGE_LIMIT,
  FARMS_STORAGE_PREFIX,
  FARMS_STYLES,
  UTAH_FARMS_RODEO_STOPS,
  clampFarmsGuests,
  createFarmsPlan,
  farmsMapSearchUrl,
  farmsPackFor,
  farmsPublicCopy,
  farmsReturnText,
  farmsSleepCap,
  farmsStopsFor,
  farmsStorageKey,
  formatFarmsDaySheet,
  loadFarmsPlan,
  monthToFarmsSeason,
  publishedFarmsClocks,
  resetFarmsPlan,
  saveFarmsPlan,
  scrubFarmsNote,
  stopById,
  stopSeasonNote,
  type FarmsRodeoHouseScope,
  type FarmsSeason,
  type FarmsStorage,
} from './utah-farms-rodeo.ts';

const libSource = readFileSync(new URL('./utah-farms-rodeo.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahFarmsRodeoGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801\s*[-.]\d{3})/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b)/i;
const RATING = /\b(?:rated|star rating|five stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const HOURS = /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
const STREET = /\b(?:street|avenue|road|drive|lane|circle|boulevard|court)\b/i;
const SHOWTIME = /\b(?:show|rodeo|feeding|tour|tasting)\s+(?:is|starts?|begins)\s+at\b/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;

const AMENITY_BAN: Record<FarmsRodeoHouseScope, RegExp> = {
  river: /fenced yard|pool table|\barcade\b|\bgame room\b|detached casita|\bpergola\b|brick fireplace|covered porch|stone fireplace|coffee station|ranch house|lindon house/i,
  ranch: /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace|coffee station|lindon house|\briver house\b/i,
  lindon: /hot tub|\bsauna\b|swimwear|game room|pool table|\barcade\b|heated game garage|\bpergola\b|brick fireplace|detached casita/i,
  together: /covered porch|stone fireplace|coffee station/i,
};

function memory(): FarmsStorage & { data: Map<string, string> } {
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

function renderHouse(house: FarmsRodeoHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahFarmsRodeoGuide, month === undefined ? { house } : { house, month }));
}

function assertOnlyPublishedClocks(text: string): void {
  const allowed = new Set<string>();
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(house);
    allowed.add(stay.checkIn.toUpperCase().replace(/\s+/g, ' '));
    allowed.add(stay.checkOut.toUpperCase().replace(/\s+/g, ' '));
  }
  const found = text.match(/\d{1,2}:\d{2}\s*[AP]M/gi) ?? [];
  for (const time of found) {
    const norm = time.toUpperCase().replace(/\s+/g, ' ');
    assert.equal(allowed.has(norm), true, time);
  }
}

function assertNoInventedCommerce(text: string): void {
  assert.doesNotMatch(text, PRICE);
  assert.doesNotMatch(text, PHONE);
  assert.doesNotMatch(text, BOOKING);
  assert.doesNotMatch(text, RATING);
  assert.doesNotMatch(text, HOURS);
  assert.doesNotMatch(text, SHOWTIME);
  assert.doesNotMatch(text, SECRET);
  assert.equal(text.includes('@'), false);
  assert.equal(text.includes('801-'), false);
  assertOnlyPublishedClocks(text);
}

function mustStop(id: string) {
  const item = stopById(id);
  assert.ok(item, id);
  return item;
}

test('monthToFarmsSeason maps four windows and keeps winter rodeos and seasonal farms closed', () => {
  const expected: Record<number, FarmsSeason> = {
    1: 'winter_indoor_aquarium_and_dairy',
    2: 'winter_indoor_aquarium_and_dairy',
    3: 'spring_baby_animals_and_farms',
    4: 'spring_baby_animals_and_farms',
    5: 'spring_baby_animals_and_farms',
    6: 'summer_rodeos_and_early_farmyards',
    7: 'summer_rodeos_and_early_farmyards',
    8: 'summer_rodeos_and_early_farmyards',
    9: 'autumn_country_farms_and_fairgrounds',
    10: 'autumn_country_farms_and_fairgrounds',
    11: 'autumn_country_farms_and_fairgrounds',
    12: 'winter_indoor_aquarium_and_dairy',
  };
  for (const month of Object.keys(expected).map(Number)) {
    assert.equal(monthToFarmsSeason(month), expected[month]);
  }
  assert.equal(monthToFarmsSeason(), monthToFarmsSeason(new Date().getMonth() + 1));
  assert.equal(monthToFarmsSeason(undefined), monthToFarmsSeason(new Date().getMonth() + 1));
  for (const month of [0, 13, 1.5, Number.NaN, -4]) {
    assert.equal(monthToFarmsSeason(month), FARMS_SEASON_FALLBACK);
  }
  assert.equal(FARMS_SEASON_FALLBACK, 'summer_rodeos_and_early_farmyards');
  assert.equal(FARMS_SEASON_PROFILE.summer_rodeos_and_early_farmyards.span, 'June through August');
  assert.equal(FARMS_SEASON_PROFILE.winter_indoor_aquarium_and_dairy.span, 'December through February');
  assert.equal(FARMS_SEASON_PROFILE.spring_baby_animals_and_farms.span, 'March through May');
  assert.equal(FARMS_SEASON_PROFILE.autumn_country_farms_and_fairgrounds.span, 'September through November');

  const winterProfile = FARMS_SEASON_PROFILE.winter_indoor_aquarium_and_dairy.summary;
  assert.match(winterProfile, /typically closed for the winter/);
  assert.match(winterProfile, /Loveland Living Planet Aquarium/);
  assert.match(winterProfile, /year-round indoor animal backup/);
  assert.match(winterProfile, /Midway working dairy/);
  assert.match(winterProfile, /Sunday hours/);
  assert.doesNotMatch(winterProfile, HOURS);
  assert.doesNotMatch(winterProfile, SHOWTIME);

  const heeHawWinter = stopSeasonNote(mustStop('hee-haw'), 'winter_indoor_aquarium_and_dairy');
  assert.match(heeHawWinter, /outside the usual open months/);
  assert.match(heeHawWinter, /Sunday closures/);
  assert.doesNotMatch(heeHawWinter, /Warm-month|open daily|open at/i);
  const farmWinter = stopSeasonNote(mustStop('farm-country'), 'winter_indoor_aquarium_and_dairy');
  assert.match(farmWinter, /outside the usual open months/);
  const rodeoWinter = stopSeasonNote(mustStop('spanish-fork-rodeo'), 'winter_indoor_aquarium_and_dairy');
  assert.match(rodeoWinter, /not a winter outing/);
  assert.match(rodeoWinter, /outside the rodeo season/);
  assert.match(stopSeasonNote(mustStop('wasatch-rodeo'), 'winter_indoor_aquarium_and_dairy'), /not a winter outing/);
  assert.match(stopSeasonNote(mustStop('loveland'), 'winter_indoor_aquarium_and_dairy'), /Year-round indoor animal backup/);
  assert.match(stopSeasonNote(mustStop('kohler-dairy'), 'winter_indoor_aquarium_and_dairy'), /Cold-month working dairy/);
  assert.doesNotMatch(rodeoWinter, HOURS);

  const summerRodeo = stopSeasonNote(mustStop('spanish-fork-rodeo'), 'summer_rodeos_and_early_farmyards');
  assert.match(summerRodeo, /Seasonal summer rodeo and fair window/);
  assert.match(summerRodeo, /Confirm live rodeo dates/);
  assert.doesNotMatch(summerRodeo, /not a winter outing|typically closed for the winter/);
  assert.doesNotMatch(FARMS_SEASON_PROFILE.summer_rodeos_and_early_farmyards.summary, /typically closed for the winter/);
  assert.match(FARMS_SEASON_PROFILE.summer_rodeos_and_early_farmyards.summary, /Confirm live rodeo dates/);
  assert.match(FARMS_SEASON_PROFILE.summer_rodeos_and_early_farmyards.summary, /midsummer heat/);

  const winterSheet = formatFarmsDaySheet({
    house: 'river',
    month: 1,
    stopIds: ['hee-haw', 'spanish-fork-rodeo', 'loveland', 'kohler-dairy'],
  });
  assert.match(winterSheet, /Season: Winter indoor aquarium and dairy/);
  assert.match(winterSheet, /December through February/);
  assert.match(winterSheet, /typically closed for the winter/);
  assert.match(winterSheet, /outside the usual open months/);
  assert.match(winterSheet, /not a winter outing/);
  assert.match(winterSheet, /Loveland Living Planet Aquarium/);
  assert.match(winterSheet, /Year-round indoor animal backup/);
  assert.match(winterSheet, /Cold-month working dairy/);
  assert.match(winterSheet, /Midway working dairy/);
  assert.doesNotMatch(winterSheet, /Seasonal summer rodeo and fair window/);
  assert.doesNotMatch(winterSheet, HOURS);
  assert.doesNotMatch(winterSheet, SHOWTIME);

  const summerSheet = formatFarmsDaySheet({
    house: 'lindon',
    month: 7,
    stopIds: ['spanish-fork-rodeo', 'farm-country'],
  });
  assert.match(summerSheet, /Season: Summer rodeos and early farmyards/);
  assert.match(summerSheet, /June through August/);
  assert.match(summerSheet, /Seasonal summer rodeo and fair window/);
  assert.match(summerSheet, /Confirm live rodeo dates/);
  assert.doesNotMatch(summerSheet, /typically closed for the winter/);
  assert.doesNotMatch(summerSheet, /not a winter outing/);
  assert.doesNotMatch(summerSheet, /outside the usual open months/);
});

test('guest counts clamp to SLEEPS and SLEEPS_TOGETHER and stay clocks come from the listing', () => {
  assert.equal(farmsSleepCap('river'), SLEEPS.river);
  assert.equal(farmsSleepCap('river'), houseStay('river').sleeps);
  assert.equal(farmsSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(farmsSleepCap('ranch'), houseStay('ranch').sleeps);
  assert.equal(farmsSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(farmsSleepCap('lindon'), houseStay('lindon').sleeps);
  assert.equal(farmsSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(farmsSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  assert.equal(clampFarmsGuests('river', SLEEPS.river + 80), SLEEPS.river);
  assert.equal(clampFarmsGuests('ranch', 0), 1);
  assert.equal(clampFarmsGuests('ranch', -5), 1);
  assert.equal(clampFarmsGuests('lindon', 1.6), 2);
  assert.equal(clampFarmsGuests('lindon', '9'), 9);
  assert.equal(clampFarmsGuests('together', 'nope'), FARMS_DEFAULT_GUESTS);
  assert.equal(clampFarmsGuests('together', null), FARMS_DEFAULT_GUESTS);
  assert.equal(clampFarmsGuests('together', 1000), SLEEPS_TOGETHER);
  assert.equal(createFarmsPlan({ house: 'river', guests: 500 }).guests, SLEEPS.river);
  assert.equal(createFarmsPlan({ house: 'lindon', guests: 0 }).guests, 1);
  assert.equal(createFarmsPlan({ house: 'nope' }).house, 'together');

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const clocks = publishedFarmsClocks(house);
    assert.equal(clocks.checkIn, houseStay(house).checkIn);
    assert.equal(clocks.checkOut, houseStay(house).checkOut);
    const quiet = quietHoursSentence(house);
    assert.ok(quiet.length > 0);
    assert.equal(clocks.quietHours, quiet);
    assert.equal(farmsReturnText(house).includes(quiet), true);
  }
  assert.equal(publishedFarmsClocks('together').checkIn, houseStay('river').checkIn);
  assert.equal(publishedFarmsClocks('together').checkOut, houseStay('ranch').checkOut);
  assert.equal(publishedFarmsClocks('together').quietHours, quietHoursSentence('river'));

  assert.match(libSource, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(libSource, /quietHoursSentence/);
  assert.match(libSource, /from '\.\/house-rules'/);
  assert.match(libSource, /return SLEEPS\[house\]/);
  assert.match(libSource, /return SLEEPS_TOGETHER/);
  assert.doesNotMatch(libSource, /sleeps?\s*[:=]\s*\d+/i);
  assert.doesNotMatch(libSource, /SLEEPS_TOGETHER\s*=\s*\d+/);
});

test('river staging names the heated game garage, hot tub, and barrel sauna and leaves the yard and arcade out', () => {
  const text = farmsReturnText('river');
  assert.match(text, /just down-canyon/i);
  assert.match(text, /Provo Canyon/);
  assert.match(text, /Midway/);
  assert.match(text, /working valley dairy/);
  assert.match(text, /Utah Valley/);
  assert.match(text, /heated game garage/);
  assert.match(text, /hot tub/);
  assert.match(text, /barrel sauna/);
  assert.match(text, /quiet hours/i);
  assert.doesNotMatch(text, /fenced yard|pool table|\barcade\b|\bgame room\b/i);
  assert.doesNotMatch(text, AMENITY_BAN.river);

  const pack = farmsPackFor('river').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(pack, /Swimwear for the hot tub/);
  assert.match(pack, /barrel sauna/);
  assert.match(pack, /heated game garage/);
  assert.doesNotMatch(pack, /fenced yard|pool table|\barcade\b|\bpergola\b/i);
  assert.deepEqual(
    farmsPackFor('river').map((item) => item.id),
    ['shoes', 'hands', 'layers', 'water', 'stroller', 'dust', 'swimwear', 'sauna-towel'],
  );

  const sheet = formatFarmsDaySheet({
    house: 'river',
    month: 7,
    note: 'Unload in the heated game garage. The fenced yard is elsewhere. Use the pool table. Try the arcade.',
  });
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /barrel sauna/);
  assert.match(sheet, /hot tub/);
  assert.match(sheet, /Unload in the heated game garage/);
  assert.doesNotMatch(sheet, /fenced yard|pool table|\barcade\b|\bgame room\b/i);
  assert.equal(sheet.includes(quietHoursSentence('river')), true);
});

test('ranch staging names the pergola hot tub, game room, yard, and casita and leaves the sauna out', () => {
  const text = farmsReturnText('ranch');
  assert.match(text, /Lindon foothills/);
  assert.match(text, /Pleasant Grove/);
  assert.match(text, /Lehi/);
  assert.match(text, /fenced yard/);
  assert.match(text, /game room/);
  assert.match(text, /pool table/);
  assert.match(text, /arcade/);
  assert.match(text, /pergola hot tub/);
  assert.match(text, /brick fireplace/);
  assert.match(text, /detached casita/);
  assert.doesNotMatch(text, /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage/i);

  const pack = farmsPackFor('ranch').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(pack, /Swimwear for the hot tub/);
  assert.match(pack, /pergola hot tub/);
  assert.match(pack, /game room/);
  assert.doesNotMatch(pack, /sauna/i);
  assert.deepEqual(
    farmsPackFor('ranch').map((item) => item.id),
    ['shoes', 'hands', 'layers', 'water', 'stroller', 'dust', 'swimwear'],
  );

  const sheet = formatFarmsDaySheet({
    house: 'ranch',
    month: 4,
    note: 'Warm up in the barrel sauna. Sit beside the brick fireplace.',
  });
  assert.match(sheet, /Season: Spring baby animals and farms/);
  assert.match(sheet, /pergola hot tub/);
  assert.match(sheet, /game room/);
  assert.match(sheet, /pool table/);
  assert.match(sheet, /arcade/);
  assert.match(sheet, /brick fireplace/);
  assert.match(sheet, /fenced yard/);
  assert.match(sheet, /detached casita/);
  assert.match(sheet, /Sit beside the brick fireplace/);
  assert.doesNotMatch(sheet, /barrel sauna|\bsauna\b/i);
  assert.doesNotMatch(sheet, AMENITY_BAN.ranch);
});

test('lindon staging names the covered porch and stone fireplace and leaves hot tub, sauna, game room, and swimwear out', () => {
  const text = farmsReturnText('lindon');
  assert.match(text, /right around the corner/i);
  assert.match(text, /Pleasant Grove/);
  assert.match(text, /Lehi/);
  assert.match(text, /covered porch/);
  assert.match(text, /fenced yard/);
  assert.match(text, /kitchen and coffee station/);
  assert.match(text, /stone fireplace/);
  assert.doesNotMatch(text, /hot tub|\bsauna\b|swimwear|game room/i);

  const pack = farmsPackFor('lindon');
  assert.deepEqual(
    pack.map((item) => item.id),
    ['shoes', 'hands', 'layers', 'water', 'stroller', 'dust'],
  );
  const packText = pack.map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(packText, /covered porch/);
  assert.match(packText, /Handwashing/);
  assert.doesNotMatch(packText, /hot tub|\bsauna\b|swimwear/i);

  const sheet = formatFarmsDaySheet({
    house: 'lindon',
    month: 7,
    packIds: ['swimwear', 'sauna-towel', 'shoes'],
    note: 'Pack swimwear for the hot tub. Wind down on the covered porch.',
  });
  assert.match(sheet, /covered porch/);
  assert.match(sheet, /stone fireplace/);
  assert.match(sheet, /coffee station/);
  assert.match(sheet, /fenced yard/);
  assert.match(sheet, /Packed: Closed-toe shoes/);
  assert.match(sheet, /Wind down on the covered porch/);
  assert.doesNotMatch(sheet, /swimwear|hot tub|\bsauna\b|game room/i);
  assert.doesNotMatch(sheet, AMENITY_BAN.lindon);
});

test('together pairs the River House and the Ranch House and leaves the Lindon House out', () => {
  const text = farmsReturnText('together');
  assert.match(text, /pairs the River House and the Ranch House only/);
  assert.match(text, /leaves the Lindon House out/);
  assert.match(text, /heated game garage/);
  assert.match(text, /barrel sauna/);
  assert.match(text, /hot tub/);
  assert.match(text, /pergola hot tub/);
  assert.match(text, /game room/);
  assert.match(text, /pool table/);
  assert.match(text, /arcade/);
  assert.match(text, /brick fireplace/);
  assert.match(text, /fenced yard/);
  assert.match(text, /detached casita/);
  assert.match(text, /Midway/);
  assert.match(text, /Pleasant Grove/);
  assert.doesNotMatch(text, /covered porch|stone fireplace|coffee station/i);
  assert.equal(farmsSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(farmsSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  const sheet = formatFarmsDaySheet({ house: 'together', month: 10, guests: 4 });
  assert.match(sheet, /Season: Autumn country farms and fairgrounds/);
  assert.match(sheet, /leaves the Lindon House out/);
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /Towel for the barrel sauna/);
  assert.match(sheet, /Swimwear for the hot tub/);
  assert.match(sheet, /game room/);
  assert.match(sheet, /pool table/);
  assert.match(sheet, /arcade/);
  assert.match(sheet, new RegExp(`^Guests: ${FARMS_DEFAULT_GUESTS}$`, 'm'));
  assert.match(sheet, new RegExp(`^Published stay: ${SLEEPS_TOGETHER}$`, 'm'));
  assert.doesNotMatch(sheet, AMENITY_BAN.together);
  assert.equal(sheet.includes(quietHoursSentence('ranch')), true);
  assert.equal(createFarmsPlan({ house: 'together' }).house, 'together');
});

test('animal safety, handwashing, and seasonal-hours notice is always on the sheet and every house', () => {
  assert.match(FARMS_ANIMAL_NOTICE, /Supervise children closely/);
  assert.match(FARMS_ANIMAL_NOTICE, /livestock fences/);
  assert.match(FARMS_ANIMAL_NOTICE, /horses/);
  assert.match(FARMS_ANIMAL_NOTICE, /rodeo chutes/);
  assert.match(FARMS_ANIMAL_NOTICE, /Wash or sanitize hands thoroughly after petting animals and before snacks/);
  assert.match(FARMS_ANIMAL_NOTICE, /closed-toe shoes/);
  assert.match(FARMS_ANIMAL_NOTICE, /dusty farmyards/);
  assert.match(FARMS_ANIMAL_NOTICE, /outdoor bleachers/);
  assert.match(FARMS_ANIMAL_NOTICE, /seasonal open dates/);
  assert.match(FARMS_ANIMAL_NOTICE, /Sunday closures/);
  assert.match(FARMS_ANIMAL_NOTICE, /live rodeo and fair calendars/);
  assert.match(FARMS_ANIMAL_NOTICE, /before driving/);
  assert.equal(FARMS_NOTICE_TITLE, 'Animal Safety, Handwashing & Seasonal Schedules');
  assert.doesNotMatch(FARMS_ANIMAL_NOTICE, HOURS);
  assert.doesNotMatch(FARMS_ANIMAL_NOTICE, PRICE);

  for (const house of FARMS_HOUSES) {
    const sheet = formatFarmsDaySheet({ house, month: 6 });
    const first = sheet.indexOf(FARMS_NOTICE_TITLE);
    const last = sheet.lastIndexOf(FARMS_NOTICE_TITLE);
    assert.ok(first >= 0);
    assert.ok(last > first);
    assert.equal(sheet.includes(FARMS_ANIMAL_NOTICE), true);
    assert.match(sheet, /Sunday closures/);
    assert.match(sheet, /seasonal open dates/);
    assert.match(sheet, /Wash or sanitize hands/);
    const html = renderHouse(house, 6);
    assert.match(html, /data-bot="utah-farms-rodeo-notice"/);
    assert.match(html, /Animal Safety, Handwashing &amp; Seasonal Schedules/);
    assert.match(html, /livestock fences/);
    assert.match(html, /rodeo chutes/);
    assert.match(html, /Wash or sanitize hands thoroughly after petting animals and before snacks/);
    assert.match(html, /Sunday closures/);
    assert.match(html, /seasonal open dates/);
    assert.match(html, /live rodeo and fair calendars/);
    assert.match(html, /before driving/);
  }
});

test('Google Maps search links stay free of addresses, phones, prices, and other websites', () => {
  assert.equal(UTAH_FARMS_RODEO_STOPS.length, 7);
  assert.equal(new Set(UTAH_FARMS_RODEO_STOPS.map((item) => item.id)).size, 7);
  assert.deepEqual(
    UTAH_FARMS_RODEO_STOPS.map((item) => item.name),
    [
      'Farm Country at Thanksgiving Point',
      'Hee Haw Farms',
      'Heber Valley Artisan Cheese & Kohler Dairy',
      'Spanish Fork Fairgrounds & Fiesta Days Rodeo Arena',
      'Wasatch County Event Complex & Rodeo Grounds',
      'Loveland Living Planet Aquarium',
      "Utah's Hogle Zoo",
    ],
  );
  assert.deepEqual(
    farmsStopsFor('petting_farm', 'all').map((item) => item.id),
    ['farm-country', 'hee-haw'],
  );
  assert.deepEqual(farmsStopsFor('working_dairy', 'all').map((item) => item.id), ['kohler-dairy']);
  assert.deepEqual(
    farmsStopsFor('rodeo_fairgrounds', 'all').map((item) => item.id),
    ['spanish-fork-rodeo', 'wasatch-rodeo'],
  );
  assert.deepEqual(farmsStopsFor('indoor_aquarium_zoo', 'all').map((item) => item.id), ['loveland', 'hogle']);
  assert.deepEqual(
    farmsStopsFor('all', 'stroller_toddler').map((item) => item.id),
    ['farm-country', 'hee-haw', 'kohler-dairy', 'loveland', 'hogle'],
  );
  assert.deepEqual(farmsStopsFor('all', 'indoor_backup').map((item) => item.id), ['loveland']);
  assert.deepEqual(farmsStopsFor('indoor_aquarium_zoo', 'indoor_backup').map((item) => item.id), ['loveland']);
  assert.deepEqual(farmsStopsFor('rodeo_fairgrounds', 'stroller_toddler').map((item) => item.id), []);
  assert.deepEqual(farmsStopsFor('petting_farm', 'indoor_backup').map((item) => item.id), []);
  assert.equal(farmsStopsFor('nope', 'nope').length, UTAH_FARMS_RODEO_STOPS.length);
  assert.equal(farmsStopsFor('all', 'stroller_toddler').every((item) => item.strollerFriendly), true);
  assert.equal(farmsStopsFor('all', 'indoor_backup').every((item) => item.indoorBackup), true);
  assert.equal(UTAH_FARMS_RODEO_STOPS.filter((item) => item.indoorBackup).length, 1);
  for (const style of FARMS_STYLES) {
    assert.ok(UTAH_FARMS_RODEO_STOPS.some((item) => item.style === style));
  }
  assert.deepEqual(FARMS_ACCESS_OPTIONS, ['all', 'stroller_toddler', 'indoor_backup']);
  const urls = libSource.match(/https?:\/\/[^\s`'"]+/g) ?? [];
  assert.ok(urls.length >= 1);
  for (const url of urls) {
    assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
  }
  for (const item of UTAH_FARMS_RODEO_STOPS) {
    const url = new URL(item.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), item.query);
    assert.equal(/\d/.test(item.query), false);
    assert.doesNotMatch(item.query, STREET);
    assert.doesNotMatch(item.query, PHONE);
    assert.doesNotMatch(item.query, PRICE);
    assert.doesNotMatch(item.summary, PRICE);
    assert.doesNotMatch(item.summary, PHONE);
    assert.doesNotMatch(item.summary, BOOKING);
    assert.doesNotMatch(item.summary, RATING);
    assert.doesNotMatch(item.summary, HOURS);
    assert.doesNotMatch(item.summary, SHOWTIME);
    assert.equal(item.summary.includes('@'), false);
    assert.equal(item.mapUrl.includes('%24'), false);
    for (const season of ['winter_indoor_aquarium_and_dairy', 'summer_rodeos_and_early_farmyards'] as const) {
      const note = stopSeasonNote(item, season);
      assert.doesNotMatch(note, HOURS);
      assert.doesNotMatch(note, PRICE);
      assert.doesNotMatch(note, PHONE);
      assert.doesNotMatch(note, SHOWTIME);
    }
  }
  assert.equal(farmsMapSearchUrl('Hee Haw Farms Pleasant Grove Utah'), mustStop('hee-haw').mapUrl);
  assert.throws(() => farmsMapSearchUrl('Historic Main Street'), /place name/);
  assert.throws(() => farmsMapSearchUrl('Call 801-555-0199'), /place name/);
  assert.throws(() => farmsMapSearchUrl('Tickets $18'), /place name/);
  assert.throws(() => farmsMapSearchUrl(''), /place name/);
});

test('public copy and sheets invent no ticket prices, show times, phones, hours, ratings, or booking push', () => {
  const copy = farmsPublicCopy();
  assert.match(copy, /Animal Safety, Handwashing & Seasonal Schedules/);
  assert.match(copy, /Family Farms, Animals & Rodeo Day Sheet/);
  assert.match(copy, /Map search only/);
  assert.match(copy, /Hee Haw Farms/);
  assert.match(copy, /Loveland Living Planet Aquarium/);
  assert.match(copy, /Sunday closures|Sunday hours/);
  assertNoInventedCommerce(copy);
  for (const house of FARMS_HOUSES) {
    const sheet = formatFarmsDaySheet({
      house,
      month: 8,
      guests: 4,
      stopIds: ['farm-country', 'spanish-fork-rodeo', 'loveland'],
      note: 'The rodeo starts at 7:00 PM. Tickets are $18. Bring water.',
    });
    assert.match(sheet, /Bring water/);
    assert.match(sheet, /does not list a start time/);
    assert.match(sheet, /Confirm live rodeo dates/);
    assert.equal(sheet.includes(FARMS_ANIMAL_NOTICE), true);
    assert.doesNotMatch(sheet, /7:00/);
    assert.doesNotMatch(sheet, /\$18/);
    assertNoInventedCommerce(sheet);
    assert.doesNotMatch(sheet, AMENITY_BAN[house]);
  }
  assert.doesNotMatch(libSource, /\bbook now\b/i);
  assert.doesNotMatch(libSource, /\binstantly book\b/i);
  assert.doesNotMatch(libSource, /\bpay now\b/i);
  assert.doesNotMatch(libSource, /\bwe will charge\b/i);
  assert.doesNotMatch(uiSource, /\bbook now\b/i);
  assert.doesNotMatch(uiSource, /\binstantly book\b/i);
  assert.doesNotMatch(uiSource, /\bpay now\b/i);
  assert.doesNotMatch(libSource, /\b\d{3}-\d{3}-\d{4}\b/);
  assert.doesNotMatch(uiSource, /\b\d{3}-\d{3}-\d{4}\b/);
});

test('scrubFarmsNote strips secrets, phones, emails, prices, booking words, show times, and wrong-house amenities', () => {
  assert.equal(scrubFarmsNote('Bring layers for a farm afternoon.', 'lindon'), 'Bring layers for a farm afternoon.');
  assert.equal(scrubFarmsNote('Text 801-555-0199 when you arrive. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Call (801) 555-0144 tonight. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Email ada@example.com before lunch. Bring water.', 'together'), 'Bring water.');
  assert.equal(scrubFarmsNote('Tickets are $18. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Seats were 40 dollars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Door code is 4488. Bring a jacket.', 'river'), 'Bring a jacket.');
  assert.equal(scrubFarmsNote('Wi-Fi password is alpine. Bring a jacket.', 'lindon'), 'Bring a jacket.');
  assert.equal(scrubFarmsNote('Please book now. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Instantly book the rodeo. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Pay now to hold a spot. Bring layers.', 'together'), 'Bring layers.');
  assert.equal(scrubFarmsNote('We will charge a fee later. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubFarmsNote("We'll charge the card. Bring layers.", 'ranch'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Ask about a ticket price. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubFarmsNote('Ask about a feeding cup. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFarmsNote('This stop is rated five stars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFarmsNote('The barn is open from nine. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubFarmsNote('The rodeo starts at 7:00 PM. Bring water.', 'river'), 'Bring water.');
  assert.equal(scrubFarmsNote('The tour starts at 11:00 AM. Bring water.', 'ranch'), 'Bring water.');
  assert.equal(scrubFarmsNote('Meet at 2:00 PM. Bring water.', 'lindon'), 'Bring water.');
  assert.match(scrubFarmsNote('Be back at 4:00 PM. Bring water.', 'lindon'), /4:00 PM/);
  assert.equal(
    scrubFarmsNote('Unload in the heated game garage. The fenced yard is elsewhere.', 'river'),
    'Unload in the heated game garage.',
  );
  assert.match(scrubFarmsNote('Wind down in the barrel sauna. Bring layers.', 'river'), /barrel sauna/);
  assert.equal(scrubFarmsNote('Use the pool table after the farm. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(scrubFarmsNote('Use the arcade after the farm. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(scrubFarmsNote('Play in the game room. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(
    scrubFarmsNote('Warm up in the barrel sauna. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(
    scrubFarmsNote('Walk the riverbank. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(
    scrubFarmsNote('Pack swimwear for the hot tub. Wind down on the covered porch.', 'lindon'),
    'Wind down on the covered porch.',
  );
  assert.equal(
    scrubFarmsNote('Use the game room. Warm up by the stone fireplace.', 'lindon'),
    'Warm up by the stone fireplace.',
  );
  assert.equal(
    scrubFarmsNote('Head to the Lindon House for tea. Gather by the brick fireplace.', 'together'),
    'Gather by the brick fireplace.',
  );
  assert.equal(
    scrubFarmsNote('Use the covered porch. Gather by the brick fireplace.', 'together'),
    'Gather by the brick fireplace.',
  );
  assert.equal(scrubFarmsNote('A'.repeat(900), 'river').length, 800);
  assert.equal(scrubFarmsNote(42, 'river'), '');
  assert.equal(scrubFarmsNote(null, 'ranch'), '');
});

test('storage keys stay per house and corrupt JSON falls back', () => {
  const store = memory();
  saveFarmsPlan(store, {
    house: 'river',
    season: 'summer_rodeos_and_early_farmyards',
    guests: 8,
    style: 'petting_farm',
    access: 'stroller_toddler',
    stopIds: ['loveland', 'hee-haw', 'fake', 'hee-haw'],
    packIds: ['sauna-towel', 'shoes'],
    note: 'Farm day.',
  });
  saveFarmsPlan(store, {
    house: 'ranch',
    season: 'winter_indoor_aquarium_and_dairy',
    guests: 3,
    style: 'working_dairy',
    access: 'all',
    stopIds: ['kohler-dairy'],
    packIds: ['shoes', 'sauna-towel'],
    note: 'Dairy afternoon. Tickets are $12.',
  });
  assert.equal(FARMS_STORAGE_PREFIX, 'uml-utah-farms-rodeo-v1');
  assert.equal(farmsStorageKey('river'), 'uml-utah-farms-rodeo-v1:river');
  assert.equal(farmsStorageKey('together'), 'uml-utah-farms-rodeo-v1:together');
  assert.equal(farmsStorageKey('nope'), 'uml-utah-farms-rodeo-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-farms-rodeo-v1:river'), true);
  assert.equal(store.data.has('uml-utah-farms-rodeo-v1:ranch'), true);
  assert.equal(store.data.has('uml-utah-farms-rodeo-v1:lindon'), false);
  assert.equal(store.data.get('uml-utah-farms-rodeo-v1:ranch')?.includes('$'), false);
  assert.equal(store.data.get('uml-utah-farms-rodeo-v1:ranch')?.includes('Dairy afternoon.'), true);

  const loaded = loadFarmsPlan(store, 'river', 1);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.plan.house, 'river');
  assert.equal(loaded.plan.season, 'summer_rodeos_and_early_farmyards');
  assert.equal(loaded.plan.guests, 8);
  assert.equal(loaded.plan.style, 'petting_farm');
  assert.equal(loaded.plan.access, 'stroller_toddler');
  assert.deepEqual(loaded.plan.stopIds, ['hee-haw', 'loveland']);
  assert.deepEqual(loaded.plan.packIds, ['shoes', 'sauna-towel']);
  assert.equal(loaded.plan.note, 'Farm day.');
  assert.equal(loadFarmsPlan(store, 'ranch', 7).plan.guests, 3);
  assert.equal(loadFarmsPlan(store, 'ranch', 7).plan.season, 'winter_indoor_aquarium_and_dairy');
  assert.deepEqual(loadFarmsPlan(store, 'ranch', 7).plan.packIds, ['shoes']);

  store.data.set('uml-utah-farms-rodeo-v1:lindon', '{');
  const broken = loadFarmsPlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.plan.house, 'lindon');
  assert.equal(broken.plan.season, 'summer_rodeos_and_early_farmyards');
  assert.equal(broken.plan.guests, FARMS_DEFAULT_GUESTS);
  assert.deepEqual(broken.plan.stopIds, []);
  assert.deepEqual(broken.plan.packIds, []);
  assert.equal(store.data.has('uml-utah-farms-rodeo-v1:river'), true);

  store.data.set(
    'uml-utah-farms-rodeo-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter_indoor_aquarium_and_dairy', guests: 9 }),
  );
  const wrongHouse = loadFarmsPlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.season, 'spring_baby_animals_and_farms');

  store.data.set('uml-utah-farms-rodeo-v1:lindon', '[]');
  assert.equal(loadFarmsPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-farms-rodeo-v1:lindon', 'null');
  assert.equal(loadFarmsPlan(store, 'lindon', 11).saved, false);
  store.data.set(
    'uml-utah-farms-rodeo-v1:lindon',
    JSON.stringify({ v: 2, house: 'lindon', season: 'summer_rodeos_and_early_farmyards' }),
  );
  assert.equal(loadFarmsPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadFarmsPlan(store, 'lindon', 11).plan.season, 'autumn_country_farms_and_fairgrounds');
  store.data.set('uml-utah-farms-rodeo-v1:lindon', 'x'.repeat(FARMS_STORAGE_LIMIT + 1));
  assert.equal(loadFarmsPlan(store, 'lindon', 6).saved, false);

  store.data.set(
    'uml-utah-farms-rodeo-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      season: 'nope',
      style: 'nope',
      access: 'nope',
      guests: 3,
      stopIds: ['farm-country', 'missing'],
      packIds: ['shoes', 'swimwear', 'sauna-towel'],
      note: 'Porch afternoon. Pack swimwear.',
    }),
  );
  const healed = loadFarmsPlan(store, 'lindon', 8);
  assert.equal(healed.saved, true);
  assert.equal(healed.plan.season, 'summer_rodeos_and_early_farmyards');
  assert.equal(healed.plan.style, 'all');
  assert.equal(healed.plan.access, 'all');
  assert.equal(healed.plan.guests, 3);
  assert.deepEqual(healed.plan.stopIds, ['farm-country']);
  assert.deepEqual(healed.plan.packIds, ['shoes']);
  assert.equal(healed.plan.note, 'Porch afternoon.');

  const fresh = resetFarmsPlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-farms-rodeo-v1:river'), false);
  assert.equal(store.data.has('uml-utah-farms-rodeo-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter_indoor_aquarium_and_dairy');
  assert.equal(loadFarmsPlan(store, 'ranch').plan.season, 'winter_indoor_aquarium_and_dairy');
  assert.equal(loadFarmsPlan(store, 'ranch').plan.guests, 3);

  const repair = memory();
  repair.data.set(
    farmsStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'spring_baby_animals_and_farms',
      style: 'petting_farm',
      access: 'stroller_toddler',
      guests: 50,
      stopIds: ['farm-country', 'fake'],
      packIds: ['hands'],
      note: 'Call 801-555-0199 tonight. Sit with the group.',
    }),
  );
  const repaired = loadFarmsPlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.plan.guests, SLEEPS.river);
  assert.equal(repaired.plan.season, 'spring_baby_animals_and_farms');
  assert.deepEqual(repaired.plan.stopIds, ['farm-country']);
  assert.deepEqual(repaired.plan.packIds, ['hands']);
  assert.equal(repaired.plan.note, 'Sit with the group.');

  const exploding: FarmsStorage = {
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
  assert.equal(loadFarmsPlan(exploding, 'river', 6).plan.season, 'summer_rodeos_and_early_farmyards');
  assert.doesNotThrow(() => saveFarmsPlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetFarmsPlan(exploding, 'river', 6));
  assert.equal(loadFarmsPlan(null, 'ranch', 6).saved, false);
  assert.equal(loadFarmsPlan(null, 'ranch', 6).plan.season, 'summer_rodeos_and_early_farmyards');
});

test('SSR render exposes the guide root for all four houses', () => {
  for (const house of FARMS_HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-farms-rodeo-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer_rodeos_and_early_farmyards"/);
    assert.match(html, /data-style="all"/);
    assert.match(html, /data-access="all"/);
    assert.match(html, /data-guests="4"/);
    assert.match(html, /data-stops="7"/);
    assert.match(html, new RegExp(`data-sleeps="${farmsSleepCap(house)}"`));
    assert.match(html, new RegExp(`data-pack="${farmsPackFor(house).length}"`));
    assert.match(html, /google\.com\/maps\/search\/\?api=1(?:&|&amp;)query=/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /Copy Day Sheet/);
    assert.match(html, />\s*Reset\s*</);
    assert.match(html, /Stroller and toddler/);
    assert.match(html, /Indoor backup/);
    assert.match(html, /Farm Country at Thanksgiving Point/);
    assert.match(html, /Hee Haw Farms/);
    assert.match(html, /Kohler Dairy/);
    assert.match(html, /Fiesta Days/);
    assert.match(html, /Wasatch County Event Complex/);
    assert.match(html, /Loveland Living Planet Aquarium/);
    assert.match(html, /Hogle Zoo/);
    assert.match(html, /Seasonal summer rodeo and fair window/);
    assert.match(html, /Outing kit/);
    assert.match(html, /Wash or sanitize hands/);
    assert.match(html, /Sunday closures/);
    assert.doesNotMatch(html, /typically closed for the winter/);
    assert.doesNotMatch(html, /not a winter outing/);
    assert.doesNotMatch(html, AMENITY_BAN[house]);
    assertNoInventedCommerce(html);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]?.replace(/&amp;/g, '&') ?? '');
    assert.ok(hrefs.length >= 7);
    for (const href of hrefs) {
      assert.match(href, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    }
  }

  const winter = renderHouse('river', 1);
  assert.match(winter, /data-season="winter_indoor_aquarium_and_dairy"/);
  assert.match(winter, /typically closed for the winter/);
  assert.match(winter, /not a winter outing/);
  assert.match(winter, /outside the usual open months/);
  assert.match(winter, /Loveland Living Planet Aquarium/);
  assert.match(winter, /Midway working dairy/);
  assert.match(winter, /heated game garage/);
  assert.match(winter, /barrel sauna/);
  assert.match(winter, /hot tub/);
  assert.doesNotMatch(winter, /Seasonal summer rodeo and fair window/);
  assert.doesNotMatch(winter, /fenced yard|pool table|\barcade\b/);

  const spring = renderHouse('ranch', 4);
  assert.match(spring, /data-season="spring_baby_animals_and_farms"/);
  assert.match(spring, /pergola hot tub/);
  assert.match(spring, /game room/);
  assert.match(spring, /pool table/);
  assert.match(spring, /arcade/);
  assert.match(spring, /brick fireplace/);
  assert.match(spring, /fenced yard/);
  assert.match(spring, /detached casita/);
  assert.doesNotMatch(spring, /barrel sauna|\bsauna\b/);

  const lindon = renderHouse('lindon', 1);
  assert.match(lindon, /data-season="winter_indoor_aquarium_and_dairy"/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /typically closed for the winter/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|swimwear|game room/);

  const auto = renderToStaticMarkup(createElement(UtahFarmsRodeoGuide, {}));
  assert.match(auto, /data-bot="utah-farms-rodeo-guide"/);
  assert.match(auto, /data-house="together"/);
  assert.match(auto, new RegExp(`data-season="${monthToFarmsSeason()}"`));
  assert.match(auto, /River and Ranch Together/);
  assert.match(auto, /leaves the Lindon House out/);
  assert.match(auto, /heated game garage/);
  assert.match(auto, /pergola hot tub/);
  assert.match(auto, /game room/);
  assert.match(auto, /pool table/);
  assert.match(auto, /arcade/);
  assert.doesNotMatch(auto, /covered porch|stone fireplace|coffee station/);

  assert.match(uiSource, /export type \{ FarmsRodeoHouseScope \}/);
  assert.match(uiSource, /export type UtahFarmsRodeoGuideProps = \{/);
  assert.match(uiSource, /house\?: FarmsRodeoHouseScope/);
  assert.match(uiSource, /month\?: number/);
  assert.match(
    uiSource,
    /export function UtahFarmsRodeoGuide\(\{ house = 'together', month \}: UtahFarmsRodeoGuideProps\)/,
  );
  assert.match(uiSource, /data-bot="utah-farms-rodeo-guide"/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(libSource, /uml-utah-farms-rodeo-v1/);
  assert.match(libSource, /export type FarmsRodeoHouseScope = HouseId \| 'together'/);
});
