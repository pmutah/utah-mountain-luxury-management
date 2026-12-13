import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahMakerStudiosGuide } from '../components/UtahMakerStudiosGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  MAKER_AUDIENCES,
  MAKER_HOUSES,
  MAKER_KILN_NOTICE,
  MAKER_MEDIA,
  MAKER_NOTE_LIMIT,
  MAKER_SAFETY_NOTICE,
  MAKER_STORAGE_KEY,
  MAKER_STORAGE_LIMIT,
  MAKER_STORAGE_VERSION,
  MAKER_WINDOW_LABEL,
  MAKER_ZONES,
  UTAH_MAKER_STUDIOS,
  clampMakerGroup,
  createMakerDraft,
  formatMakerDaySheet,
  loadMakerDraft,
  makerAmenityLeaks,
  makerCopyIssues,
  makerHousePublicCopy,
  makerMapsSearchUrl,
  makerSleeps,
  makerStaging,
  makerStayLine,
  makerStorageKey,
  makerStudiosFor,
  monthToMakerWindow,
  publishedMakerClocks,
  resetMakerDraft,
  saveMakerDraft,
  scrubMakerNote,
  toggleMakerStudio,
  type MakerStorage,
  type MakerStudiosHouseScope,
} from './utah-maker-studios.ts';

const DOLLAR = String.fromCharCode(36);

function memory(): MakerStorage & { data: Map<string, string> } {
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

function render(house: MakerStudiosHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahMakerStudiosGuide, { house, month }));
}

function assertClean(text: string, house: MakerStudiosHouseScope, label: string) {
  assert.deepEqual(makerCopyIssues(text), [], `${label} issues`);
  assert.deepEqual(makerAmenityLeaks(house, text), [], `${label} amenities`);
  assert.equal(text.includes(DOLLAR), false, `${label} price`);
  assert.doesNotMatch(text, /801-\d|435-\d|385-\d/, `${label} phone`);
  assert.doesNotMatch(text, /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i, `${label} booking`);
  assert.doesNotMatch(text, /\b\d(?:\.\d)?\s*stars?\b/i, `${label} rating`);
  assert.doesNotMatch(text, /\b\d{1,6}\s+[A-Za-z]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln)\b/i, `${label} address`);
}

