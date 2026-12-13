import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahMuseumsCampusGuide } from '../components/UtahMuseumsCampusGuide.tsx';
import {
  MUSEUM_CATEGORIES,
  MUSEUM_CHECK_IN,
  MUSEUM_CHECK_OUT,
  MUSEUM_DEFAULT_GUESTS,
  MUSEUM_HOUSES,
  MUSEUM_LARGE_GROUP,
  MUSEUM_LARGE_GROUP_ACTIVE,
  MUSEUM_LARGE_GROUP_NOTE,
  MUSEUM_NOTICE_TITLE,
  MUSEUM_QUIET_HOURS,
  MUSEUM_SEASONS,
  MUSEUM_SEASON_PROFILE,
  MUSEUM_STORAGE_LIMIT,
  MUSEUM_STORAGE_PREFIX,
  MUSEUM_SUNDAY_NOTICE,
  UTAH_MUSEUMS,
  clampMuseumGuests,
  createMuseumPlan,
  formatCulturalDaySheet,
  loadMuseumPlan,
  monthToMuseumSeason,
  museumMapSearchUrl,
  museumReturnText,
  museumSleepCap,
  museumStorageKey,
  museumsFor,
  museumsPublicCopy,
  publishedMuseumClocks,
  resetMuseumPlan,
  saveMuseumPlan,
  scrubMuseumNote,
  venueSeasonNote,
  type MuseumSeason,
  type MuseumsHouseScope,
  type MuseumStorage,
} from './utah-museums-campus.ts';

