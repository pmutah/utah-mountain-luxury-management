import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahLiveArtsGuide } from '../components/UtahLiveArtsGuide.tsx';
import {
  ARTS_GUESTS_PER_BLANKET,
  ARTS_GUESTS_PER_VEHICLE,
  ARTS_HOUSES,
  ARTS_HOUSE_LABEL,
  ARTS_SCHEDULE_NOTICE,
  ARTS_SEASONS,
  ARTS_SEASON_PROFILE,
  ARTS_SETTINGS,
  ARTS_STORAGE_PREFIX,
  UTAH_ARTS_VENUES,
  artsPublicCopy,
  artsReturnText,
  artsSleepCap,
  artsStorageKey,
  buildArtsEveningKit,
  formatArtsEveningSheet,
  loadArtsPlan,
  monthToArtsSeason,
  resetArtsPlan,
  saveArtsPlan,
  scrubArtsNote,
  venueSeasonNote,
  type ArtsHouseScope,
  type ArtsSeason,
  type ArtsStorage,
} from './utah-live-arts.ts';

const libSource = readFileSync(new URL('./utah-live-arts.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahLiveArtsGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}\b)[\s.-]?\d{3}[\s.-]?\d{4}/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b)/i;
const SHOWTIME = /\b\d{1,2}:\d{2}\b|\b(?:curtain|showtimes?)\b/i;
const DATED = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
const RATING = /\b(?:rated|reviews?|stars?)\b|\b\d(?:\.\d)?\s*\/\s*5\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;

const AMENITY_BAN: Record<ArtsHouseScope, RegExp> = {
  river: /pool table|\barcade\b|game room|casita|fenced yard|pergola|stone fireplace|residential kitchen|barrel sauna|\bsauna\b|septic|EV charger/i,
  ranch: /hot tub|Main Lodge|Rec Wing|stone fireplace|residential kitchen|barrel sauna|\bsauna\b|septic|EV charger|riverfront/i,
  lindon: /hot tub|pool table|\barcade\b|game room|casita|Main Lodge|Rec Wing|barrel sauna|\bsauna\b|septic|EV charger|riverfront|pergola/i,
  together: /stone fireplace|residential kitchen|fenced yard|barrel sauna|\bsauna\b|septic|EV charger/i,
};

function memory(): ArtsStorage & { data: Map<string, string> } {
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

function renderHouse(house: ArtsHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahLiveArtsGuide, month === undefined ? { house } : { house, month }));
}

test('monthToArtsSeason maps summer, shoulder, winter, and falls back', () => {
  const expected: Record<number, ArtsSeason> = {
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
    assert.equal(monthToArtsSeason(Number(month)), season);
  }
  assert.equal(monthToArtsSeason(0), 'summer');
  assert.equal(monthToArtsSeason(13), 'summer');
  assert.equal(monthToArtsSeason(6.5), 'summer');
  assert.equal(monthToArtsSeason(Number.NaN), 'summer');
  assert.equal(monthToArtsSeason(), monthToArtsSeason(new Date().getMonth() + 1));
  assert.match(ARTS_SEASON_PROFILE.summer.summary, /open-air/i);
  assert.match(ARTS_SEASON_PROFILE.summer.summary, /cooling layer/i);
  assert.match(ARTS_SEASON_PROFILE.shoulder.summary, /indoor/i);
  assert.match(ARTS_SEASON_PROFILE.shoulder.summary, /outdoor/i);
  assert.match(ARTS_SEASON_PROFILE.winter.summary, /indoor/i);
  assert.match(ARTS_SEASON_PROFILE.winter.summary, /closed for winter/i);
  for (const season of ARTS_SEASONS) {
    assert.doesNotMatch(ARTS_SEASON_PROFILE[season].summary, DATED);
    assert.doesNotMatch(ARTS_SEASON_PROFILE[season].span, /\d/);
  }
});

test('evening kit clamps guests to published sleep caps and splits outdoor from indoor packing', () => {
  assert.match(libSource, /import \{ SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.equal(artsSleepCap('river'), SLEEPS.river);
  assert.equal(artsSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(artsSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(artsSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(artsSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  const together = buildArtsEveningKit('together', 99, 'outdoor');
  assert.equal(together.guests, SLEEPS_TOGETHER);
  assert.equal(together.sleepCap, SLEEPS_TOGETHER);
  assert.equal(together.lawnChairs, SLEEPS_TOGETHER);
  assert.equal(together.jackets, SLEEPS_TOGETHER);
  assert.equal(together.blankets, Math.max(1, Math.ceil(SLEEPS_TOGETHER / ARTS_GUESTS_PER_BLANKET)));
  assert.equal(together.vehicles, Math.max(1, Math.ceil(SLEEPS_TOGETHER / ARTS_GUESTS_PER_VEHICLE)));
  assert.ok(together.vehicles < together.guests);

  assert.equal(buildArtsEveningKit('river', 100, 'indoor').guests, SLEEPS.river);
  assert.equal(buildArtsEveningKit('ranch', 100, 'all').guests, SLEEPS.ranch);
  assert.equal(buildArtsEveningKit('lindon', '100', 'outdoor').guests, SLEEPS.lindon);
  assert.equal(buildArtsEveningKit('lindon', 0, 'all').guests, 1);
  assert.equal(buildArtsEveningKit('ranch', -4, 'indoor').guests, 1);
  assert.equal(buildArtsEveningKit('river', 'many', 'outdoor').guests, 4);
  assert.equal(buildArtsEveningKit('river', 20.5, 'indoor').guests, 21);
  assert.equal(buildArtsEveningKit('river', 21.6, 'indoor').guests, SLEEPS.river);
  assert.equal(buildArtsEveningKit('nope', 3, 'outdoor').sleepCap, SLEEPS_TOGETHER);

  const outdoor = buildArtsEveningKit('river', 10, 'outdoor');
  const indoor = buildArtsEveningKit('river', 10, 'indoor');
  const mixed = buildArtsEveningKit('river', 10, 'nope');
  assert.equal(outdoor.guests, 10);
  assert.equal(outdoor.lawnChairs, 10);
  assert.equal(outdoor.blankets, Math.max(1, Math.ceil(10 / ARTS_GUESTS_PER_BLANKET)));
  assert.equal(outdoor.jackets, 10);
  assert.equal(outdoor.vehicles, Math.max(1, Math.ceil(10 / ARTS_GUESTS_PER_VEHICLE)));
  assert.match(outdoor.packingCue, /low-back lawn chair/i);
  assert.match(outdoor.packingCue, /picnic blankets/i);
  assert.match(outdoor.packingCue, /warm dusk jacket/i);
  assert.equal(indoor.lawnChairs, 0);
  assert.equal(indoor.blankets, 0);
  assert.equal(indoor.jackets, 10);
  assert.match(indoor.packingCue, /Leave low-back lawn chairs and picnic blankets at the house/i);
  assert.equal(mixed.setting, 'all');
  assert.equal(mixed.lawnChairs, 10);
  assert.notEqual(outdoor.quietReturn, buildArtsEveningKit('lindon', 10, 'outdoor').quietReturn);
});

test('house return cues do not leak another house amenities', () => {
  const river = artsReturnText('river');
  const ranch = artsReturnText('ranch');
  const lindon = artsReturnText('lindon');
  const together = artsReturnText('together');

  assert.match(river, /short hop down the canyon from Sundance/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /hot tub/);
  assert.match(river, /after 10 PM/);
  assert.match(river, /quiet cutoff/);
  assert.doesNotMatch(river, AMENITY_BAN.river);

  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /SCERA Shell/);
  assert.match(ranch, /Hale Center Theater/);
  assert.match(ranch, /casita/);
  assert.match(ranch, /game room/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /arcade/);
  assert.match(ranch, /late at night/);
  assert.doesNotMatch(ranch, AMENITY_BAN.ranch);
  assert.doesNotMatch(ranch, /Lindon House/);

  assert.match(lindon, /SCERA Shell/);
  assert.match(lindon, /Hale Center Theater/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /residential kitchen/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /after 10 PM/);
  assert.doesNotMatch(lindon, AMENITY_BAN.lindon);

  assert.match(together, /excludes the Lindon House/);
  assert.match(together, /Sundance/);
  assert.match(together, /Heber/);
  assert.match(together, /Orem/);
  assert.match(together, /Provo/);
  assert.match(together, /Main Lodge/);
  assert.match(together, /Rec Wing/);
  assert.match(together, /hot tub/);
  assert.match(together, /casita/);
  assert.match(together, /game room/);
  assert.match(together, /pool table/);
  assert.match(together, /arcade/);
  assert.doesNotMatch(together, AMENITY_BAN.together);

  for (const house of ARTS_HOUSES) {
    for (const setting of ARTS_SETTINGS) {
      const kit = buildArtsEveningKit(house, 4, setting);
      assert.equal(artsReturnText(house).includes(kit.quietReturn), true);
      assert.doesNotMatch(kit.packingCue, /hot tub|pool table|sauna|fireplace|casita|septic|EV charger/i);
    }
  }
});

test('catalog and render copy stay free of phones, prices, showtimes, ratings, and booking language', () => {
  const copy = artsPublicCopy();
  assert.match(copy, /Sundance Summer Theatre/);
  assert.match(copy, /SCERA Shell Outdoor Theatre/);
  assert.match(copy, /Hale Center Theater Orem/);
  assert.match(copy, /Covey Center for the Arts/);
  assert.match(copy, /Velour Live Music Gallery/);
  assert.match(copy, /BYU Performing Arts/);
  assert.match(copy, /Heber Valley Concerts in the Park/);
  assert.doesNotMatch(copy, PHONE);
  assert.doesNotMatch(copy, PRICE);
  assert.doesNotMatch(copy, SHOWTIME);
  assert.doesNotMatch(copy, DATED);
  assert.doesNotMatch(copy, RATING);
  assert.doesNotMatch(copy, BOOKING);
  assert.doesNotMatch(copy, SECRET);
  for (const item of UTAH_ARTS_VENUES) {
    assert.doesNotMatch(item.name, /\d/);
    assert.doesNotMatch(item.area, /\d/);
    assert.doesNotMatch(item.corridor, /\d/);
    for (const season of ARTS_SEASONS) {
      assert.doesNotMatch(venueSeasonNote(item, season), /\d/);
      assert.doesNotMatch(venueSeasonNote(item, season), SHOWTIME);
    }
  }
  const html = renderHouse('together', 7);
  assert.doesNotMatch(html, PHONE);
  assert.doesNotMatch(html, PRICE);
  assert.doesNotMatch(html, SHOWTIME);
  assert.doesNotMatch(html, RATING);
  assert.doesNotMatch(html, BOOKING);
  assert.doesNotMatch(html, SECRET);
});

test('schedule and Sunday notice is in the render and the plain-text sheet', () => {
  assert.match(ARTS_SCHEDULE_NOTICE, /no Sunday performances/);
  assert.match(ARTS_SCHEDULE_NOTICE, /current calendar and seating rules/);
  for (const house of ARTS_HOUSES) {
    const html = renderHouse(house, 8);
    assert.match(html, /Schedule, Tickets/);
    assert.match(html, /Sunday Notice/);
    assert.match(html, /no Sunday performances/);
    assert.match(html, /current calendar and seating rules/);
    const sheet = formatArtsEveningSheet({ house, month: 8 });
    assert.match(sheet, /Schedule, Tickets & Sunday Notice/);
    assert.match(sheet, /no Sunday performances/);
    assert.match(sheet, /current calendar and seating rules/);
  }
});

test('Google Maps search links are valid and free of phones, prices, and addresses', () => {
  assert.equal(UTAH_ARTS_VENUES.length, 7);
  assert.equal(new Set(UTAH_ARTS_VENUES.map((item) => item.id)).size, 7);
  assert.equal(UTAH_ARTS_VENUES.filter((item) => item.setting === 'outdoor').length, 3);
  assert.equal(UTAH_ARTS_VENUES.filter((item) => item.setting === 'indoor').length, 4);
  for (const item of UTAH_ARTS_VENUES) {
    const url = new URL(item.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), item.query);
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.query, PRICE);
    assert.doesNotMatch(item.query, PHONE);
    assert.doesNotMatch(item.query, /\b(?:street|avenue|boulevard|court|lane|circle)\b/i);
    assert.doesNotMatch(item.mapUrl, /%24/);
  }
});

test('scrubArtsNote strips phones, prices, codes, passwords, booking words, and wrong-house amenities', () => {
  assert.equal(
    scrubArtsNote('Bring a warm jacket for the canyon drive.', 'lindon'),
    'Bring a warm jacket for the canyon drive.',
  );
  assert.equal(
    scrubArtsNote('Text 801-555-0199 when you arrive. Bring chairs.', 'river'),
    'Bring chairs.',
  );
  assert.equal(
    scrubArtsNote('Call (801) 555-0144 tonight. Bring chairs.', 'ranch'),
    'Bring chairs.',
  );
  assert.equal(scrubArtsNote('Tickets are $18. Bring chairs.', 'together'), 'Bring chairs.');
  assert.equal(scrubArtsNote('Seats were 40 dollars. Bring chairs.', 'lindon'), 'Bring chairs.');
  assert.equal(scrubArtsNote('Door code is 4488. Bring a jacket.', 'river'), 'Bring a jacket.');
  assert.equal(scrubArtsNote('Wi-Fi password is alpine. Bring a jacket.', 'lindon'), 'Bring a jacket.');
  assert.equal(scrubArtsNote('Please book now. Bring chairs.', 'ranch'), 'Bring chairs.');
  assert.equal(scrubArtsNote('Instantly book the row. Bring chairs.', 'river'), 'Bring chairs.');
  assert.equal(scrubArtsNote('Pay now to hold a spot. Bring chairs.', 'together'), 'Bring chairs.');
  assert.equal(scrubArtsNote('We will charge a fee later. Bring chairs.', 'lindon'), 'Bring chairs.');
  assert.equal(scrubArtsNote("We'll charge the card. Bring chairs.", 'ranch'), 'Bring chairs.');
  assert.equal(
    scrubArtsNote('Use the pool table after the show. Keep voices low.', 'river'),
    'Keep voices low.',
  );
  assert.equal(
    scrubArtsNote('Use the pool table after the show. Keep voices low.', 'ranch'),
    'Use the pool table after the show. Keep voices low.',
  );
  assert.equal(scrubArtsNote('Soak in the hot tub. Steep tea.', 'lindon'), 'Steep tea.');
  assert.equal(
    scrubArtsNote('Soak in the hot tub. Keep canyon voices low.', 'river'),
    'Soak in the hot tub. Keep canyon voices low.',
  );
  assert.equal(
    scrubArtsNote('The fenced yard is quiet. Unwind in the Main Lodge.', 'river'),
    'Unwind in the Main Lodge.',
  );
  assert.equal(
    scrubArtsNote('The fenced yard is quiet. Steep tea inside.', 'lindon'),
    'The fenced yard is quiet. Steep tea inside.',
  );
  assert.equal(scrubArtsNote('The EV charger is free. Use the casita.', 'ranch'), 'Use the casita.');
  assert.match(scrubArtsNote('The EV charger is by the drive. Soak in the hot tub.', 'river'), /EV charger/);
  assert.equal(scrubArtsNote('Mind the septic tank. Use the game room.', 'ranch'), 'Use the game room.');
  assert.equal(scrubArtsNote('Fire the barrel sauna. Bring a jacket.', 'ranch'), 'Bring a jacket.');
  assert.match(scrubArtsNote('Fire the barrel sauna. Bring a jacket.', 'river'), /barrel sauna/);
  assert.equal(
    scrubArtsNote('Head to the Lindon House for tea. The Ranch game room is open.', 'together'),
    'The Ranch game room is open.',
  );
  assert.equal(scrubArtsNote(42, 'river'), '');
});

test('storage keys stay per house, corrupt JSON falls back, and reset clears one house', () => {
  const store = memory();
  saveArtsPlan(store, {
    house: 'river',
    season: 'summer',
    guests: 8,
    setting: 'outdoor',
    venueIds: ['sundance-summer-theatre'],
    note: 'Canyon night.',
  });
  saveArtsPlan(store, {
    house: 'ranch',
    season: 'winter',
    guests: 3,
    setting: 'indoor',
    venueIds: ['velour'],
    note: 'Acoustic set.',
  });
  assert.equal(artsStorageKey('lindon'), `${ARTS_STORAGE_PREFIX}:lindon`);
  assert.equal(artsStorageKey('river'), 'uml-utah-live-arts-v1:river');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-live-arts-v1:river'), true);
  assert.equal(store.data.has('uml-utah-live-arts-v1:ranch'), true);

  const loaded = loadArtsPlan(store, 'river', 1);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.plan.season, 'summer');
  assert.equal(loaded.plan.guests, 8);
  assert.equal(loaded.plan.setting, 'outdoor');
  assert.deepEqual(loaded.plan.venueIds, ['sundance-summer-theatre']);
  assert.equal(loaded.plan.note, 'Canyon night.');

  store.data.set('uml-utah-live-arts-v1:lindon', '{');
  const broken = loadArtsPlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.plan.season, 'summer');
  assert.equal(broken.plan.guests, 4);
  assert.deepEqual(broken.plan.venueIds, []);

  store.data.set(
    'uml-utah-live-arts-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter', guests: 9 }),
  );
  const wrongHouse = loadArtsPlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.season, 'shoulder');

  store.data.set('uml-utah-live-arts-v1:lindon', '[]');
  assert.equal(loadArtsPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-live-arts-v1:lindon', JSON.stringify({ v: 2, house: 'lindon', season: 'summer' }));
  assert.equal(loadArtsPlan(store, 'lindon', 11).plan.season, 'winter');

  const fresh = resetArtsPlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-live-arts-v1:river'), false);
  assert.equal(store.data.has('uml-utah-live-arts-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter');
  assert.equal(loadArtsPlan(store, 'ranch').plan.season, 'winter');
  assert.equal(loadArtsPlan(store, 'ranch').plan.guests, 3);

  const repair = memory();
  repair.data.set(
    artsStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'shoulder',
      setting: 'indoor',
      guests: 50,
      venueIds: ['covey-center', 'fake'],
      note: 'Call 801-555-0199 tonight. Sit near the aisle.',
    }),
  );
  const repaired = loadArtsPlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.plan.guests, SLEEPS.river);
  assert.equal(repaired.plan.season, 'shoulder');
  assert.equal(repaired.plan.setting, 'indoor');
  assert.deepEqual(repaired.plan.venueIds, ['covey-center']);
  assert.equal(repaired.plan.note, 'Sit near the aisle.');

  const exploding: ArtsStorage = {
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
  assert.equal(loadArtsPlan(exploding, 'river', 6).plan.season, 'summer');
  assert.doesNotThrow(() => saveArtsPlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetArtsPlan(exploding, 'river', 6));
  assert.equal(loadArtsPlan(null, 'ranch', 6).saved, false);
  assert.equal(loadArtsPlan(null, 'ranch', 6).plan.season, 'summer');
});