test('monthToMakerWindow maps the four studio seasons and the summer fallback', () => {
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToMakerWindow(month), 'winter', String(month));
  for (const month of [4, 5]) assert.equal(monthToMakerWindow(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToMakerWindow(month), 'summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToMakerWindow(month), 'autumn', String(month));
  assert.equal(monthToMakerWindow(), 'summer');
  assert.equal(monthToMakerWindow(undefined), 'summer');
  assert.equal(monthToMakerWindow(0), 'summer');
  assert.equal(monthToMakerWindow(13), 'summer');
  assert.equal(monthToMakerWindow(-4), 'summer');
  assert.equal(monthToMakerWindow(1.5), 'summer');
  assert.equal(monthToMakerWindow(Number.NaN), 'summer');
  assert.match(MAKER_WINDOW_LABEL.winter, /cozy indoor studio season/i);
  assert.match(MAKER_WINDOW_LABEL.spring, /canyon-thaw creative getaway/i);
  assert.match(MAKER_WINDOW_LABEL.summer, /resort-studio peak and advance booking window/i);
  assert.match(MAKER_WINDOW_LABEL.autumn, /foliage-drive and studio pairing/i);
  assert.doesNotMatch(Object.values(MAKER_WINDOW_LABEL).join(' '), /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i);
});

test('group size clamps to published sleeps and together leaves Lindon out', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(makerSleeps('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(makerSleeps('river'), SLEEPS.river);
  assert.equal(makerSleeps('ranch'), SLEEPS.ranch);
  assert.equal(makerSleeps('lindon'), SLEEPS.lindon);
  assert.equal(makerSleeps('together'), SLEEPS_TOGETHER);
  assert.equal(makerSleeps('motel'), SLEEPS_TOGETHER);

  assert.equal(clampMakerGroup('river', 0), 1);
  assert.equal(clampMakerGroup('river', -8), 1);
  assert.equal(clampMakerGroup('river', 1.8), 1);
  assert.equal(clampMakerGroup('river', '6'), 6);
  assert.equal(clampMakerGroup('river', Number.NaN), 4);
  assert.equal(clampMakerGroup('river', 'nope'), 4);
  assert.equal(clampMakerGroup('river', SLEEPS.river + 5), SLEEPS.river);
  assert.equal(clampMakerGroup('ranch', 100), SLEEPS.ranch);
  assert.equal(clampMakerGroup('lindon', 100), SLEEPS.lindon);
  assert.equal(clampMakerGroup('together', 100), SLEEPS_TOGETHER);
  assert.equal(createMakerDraft({ house: 'motel', group: 9 }).house, 'together');
  assert.equal(createMakerDraft({ house: 'motel', group: 9 }).group, 9);

  for (const house of MAKER_HOUSES) {
    const max = makerSleeps(house);
    assert.equal(clampMakerGroup(house, max), max);
    assert.equal(clampMakerGroup(house, 1), 1);
    const sheet = formatMakerDaySheet({ house, group: max + 3, month: 7 });
    assert.match(sheet, new RegExp(`Studio group: ${max}`));
    assert.match(sheet, new RegExp(`Up to ${max} guests`));
    assert.doesNotMatch(sheet, new RegExp(`Studio group: ${max + 3}`));
  }
});

test('return notes stay on the house that has the amenity', () => {
  const river = makerStaging('river').lines.join(' ');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /3 EV chargers/);
  assert.match(river, /septic/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|brick fireplace|stone fireplace|covered porch|coffee station|Lindon House/i);

  const ranch = makerStaging('ranch').lines.join(' ');
  assert.match(ranch, /main kitchen/i);
  assert.match(ranch, /dining/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /fenced yard/i);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|septic|EV charger|riverfront|game garage|Main Lodge|Rec Wing|Lindon House/i);

  const lindon = makerStaging('lindon').lines.join(' ');
  assert.match(lindon, /coffee station/i);
  assert.match(lindon, /dining table/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /fenced yard/i);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|EV charger|game room|pool table|arcade|swimwear|septic|casita|pergola|game garage|brick fireplace/i);

  const together = makerStaging('together').lines.join(' ');
  assert.match(together, /River House and the Ranch House only/);
  assert.match(together, /shuttle/i);
  assert.match(together, /Split the group/);
  assert.match(together, /Main Lodge/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /3 EV chargers/);
  assert.match(together, /septic/i);
  assert.match(together, /casita/i);
  assert.match(together, /pool table/i);
  assert.match(together, /arcade/i);
  assert.match(together, /pergola hot tub/i);
  assert.match(together, /brick fireplace/i);
  assert.match(together, /fenced yard/i);
  assert.doesNotMatch(together, /Lindon House|stone fireplace|covered porch|coffee station|swimwear/i);

  for (const house of MAKER_HOUSES) {
    const html = render(house, 8);
    assertClean(html, house, `staging render ${house}`);
    if (house === 'river') {
      assert.match(html, /heated game garage/i);
      assert.match(html, /barrel sauna/i);
      assert.match(html, /3 EV chargers/);
      assert.match(html, /septic/i);
      assert.doesNotMatch(html, /fenced yard|pool table|arcade|\bcasita\b|pergola|Lindon House/i);
    }
    if (house === 'ranch') {
      assert.match(html, /pool table/i);
      assert.match(html, /arcade/i);
      assert.match(html, /pergola/i);
      assert.match(html, /brick fireplace/i);
      assert.match(html, /fenced yard/i);
      assert.doesNotMatch(html, /barrel sauna|\bsauna\b|septic|EV charger|riverfront|game garage|Main Lodge|Rec Wing/i);
    }
    if (house === 'lindon') {
      assert.match(html, /coffee station/i);
      assert.match(html, /covered porch/i);
      assert.match(html, /stone fireplace/i);
      assert.match(html, /fenced yard/i);
      assert.doesNotMatch(html, /hot tub|\bsauna\b|EV charger|game room|swimwear/i);
    }
    if (house === 'together') {
      assert.match(html, /River House and the Ranch House only/);
      assert.match(html, /shuttle/i);
      assert.doesNotMatch(html, /Lindon House|stone fireplace|covered porch|coffee station|swimwear/i);
    }
  }
});

