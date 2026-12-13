import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahHeritageTrainsGuide } from '../components/UtahHeritageTrainsGuide.tsx';
import {
  HERITAGE_CATEGORIES,
  HERITAGE_DEFAULT_GUESTS,
  HERITAGE_HOUSES,
  HERITAGE_NOTICE_TITLE,
  HERITAGE_RAIL_NOTICE,
  HERITAGE_SEASON_FALLBACK,
  HERITAGE_SEASON_PROFILE,
  HERITAGE_STORAGE_LIMIT,
  HERITAGE_STORAGE_PREFIX,
  UTAH_HERITAGE_STOPS,
  clampHeritageGuests,
  createHeritagePlan,
  formatHeritageDaySheet,
  heritageMapSearchUrl,
  heritagePackFor,
  heritagePublicCopy,
  heritageReturnText,
  heritageSleepCap,
  heritageStopsFor,
  heritageStorageKey,
  loadHeritagePlan,
  monthToHeritageSeason,
  pioneerSeasonNote,
  publishedHeritageClocks,
  resetHeritagePlan,
  saveHeritagePlan,
  scrubHeritageNote,
  type HeritageHouseScope,
  type HeritageSeason,
  type HeritageStorage,
} from './utah-heritage-trains.ts';

const libSource = readFileSync(new URL('./utah-heritage-trains.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahHeritageTrainsGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801\s*[-.]\d{3})/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b)/i;
const RATING = /\b(?:rated|star rating|five stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const HOURS = /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
const STREET = /\b(?:street|avenue|road|drive|lane|circle|boulevard|court)\b/i;
const DEPARTS = /\b(?:departs?|departure)\s+at\b/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;

const AMENITY_BAN: Record<HeritageHouseScope, RegExp> = {
  river: /fenced yard|pool table|\barcade\b|detached casita|\bpergola\b|brick fireplace|covered porch|stone fireplace|coffee station|ranch house|lindon house/i,
  ranch: /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace|coffee station|river house/i,
  lindon: /hot tub|\bsauna\b|swimwear|game room|heated game garage|\bpergola\b|brick fireplace/i,
  together: /covered porch|stone fireplace|coffee station/i,
};

function memory(): HeritageStorage & { data: Map<string, string> } {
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

function renderHouse(house: HeritageHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahHeritageTrainsGuide, month === undefined ? { house } : { house, month }));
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
  assert.doesNotMatch(text, DEPARTS);
  assert.doesNotMatch(text, SECRET);
  assert.equal(text.includes('@'), false);
  assert.equal(text.includes('801-'), false);
  assertOnlyPublishedClocks(text);
}

test('monthToHeritageSeason maps four windows and keeps Provo Pioneer Village warm-month honest', () => {
  const expected: Record<number, HeritageSeason> = {
    1: 'winter_holiday_rail_and_indoor',
    2: 'winter_holiday_rail_and_indoor',
    3: 'spring_canyon_thaw',
    4: 'spring_canyon_thaw',
    5: 'spring_canyon_thaw',
    6: 'summer_pioneer_living_history',
    7: 'summer_pioneer_living_history',
    8: 'summer_pioneer_living_history',
    9: 'autumn_canyon_train_foliage',
    10: 'autumn_canyon_train_foliage',
    11: 'autumn_canyon_train_foliage',
    12: 'winter_holiday_rail_and_indoor',
  };
  for (const month of Object.keys(expected).map(Number)) {
    assert.equal(monthToHeritageSeason(month), expected[month]);
  }
  assert.equal(monthToHeritageSeason(), monthToHeritageSeason(new Date().getMonth() + 1));
  assert.equal(monthToHeritageSeason(undefined), monthToHeritageSeason(new Date().getMonth() + 1));
  for (const month of [0, 13, 1.5, Number.NaN, -4]) {
    assert.equal(monthToHeritageSeason(month), HERITAGE_SEASON_FALLBACK);
  }
  assert.equal(HERITAGE_SEASON_FALLBACK, 'summer_pioneer_living_history');
  assert.equal(HERITAGE_SEASON_PROFILE.summer_pioneer_living_history.span, 'June through August');
  assert.equal(HERITAGE_SEASON_PROFILE.winter_holiday_rail_and_indoor.span, 'December through February');
  assert.equal(HERITAGE_SEASON_PROFILE.autumn_canyon_train_foliage.span, 'September through November');

  const summerNote = pioneerSeasonNote('summer_pioneer_living_history');
  assert.match(summerNote, /Warm-month living-history window/);
  assert.match(summerNote, /operates primarily in warm months/);
  assert.match(summerNote, /Verify current opening dates before going/);
  assert.doesNotMatch(summerNote, /open daily|open at|departs at/i);

  const winterNote = pioneerSeasonNote('winter_holiday_rail_and_indoor');
  assert.match(winterNote, /Outside the usual warm-month window/);
  assert.match(winterNote, /operates primarily in warm months/);
  assert.match(winterNote, /Verify current opening dates/);
  assert.doesNotMatch(winterNote, /Warm-month living-history window/);
  assert.doesNotMatch(winterNote, HOURS);
  assert.doesNotMatch(winterNote, DEPARTS);

  const winterSheet = formatHeritageDaySheet({
    house: 'river',
    month: 1,
    stopIds: ['provo-pioneer-village'],
  });
  assert.match(winterSheet, /Season: Winter holiday rail and indoor/);
  assert.match(winterSheet, /Outside the usual warm-month window/);
  assert.match(winterSheet, /seasonal warm-month operation/i);
  assert.doesNotMatch(winterSheet, /Warm-month living-history window/);
  assert.match(winterSheet, /Verify current opening dates/);

  const summerSheet = formatHeritageDaySheet({
    house: 'lindon',
    month: 7,
    stopIds: ['provo-pioneer-village'],
  });
  assert.match(summerSheet, /Season: Summer pioneer living history/);
  assert.match(summerSheet, /Warm-month living-history window/);
  assert.match(summerSheet, /Verify current opening dates/);
  assert.match(summerSheet, /June through August/);
  assert.doesNotMatch(summerSheet, /Outside the usual warm-month window/);
});

test('guest counts clamp to SLEEPS and SLEEPS_TOGETHER and stay clocks come from the listing', () => {
  assert.equal(heritageSleepCap('river'), SLEEPS.river);
  assert.equal(heritageSleepCap('river'), houseStay('river').sleeps);
  assert.equal(heritageSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(heritageSleepCap('ranch'), houseStay('ranch').sleeps);
  assert.equal(heritageSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(heritageSleepCap('lindon'), houseStay('lindon').sleeps);
  assert.equal(heritageSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(heritageSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  assert.equal(clampHeritageGuests('river', SLEEPS.river + 80), SLEEPS.river);
  assert.equal(clampHeritageGuests('ranch', 0), 1);
  assert.equal(clampHeritageGuests('ranch', -5), 1);
  assert.equal(clampHeritageGuests('lindon', 1.6), 2);
  assert.equal(clampHeritageGuests('lindon', '9'), 9);
  assert.equal(clampHeritageGuests('together', 'nope'), HERITAGE_DEFAULT_GUESTS);
  assert.equal(clampHeritageGuests('together', null), HERITAGE_DEFAULT_GUESTS);
  assert.equal(clampHeritageGuests('together', 1000), SLEEPS_TOGETHER);
  assert.equal(createHeritagePlan({ house: 'river', guests: 500 }).guests, SLEEPS.river);
  assert.equal(createHeritagePlan({ house: 'nope' }).house, 'together');

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const clocks = publishedHeritageClocks(house);
    assert.equal(clocks.checkIn, houseStay(house).checkIn);
    assert.equal(clocks.checkOut, houseStay(house).checkOut);
    const quiet = quietHoursSentence(house);
    assert.ok(quiet.length > 0);
    assert.equal(clocks.quietHours, quiet);
    assert.equal(heritageReturnText(house).includes(quiet), true);
  }
  assert.equal(publishedHeritageClocks('together').checkIn, houseStay('river').checkIn);
  assert.equal(publishedHeritageClocks('together').quietHours, quietHoursSentence('river'));

  assert.match(libSource, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(libSource, /quietHoursSentence/);
  assert.match(libSource, /from '\.\/house-rules'/);
  assert.match(libSource, /return SLEEPS\[house\]/);
  assert.match(libSource, /return SLEEPS_TOGETHER/);
  assert.doesNotMatch(libSource, /sleeps?\s*[:=]\s*\d+/i);
  assert.doesNotMatch(libSource, /SLEEPS_TOGETHER\s*=\s*\d+/);
});

test('river staging names the heated game garage, hot tub, and barrel sauna and leaves the fenced yard out', () => {
  const text = heritageReturnText('river');
  assert.match(text, /steps from the Vivian Park scenic rail corridor/i);
  assert.match(text, /Provo Canyon/);
  assert.match(text, /heated game garage/);
  assert.match(text, /hot tub/);
  assert.match(text, /barrel sauna/);
  assert.match(text, /quiet hours/i);
  assert.doesNotMatch(text, /fenced yard|pool table|\barcade\b/i);
  assert.doesNotMatch(text, AMENITY_BAN.river);

  const pack = heritagePackFor('river').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(pack, /Swimwear for the hot tub/);
  assert.match(pack, /barrel sauna/);
  assert.doesNotMatch(pack, /fenced yard|pool table|\barcade\b|pergola/i);

  const sheet = formatHeritageDaySheet({
    house: 'river',
    month: 7,
    note: 'Unload in the heated game garage. The fenced yard is elsewhere. Use the pool table.',
  });
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /barrel sauna/);
  assert.match(sheet, /hot tub/);
  assert.doesNotMatch(sheet, /fenced yard|pool table|\barcade\b/i);
  assert.equal(sheet.includes(quietHoursSentence('river')), true);
});

test('ranch staging names the pergola hot tub, brick fireplace, fenced yard, and detached casita and leaves the sauna out', () => {
  const text = heritageReturnText('ranch');
  assert.match(text, /Lindon foothills/);
  assert.match(text, /Provo Canyon/);
  assert.match(text, /Heber/);
  assert.match(text, /Midway/);
  assert.match(text, /Camp Floyd/);
  assert.match(text, /brick fireplace/);
  assert.match(text, /pergola hot tub/);
  assert.match(text, /fenced yard/);
  assert.match(text, /detached casita/);
  assert.doesNotMatch(text, /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage/i);

  const pack = heritagePackFor('ranch').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(pack, /Swimwear for the hot tub/);
  assert.match(pack, /pergola hot tub/);
  assert.doesNotMatch(pack, /sauna/i);
  assert.deepEqual(
    heritagePackFor('ranch').map((item) => item.id),
    ['daypack', 'layers', 'water', 'shoes', 'tracks', 'stroller', 'swimwear'],
  );

  const sheet = formatHeritageDaySheet({
    house: 'ranch',
    month: 4,
    note: 'Warm up in the barrel sauna. Sit beside the brick fireplace.',
  });
  assert.match(sheet, /Season: Spring canyon thaw/);
  assert.match(sheet, /pergola hot tub/);
  assert.match(sheet, /brick fireplace/);
  assert.match(sheet, /fenced yard/);
  assert.match(sheet, /detached casita/);
  assert.match(sheet, /Sit beside the brick fireplace/);
  assert.doesNotMatch(sheet, /barrel sauna|\bsauna\b/i);
});

test('lindon staging names the covered porch, stone fireplace, and coffee station and leaves hot tub, sauna, and swimwear out', () => {
  const text = heritageReturnText('lindon');
  assert.match(text, /easy valley start/i);
  assert.match(text, /Provo Pioneer Village/);
  assert.match(text, /Springville/);
  assert.match(text, /Camp Floyd/);
  assert.match(text, /covered porch/);
  assert.match(text, /stone fireplace/);
  assert.match(text, /kitchen and coffee station/);
  assert.doesNotMatch(text, /hot tub|\bsauna\b|swimwear|game room/i);

  const pack = heritagePackFor('lindon');
  assert.deepEqual(
    pack.map((item) => item.id),
    ['daypack', 'layers', 'water', 'shoes', 'tracks', 'stroller'],
  );
  const packText = pack.map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.doesNotMatch(packText, /hot tub|\bsauna\b|swimwear/i);

  const sheet = formatHeritageDaySheet({
    house: 'lindon',
    month: 7,
    packIds: ['swimwear', 'sauna-towel', 'daypack'],
    note: 'Pack swimwear for the hot tub. Wind down on the covered porch.',
  });
  assert.match(sheet, /covered porch/);
  assert.match(sheet, /stone fireplace/);
  assert.match(sheet, /coffee station/);
  assert.match(sheet, /Packed: Daypack/);
  assert.match(sheet, /Wind down on the covered porch/);
  assert.doesNotMatch(sheet, /swimwear|hot tub|\bsauna\b|game room/i);
});

test('together pairs the River House and the Ranch House and leaves the Lindon House out', () => {
  const text = heritageReturnText('together');
  assert.match(text, /pairs the River House and the Ranch House only/);
  assert.match(text, /leaves the Lindon House out/);
  assert.match(text, /heated game garage/);
  assert.match(text, /barrel sauna/);
  assert.match(text, /hot tub/);
  assert.match(text, /pergola hot tub/);
  assert.match(text, /brick fireplace/);
  assert.match(text, /fenced yard/);
  assert.match(text, /detached casita/);
  assert.match(text, /Vivian Park/);
  assert.doesNotMatch(text, /covered porch|stone fireplace|coffee station/i);
  assert.equal(heritageSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(heritageSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  const sheet = formatHeritageDaySheet({ house: 'together', month: 10, guests: 4 });
  assert.match(sheet, /Season: Autumn canyon train foliage/);
  assert.match(sheet, /leaves the Lindon House out/);
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /Towel for the barrel sauna/);
  assert.match(sheet, /Swimwear for the hot tub/);
  assert.match(sheet, new RegExp(`^Guests: ${HERITAGE_DEFAULT_GUESTS}$`, 'm'));
  assert.match(sheet, new RegExp(`^Published stay: ${SLEEPS_TOGETHER}$`, 'm'));
  assert.doesNotMatch(sheet, AMENITY_BAN.together);
  assert.equal(sheet.includes(quietHoursSentence('ranch')), true);
});

test('active-rail safety and seasonal-schedule notice is always on the sheet and every house', () => {
  assert.match(HERITAGE_RAIL_NOTICE, /active tracks/i);
  assert.match(HERITAGE_RAIL_NOTICE, /stay well clear of rails, trestles, and crossings/i);
  assert.match(HERITAGE_RAIL_NOTICE, /never pose for photos on the tracks/i);
  assert.match(HERITAGE_RAIL_NOTICE, /seasonal schedules/i);
  assert.match(HERITAGE_RAIL_NOTICE, /Provo Pioneer Village operates primarily in warm months/);
  assert.match(HERITAGE_RAIL_NOTICE, /verify live departures, tickets, and road conditions/i);
  assert.equal(HERITAGE_NOTICE_TITLE, 'Active Railroad Safety & Seasonal Operations');

  for (const house of HERITAGE_HOUSES) {
    const sheet = formatHeritageDaySheet({ house, month: 6 });
    const first = sheet.indexOf(HERITAGE_NOTICE_TITLE);
    const last = sheet.lastIndexOf(HERITAGE_NOTICE_TITLE);
    assert.ok(first >= 0);
    assert.ok(last > first);
    assert.equal(sheet.includes(HERITAGE_RAIL_NOTICE), true);
    const html = renderHouse(house, 6);
    assert.match(html, /data-bot="utah-heritage-trains-notice"/);
    assert.match(html, /Active Railroad Safety &amp; Seasonal Operations/);
    assert.match(html, /active tracks/);
    assert.match(html, /stay well clear of rails, trestles, and crossings/);
    assert.match(html, /never pose for photos on the tracks/);
    assert.match(html, /seasonal schedules/);
    assert.match(html, /operates primarily in warm months/);
    assert.match(html, /verify live departures, tickets, and road conditions/);
  }
});

test('Google Maps search links stay free of addresses, phones, prices, and other websites', () => {
  assert.equal(UTAH_HERITAGE_STOPS.length, 7);
  assert.equal(new Set(UTAH_HERITAGE_STOPS.map((item) => item.id)).size, 7);
  assert.deepEqual(
    UTAH_HERITAGE_STOPS.map((item) => item.name),
    [
      'Heber Valley Railroad ("Heber Creeper") Depot',
      'Vivian Park Historic Rail Siding and Canyon Turnaround',
      'Midway Historic Swiss Town Hall and Memorial Hill',
      'Camp Floyd State Park and Stagecoach Inn',
      'Provo Pioneer Village',
      'Park City Silver-Mining Heritage and Historic Main Street',
      'Springville Historic Carnegie and Pioneer Heritage Corridor',
    ],
  );
  assert.deepEqual(
    heritageStopsFor('scenic_rail', 'all').map((item) => item.id),
    ['heber-depot', 'vivian-park'],
  );
  assert.deepEqual(
    heritageStopsFor('pioneer_settlement', 'multigen').map((item) => item.id),
    ['springville-carnegie'],
  );
  assert.deepEqual(heritageStopsFor('mining_old_west', 'all').map((item) => item.id), ['park-city-mining']);
  assert.deepEqual(heritageStopsFor('swiss_mountain_heritage', 'all').map((item) => item.id), ['midway-swiss']);
  assert.equal(heritageStopsFor('swiss_mountain_heritage', 'multigen').length, 0);
  assert.equal(heritageStopsFor('all', 'multigen').length, 3);
  assert.equal(heritageStopsFor('nope', 'nope').length, UTAH_HERITAGE_STOPS.length);
  assert.equal(heritageStopsFor('all', 'multigen').every((item) => item.strollerFriendly), true);
  for (const category of HERITAGE_CATEGORIES) {
    assert.ok(UTAH_HERITAGE_STOPS.some((item) => item.category === category));
  }
  const urls = libSource.match(/https?:\/\/[^\s`'"]+/g) ?? [];
  assert.ok(urls.length >= 1);
  for (const url of urls) {
    assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
  }
  for (const item of UTAH_HERITAGE_STOPS) {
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
    assert.doesNotMatch(item.summary, DEPARTS);
    assert.equal(item.summary.includes('@'), false);
    assert.equal(item.mapUrl.includes('%24'), false);
  }
  assert.match(UTAH_HERITAGE_STOPS[5]?.name ?? '', /Main Street/);
  assert.doesNotMatch(UTAH_HERITAGE_STOPS[5]?.query ?? '', STREET);
  assert.equal(
    heritageMapSearchUrl('Heber Valley Railroad Depot Heber City Utah'),
    UTAH_HERITAGE_STOPS[0]?.mapUrl,
  );
  assert.throws(() => heritageMapSearchUrl('Historic Main Street'), /place name/);
  assert.throws(() => heritageMapSearchUrl('Call 801-555-0199'), /place name/);
  assert.throws(() => heritageMapSearchUrl('Tickets $18'), /place name/);
  assert.throws(() => heritageMapSearchUrl(''), /place name/);
});

test('public copy and sheets invent no ticket prices, departure times, phones, hours, ratings, or booking push', () => {
  const copy = heritagePublicCopy();
  assert.match(copy, /Active Railroad Safety & Seasonal Operations/);
  assert.match(copy, /Scenic Rail & Heritage Day Sheet/);
  assert.match(copy, /Map search only/);
  assert.match(copy, /Heber Creeper/);
  assertNoInventedCommerce(copy);
  for (const house of HERITAGE_HOUSES) {
    const sheet = formatHeritageDaySheet({
      house,
      month: 8,
      guests: 4,
      stopIds: ['heber-depot', 'provo-pioneer-village', 'camp-floyd'],
      note: 'The train departs at 10:00 AM. Tickets are $18. Bring water.',
    });
    assert.match(sheet, /Bring water/);
    assert.match(sheet, /does not list when a train leaves/);
    assert.match(sheet, /Verify current opening dates/);
    assert.doesNotMatch(sheet, /10:00/);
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

test('scrubHeritageNote strips secrets, phones, emails, prices, booking words, train times, and wrong-house amenities', () => {
  assert.equal(scrubHeritageNote('Bring layers for a canyon afternoon.', 'lindon'), 'Bring layers for a canyon afternoon.');
  assert.equal(scrubHeritageNote('Text 801-555-0199 when you arrive. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Call (801) 555-0144 tonight. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Email ada@example.com before lunch. Bring water.', 'together'), 'Bring water.');
  assert.equal(scrubHeritageNote('Tickets are $18. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Seats were 40 dollars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Door code is 4488. Bring a jacket.', 'river'), 'Bring a jacket.');
  assert.equal(scrubHeritageNote('Wi-Fi password is alpine. Bring a jacket.', 'lindon'), 'Bring a jacket.');
  assert.equal(scrubHeritageNote('Please book now. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Instantly book the train. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Pay now to hold a spot. Bring layers.', 'together'), 'Bring layers.');
  assert.equal(scrubHeritageNote('We will charge a fee later. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubHeritageNote("We'll charge the card. Bring layers.", 'ranch'), 'Bring layers.');
  assert.equal(scrubHeritageNote('Ask about a ticket price. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubHeritageNote('This stop is rated five stars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubHeritageNote('The hall is open from nine. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubHeritageNote('The train departs at 10:00 AM. Bring water.', 'river'), 'Bring water.');
  assert.equal(scrubHeritageNote('The train is at 11:00 AM. Bring water.', 'ranch'), 'Bring water.');
  assert.match(scrubHeritageNote('Be back at 4:00 PM. Bring water.', 'lindon'), /4:00 PM/);
  assert.equal(
    scrubHeritageNote('The encampment dates to 1858. Bring water.', 'ranch'),
    'The encampment dates to 1858. Bring water.',
  );
  assert.equal(
    scrubHeritageNote('Unload in the heated game garage. The fenced yard is elsewhere.', 'river'),
    'Unload in the heated game garage.',
  );
  assert.match(scrubHeritageNote('Wind down in the barrel sauna. Bring layers.', 'river'), /barrel sauna/);
  assert.equal(
    scrubHeritageNote('Warm up in the barrel sauna. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(
    scrubHeritageNote('Pack swimwear for the hot tub. Wind down on the covered porch.', 'lindon'),
    'Wind down on the covered porch.',
  );
  assert.equal(
    scrubHeritageNote('Head to the Lindon House for tea. Gather by the brick fireplace.', 'together'),
    'Gather by the brick fireplace.',
  );
  assert.equal(scrubHeritageNote('Use the pool table after the ride. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(scrubHeritageNote(42, 'river'), '');
  assert.equal(scrubHeritageNote(null, 'ranch'), '');
});

test('storage keys stay per house and corrupt JSON falls back', () => {
  const store = memory();
  saveHeritagePlan(store, {
    house: 'river',
    season: 'summer_pioneer_living_history',
    guests: 8,
    category: 'scenic_rail',
    multigen: 'multigen',
    stopIds: ['heber-depot', 'fake', 'heber-depot'],
    packIds: ['daypack', 'sauna-towel'],
    note: 'Canyon rail day.',
  });
  saveHeritagePlan(store, {
    house: 'ranch',
    season: 'winter_holiday_rail_and_indoor',
    guests: 3,
    category: 'pioneer_settlement',
    multigen: 'all',
    stopIds: ['camp-floyd'],
    note: 'Fairfield afternoon. Tickets are $12.',
  });
  assert.equal(HERITAGE_STORAGE_PREFIX, 'uml-utah-heritage-trains-v1');
  assert.equal(heritageStorageKey('river'), 'uml-utah-heritage-trains-v1:river');
  assert.equal(heritageStorageKey('together'), 'uml-utah-heritage-trains-v1:together');
  assert.equal(heritageStorageKey('nope'), 'uml-utah-heritage-trains-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-heritage-trains-v1:river'), true);
  assert.equal(store.data.has('uml-utah-heritage-trains-v1:ranch'), true);
  assert.equal(store.data.has('uml-utah-heritage-trains-v1:lindon'), false);
  assert.equal(store.data.get('uml-utah-heritage-trains-v1:ranch')?.includes('$'), false);
  assert.equal(store.data.get('uml-utah-heritage-trains-v1:ranch')?.includes('Fairfield afternoon.'), true);

  const loaded = loadHeritagePlan(store, 'river', 1);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.plan.house, 'river');
  assert.equal(loaded.plan.season, 'summer_pioneer_living_history');
  assert.equal(loaded.plan.guests, 8);
  assert.equal(loaded.plan.category, 'scenic_rail');
  assert.equal(loaded.plan.multigen, 'multigen');
  assert.deepEqual(loaded.plan.stopIds, ['heber-depot']);
  assert.deepEqual(loaded.plan.packIds, ['daypack', 'sauna-towel']);
  assert.equal(loaded.plan.note, 'Canyon rail day.');
  assert.equal(loadHeritagePlan(store, 'ranch', 7).plan.guests, 3);
  assert.equal(loadHeritagePlan(store, 'ranch', 7).plan.season, 'winter_holiday_rail_and_indoor');

  store.data.set('uml-utah-heritage-trains-v1:lindon', '{');
  const broken = loadHeritagePlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.plan.house, 'lindon');
  assert.equal(broken.plan.season, 'summer_pioneer_living_history');
  assert.equal(broken.plan.guests, HERITAGE_DEFAULT_GUESTS);
  assert.deepEqual(broken.plan.stopIds, []);
  assert.deepEqual(broken.plan.packIds, []);
  assert.equal(store.data.has('uml-utah-heritage-trains-v1:river'), true);

  store.data.set(
    'uml-utah-heritage-trains-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter_holiday_rail_and_indoor', guests: 9 }),
  );
  const wrongHouse = loadHeritagePlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.season, 'spring_canyon_thaw');

  store.data.set('uml-utah-heritage-trains-v1:lindon', '[]');
  assert.equal(loadHeritagePlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-heritage-trains-v1:lindon', 'null');
  assert.equal(loadHeritagePlan(store, 'lindon', 11).saved, false);
  store.data.set(
    'uml-utah-heritage-trains-v1:lindon',
    JSON.stringify({ v: 2, house: 'lindon', season: 'summer_pioneer_living_history' }),
  );
  assert.equal(loadHeritagePlan(store, 'lindon', 11).saved, false);
  assert.equal(loadHeritagePlan(store, 'lindon', 11).plan.season, 'autumn_canyon_train_foliage');
  store.data.set('uml-utah-heritage-trains-v1:lindon', 'x'.repeat(HERITAGE_STORAGE_LIMIT + 1));
  assert.equal(loadHeritagePlan(store, 'lindon', 6).saved, false);

  store.data.set(
    'uml-utah-heritage-trains-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      season: 'nope',
      category: 'nope',
      multigen: 'nope',
      guests: 3,
      stopIds: ['provo-pioneer-village', 'missing'],
      packIds: ['daypack', 'swimwear', 'sauna-towel'],
      note: 'Porch afternoon. Pack swimwear.',
    }),
  );
  const healed = loadHeritagePlan(store, 'lindon', 8);
  assert.equal(healed.saved, true);
  assert.equal(healed.plan.season, 'summer_pioneer_living_history');
  assert.equal(healed.plan.category, 'all');
  assert.equal(healed.plan.multigen, 'all');
  assert.equal(healed.plan.guests, 3);
  assert.deepEqual(healed.plan.stopIds, ['provo-pioneer-village']);
  assert.deepEqual(healed.plan.packIds, ['daypack']);
  assert.equal(healed.plan.note, 'Porch afternoon.');

  const fresh = resetHeritagePlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-heritage-trains-v1:river'), false);
  assert.equal(store.data.has('uml-utah-heritage-trains-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter_holiday_rail_and_indoor');
  assert.equal(loadHeritagePlan(store, 'ranch').plan.season, 'winter_holiday_rail_and_indoor');
  assert.equal(loadHeritagePlan(store, 'ranch').plan.guests, 3);

  const repair = memory();
  repair.data.set(
    heritageStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'spring_canyon_thaw',
      category: 'scenic_rail',
      multigen: 'multigen',
      guests: 50,
      stopIds: ['vivian-park', 'fake'],
      packIds: ['tracks'],
      note: 'Call 801-555-0199 tonight. Sit with the group.',
    }),
  );
  const repaired = loadHeritagePlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.plan.guests, SLEEPS.river);
  assert.equal(repaired.plan.season, 'spring_canyon_thaw');
  assert.deepEqual(repaired.plan.stopIds, ['vivian-park']);
  assert.deepEqual(repaired.plan.packIds, ['tracks']);
  assert.equal(repaired.plan.note, 'Sit with the group.');

  const exploding: HeritageStorage = {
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
  assert.equal(loadHeritagePlan(exploding, 'river', 6).plan.season, 'summer_pioneer_living_history');
  assert.doesNotThrow(() => saveHeritagePlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetHeritagePlan(exploding, 'river', 6));
  assert.equal(loadHeritagePlan(null, 'ranch', 6).saved, false);
  assert.equal(loadHeritagePlan(null, 'ranch', 6).plan.season, 'summer_pioneer_living_history');
});

test('SSR render exposes the guide root for all four houses', () => {
  for (const house of HERITAGE_HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-heritage-trains-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer_pioneer_living_history"/);
    assert.match(html, /data-category="all"/);
    assert.match(html, /data-multigen="all"/);
    assert.match(html, /data-guests="4"/);
    assert.match(html, /data-stops="7"/);
    assert.match(html, new RegExp(`data-sleeps="${heritageSleepCap(house)}"`));
    assert.match(html, new RegExp(`data-pack="${heritagePackFor(house).length}"`));
    assert.match(html, /google\.com\/maps\/search\/\?api=1(?:&|&amp;)query=/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /Copy Day Sheet/);
    assert.match(html, />\s*Reset\s*</);
    assert.match(html, /Multi-generation and stroller/);
    assert.match(html, /Heber Creeper/);
    assert.match(html, /Vivian Park/);
    assert.match(html, /Memorial Hill/);
    assert.match(html, /Camp Floyd/);
    assert.match(html, /Provo Pioneer Village/);
    assert.match(html, /Historic Main Street/);
    assert.match(html, /Springville/);
    assert.match(html, /Warm-month living-history window/);
    assert.match(html, /Day pack/);
    assert.doesNotMatch(html, AMENITY_BAN[house]);
    assertNoInventedCommerce(html);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]?.replace(/&amp;/g, '&') ?? '');
    assert.ok(hrefs.length >= 7);
    for (const href of hrefs) {
      assert.match(href, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    }
  }

  const winter = renderHouse('river', 12);
  assert.match(winter, /data-season="winter_holiday_rail_and_indoor"/);
  assert.match(winter, /Outside the usual warm-month window/);
  assert.match(winter, /heated game garage/);
  assert.match(winter, /barrel sauna/);
  assert.doesNotMatch(winter, /Warm-month living-history window/);
  assert.doesNotMatch(winter, /fenced yard/);

  const spring = renderHouse('ranch', 4);
  assert.match(spring, /data-season="spring_canyon_thaw"/);
  assert.match(spring, /pergola hot tub/);
  assert.match(spring, /brick fireplace/);
  assert.match(spring, /detached casita/);
  assert.doesNotMatch(spring, /barrel sauna|\bsauna\b/);

  const lindon = renderHouse('lindon', 1);
  assert.match(lindon, /data-season="winter_holiday_rail_and_indoor"/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|swimwear/);

  const auto = renderToStaticMarkup(createElement(UtahHeritageTrainsGuide, {}));
  assert.match(auto, /data-bot="utah-heritage-trains-guide"/);
  assert.match(auto, /data-house="together"/);
  assert.match(auto, new RegExp(`data-season="${monthToHeritageSeason()}"`));
  assert.match(auto, /River and Ranch Together/);
  assert.match(auto, /leaves the Lindon House out/);
  assert.match(auto, /heated game garage/);
  assert.match(auto, /pergola hot tub/);
  assert.doesNotMatch(auto, /covered porch|stone fireplace|coffee station/);

  assert.match(uiSource, /export type \{ HeritageHouseScope \}/);
  assert.match(uiSource, /export type UtahHeritageTrainsGuideProps = \{/);
  assert.match(uiSource, /house\?: HeritageHouseScope/);
  assert.match(uiSource, /month\?: number/);
  assert.match(
    uiSource,
    /export function UtahHeritageTrainsGuide\(\{ house = 'together', month \}: UtahHeritageTrainsGuideProps\)/,
  );
  assert.match(uiSource, /data-bot="utah-heritage-trains-guide"/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(libSource, /uml-utah-heritage-trains-v1/);
});