test('plain-text sheet includes saved venues, guest count, and season', () => {
  const sheet = formatArtsEveningSheet({
    house: 'lindon',
    season: 'summer',
    guests: 9,
    setting: 'outdoor',
    venueIds: ['scera-shell', 'not-a-venue'],
    note: 'Bring blankets to the lawn. Tickets are $20.',
  });
  assert.match(sheet, /Lindon House/);
  assert.match(sheet, /Season: Summer \(June through August\)/);
  assert.match(sheet, /cooling layer/i);
  assert.match(sheet, /^Guests: 9$/m);
  assert.match(sheet, new RegExp(`Published stay: ${SLEEPS.lindon}`));
  assert.match(sheet, /SCERA Shell Outdoor Theatre/);
  assert.match(sheet, /Beloved summer lawn-chair amphitheater in Orem/);
  assert.match(sheet, /Low-back lawn chairs: 9/);
  assert.match(sheet, /Bring blankets to the lawn/);
  assert.match(sheet, /google\.com\/maps\/search\//);
  assert.match(sheet, /no Sunday performances/);
  assert.doesNotMatch(sheet, /not-a-venue/);
  assert.doesNotMatch(sheet, /\$20/);
  assert.doesNotMatch(sheet, BOOKING);

  const winter = formatArtsEveningSheet({
    house: 'river',
    season: 'winter',
    guests: 80,
    setting: 'indoor',
    venueIds: ['velour', 'sundance-summer-theatre'],
  });
  assert.match(winter, new RegExp(`^Guests: ${SLEEPS.river}$`, 'm'));
  assert.match(winter, /Season: Winter/);
  assert.match(winter, /closed for winter/i);
  assert.match(winter, /Velour Live Music Gallery/);
  assert.match(winter, /Sundance Summer Theatre/);
  assert.match(winter, /Low-back lawn chairs: 0/);
  assert.match(winter, /Picnic blankets: 0/);
  assert.match(winter, /Provo Canyon River House/);
  assert.match(winter, /Main Lodge/);
  assert.doesNotMatch(winter, /pool table/);
});

test('SSR render exposes the guide root for all four houses', () => {
  for (const house of ARTS_HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-live-arts-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer"/);
    assert.match(html, new RegExp(`data-sleeps="${artsSleepCap(house)}"`));
    assert.match(html, /data-guests="4"/);
    assert.match(html, /cooling layer/i);
    assert.match(html, /google\.com\/maps\/search\/\?api=1(?:&|&amp;)query=/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /Copy Evening Plan/);
    assert.match(html, />\s*Reset\s*</);
    assert.match(html, /Outdoor Amphitheater/);
    assert.match(html, /Indoor Stage &amp; Music/);
    assert.equal(html.includes(ARTS_HOUSE_LABEL[house]), true);
    assert.doesNotMatch(html, AMENITY_BAN[house]);
    assert.doesNotMatch(html, BOOKING);
    assert.doesNotMatch(html, PRICE);
  }
  const winter = renderHouse('river', 12);
  assert.match(winter, /data-season="winter"/);
  assert.match(winter, /closed for winter/i);
  const shoulder = renderHouse('ranch', 4);
  assert.match(shoulder, /data-season="shoulder"/);
  const auto = renderToStaticMarkup(createElement(UtahLiveArtsGuide, {}));
  assert.match(auto, /data-bot="utah-live-arts-guide"/);
  assert.match(auto, /data-house="together"/);
  assert.match(auto, new RegExp(`data-season="${monthToArtsSeason()}"`));
  assert.match(auto, /River \+ Ranch Together/);
});

test('component source keeps the props signature, data-bot, and localStorage adapter', () => {
  assert.match(uiSource, /export type UtahLiveArtsGuideProps = \{/);
  assert.match(uiSource, /house\?: ArtsHouseScope/);
  assert.match(uiSource, /month\?: number/);
  assert.match(uiSource, /export function UtahLiveArtsGuide\(\{ house = 'together', month \}: UtahLiveArtsGuideProps\)/);
  assert.match(uiSource, /data-bot="utah-live-arts-guide"/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(uiSource, /target="_blank"/);
  assert.match(uiSource, /rel="noopener noreferrer"/);
  assert.match(libSource, /uml-utah-live-arts-v1/);
  assert.equal(ARTS_STORAGE_PREFIX, 'uml-utah-live-arts-v1');
});