test('medium, audience, and travel-zone filters keep real studios and can go empty', () => {
  assert.deepEqual(
    UTAH_MAKER_STUDIOS.map((item) => item.id),
    [
      'sundance-art-studio',
      'downtown-provo-studios',
      'midway-heber-craft',
      'orem-lindon-pottery',
      'thanksgiving-point-classes',
      'park-city-main-street',
    ],
  );
  assert.match(UTAH_MAKER_STUDIOS[0]?.detail ?? '', /glassblowing/i);
  assert.match(UTAH_MAKER_STUDIOS[0]?.detail ?? '', /River House/);
  assert.match(UTAH_MAKER_STUDIOS[1]?.name ?? '', /Center Street/);
  assert.match(UTAH_MAKER_STUDIOS[1]?.name ?? '', /candle-pouring/i);
  assert.match(UTAH_MAKER_STUDIOS[2]?.name ?? '', /Swiss-heritage/i);
  assert.match(UTAH_MAKER_STUDIOS[3]?.detail ?? '', /rainy-day/i);
  assert.match(UTAH_MAKER_STUDIOS[4]?.name ?? '', /Thanksgiving Point/);
  assert.match(UTAH_MAKER_STUDIOS[5]?.detail ?? '', /Wasatch Back/);

  assert.equal(makerStudiosFor('all', 'all', 'all').length, 6);
  assert.equal(makerStudiosFor('nope', 'nope', 'nope').length, 6);
  for (const medium of MAKER_MEDIA) assert.ok(makerStudiosFor(medium, 'all', 'all').length > 0, medium);
  for (const audience of MAKER_AUDIENCES) assert.ok(makerStudiosFor('all', audience, 'all').length > 0, audience);
  for (const zone of MAKER_ZONES) assert.ok(makerStudiosFor('all', 'all', zone).length > 0, zone);

  assert.deepEqual(
    makerStudiosFor('pottery_ceramics', 'all', 'provo_canyon').map((item) => item.id),
    ['sundance-art-studio'],
  );
  assert.deepEqual(
    makerStudiosFor('glass_metal', 'all', 'park_city').map((item) => item.id),
    ['park-city-main-street'],
  );
  assert.deepEqual(
    makerStudiosFor('culinary_garden', 'kids_friendly', 'utah_valley').map((item) => item.id),
    ['thanksgiving-point-classes'],
  );
  assert.deepEqual(makerStudiosFor('culinary_garden', 'all', 'park_city'), []);
  assert.deepEqual(makerStudiosFor('glass_metal', 'kids_friendly', 'all'), []);
  assert.deepEqual(makerStudiosFor('candle_fiber_craft', 'all', 'heber_midway').map((item) => item.id), ['midway-heber-craft']);
  assert.ok(makerStudiosFor('pottery_ceramics', 'kids_friendly', 'utah_valley').some((item) => item.id === 'orem-lindon-pottery'));
});

test('kiln lead time and studio safety stay on the page and in the day sheet', () => {
  assert.match(MAKER_KILN_NOTICE, /advance class reservations/i);
  assert.match(MAKER_KILN_NOTICE, /kiln cooling/i);
  assert.match(MAKER_KILN_NOTICE, /next-day pickup|studio shipping/i);
  assert.match(MAKER_SAFETY_NOTICE, /closed-toe shoes/i);
  assert.match(MAKER_SAFETY_NOTICE, /natural-fiber clothing/i);
  assert.match(MAKER_SAFETY_NOTICE, /tie hair back/i);
  for (const house of MAKER_HOUSES) {
    const html = render(house, 7);
    assert.match(html, /data-bot="utah-maker-studios-kiln"/);
    assert.match(html, /data-bot="utah-maker-studios-safety"/);
    assert.ok(html.includes(MAKER_KILN_NOTICE), house);
    assert.ok(html.includes(MAKER_SAFETY_NOTICE), house);
    const sheet = formatMakerDaySheet({ house, month: 7, group: 4 });
    assert.ok(sheet.includes(MAKER_KILN_NOTICE), house);
    assert.ok(sheet.includes(MAKER_SAFETY_NOTICE), house);
    assert.ok(sheet.includes('Reservation and kiln pickup'));
    assert.ok(sheet.includes('Studio safety'));
    assertClean(sheet, house, `notice sheet ${house}`);
    assertClean(makerHousePublicCopy(house), house, `public ${house}`);
  }
});