const libSource = readFileSync(new URL('./utah-museums-campus.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahMuseumsCampusGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801\s*[-.]\d{3})/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b)/i;
const RATING = /\b(?:rated|star rating|five stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const HOURS = /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
const STREET = /\b(?:street|avenue|road|drive|lane|circle|boulevard|court)\b/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;

const AMENITY_BAN: Record<MuseumsHouseScope, RegExp> = {
  river: /fenced yard|pool table|\barcade\b|game room|casita|pergola|stone fireplace|brick fireplace|covered porch|coffee station|lindon house|ranch house|utah mountain ranch|residential kitchen|septic|\bbarbecue\b/i,
  ranch: /barrel sauna|\bsauna\b|riverbank|riverfront|river frontage|\briver front\b|main lodge|rec wing|heated game garage|stone fireplace|covered porch|coffee station|lindon house|river house|residential kitchen|septic|\bev charger\b|\bbarbecue\b/i,
  lindon: /hot tub|\bsauna\b|\bbarrel\b|game room|pool table|\barcade\b|casita|pergola|riverbank|riverfront|river front|main lodge|rec wing|heated game garage|brick fireplace|river house|ranch house|utah mountain ranch|septic|\bev charger\b|\bbarbecue\b/i,
  together: /stone fireplace|covered porch|coffee station|residential kitchen|septic|\bev charger\b|\bbarbecue\b/i,
};

function memory(): MuseumStorage & { data: Map<string, string> } {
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

function renderHouse(house: MuseumsHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahMuseumsCampusGuide, month === undefined ? { house } : { house, month }));
}

function assertOnlyPublishedClocks(text: string): void {
  const found = text.match(/\d{1,2}:\d{2}\s*[AP]M/gi) ?? [];
  const allowed = new Set([MUSEUM_CHECK_IN.toUpperCase(), MUSEUM_CHECK_OUT.toUpperCase()]);
  for (const time of found) {
    const norm = time.toUpperCase().replace(/\s+/g, ' ');
    assert.equal(allowed.has(norm), true, time);
  }
}

test('monthToMuseumSeason maps summer, shoulder, winter, and falls back', () => {
  const expected: Record<number, MuseumSeason> = {
    1: 'winter',
    2: 'winter',
    3: 'winter',
    4: 'shoulder',
    5: 'shoulder',
    6: 'summer',
    7: 'summer',
    8: 'summer',
    9: 'shoulder',
    10: 'shoulder',
    11: 'winter',
    12: 'winter',
  };
  for (const [month, season] of Object.entries(expected)) {
    assert.equal(monthToMuseumSeason(Number(month)), season);
  }
  assert.equal(monthToMuseumSeason(0), 'summer');
  assert.equal(monthToMuseumSeason(13), 'summer');
  assert.equal(monthToMuseumSeason(6.5), 'summer');
  assert.equal(monthToMuseumSeason(Number.NaN), 'summer');
  assert.equal(monthToMuseumSeason(), monthToMuseumSeason(new Date().getMonth() + 1));
  assert.match(MUSEUM_SEASON_PROFILE.summer.summary, /outdoor gardens/i);
  assert.match(MUSEUM_SEASON_PROFILE.summer.summary, /indoor museum/i);
  assert.match(MUSEUM_SEASON_PROFILE.shoulder.summary, /stormy/i);
  assert.match(MUSEUM_SEASON_PROFILE.shoulder.summary, /indoor/i);
  assert.match(MUSEUM_SEASON_PROFILE.winter.summary, /indoors/i);
  assert.match(MUSEUM_SEASON_PROFILE.winter.summary, /warmer month/i);
  for (const season of MUSEUM_SEASONS) {
    assert.doesNotMatch(MUSEUM_SEASON_PROFILE[season].summary, /\d/);
    assert.doesNotMatch(MUSEUM_SEASON_PROFILE[season].span, /\d/);
    assert.doesNotMatch(MUSEUM_SEASON_PROFILE[season].summary, HOURS);
    assert.doesNotMatch(MUSEUM_SEASON_PROFILE[season].summary, BOOKING);
  }
});

test('guest counts clamp to published sleep caps and stay clocks come from the listing', () => {
  assert.match(libSource, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(libSource, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(libSource, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(libSource, /export type MuseumsHouseScope = HouseId \| 'together'/);
  assert.equal(museumSleepCap('river'), SLEEPS.river);
  assert.equal(museumSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(museumSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(museumSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(museumSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  assert.equal(clampMuseumGuests('together', 99), SLEEPS_TOGETHER);
  assert.equal(clampMuseumGuests('river', 100), SLEEPS.river);
  assert.equal(clampMuseumGuests('ranch', 100), SLEEPS.ranch);
  assert.equal(clampMuseumGuests('lindon', '100'), SLEEPS.lindon);
  assert.equal(clampMuseumGuests('lindon', 0), 1);
  assert.equal(clampMuseumGuests('ranch', -4), 1);
  assert.equal(clampMuseumGuests('river', 'many'), MUSEUM_DEFAULT_GUESTS);
  assert.equal(clampMuseumGuests('river', 20.5), 21);
  assert.equal(clampMuseumGuests('river', '21.6'), SLEEPS.river);
  assert.equal(clampMuseumGuests('lindon', '11.2'), 11);
  assert.equal(museumSleepCap(createMuseumPlan({ house: 'nope' }).house), SLEEPS_TOGETHER);

  for (const id of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(houseStay(id).checkIn, MUSEUM_CHECK_IN);
    assert.equal(houseStay(id).checkOut, MUSEUM_CHECK_OUT);
    assert.equal(quietHoursSentence(id), MUSEUM_QUIET_HOURS);
    assert.equal(publishedMuseumClocks(id).checkIn, houseStay(id).checkIn);
    assert.equal(publishedMuseumClocks(id).checkOut, houseStay(id).checkOut);
    assert.equal(publishedMuseumClocks(id).quietHours, quietHoursSentence(id));
  }
  assert.equal(publishedMuseumClocks('together').checkIn, MUSEUM_CHECK_IN);
  assert.equal(publishedMuseumClocks('together').checkOut, MUSEUM_CHECK_OUT);
  assert.equal(publishedMuseumClocks('together').quietHours, MUSEUM_QUIET_HOURS);
  assert.match(MUSEUM_QUIET_HOURS, /Quiet hours/);
  assert.match(museumReturnText('lindon'), new RegExp(MUSEUM_CHECK_IN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(museumReturnText('ranch'), new RegExp(MUSEUM_CHECK_OUT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('house returns name the real wind-down and leave the other houses out', () => {
  const river = museumReturnText('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /quick run down the canyon/);
  assert.match(river, /BYU campus/);
  assert.match(river, /Park City/);
  assert.match(river, /Heber/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /heated game garage/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.doesNotMatch(river, AMENITY_BAN.river);

  const ranch = museumReturnText('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Lehi/);
  assert.match(ranch, /Thanksgiving Point/);
  assert.match(ranch, /BYU campus/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /game room/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.doesNotMatch(ranch, AMENITY_BAN.ranch);

  const lindon = museumReturnText('lindon');
  assert.match(lindon, /closest valley launchpad/i);
  assert.match(lindon, /Thanksgiving Point/);
  assert.match(lindon, /Lehi/);
  assert.match(lindon, /BYU campus/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /stone fireplace/);
  assert.doesNotMatch(lindon, AMENITY_BAN.lindon);

  for (const house of MUSEUM_HOUSES) {
    const text = museumReturnText(house);
    assert.equal(text.includes(publishedMuseumClocks(house).checkIn), true);
    assert.equal(text.includes(publishedMuseumClocks(house).checkOut), true);
    assert.equal(text.includes(publishedMuseumClocks(house).quietHours), true);
    assert.doesNotMatch(text, AMENITY_BAN[house]);
    assert.doesNotMatch(text, BOOKING);
    assert.doesNotMatch(text, PRICE);
    assert.doesNotMatch(text, PHONE);
  }
});

test('together pairs the River House and the Ranch and leaves Lindon out', () => {
  const together = museumReturnText('together');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /leaves the Lindon House out/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /Main Lodge/);
  assert.match(together, /Rec Wing/);
  assert.match(together, /fenced yard/);
  assert.match(together, /detached casita/);
  assert.match(together, /game room/);
  assert.match(together, /brick fireplace/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /Park City/);
  assert.match(together, /Thanksgiving Point/);
  assert.doesNotMatch(together, AMENITY_BAN.together);
  assert.equal(museumSleepCap('together'), SLEEPS.river + SLEEPS.ranch);
  assert.equal(createMuseumPlan({ house: 'together', guests: 1 }).house, 'together');
  assert.equal(clampMuseumGuests('together', SLEEPS.lindon), SLEEPS.lindon);
  assert.ok(clampMuseumGuests('together', SLEEPS_TOGETHER + SLEEPS.lindon) < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
});

test('Sunday and holiday closure notice is always on the sheet and every house', () => {
  assert.match(MUSEUM_NOTICE_TITLE, /Utah Sunday & Holiday Closure Notice/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /BYU campus museums/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /close Sundays/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /select holidays/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /official museum hours/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /parking\/visitor permits/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /timed-entry tickets/);
  assert.match(MUSEUM_SUNDAY_NOTICE, /before driving/);
  assert.doesNotMatch(MUSEUM_SUNDAY_NOTICE, HOURS);
  assert.doesNotMatch(MUSEUM_SUNDAY_NOTICE, PRICE);
  assert.doesNotMatch(MUSEUM_SUNDAY_NOTICE, PHONE);
  for (const house of MUSEUM_HOUSES) {
    const sheet = formatCulturalDaySheet({ house, month: 8 });
    assert.match(sheet, /Utah Sunday & Holiday Closure Notice/);
    assert.match(sheet, /close Sundays/);
    assert.match(sheet, /timed-entry tickets/);
    const html = renderHouse(house, 8);
    assert.match(html, /Utah Sunday &amp; Holiday Closure Notice|Utah Sunday & Holiday Closure Notice/);
    assert.match(html, /close Sundays/);
    assert.match(html, /timed-entry tickets/);
    assert.match(html, /data-bot="utah-museums-campus-notice"/);
  }
});

test('Google Maps search links stay free of addresses, phones, and prices', () => {
  assert.equal(UTAH_MUSEUMS.length, 11);
  assert.equal(new Set(UTAH_MUSEUMS.map((item) => item.id)).size, 11);
  assert.deepEqual(
    UTAH_MUSEUMS.map((item) => item.name),
    [
      'BYU Museum of Art (MOA)',
      'Monte L. Bean Life Science Museum',
      'BYU Museum of Peoples and Cultures',
      'Thanksgiving Point Museum of Ancient Life',
      'Thanksgiving Point Ashton Gardens',
      'Thanksgiving Point Butterfly Biosphere & Curiosity Museum',
      'Hutchings Museum',
      'Provo Pioneer Village',
      'Crandall Historical Printing Museum',
      'Park City Museum',
      'Utah Olympic Park Alf Engen Ski Museum',
    ],
  );
  assert.deepEqual(
    museumsFor('all', 'outdoor', 'all', 'all').map((item) => item.id),
    ['ashton-gardens', 'provo-pioneer-village'],
  );
  assert.deepEqual(
    museumsFor('all', 'all', 'full_day', 'all').map((item) => item.id),
    ['ancient-life', 'ashton-gardens', 'butterfly-curiosity'],
  );
  assert.deepEqual(
    UTAH_MUSEUMS.filter((item) => !item.strollerFriendly).map((item) => item.id),
    ['hutchings', 'provo-pioneer-village', 'crandall-printing'],
  );
  assert.deepEqual(
    museumsFor('art_campus', 'all', 'all', 'all').map((item) => item.id),
    ['byu-moa', 'byu-peoples-cultures'],
  );
  assert.deepEqual(
    museumsFor('science_dinosaurs', 'indoor', 'all', 'stroller').map((item) => item.id),
    ['bean-life-science', 'ancient-life'],
  );
  assert.deepEqual(museumsFor('kids_hands_on', 'all', 'all', 'all').map((item) => item.id), ['butterfly-curiosity']);
  assert.deepEqual(museumsFor('gardens_nature', 'all', 'all', 'all').map((item) => item.id), ['ashton-gardens']);
  assert.equal(museumsFor('kids_hands_on', 'outdoor', 'all', 'all').length, 0);
  assert.equal(museumsFor('nope', 'nope', 'nope', 'nope').length, UTAH_MUSEUMS.length);
  assert.equal(museumsFor('all', 'all', 'all', 'stroller').every((item) => item.strollerFriendly), true);
  assert.equal(museumsFor('utah_heritage', 'indoor', 'half_day', 'all').every((item) => item.category === 'utah_heritage'), true);
  for (const category of MUSEUM_CATEGORIES) {
    assert.ok(UTAH_MUSEUMS.some((item) => item.category === category));
  }
  for (const item of UTAH_MUSEUMS) {
    const url = new URL(item.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), item.query);
    assert.equal(/\d/.test(item.query), false);
    assert.doesNotMatch(item.query, STREET);
    assert.doesNotMatch(item.query, PHONE);
    assert.doesNotMatch(item.query, PRICE);
    assert.doesNotMatch(item.name, STREET);
    assert.doesNotMatch(item.summary, PRICE);
    assert.doesNotMatch(item.summary, PHONE);
    assert.doesNotMatch(item.summary, BOOKING);
    assert.doesNotMatch(item.summary, RATING);
    assert.doesNotMatch(item.summary, HOURS);
    assert.equal(item.summary.includes('@'), false);
    assert.equal(item.mapUrl.includes('%24'), false);
    assert.match(venueSeasonNote(item, 'winter'), item.setting === 'outdoor' ? /indoor museum/i : /Indoor/);
  }
  assert.equal(
    museumMapSearchUrl('BYU Museum of Art MOA Provo Utah'),
    UTAH_MUSEUMS[0]?.mapUrl,
  );
  assert.throws(() => museumMapSearchUrl('Main Street Provo'), /place name/);
  assert.throws(() => museumMapSearchUrl('Call 801-555-0199'), /place name/);
  assert.throws(() => museumMapSearchUrl(''), /place name/);
});

test('public copy invents no prices, phones, hours, ratings, or booking push', () => {
  const copy = museumsPublicCopy();
  assert.match(copy, /Utah Sunday & Holiday Closure Notice/);
  assert.match(copy, /Cultural Day Sheet/);
  assert.match(copy, /Groups of 10 or more/);
  assert.doesNotMatch(copy, PRICE);
  assert.doesNotMatch(copy, PHONE);
  assert.doesNotMatch(copy, BOOKING);
  assert.doesNotMatch(copy, RATING);
  assert.doesNotMatch(copy, HOURS);
  assert.doesNotMatch(copy, SECRET);
  assert.equal(copy.includes('@'), false);
  assert.equal(copy.includes('801-'), false);
  assertOnlyPublishedClocks(copy);
  for (const house of MUSEUM_HOUSES) {
    const sheet = formatCulturalDaySheet({ house, month: 7, guests: 4, venueIds: ['byu-moa'] });
    assert.doesNotMatch(sheet, PRICE);
    assert.doesNotMatch(sheet, PHONE);
    assert.doesNotMatch(sheet, BOOKING);
    assert.doesNotMatch(sheet, RATING);
    assert.doesNotMatch(sheet, HOURS);
    assert.equal(sheet.includes('@'), false);
    assertOnlyPublishedClocks(sheet);
  }
  assert.doesNotMatch(libSource, /\bbook now\b/i);
  assert.doesNotMatch(uiSource, /\bbook now\b/i);
  assert.doesNotMatch(libSource, /\b\d{3}-\d{3}-\d{4}\b/);
});

test('scrubMuseumNote strips phones, emails, prices, codes, booking words, and wrong-house amenities', () => {
  assert.equal(scrubMuseumNote('Bring layers for a canyon afternoon.', 'lindon'), 'Bring layers for a canyon afternoon.');
  assert.equal(scrubMuseumNote('Text 801-555-0199 when you arrive. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Call (801) 555-0144 tonight. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Email ada@example.com before lunch. Bring water.', 'together'), 'Bring water.');
  assert.equal(scrubMuseumNote('Tickets are $18. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Seats were 40 dollars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Door code is 4488. Bring a jacket.', 'river'), 'Bring a jacket.');
  assert.equal(scrubMuseumNote('Wi-Fi password is alpine. Bring a jacket.', 'lindon'), 'Bring a jacket.');
  assert.equal(scrubMuseumNote('Please book now. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Instantly book the gallery. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Pay now to hold a spot. Bring layers.', 'together'), 'Bring layers.');
  assert.equal(scrubMuseumNote('We will charge a fee later. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubMuseumNote("We'll charge the card. Bring layers.", 'ranch'), 'Bring layers.');
  assert.equal(scrubMuseumNote('Ask about free admission. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubMuseumNote('This stop is rated five stars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubMuseumNote('The hall is open from nine. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(
    scrubMuseumNote('Museums close Sundays. Bring layers.', 'river'),
    'Museums close Sundays. Bring layers.',
  );
  assert.equal(
    scrubMuseumNote('Groups of 10 or more should call or check ahead. Bring water.', 'ranch'),
    'Groups of 10 or more should call or check ahead. Bring water.',
  );
  assert.match(scrubMuseumNote('Meet after check-in at 4:00 PM. Bring water.', 'lindon'), /4:00 PM/);
  assert.equal(
    scrubMuseumNote('Unload in the heated game garage. The fenced yard is elsewhere.', 'river'),
    'Unload in the heated game garage.',
  );
  assert.match(scrubMuseumNote('Wind down in the barrel sauna. Bring layers.', 'river'), /barrel sauna/);
  assert.equal(
    scrubMuseumNote('Warm up in the barrel sauna. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(scrubMuseumNote('Use the hot tub. Steep coffee at the coffee station.', 'lindon'), 'Steep coffee at the coffee station.');
  assert.equal(
    scrubMuseumNote('Relax in the pergola hot tub. The stone fireplace is a different house.', 'together'),
    'Relax in the pergola hot tub.',
  );
  assert.equal(
    scrubMuseumNote('Head to the Lindon House for tea. The Ranch game room is open.', 'together'),
    'The Ranch game room is open.',
  );
  assert.equal(scrubMuseumNote('Use the pool table after the galleries. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(scrubMuseumNote(42, 'river'), '');
  assert.equal(scrubMuseumNote(null, 'ranch'), '');
});

test('storage keys stay per house and corrupt JSON falls back', () => {
  const store = memory();
  saveMuseumPlan(store, {
    house: 'river',
    season: 'summer',
    guests: 8,
    category: 'art_campus',
    setting: 'indoor',
    pace: 'half_day',
    stroller: 'all',
    venueIds: ['byu-moa'],
    note: 'Canyon campus day.',
  });
  saveMuseumPlan(store, {
    house: 'ranch',
    season: 'winter',
    guests: 3,
    category: 'science_dinosaurs',
    setting: 'indoor',
    pace: 'full_day',
    stroller: 'stroller',
    venueIds: ['ancient-life'],
    note: 'Dinosaur halls. Tickets are $12.',
  });
  assert.equal(MUSEUM_STORAGE_PREFIX, 'uml-utah-museums-campus-v1');
  assert.equal(museumStorageKey('river'), 'uml-utah-museums-campus-v1:river');
  assert.equal(museumStorageKey('together'), 'uml-utah-museums-campus-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-museums-campus-v1:river'), true);
  assert.equal(store.data.has('uml-utah-museums-campus-v1:ranch'), true);
  assert.equal(store.data.get('uml-utah-museums-campus-v1:ranch')?.includes('$'), false);
  assert.equal(store.data.get('uml-utah-museums-campus-v1:ranch')?.includes('Dinosaur halls.'), true);

  const loaded = loadMuseumPlan(store, 'river', 1);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.plan.season, 'summer');
  assert.equal(loaded.plan.guests, 8);
  assert.equal(loaded.plan.category, 'art_campus');
  assert.deepEqual(loaded.plan.venueIds, ['byu-moa']);
  assert.equal(loaded.plan.note, 'Canyon campus day.');

  store.data.set('uml-utah-museums-campus-v1:lindon', '{');
  const broken = loadMuseumPlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.plan.house, 'lindon');
  assert.equal(broken.plan.season, 'summer');
  assert.equal(broken.plan.guests, MUSEUM_DEFAULT_GUESTS);
  assert.deepEqual(broken.plan.venueIds, []);
  assert.equal(store.data.has('uml-utah-museums-campus-v1:river'), true);

  store.data.set(
    'uml-utah-museums-campus-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter', guests: 9 }),
  );
  const wrongHouse = loadMuseumPlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.season, 'shoulder');

  store.data.set('uml-utah-museums-campus-v1:lindon', '[]');
  assert.equal(loadMuseumPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-museums-campus-v1:lindon', 'null');
  assert.equal(loadMuseumPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-museums-campus-v1:lindon', JSON.stringify({ v: 2, house: 'lindon', season: 'summer' }));
  assert.equal(loadMuseumPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadMuseumPlan(store, 'lindon', 11).plan.season, 'winter');
  store.data.set('uml-utah-museums-campus-v1:lindon', 'x'.repeat(MUSEUM_STORAGE_LIMIT + 1));
  assert.equal(loadMuseumPlan(store, 'lindon', 6).saved, false);

  store.data.set(
    'uml-utah-museums-campus-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      season: 'nope',
      category: 'nope',
      guests: 3,
      venueIds: ['hutchings'],
      note: 'Porch afternoon.',
    }),
  );
  const healed = loadMuseumPlan(store, 'lindon', 8);
  assert.equal(healed.saved, true);
  assert.equal(healed.plan.season, 'summer');
  assert.equal(healed.plan.category, 'all');
  assert.deepEqual(healed.plan.venueIds, ['hutchings']);

  const fresh = resetMuseumPlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-museums-campus-v1:river'), false);
  assert.equal(store.data.has('uml-utah-museums-campus-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter');
  assert.equal(loadMuseumPlan(store, 'ranch').plan.season, 'winter');
  assert.equal(loadMuseumPlan(store, 'ranch').plan.guests, 3);

  const repair = memory();
  repair.data.set(
    museumStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'shoulder',
      category: 'art_campus',
      setting: 'indoor',
      pace: 'half_day',
      stroller: 'stroller',
      guests: 50,
      venueIds: ['byu-moa', 'fake', 'byu-moa'],
      note: 'Call 801-555-0199 tonight. Sit with the group.',
    }),
  );
  const repaired = loadMuseumPlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.plan.guests, SLEEPS.river);
  assert.equal(repaired.plan.season, 'shoulder');
  assert.equal(repaired.plan.setting, 'indoor');
  assert.equal(repaired.plan.stroller, 'stroller');
  assert.deepEqual(repaired.plan.venueIds, ['byu-moa']);
  assert.equal(repaired.plan.note, 'Sit with the group.');

  const exploding: MuseumStorage = {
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
  assert.equal(loadMuseumPlan(exploding, 'river', 6).plan.season, 'summer');
  assert.doesNotThrow(() => saveMuseumPlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetMuseumPlan(exploding, 'river', 6));
  assert.equal(loadMuseumPlan(null, 'ranch', 6).saved, false);
  assert.equal(loadMuseumPlan(null, 'ranch', 6).plan.season, 'summer');
});

test('cultural day sheet lists saved museums, the group, and the published stay', () => {
  const sheet = formatCulturalDaySheet({
    house: 'lindon',
    month: 8,
    guests: 9,
    category: 'art_campus',
    setting: 'indoor',
    pace: 'half_day',
    stroller: 'stroller',
    venueIds: ['byu-moa', 'not-a-museum'],
    note: 'Bring layers for campus. Tickets are $20.',
  });
  assert.match(sheet, /Cultural Day Sheet/);
  assert.match(sheet, /Lindon House/);
  assert.match(sheet, /Season: Summer \(June through August\)/);
  assert.match(sheet, /^Guests: 9$/m);
  assert.match(sheet, new RegExp(`Published stay: ${SLEEPS.lindon}`));
  assert.match(sheet, new RegExp(`Published stay check-in: ${MUSEUM_CHECK_IN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.match(sheet, /BYU Museum of Art \(MOA\)/);
  assert.match(sheet, /google\.com\/maps\/search\//);
  assert.match(sheet, /covered porch/);
  assert.match(sheet, /coffee station/);
  assert.match(sheet, /Bring layers for campus/);
  assert.match(sheet, /Groups of 10 or more/);
  assert.doesNotMatch(sheet, /This group is 10 or more/);
  assert.doesNotMatch(sheet, /not-a-museum/);
  assert.doesNotMatch(sheet, /\$20/);
  assert.doesNotMatch(sheet, BOOKING);
  assert.doesNotMatch(sheet, /hot tub/i);

  const big = formatCulturalDaySheet({ house: 'ranch', month: 6, guests: 10, venueIds: ['ashton-gardens'] });
  assert.match(big, /^Guests: 10$/m);
  assert.match(big, new RegExp(MUSEUM_LARGE_GROUP_NOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(big, new RegExp(MUSEUM_LARGE_GROUP_ACTIVE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(big, /Thanksgiving Point Ashton Gardens/);
  assert.match(big, /Warm-afternoon outdoor/i);
  assert.match(big, /pergola hot tub/);
  assert.doesNotMatch(big, /barrel sauna/i);
  assert.equal(MUSEUM_LARGE_GROUP, 10);

  const winter = formatCulturalDaySheet({
    house: 'river',
    month: 1,
    guests: 80,
    venueIds: ['ashton-gardens', 'bean-life-science'],
    note: 'The fenced yard can wait. Unload in the heated game garage.',
  });
  assert.match(winter, new RegExp(`^Guests: ${SLEEPS.river}$`, 'm'));
  assert.match(winter, /Season: Winter/);
  assert.match(winter, /This group is 10 or more/);
  assert.match(winter, /Seasonal outdoor stop/);
  assert.match(winter, /heated game garage/);
  assert.match(winter, /Main Lodge/);
  assert.doesNotMatch(winter, /fenced yard/);
  assert.doesNotMatch(winter, /pool table/);
  assertOnlyPublishedClocks(winter);

  const empty = formatCulturalDaySheet({ house: 'together', month: 4 });
  assert.match(empty, /Season: Shoulder/);
  assert.match(empty, /No museums saved yet/);
  assert.match(empty, /leaves the Lindon House out/);
  assert.match(empty, /^Guests: 4$/m);
  assert.doesNotMatch(empty, /coffee station/);
  assert.doesNotMatch(empty, /stone fireplace/);
});

test('SSR render exposes the guide root for all four houses', () => {
  for (const house of MUSEUM_HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-museums-campus-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer"/);
    assert.match(html, /data-category="all"/);
    assert.match(html, /data-setting="all"/);
    assert.match(html, /data-pace="all"/);
    assert.match(html, /data-stroller="all"/);
    assert.match(html, /data-guests="4"/);
    assert.match(html, /data-large-group="no"/);
    assert.match(html, /data-venues="11"/);
    assert.match(html, new RegExp(`data-sleeps="${museumSleepCap(house)}"`));
    assert.match(html, /outdoor gardens/i);
    assert.match(html, /google\.com\/maps\/search\/\?api=1(?:&|&amp;)query=/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /Copy Cultural Day Sheet/);
    assert.match(html, />\s*Reset\s*</);
    assert.match(html, /Stroller and step-free/);
    assert.match(html, /Half day/);
    assert.match(html, /Full day/);
    assert.match(html, /Groups of 10 or more/);
    assert.equal(html.includes('BYU Museum of Art'), true);
    assert.equal(html.includes('Monte L. Bean Life Science Museum'), true);
    assert.equal(html.includes('Museum of Peoples and Cultures'), true);
    assert.equal(html.includes('Museum of Ancient Life'), true);
    assert.equal(html.includes('Ashton Gardens'), true);
    assert.equal(html.includes('Butterfly Biosphere'), true);
    assert.equal(html.includes('Curiosity Museum'), true);
    assert.equal(html.includes('Hutchings Museum'), true);
    assert.equal(html.includes('Provo Pioneer Village'), true);
    assert.equal(html.includes('Crandall Historical Printing Museum'), true);
    assert.equal(html.includes('Park City Museum'), true);
    assert.equal(html.includes('Alf Engen Ski Museum'), true);
    assert.doesNotMatch(html, AMENITY_BAN[house]);
    assert.doesNotMatch(html, BOOKING);
    assert.doesNotMatch(html, PRICE);
    assert.doesNotMatch(html, PHONE);
    assert.doesNotMatch(html, RATING);
    assertOnlyPublishedClocks(html);
  }
  const winter = renderHouse('river', 12);
  assert.match(winter, /data-season="winter"/);
  assert.match(winter, /Seasonal outdoor/);
  assert.match(winter, /heated game garage/);
  assert.doesNotMatch(winter, /fenced yard/);
  const shoulder = renderHouse('ranch', 4);
  assert.match(shoulder, /data-season="shoulder"/);
  assert.match(shoulder, /pergola hot tub/);
  assert.doesNotMatch(shoulder, /barrel sauna/);
  const lindon = renderHouse('lindon', 1);
  assert.match(lindon, /data-season="winter"/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /covered porch/);
  assert.doesNotMatch(lindon, /hot tub/);
  const auto = renderToStaticMarkup(createElement(UtahMuseumsCampusGuide, {}));
  assert.match(auto, /data-bot="utah-museums-campus-guide"/);
  assert.match(auto, /data-house="together"/);
  assert.match(auto, new RegExp(`data-season="${monthToMuseumSeason()}"`));
  assert.match(auto, /River and Ranch Together/);
  assert.match(auto, /leaves the Lindon House out/);
  assert.match(uiSource, /export type UtahMuseumsCampusGuideProps = \{/);
  assert.match(uiSource, /house\?: MuseumsHouseScope/);
  assert.match(uiSource, /month\?: number/);
  assert.match(uiSource, /export function UtahMuseumsCampusGuide\(\{ house = 'together', month \}: UtahMuseumsCampusGuideProps\)/);
  assert.match(uiSource, /data-bot="utah-museums-campus-guide"/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(libSource, /uml-utah-museums-campus-v1/);
});
