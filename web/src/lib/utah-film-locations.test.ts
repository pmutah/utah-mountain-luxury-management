import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahFilmLocationsGuide } from '../components/UtahFilmLocationsGuide.tsx';
import {
  FILM_CATEGORIES,
  FILM_DEFAULT_GUESTS,
  FILM_ETIQUETTE_NOTICE,
  FILM_HOUSES,
  FILM_NOTICE_TITLE,
  FILM_SEASON_FALLBACK,
  FILM_SEASON_PROFILE,
  FILM_STORAGE_LIMIT,
  FILM_STORAGE_PREFIX,
  UTAH_FILM_STOPS,
  clampFilmGuests,
  createFilmPlan,
  filmMapSearchUrl,
  filmPackFor,
  filmPublicCopy,
  filmReturnText,
  filmSleepCap,
  filmStopsFor,
  filmStorageKey,
  formatFilmDaySheet,
  loadFilmPlan,
  monthToFilmSeason,
  outdoorScreeningNote,
  publishedFilmClocks,
  resetFilmPlan,
  saveFilmPlan,
  scrubFilmNote,
  type FilmHouseScope,
  type FilmSeason,
  type FilmStorage,
} from './utah-film-locations.ts';

const libSource = readFileSync(new URL('./utah-film-locations.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahFilmLocationsGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801\s*[-.]\d{3})/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b)/i;
const RATING = /\b(?:rated|star rating|five stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const HOURS = /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
const STREET = /\b(?:street|avenue|road|drive|lane|circle|boulevard|court)\b/i;
const SHOWTIME = /\b(?:showtime|showtimes)\s+(?:is|are|at)\s+\d|\b(?:starts?|begins?)\s+at\s+\d/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;

const AMENITY_BAN: Record<FilmHouseScope, RegExp> = {
  river: /fenced yard|pool table|\barcade\b/i,
  ranch: /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage/i,
  lindon: /hot tub|\bsauna\b|swimwear|game room/i,
  together: /covered porch|stone fireplace|coffee station/i,
};

function memory(): FilmStorage & { data: Map<string, string> } {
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

function renderHouse(house: FilmHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahFilmLocationsGuide, month === undefined ? { house } : { house, month }));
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

test('monthToFilmSeason maps four windows and keeps summer outdoor screenings honest', () => {
  const expected: Record<number, FilmSeason> = {
    1: 'winter_festival_and_indoor_screens',
    2: 'winter_festival_and_indoor_screens',
    3: 'spring_canyon_scouting_and_theaters',
    4: 'spring_canyon_scouting_and_theaters',
    5: 'spring_canyon_scouting_and_theaters',
    6: 'summer_outdoor_canyon_screenings',
    7: 'summer_outdoor_canyon_screenings',
    8: 'summer_outdoor_canyon_screenings',
    9: 'autumn_foliage_film_drives',
    10: 'autumn_foliage_film_drives',
    11: 'autumn_foliage_film_drives',
    12: 'winter_festival_and_indoor_screens',
  };
  for (const month of Object.keys(expected).map(Number)) {
    assert.equal(monthToFilmSeason(month), expected[month]);
  }
  assert.equal(monthToFilmSeason(), monthToFilmSeason(new Date().getMonth() + 1));
  assert.equal(monthToFilmSeason(undefined), monthToFilmSeason(new Date().getMonth() + 1));
  for (const month of [0, 13, 1.5, Number.NaN, -4]) {
    assert.equal(monthToFilmSeason(month), FILM_SEASON_FALLBACK);
  }
  assert.equal(FILM_SEASON_FALLBACK, 'summer_outdoor_canyon_screenings');
  assert.equal(FILM_SEASON_PROFILE.summer_outdoor_canyon_screenings.span, 'June through August');
  assert.equal(FILM_SEASON_PROFILE.winter_festival_and_indoor_screens.span, 'December through February');
  assert.equal(FILM_SEASON_PROFILE.spring_canyon_scouting_and_theaters.span, 'March through May');
  assert.equal(FILM_SEASON_PROFILE.autumn_foliage_film_drives.span, 'September through November');

  const summerNote = outdoorScreeningNote('summer_outdoor_canyon_screenings');
  assert.match(summerNote, /Warm-month outdoor canyon screening window/);
  assert.match(summerNote, /run seasonally in warm months/);
  assert.match(summerNote, /Verify live seasonal outdoor-screening schedules before going/);
  assert.doesNotMatch(summerNote, /Outside the usual warm-month window/);
  assert.doesNotMatch(summerNote, HOURS);
  assert.doesNotMatch(summerNote, SHOWTIME);

  const winterNote = outdoorScreeningNote('winter_festival_and_indoor_screens');
  assert.match(winterNote, /Outside the usual warm-month window/);
  assert.match(winterNote, /run seasonally in warm months/);
  assert.match(winterNote, /Verify live seasonal outdoor-screening schedules/);
  assert.doesNotMatch(winterNote, /Warm-month outdoor canyon screening window/);
  assert.doesNotMatch(winterNote, HOURS);
  assert.doesNotMatch(winterNote, SHOWTIME);

  const winterSheet = formatFilmDaySheet({
    house: 'river',
    month: 1,
    stopIds: ['sundance-resort'],
  });
  assert.match(winterSheet, /Season: Winter festival and indoor screens/);
  assert.match(winterSheet, /Outside the usual warm-month window/);
  assert.match(winterSheet, /seasonally in warm months/i);
  assert.doesNotMatch(winterSheet, /Warm-month outdoor canyon screening window/);
  assert.match(winterSheet, /Verify live seasonal outdoor-screening schedules/);
  assert.match(winterSheet, /December through February/);

  const summerSheet = formatFilmDaySheet({
    house: 'lindon',
    month: 7,
    stopIds: ['sundance-resort'],
  });
  assert.match(summerSheet, /Season: Summer outdoor canyon screenings/);
  assert.match(summerSheet, /Warm-month outdoor canyon screening window/);
  assert.match(summerSheet, /Verify live seasonal outdoor-screening schedules/);
  assert.match(summerSheet, /June through August/);
  assert.doesNotMatch(summerSheet, /Outside the usual warm-month window/);
});

test('guest counts clamp to SLEEPS and SLEEPS_TOGETHER and stay clocks come from the listing', () => {
  assert.equal(filmSleepCap('river'), SLEEPS.river);
  assert.equal(filmSleepCap('river'), houseStay('river').sleeps);
  assert.equal(filmSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(filmSleepCap('ranch'), houseStay('ranch').sleeps);
  assert.equal(filmSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(filmSleepCap('lindon'), houseStay('lindon').sleeps);
  assert.equal(filmSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(filmSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  assert.equal(clampFilmGuests('river', SLEEPS.river + 80), SLEEPS.river);
  assert.equal(clampFilmGuests('ranch', 0), 1);
  assert.equal(clampFilmGuests('ranch', -5), 1);
  assert.equal(clampFilmGuests('lindon', 1.6), 2);
  assert.equal(clampFilmGuests('lindon', '9'), 9);
  assert.equal(clampFilmGuests('together', 'nope'), FILM_DEFAULT_GUESTS);
  assert.equal(clampFilmGuests('together', null), FILM_DEFAULT_GUESTS);
  assert.equal(clampFilmGuests('together', 1000), SLEEPS_TOGETHER);
  assert.equal(createFilmPlan({ house: 'river', guests: 500 }).guests, SLEEPS.river);
  assert.equal(createFilmPlan({ house: 'nope' }).house, 'together');

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const clocks = publishedFilmClocks(house);
    assert.equal(clocks.checkIn, houseStay(house).checkIn);
    assert.equal(clocks.checkOut, houseStay(house).checkOut);
    const quiet = quietHoursSentence(house);
    assert.ok(quiet.length > 0);
    assert.equal(clocks.quietHours, quiet);
    assert.equal(filmReturnText(house).includes(quiet), true);
  }
  assert.equal(publishedFilmClocks('together').checkIn, houseStay('river').checkIn);
  assert.equal(publishedFilmClocks('together').quietHours, quietHoursSentence('river'));

  assert.match(libSource, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(libSource, /quietHoursSentence/);
  assert.match(libSource, /from '\.\/house-rules'/);
  assert.match(libSource, /return SLEEPS\[house\]/);
  assert.match(libSource, /return SLEEPS_TOGETHER/);
  assert.doesNotMatch(libSource, /sleeps?\s*[:=]\s*\d+/i);
  assert.doesNotMatch(libSource, /SLEEPS_TOGETHER\s*=\s*\d+/);
});

test('river staging names the heated game garage, hot tub, and barrel sauna and leaves the fenced yard, pool table, and arcade out', () => {
  const text = filmReturnText('river');
  assert.match(text, /minutes up-canyon from Sundance Mountain Resort/i);
  assert.match(text, /Provo Canyon/);
  assert.match(text, /Vivian Park/);
  assert.match(text, /heated game garage/);
  assert.match(text, /outdoor amphitheater blankets/i);
  assert.match(text, /warm coats/i);
  assert.match(text, /hot tub/);
  assert.match(text, /barrel sauna/);
  assert.match(text, /quiet hours/i);
  assert.doesNotMatch(text, /fenced yard|pool table|\barcade\b/i);
  assert.doesNotMatch(text, /ranch house|lindon house|pergola|brick fireplace|detached casita|covered porch|stone fireplace|coffee station/i);

  const pack = filmPackFor('river').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(pack, /Swimwear for the hot tub/);
  assert.match(pack, /barrel sauna/);
  assert.match(pack, /heated game garage/);
  assert.doesNotMatch(pack, /fenced yard|pool table|\barcade\b|pergola/i);

  const sheet = formatFilmDaySheet({
    house: 'river',
    month: 7,
    note: 'Unload in the heated game garage. The fenced yard is elsewhere. Use the pool table.',
  });
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /barrel sauna/);
  assert.match(sheet, /hot tub/);
  assert.match(sheet, /Unload in the heated game garage/);
  assert.doesNotMatch(sheet, /fenced yard|pool table|\barcade\b/i);
  assert.equal(sheet.includes(quietHoursSentence('river')), true);
});

test('ranch staging names the pergola hot tub, game room, pool table, arcade, brick fireplace, and detached casita and leaves the sauna out', () => {
  const text = filmReturnText('ranch');
  assert.match(text, /Lindon foothills/);
  assert.match(text, /Provo Canyon/);
  assert.match(text, /Sundance/);
  assert.match(text, /Utah Valley theaters/);
  assert.match(text, /brick fireplace/);
  assert.match(text, /game room/);
  assert.match(text, /pool table/);
  assert.match(text, /arcade/);
  assert.match(text, /pergola hot tub/);
  assert.match(text, /detached casita/);
  assert.doesNotMatch(text, /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage|River House/i);

  const pack = filmPackFor('ranch').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(pack, /Swimwear for the hot tub/);
  assert.match(pack, /pergola hot tub/);
  assert.doesNotMatch(pack, /sauna/i);
  assert.deepEqual(
    filmPackFor('ranch').map((item) => item.id),
    ['coats', 'blankets', 'water', 'shoes', 'transit', 'tracks', 'snacks', 'swimwear'],
  );

  const sheet = formatFilmDaySheet({
    house: 'ranch',
    month: 4,
    note: 'Warm up in the barrel sauna. Sit beside the brick fireplace.',
  });
  assert.match(sheet, /Season: Spring canyon scouting and theaters/);
  assert.match(sheet, /pergola hot tub/);
  assert.match(sheet, /brick fireplace/);
  assert.match(sheet, /game room/);
  assert.match(sheet, /pool table/);
  assert.match(sheet, /arcade/);
  assert.match(sheet, /detached casita/);
  assert.match(sheet, /Sit beside the brick fireplace/);
  assert.doesNotMatch(sheet, /barrel sauna|\bsauna\b|riverbank|riverfront/i);
});

test('lindon staging names the covered porch, stone fireplace, and coffee station and leaves hot tub, sauna, game room, and swimwear out', () => {
  const text = filmReturnText('lindon');
  assert.match(text, /easy valley start/i);
  assert.match(text, /Orem/);
  assert.match(text, /Provo/);
  assert.match(text, /Lehi/);
  assert.match(text, /Provo Canyon/);
  assert.match(text, /covered porch/);
  assert.match(text, /stone fireplace/);
  assert.match(text, /kitchen and coffee station/);
  assert.doesNotMatch(text, /hot tub|\bsauna\b|swimwear|game room/i);

  const pack = filmPackFor('lindon');
  assert.deepEqual(
    pack.map((item) => item.id),
    ['coats', 'blankets', 'water', 'shoes', 'transit', 'tracks', 'snacks'],
  );
  const packText = pack.map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.match(packText, /kitchen and coffee station/);
  assert.doesNotMatch(packText, /hot tub|\bsauna\b|swimwear|game room/i);

  const sheet = formatFilmDaySheet({
    house: 'lindon',
    month: 7,
    packIds: ['swimwear', 'sauna-towel', 'coats'],
    note: 'Pack swimwear for the hot tub. Wind down on the covered porch.',
  });
  assert.match(sheet, /covered porch/);
  assert.match(sheet, /stone fireplace/);
  assert.match(sheet, /coffee station/);
  assert.match(sheet, /Packed: Warm coats/);
  assert.match(sheet, /Wind down on the covered porch/);
  assert.doesNotMatch(sheet, /swimwear|hot tub|\bsauna\b|game room/i);
});

test('together pairs the River House and the Ranch House and leaves the Lindon House out', () => {
  const text = filmReturnText('together');
  assert.match(text, /pairs the River House and the Ranch House only/);
  assert.match(text, /leaves the Lindon House out/);
  assert.match(text, /heated game garage/);
  assert.match(text, /barrel sauna/);
  assert.match(text, /hot tub/);
  assert.match(text, /pergola hot tub/);
  assert.match(text, /brick fireplace/);
  assert.match(text, /game room/);
  assert.match(text, /pool table/);
  assert.match(text, /arcade/);
  assert.match(text, /detached casita/);
  assert.match(text, /Vivian Park/);
  assert.match(text, /Sundance/);
  assert.doesNotMatch(text, /covered porch|stone fireplace|coffee station/i);
  assert.equal(filmSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(filmSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  const sheet = formatFilmDaySheet({ house: 'together', month: 10, guests: 4 });
  assert.match(sheet, /Season: Autumn foliage film drives/);
  assert.match(sheet, /leaves the Lindon House out/);
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /Towel for the barrel sauna/);
  assert.match(sheet, /Swimwear for the hot tub/);
  assert.match(sheet, /game room/);
  assert.match(sheet, /pool table/);
  assert.match(sheet, /arcade/);
  assert.match(sheet, new RegExp(`^Guests: ${FILM_DEFAULT_GUESTS}$`, 'm'));
  assert.match(sheet, new RegExp(`^Published stay: ${SLEEPS_TOGETHER}$`, 'm'));
  assert.doesNotMatch(sheet, AMENITY_BAN.together);
  assert.equal(sheet.includes(quietHoursSentence('ranch')), true);
});

test('filming-site etiquette, rail safety, and festival transit notice is always on the sheet and every house', () => {
  assert.equal(FILM_NOTICE_TITLE, 'Filming-Site Etiquette & Seasonal Operations');
  assert.match(FILM_ETIQUETTE_NOTICE, /public roads, parks, and open venues/i);
  assert.match(FILM_ETIQUETTE_NOTICE, /Never trespass on private ranches, residential streets, or active sets/);
  assert.match(FILM_ETIQUETTE_NOTICE, /Stay well clear of active Heber Valley Railroad tracks/);
  assert.match(FILM_ETIQUETTE_NOTICE, /Winter festival and ski traffic around Park City makes public transit smart/);
  assert.match(FILM_ETIQUETTE_NOTICE, /outdoor canyon screenings run seasonally in warm months/);
  assert.match(FILM_ETIQUETTE_NOTICE, /confirm live showtimes, tickets, and UDOT canyon road conditions directly with venues/i);

  for (const house of FILM_HOUSES) {
    const sheet = formatFilmDaySheet({ house, month: 6 });
    const first = sheet.indexOf(FILM_NOTICE_TITLE);
    const last = sheet.lastIndexOf(FILM_NOTICE_TITLE);
    assert.ok(first >= 0);
    assert.ok(last > first);
    assert.equal(sheet.includes(FILM_ETIQUETTE_NOTICE), true);
    const html = renderHouse(house, 6);
    assert.match(html, /data-bot="utah-film-locations-notice"/);
    assert.match(html, /Filming-Site Etiquette &amp; Seasonal Operations/);
    assert.match(html, /public roads, parks, and open venues/);
    assert.match(html, /Never trespass on private ranches, residential streets, or active sets/);
    assert.match(html, /Stay well clear of active Heber Valley Railroad tracks/);
    assert.match(html, /public transit smart/);
    assert.match(html, /outdoor canyon screenings run seasonally in warm months/);
    assert.match(html, /confirm live showtimes, tickets, and UDOT canyon road conditions/);
  }
});

test('Google Maps search links stay free of addresses, phones, prices, and other websites', () => {
  assert.equal(UTAH_FILM_STOPS.length, 6);
  assert.equal(new Set(UTAH_FILM_STOPS.map((item) => item.id)).size, 6);
  assert.deepEqual(
    UTAH_FILM_STOPS.map((item) => item.name),
    [
      'Sundance Mountain Resort and Outdoor Screening Grounds',
      'Provo Canyon and Vivian Park Classic Western and Mountain Film Corridor',
      'Historic Egyptian Theatre and Park City Main Street Screening District',
      'Heber Valley Railroad and Midway Mountain Backdrops',
      'Downtown Provo Historic Cinema and Indie-Arts Corridor',
      'University Place, Orem, and Traverse Mountain Modern Cinemas',
    ],
  );
  assert.deepEqual(filmStopsFor('sundance_heritage', 'all').map((item) => item.id), ['sundance-resort']);
  assert.deepEqual(filmStopsFor('historic_theater', 'all').map((item) => item.id), ['egyptian-theatre', 'downtown-provo']);
  assert.deepEqual(filmStopsFor('scenic_film_corridor', 'all').map((item) => item.id), ['provo-canyon-vivian', 'heber-midway']);
  assert.deepEqual(filmStopsFor('valley_cinema_backup', 'all').map((item) => item.id), ['university-place']);
  assert.deepEqual(
    filmStopsFor('all', 'indoor').map((item) => item.id),
    ['egyptian-theatre', 'downtown-provo', 'university-place'],
  );
  assert.deepEqual(filmStopsFor('historic_theater', 'indoor').map((item) => item.id), ['egyptian-theatre', 'downtown-provo']);
  assert.equal(filmStopsFor('scenic_film_corridor', 'indoor').length, 0);
  assert.equal(filmStopsFor('sundance_heritage', 'indoor').length, 0);
  assert.equal(filmStopsFor('nope', 'nope').length, UTAH_FILM_STOPS.length);
  assert.equal(filmStopsFor('all', 'indoor').every((item) => item.indoor), true);
  assert.equal(filmStopsFor('all', 'all').filter((item) => !item.indoor).length, 3);
  for (const category of FILM_CATEGORIES) {
    assert.ok(UTAH_FILM_STOPS.some((item) => item.category === category));
  }
  const urls = libSource.match(/https?:\/\/[^\s`'"]+/g) ?? [];
  assert.ok(urls.length >= 1);
  for (const url of urls) {
    assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
  }
  for (const item of UTAH_FILM_STOPS) {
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
  }
  assert.match(UTAH_FILM_STOPS[2]?.name ?? '', /Main Street/);
  assert.doesNotMatch(UTAH_FILM_STOPS[2]?.query ?? '', STREET);
  assert.equal(filmMapSearchUrl('Sundance Mountain Resort Provo Canyon Utah'), UTAH_FILM_STOPS[0]?.mapUrl);
  assert.throws(() => filmMapSearchUrl('Historic Main Street'), /place name/);
  assert.throws(() => filmMapSearchUrl('Call 801-555-0199'), /place name/);
  assert.throws(() => filmMapSearchUrl('Tickets $18'), /place name/);
  assert.throws(() => filmMapSearchUrl(''), /place name/);
});

test('public copy and sheets invent no ticket prices, showtimes, phones, hours, ratings, or booking push', () => {
  const copy = filmPublicCopy();
  assert.match(copy, /Filming-Site Etiquette & Seasonal Operations/);
  assert.match(copy, /Film Locations & Cinema Day Sheet/);
  assert.match(copy, /Map search only/);
  assert.match(copy, /Robert Redford/);
  assert.match(copy, /Egyptian Theatre/);
  assert.match(copy, /Heber Valley Railroad/);
  assertNoInventedCommerce(copy);
  for (const house of FILM_HOUSES) {
    const sheet = formatFilmDaySheet({
      house,
      month: 8,
      guests: 4,
      stopIds: ['sundance-resort', 'egyptian-theatre', 'heber-midway'],
      note: 'The movie starts at 8:00 PM. Tickets are $18. Bring water.',
    });
    assert.match(sheet, /Bring water/);
    assert.match(sheet, /does not list showtimes/);
    assert.match(sheet, /Verify live seasonal outdoor-screening schedules/);
    assert.doesNotMatch(sheet, /8:00/);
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

test('scrubFilmNote strips secrets, phones, emails, prices, booking words, showtimes, and wrong-house amenities', () => {
  const checkIn = houseStay('lindon').checkIn;
  assert.equal(scrubFilmNote('Bring layers for a canyon afternoon.', 'lindon'), 'Bring layers for a canyon afternoon.');
  assert.equal(scrubFilmNote('Text 801-555-0199 when you arrive. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubFilmNote('Call (801) 555-0144 tonight. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFilmNote('Email ada@example.com before lunch. Bring water.', 'together'), 'Bring water.');
  assert.equal(scrubFilmNote('Tickets are $18. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubFilmNote('Seats were 40 dollars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFilmNote('Door code is 4488. Bring a jacket.', 'river'), 'Bring a jacket.');
  assert.equal(scrubFilmNote('Wi-Fi password is alpine. Bring a jacket.', 'lindon'), 'Bring a jacket.');
  assert.equal(scrubFilmNote('Please book now. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFilmNote('Instantly book the screening. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubFilmNote('Pay now to hold a spot. Bring layers.', 'together'), 'Bring layers.');
  assert.equal(scrubFilmNote('We will charge a fee later. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubFilmNote("We'll charge the card. Bring layers.", 'ranch'), 'Bring layers.');
  assert.equal(scrubFilmNote('Ask about a ticket price. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubFilmNote('Ask about a festival pass. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFilmNote('This stop is rated five stars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubFilmNote('The hall is open from nine. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubFilmNote('The movie starts at 8:00 PM. Bring water.', 'river'), 'Bring water.');
  assert.equal(scrubFilmNote('Showtimes are 7. Bring water.', 'ranch'), 'Bring water.');
  assert.match(scrubFilmNote(`Be back at ${checkIn}. Bring water.`, 'lindon'), new RegExp(checkIn));
  assert.equal(
    scrubFilmNote('Cameras have worked this canyon since 1939. Bring water.', 'ranch'),
    'Cameras have worked this canyon since 1939. Bring water.',
  );
  assert.equal(
    scrubFilmNote('Unload in the heated game garage. The fenced yard is elsewhere.', 'river'),
    'Unload in the heated game garage.',
  );
  assert.match(scrubFilmNote('Wind down in the barrel sauna. Bring layers.', 'river'), /barrel sauna/);
  assert.equal(scrubFilmNote('Use the pool table after the movie. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(scrubFilmNote('Use the arcade after the movie. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(
    scrubFilmNote('Warm up in the barrel sauna. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(
    scrubFilmNote('Walk the riverbank after dark. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.match(
    scrubFilmNote('Play the arcade after the movie. Sit beside the brick fireplace.', 'ranch'),
    /arcade/,
  );
  assert.equal(
    scrubFilmNote('Pack swimwear for the hot tub. Wind down on the covered porch.', 'lindon'),
    'Wind down on the covered porch.',
  );
  assert.equal(
    scrubFilmNote('Settle into the game room. Relax on the covered porch.', 'lindon'),
    'Relax on the covered porch.',
  );
  assert.equal(
    scrubFilmNote('Head to the Lindon House for tea. Gather by the brick fireplace.', 'together'),
    'Gather by the brick fireplace.',
  );
  assert.equal(scrubFilmNote(42, 'river'), '');
  assert.equal(scrubFilmNote(null, 'ranch'), '');
});

test('storage keys stay per house and corrupt JSON falls back', () => {
  const store = memory();
  saveFilmPlan(store, {
    house: 'river',
    season: 'summer_outdoor_canyon_screenings',
    guests: 8,
    category: 'sundance_heritage',
    rainy: 'indoor',
    stopIds: ['sundance-resort', 'fake', 'sundance-resort'],
    packIds: ['coats', 'sauna-towel'],
    note: 'Canyon screening night.',
  });
  saveFilmPlan(store, {
    house: 'ranch',
    season: 'winter_festival_and_indoor_screens',
    guests: 3,
    category: 'historic_theater',
    rainy: 'all',
    stopIds: ['egyptian-theatre'],
    note: 'Park City afternoon. Tickets are $12.',
  });
  assert.equal(FILM_STORAGE_PREFIX, 'uml-utah-film-locations-v1');
  assert.equal(filmStorageKey('river'), 'uml-utah-film-locations-v1:river');
  assert.equal(filmStorageKey('together'), 'uml-utah-film-locations-v1:together');
  assert.equal(filmStorageKey('nope'), 'uml-utah-film-locations-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-film-locations-v1:river'), true);
  assert.equal(store.data.has('uml-utah-film-locations-v1:ranch'), true);
  assert.equal(store.data.has('uml-utah-film-locations-v1:lindon'), false);
  assert.equal(store.data.get('uml-utah-film-locations-v1:ranch')?.includes('$'), false);
  assert.equal(store.data.get('uml-utah-film-locations-v1:ranch')?.includes('Park City afternoon.'), true);

  const loaded = loadFilmPlan(store, 'river', 1);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.plan.house, 'river');
  assert.equal(loaded.plan.season, 'summer_outdoor_canyon_screenings');
  assert.equal(loaded.plan.guests, 8);
  assert.equal(loaded.plan.category, 'sundance_heritage');
  assert.equal(loaded.plan.rainy, 'indoor');
  assert.deepEqual(loaded.plan.stopIds, ['sundance-resort']);
  assert.deepEqual(loaded.plan.packIds, ['coats', 'sauna-towel']);
  assert.equal(loaded.plan.note, 'Canyon screening night.');
  assert.equal(loadFilmPlan(store, 'ranch', 7).plan.guests, 3);
  assert.equal(loadFilmPlan(store, 'ranch', 7).plan.season, 'winter_festival_and_indoor_screens');

  store.data.set('uml-utah-film-locations-v1:lindon', '{');
  const broken = loadFilmPlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.plan.house, 'lindon');
  assert.equal(broken.plan.season, 'summer_outdoor_canyon_screenings');
  assert.equal(broken.plan.guests, FILM_DEFAULT_GUESTS);
  assert.deepEqual(broken.plan.stopIds, []);
  assert.deepEqual(broken.plan.packIds, []);
  assert.equal(store.data.has('uml-utah-film-locations-v1:river'), true);

  store.data.set(
    'uml-utah-film-locations-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter_festival_and_indoor_screens', guests: 9 }),
  );
  const wrongHouse = loadFilmPlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.season, 'spring_canyon_scouting_and_theaters');

  store.data.set('uml-utah-film-locations-v1:lindon', '[]');
  assert.equal(loadFilmPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-film-locations-v1:lindon', 'null');
  assert.equal(loadFilmPlan(store, 'lindon', 11).saved, false);
  store.data.set(
    'uml-utah-film-locations-v1:lindon',
    JSON.stringify({ v: 2, house: 'lindon', season: 'summer_outdoor_canyon_screenings' }),
  );
  assert.equal(loadFilmPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadFilmPlan(store, 'lindon', 11).plan.season, 'autumn_foliage_film_drives');
  store.data.set('uml-utah-film-locations-v1:lindon', 'x'.repeat(FILM_STORAGE_LIMIT + 1));
  assert.equal(loadFilmPlan(store, 'lindon', 6).saved, false);

  store.data.set(
    'uml-utah-film-locations-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      season: 'nope',
      category: 'nope',
      rainy: 'nope',
      guests: 3,
      stopIds: ['downtown-provo', 'missing'],
      packIds: ['coats', 'swimwear', 'sauna-towel'],
      note: 'Porch afternoon. Pack swimwear.',
    }),
  );
  const healed = loadFilmPlan(store, 'lindon', 8);
  assert.equal(healed.saved, true);
  assert.equal(healed.plan.season, 'summer_outdoor_canyon_screenings');
  assert.equal(healed.plan.category, 'all');
  assert.equal(healed.plan.rainy, 'all');
  assert.equal(healed.plan.guests, 3);
  assert.deepEqual(healed.plan.stopIds, ['downtown-provo']);
  assert.deepEqual(healed.plan.packIds, ['coats']);
  assert.equal(healed.plan.note, 'Porch afternoon.');

  const fresh = resetFilmPlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-film-locations-v1:river'), false);
  assert.equal(store.data.has('uml-utah-film-locations-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter_festival_and_indoor_screens');
  assert.equal(loadFilmPlan(store, 'ranch').plan.season, 'winter_festival_and_indoor_screens');
  assert.equal(loadFilmPlan(store, 'ranch').plan.guests, 3);

  const repair = memory();
  repair.data.set(
    filmStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'spring_canyon_scouting_and_theaters',
      category: 'sundance_heritage',
      rainy: 'all',
      guests: 50,
      stopIds: ['provo-canyon-vivian', 'fake'],
      packIds: ['tracks'],
      note: 'Call 801-555-0199 tonight. Sit with the group.',
    }),
  );
  const repaired = loadFilmPlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.plan.guests, SLEEPS.river);
  assert.equal(repaired.plan.season, 'spring_canyon_scouting_and_theaters');
  assert.deepEqual(repaired.plan.stopIds, ['provo-canyon-vivian']);
  assert.deepEqual(repaired.plan.packIds, ['tracks']);
  assert.equal(repaired.plan.note, 'Sit with the group.');

  const exploding: FilmStorage = {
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
  assert.equal(loadFilmPlan(exploding, 'river', 6).plan.season, 'summer_outdoor_canyon_screenings');
  assert.doesNotThrow(() => saveFilmPlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetFilmPlan(exploding, 'river', 6));
  assert.equal(loadFilmPlan(null, 'ranch', 6).saved, false);
  assert.equal(loadFilmPlan(null, 'ranch', 6).plan.season, 'summer_outdoor_canyon_screenings');
});

test('SSR render exposes the guide root for all four houses', () => {
  for (const house of FILM_HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-film-locations-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer_outdoor_canyon_screenings"/);
    assert.match(html, /data-category="all"/);
    assert.match(html, /data-rainy="all"/);
    assert.match(html, /data-guests="4"/);
    assert.match(html, /data-stops="6"/);
    assert.match(html, new RegExp(`data-sleeps="${filmSleepCap(house)}"`));
    assert.match(html, new RegExp(`data-pack="${filmPackFor(house).length}"`));
    assert.match(html, /google\.com\/maps\/search\/\?api=1(?:&|&amp;)query=/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /Copy Day Sheet/);
    assert.match(html, />\s*Reset\s*</);
    assert.match(html, /Rainy-day indoor screens/);
    assert.match(html, /Shortlist/);
    assert.match(html, /Sundance Mountain Resort/);
    assert.match(html, /Vivian Park/);
    assert.match(html, /Egyptian Theatre/);
    assert.match(html, /Main Street/);
    assert.match(html, /Heber Valley Railroad/);
    assert.match(html, /Downtown Provo/);
    assert.match(html, /Traverse Mountain/);
    assert.match(html, /Warm-month outdoor canyon screening window/);
    assert.match(html, /Outing and movie-night checklist/);
    assert.match(html, /data-indoor="yes"/);
    assert.match(html, /data-indoor="no"/);
    assert.doesNotMatch(html, AMENITY_BAN[house]);
    assert.doesNotMatch(html, /Outside the usual warm-month window/);
    assertNoInventedCommerce(html);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]?.replace(/&amp;/g, '&') ?? '');
    assert.ok(hrefs.length >= 6);
    for (const href of hrefs) {
      assert.match(href, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    }
  }

  const winter = renderHouse('river', 12);
  assert.match(winter, /data-season="winter_festival_and_indoor_screens"/);
  assert.match(winter, /Outside the usual warm-month window/);
  assert.match(winter, /heated game garage/);
  assert.match(winter, /barrel sauna/);
  assert.match(winter, /hot tub/);
  assert.doesNotMatch(winter, /Warm-month outdoor canyon screening window/);
  assert.doesNotMatch(winter, /fenced yard|pool table|\barcade\b/);

  const spring = renderHouse('ranch', 4);
  assert.match(spring, /data-season="spring_canyon_scouting_and_theaters"/);
  assert.match(spring, /pergola hot tub/);
  assert.match(spring, /brick fireplace/);
  assert.match(spring, /game room/);
  assert.match(spring, /pool table/);
  assert.match(spring, /arcade/);
  assert.match(spring, /detached casita/);
  assert.doesNotMatch(spring, /barrel sauna|\bsauna\b/);

  const lindon = renderHouse('lindon', 1);
  assert.match(lindon, /data-season="winter_festival_and_indoor_screens"/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|swimwear|game room/);

  const auto = renderToStaticMarkup(createElement(UtahFilmLocationsGuide, {}));
  assert.match(auto, /data-bot="utah-film-locations-guide"/);
  assert.match(auto, /data-house="together"/);
  assert.match(auto, new RegExp(`data-season="${monthToFilmSeason()}"`));
  assert.match(auto, /River and Ranch Together/);
  assert.match(auto, /leaves the Lindon House out/);
  assert.match(auto, /heated game garage/);
  assert.match(auto, /pergola hot tub/);
  assert.match(auto, /pool table/);
  assert.match(auto, /arcade/);
  assert.doesNotMatch(auto, /covered porch|stone fireplace|coffee station/);

  assert.match(uiSource, /export type \{ FilmHouseScope \}/);
  assert.match(uiSource, /export type UtahFilmLocationsGuideProps = \{/);
  assert.match(uiSource, /house\?: FilmHouseScope/);
  assert.match(uiSource, /month\?: number/);
  assert.match(
    uiSource,
    /export function UtahFilmLocationsGuide\(\{ house = 'together', month \}: UtahFilmLocationsGuideProps\)/,
  );
  assert.match(uiSource, /data-bot="utah-film-locations-guide"/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(libSource, /uml-utah-film-locations-v1/);
  assert.match(libSource, /export type FilmHouseScope = HouseId \| 'together'/);
});