test('map links are Google Maps searches without phones, prices, or street numbers', () => {
  for (const item of UTAH_MAKER_STUDIOS) {
    const parsed = new URL(item.url);
    assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
    assert.equal(parsed.searchParams.get('api'), '1');
    assert.equal(parsed.searchParams.get('query'), item.query);
    assert.equal(item.url, makerMapsSearchUrl(item.query));
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.url, /801-|435-|385-/);
    assert.equal(item.url.includes(DOLLAR), false);
    assert.doesNotMatch(decodeURIComponent(item.url), /\b\d{1,6}\s+[A-Za-z]+\s+(?:street|avenue|road|drive|lane|circle)\b/i);
    assert.doesNotMatch(item.url, /[?&]ll=|@\d/);
  }
  const html = render('together', 8);
  assert.equal(html.split('data-bot="utah-maker-studios-map"').length - 1, 6);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?/);
  assert.match(html, /data-studio="sundance-art-studio"/);
  assert.match(html, /data-studio="park-city-main-street"/);
  assert.doesNotMatch(html, /tel:/);
});

test('scrubMakerNote strips secrets, phones, prices, booking pitches, and wrong-house amenities', () => {
  const dirty = `See you after class. Call 801-555-1212 or 435-555-0199 or (385) 555-0148. Class is ${DOLLAR}85 and 25 dollars and USD 15. Door code 4491. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating. Open daily at 9:00 AM.`;
  const clean = scrubMakerNote(dirty, 'river');
  assert.match(clean, /See you after class/);
  assert.doesNotMatch(clean, /801|435|385|door code|wi-?fi|password|book now|instantly book|pay now|we will charge|5 star|9:00|open daily/i);
  assert.equal(clean.includes(DOLLAR), false);
  assert.deepEqual(makerCopyIssues(clean), []);

  assert.equal(scrubMakerNote('   ', 'river'), '');
  assert.equal(scrubMakerNote(42, 'river'), '');
  assert.equal(scrubMakerNote('Canyon ', 'river'), 'Canyon ');
  assert.equal(scrubMakerNote('Pool table after class.', 'river'), 'after class.');
  assert.equal(scrubMakerNote('Hot tub after class.', 'river'), 'Hot tub after class.');
  assert.equal(scrubMakerNote('Pergola hot tub after class.', 'ranch'), 'Pergola hot tub after class.');
  assert.equal(
    scrubMakerNote('The barrel sauna, septic, and 3 EV chargers sit on the riverfront.', 'ranch'),
    'The , , and sit on the .',
  );
  assert.doesNotMatch(
    scrubMakerNote('The barrel sauna, septic, and 3 EV chargers sit on the riverfront.', 'ranch'),
    /sauna|septic|EV charger|riverfront/i,
  );
  assert.equal(scrubMakerNote('Hot tub tonight.', 'lindon'), 'tonight.');
  assert.equal(scrubMakerNote('Pack swimwear for the game room.', 'lindon'), 'Pack for the .');
  assert.match(scrubMakerNote('Settle by the stone fireplace.', 'lindon'), /stone fireplace/i);
  const compound = scrubMakerNote('Meet at the Lindon House then use the stone fireplace.', 'together');
  assert.match(compound, /Meet at the then use the/);
  assert.doesNotMatch(compound, /Lindon House|stone fireplace/i);
  assert.match(scrubMakerNote('Barrel sauna after class.', 'together'), /Barrel sauna after class/i);

  const long = scrubMakerNote(`${'Canyon '.repeat(80)}day`, 'ranch');
  assert.ok(long.trim().length <= MAKER_NOTE_LIMIT);
  assert.match(long, /Canyon/);

  const sheet = formatMakerDaySheet({
    house: 'river',
    group: 5,
    window: 'winter',
    note: `${dirty} Pool table later.`,
    studioIds: ['sundance-art-studio'],
  });
  assert.match(sheet, /See you after class/);
  assert.doesNotMatch(sheet, /801-|pool table/i);
  assert.equal(sheet.includes(DOLLAR), false);
  assert.doesNotMatch(sheet, /book now/i);
});

test('storage is per house, recovers from corrupt or throwing stores, and resets one house', () => {
  assert.equal(MAKER_STORAGE_KEY, 'uml-utah-maker-studios-v1');
  assert.equal(makerStorageKey('ranch'), 'uml-utah-maker-studios-v1:ranch');
  const store = memory();
  store.setItem(makerStorageKey('river'), '{not json');
  const broken = loadMakerDraft(store, 'river', 11);
  assert.equal(broken.house, 'river');
  assert.equal(broken.window, 'winter');
  assert.equal(broken.group, 4);
  assert.equal(broken.medium, 'all');
  assert.equal(broken.audience, 'all');
  assert.equal(broken.zone, 'all');
  assert.deepEqual(broken.studioIds, []);
  assert.equal(broken.note, '');

  store.setItem(makerStorageKey('ranch'), '   ');
  assert.equal(loadMakerDraft(store, 'ranch', 4).window, 'spring');
  store.setItem(makerStorageKey('ranch'), JSON.stringify(null));
  assert.equal(loadMakerDraft(store, 'ranch', 8).group, 4);
  store.setItem(makerStorageKey('ranch'), '[]');
  assert.equal(loadMakerDraft(store, 'ranch', 10).window, 'autumn');
  store.setItem(makerStorageKey('ranch'), 'x'.repeat(MAKER_STORAGE_LIMIT + 1));
  assert.equal(loadMakerDraft(store, 'ranch', 6).window, 'summer');
  store.setItem(
    makerStorageKey('lindon'),
    JSON.stringify({ v: MAKER_STORAGE_VERSION, house: 'ranch', group: 9, note: 'nope' }),
  );
  const rejected = loadMakerDraft(store, 'lindon', 7);
  assert.equal(rejected.house, 'lindon');
  assert.equal(rejected.group, 4);
  assert.equal(rejected.note, '');
  assert.equal(rejected.window, 'summer');

  store.setItem(
    makerStorageKey('ranch'),
    JSON.stringify({ v: MAKER_STORAGE_VERSION, house: 'ranch', window: 'nope', group: 3, note: 'Valley day' }),
  );
  assert.equal(loadMakerDraft(store, 'ranch', 1).window, 'winter');
  assert.equal(loadMakerDraft(store, 'ranch', 1).note, 'Valley day');

  saveMakerDraft(
    store,
    createMakerDraft({
      house: 'river',
      window: 'autumn',
      medium: 'glass_metal',
      audience: 'couples_adults',
      zone: 'provo_canyon',
      group: 5,
      studioIds: ['sundance-art-studio', 'missing'],
      note: 'Call 801-555-1212. Canyon day.',
    }),
  );
  saveMakerDraft(
    store,
    createMakerDraft({
      house: 'lindon',
      window: 'summer',
      medium: 'culinary_garden',
      audience: 'kids_friendly',
      zone: 'utah_valley',
      group: 3,
      note: 'Lindon porch',
    }),
  );
  const lindonBefore = store.getItem(makerStorageKey('lindon'));
  saveMakerDraft(
    store,
    createMakerDraft({
      house: 'river',
      note: 'River only',
      group: 6,
      window: 'autumn',
      studioIds: ['sundance-art-studio', 'missing'],
    }),
  );
  assert.equal(store.getItem(makerStorageKey('lindon')), lindonBefore);

  const riverSaved = loadMakerDraft(store, 'river', 6);
  assert.equal(riverSaved.window, 'autumn');
  assert.equal(riverSaved.group, 6);
  assert.equal(riverSaved.note, 'River only');
  const rawRiver = store.getItem(makerStorageKey('river')) ?? '';
  assert.equal(rawRiver.includes('801-'), false);
  assert.equal(rawRiver.includes(DOLLAR), false);
  assert.match(rawRiver, /River only/);
  const parsed = JSON.parse(rawRiver) as { v: number; house: string; studioIds: string[]; window: string };
  assert.equal(parsed.v, MAKER_STORAGE_VERSION);
  assert.equal(parsed.house, 'river');
  assert.deepEqual(parsed.studioIds, ['sundance-art-studio']);
  assert.equal(parsed.window, 'autumn');

  const kept = loadMakerDraft(store, 'lindon', 1);
  assert.equal(kept.note, 'Lindon porch');
  assert.equal(kept.group, 3);
  assert.equal(kept.medium, 'culinary_garden');
  assert.equal(kept.audience, 'kids_friendly');
  assert.equal(kept.zone, 'utah_valley');
  assert.equal(kept.window, 'summer');

  const fresh = resetMakerDraft(store, 'river', 4);
  assert.equal(store.getItem(makerStorageKey('river')), null);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.window, 'spring');
  assert.equal(fresh.group, 4);
  assert.match(store.getItem(makerStorageKey('lindon')) ?? '', /Lindon porch/);

  const throwing: MakerStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('nope');
    },
  };
  assert.equal(loadMakerDraft(throwing, 'ranch', 5).window, 'spring');
  assert.doesNotThrow(() => saveMakerDraft(throwing, createMakerDraft({ house: 'ranch', month: 5 })));
  assert.equal(resetMakerDraft(throwing, 'ranch', 5).house, 'ranch');
  assert.equal(loadMakerDraft(null, 'together', 9).window, 'autumn');
  assert.deepEqual(toggleMakerStudio([], 'sundance-art-studio'), ['sundance-art-studio']);
  assert.deepEqual(toggleMakerStudio(['sundance-art-studio', 'park-city-main-street'], 'sundance-art-studio'), [
    'park-city-main-street',
  ]);
  assert.deepEqual(toggleMakerStudio(['nope'], 'nope'), []);
});

test('the creative day sheet lists the shortlist, the group, the window, and the return notes', () => {
  const sheet = formatMakerDaySheet({
    house: 'ranch',
    month: 8,
    group: 10,
    window: 'summer',
    medium: 'glass_metal',
    studioIds: ['sundance-art-studio', 'thanksgiving-point-classes', 'not-a-studio'],
    note: 'Meet after breakfast',
  });
  assert.match(sheet, /Creative Day Sheet/);
  assert.match(sheet, /House: Ranch House, Lindon foothills/);
  assert.match(sheet, /Window: Summer resort-studio peak and advance booking window/);
  assert.match(sheet, /Studio group: 10/);
  assert.match(sheet, /two benches/);
  assert.match(sheet, /Sundance Art Studio/);
  assert.match(sheet, /Thanksgiving Point/);
  assert.match(sheet, /Climb Provo Canyon from the Lindon foothills/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(sheet, /pergola/i);
  assert.match(sheet, /brick fireplace/i);
  assert.match(sheet, /fenced yard/i);
  assert.match(sheet, /Meet after breakfast/);
  assert.ok(sheet.includes(MAKER_KILN_NOTICE));
  assert.ok(sheet.includes(MAKER_SAFETY_NOTICE));
  assert.doesNotMatch(sheet, /not-a-studio|barrel sauna|Lindon House/i);
  assertClean(sheet, 'ranch', 'ranch sheet');

  const winter = formatMakerDaySheet({
    house: 'river',
    group: 5,
    window: 'winter',
    studioIds: ['sundance-art-studio', 'park-city-main-street'],
    note: 'Bags in the garage',
  });
  assert.match(winter, /Window: Winter cozy indoor studio season/);
  assert.match(winter, /cozy indoor/i);
  assert.match(winter, /Studio group: 5/);
  assert.match(winter, /Sundance Art Studio/);
  assert.match(winter, /Park City Main Street/);
  assert.match(winter, /Right up Provo Canyon from the River House/);
  assert.match(winter, /heated game garage/i);
  assert.match(winter, /barrel sauna/i);
  assert.match(winter, /3 EV chargers/);
  assert.match(winter, /Bags in the garage/);
  assert.equal(winter.includes('None saved yet.'), false);
  assertClean(winter, 'river', 'river sheet');

  const empty = formatMakerDaySheet({ house: 'together', group: 9, month: 9 });
  assert.match(empty, /Window: Autumn foliage-drive and studio pairing/);
  assert.match(empty, /Studio group: 9/);
  assert.match(empty, /None saved yet/);
  assert.match(empty, /River House and Ranch House/);
  assert.match(empty, /River House and the Ranch House only/);
  assert.match(empty, /shuttle/i);
  assert.match(empty, new RegExp(`Up to ${SLEEPS_TOGETHER} guests`));
  assert.doesNotMatch(empty, /Lindon House/);
  assertClean(empty, 'together', 'together sheet');

  const capped = formatMakerDaySheet({ house: 'together', group: 80, month: 2 });
  assert.match(capped, new RegExp(`Studio group: ${SLEEPS_TOGETHER}`));
  assert.match(capped, /Window: Winter cozy indoor studio season/);
  assert.doesNotMatch(capped, /Studio group: 80/);
});

test('server render covers river, ranch, lindon, and together', () => {
  for (const house of MAKER_HOUSES) {
    const html = render(house, 8);
    assert.match(html, /<section[^>]*data-bot="utah-maker-studios-guide"/);
    assert.equal(html.split('id="utah-maker-studios-guide"').length - 1, 1, house);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="summer"/);
    assert.match(html, /data-medium="all"/);
    assert.match(html, /data-audience="all"/);
    assert.match(html, /data-zone="all"/);
    assert.match(html, /data-group="4"/);
    assert.match(html, new RegExp(`data-sleeps="${makerSleeps(house)}"`));
    assert.match(html, new RegExp(`Up to ${makerSleeps(house)} guests`));
    assert.equal(html.split('data-bot="utah-maker-studios-card"').length - 1, 6, house);
    assert.match(html, /data-bot="utah-maker-studios-copy"/);
    assert.match(html, /data-bot="utah-maker-studios-print"/);
    assert.match(html, /data-bot="utah-maker-studios-reset"/);
    assert.match(html, /data-bot="utah-maker-studios-note"/);
    assert.match(html, /data-bot="utah-maker-studios-sheet"/);
    assert.match(html, /data-bot="utah-maker-studios-staging"/);
    assert.match(html, /data-bot="utah-maker-studios-group-fewer"/);
    assert.match(html, /data-bot="utah-maker-studios-group-more"/);
    assert.ok(html.includes(MAKER_KILN_NOTICE));
    assert.ok(html.includes(MAKER_SAFETY_NOTICE));
    assert.match(html, /advance booking window/);
    assertClean(html, house, `smoke ${house}`);
  }

  const winter = render('river', 12);
  assert.match(winter, /data-window="winter"/);
  assert.match(winter, /cozy indoor studio season/i);
  assert.match(winter, /Right up Provo Canyon from the River House/);

  const march = render('river', 3);
  assert.match(march, /data-window="winter"/);

  const spring = render('ranch', 5);
  assert.match(spring, /data-window="spring"/);
  assert.match(spring, /canyon-thaw/i);
  assert.match(spring, /easy valley outing from the Ranch/i);

  const autumn = render('lindon', 10);
  assert.match(autumn, /data-window="autumn"/);
  assert.match(autumn, /foliage-drive/i);
  assert.match(autumn, /easy valley outing from Lindon/i);

  const fallback = render('together');
  assert.match(fallback, /data-window="summer"/);
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /River House and the Ranch House only/);
  assert.doesNotMatch(fallback, /Lindon House/);
});

test('check-in, check-out, and quiet hours come from houseStay and quietHoursSentence', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(house);
    const quiet = quietHoursSentence(house);
    const clocks = publishedMakerClocks(house);
    assert.equal(clocks.checkIn, stay.checkIn);
    assert.equal(clocks.checkOut, stay.checkOut);
    assert.equal(clocks.quietHours, quiet);
    const line = makerStayLine(house);
    assert.ok(line.includes(stay.checkIn), house);
    assert.ok(line.includes(stay.checkOut), house);
    assert.ok(line.includes(quiet), house);
    const html = render(house, 6);
    assert.ok(html.includes(stay.checkIn), `${house} check-in`);
    assert.ok(html.includes(stay.checkOut), `${house} check-out`);
    assert.ok(html.includes(quiet), `${house} quiet`);
    const sheet = formatMakerDaySheet({ house, month: 6, group: 4 });
    assert.ok(sheet.includes(stay.checkIn));
    assert.ok(sheet.includes(stay.checkOut));
    assert.ok(sheet.includes(quiet));
    assert.match(sheet, /Be back from the studio before quiet hours/);
    assertClean(html, house, `clocks ${house}`);
    assertClean(sheet, house, `clock sheet ${house}`);
  }

  const riverStay = houseStay('river');
  const ranchStay = houseStay('ranch');
  const together = publishedMakerClocks('together');
  assert.equal(
    together.checkIn,
    riverStay.checkIn === ranchStay.checkIn
      ? riverStay.checkIn
      : `${riverStay.checkIn} at the River House and ${ranchStay.checkIn} at the Ranch House`,
  );
  assert.equal(
    together.checkOut,
    riverStay.checkOut === ranchStay.checkOut
      ? riverStay.checkOut
      : `${riverStay.checkOut} at the River House and ${ranchStay.checkOut} at the Ranch House`,
  );
  const riverQuiet = quietHoursSentence('river');
  const ranchQuiet = quietHoursSentence('ranch');
  assert.equal(together.quietHours, riverQuiet === ranchQuiet ? riverQuiet : `${riverQuiet} ${ranchQuiet}`.trim());
  assert.ok(makerStayLine('together').includes(riverStay.checkIn));
  assert.ok(makerStayLine('together').includes(ranchStay.checkOut));
  assert.equal(makerSleeps('together'), SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(makerSleeps('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  const togetherHtml = render('together', 6);
  assert.ok(togetherHtml.includes(together.checkIn));
  assert.ok(togetherHtml.includes(together.quietHours));
  assert.doesNotMatch(togetherHtml, /Lindon House/);
});

test('copy, print, and reset controls render, and an empty shortlist still exports the notices', () => {
  for (const house of MAKER_HOUSES) {
    const html = render(house, 1);
    assert.match(html, /data-window="winter"/);
    assert.match(html, /data-bot="utah-maker-studios-copy"/);
    assert.match(html, /Copy day sheet/);
    assert.match(html, /data-bot="utah-maker-studios-print"/);
    assert.match(html, /utah-maker-studios-print"[\s\S]*Print/);
    assert.match(html, /data-bot="utah-maker-studios-reset"/);
    assert.match(html, /data-bot="utah-maker-studios-window"/);
    assert.match(html, /data-medium="glass_metal"/);
    assert.match(html, /data-audience="kids_friendly"/);
    assert.match(html, /data-zone="provo_canyon"/);
    assert.match(html, /data-zone="heber_midway"/);
    assert.match(html, /data-zone="park_city"/);
    assert.match(html, /data-zone="utah_valley"/);
    const sheet = formatMakerDaySheet({ house, month: 1 });
    assert.match(sheet, /None saved yet/);
    assert.ok(sheet.includes(MAKER_KILN_NOTICE));
    assert.ok(sheet.includes(MAKER_SAFETY_NOTICE));
    assert.ok(sheet.includes(makerStayLine(house)));
    assert.match(sheet, /Post-workshop return/);
    assert.ok(sheet.includes(makerStaging(house).title));
    assertClean(sheet, house, `empty sheet ${house}`);
  }
  assert.equal(formatMakerDaySheet({ house: 'lindon', studioIds: [] }).includes('None saved yet.'), true);
  assert.match(render('ranch', 8), /0 saved for Ranch House/);
});
