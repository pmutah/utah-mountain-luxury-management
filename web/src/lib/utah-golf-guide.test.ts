import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahGolfGuide } from '../components/UtahGolfGuide.tsx';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  GOLF_CART_NOTE,
  GOLF_HONESTY,
  GOLF_HOUSES,
  GOLF_HOUSE_LABEL,
  GOLF_NOTE_LIMIT,
  GOLF_STORAGE_LIMIT,
  GOLF_STORAGE_PREFIX,
  GOLF_STORAGE_VERSION,
  UTAH_GOLF_SPOTS,
  buildFoursomePlan,
  createGolfDraft,
  formatGolfDaySheet,
  golfAmenityLeaks,
  golfCopyViolations,
  golfHousePublicCopy,
  golfMapsSearchUrl,
  golfSleeps,
  golfSpotsFor,
  golfStaging,
  golfStorageKey,
  loadGolfDraft,
  monthToGolfSeason,
  resetGolfDraft,
  saveGolfDraft,
  scrubGolfNote,
  toggleGolfSpot,
  type GolfHouseScope,
  type GolfStorage,
} from './utah-golf-guide.ts';

const BANNED = [
  /801-\d/,
  /435-\d/,
  /385-\d/,
  /\$\d/,
  /\b\d{1,2}:\d{2}\b/,
  /\b(?:a\.?m\.?|p\.?m\.?)\b/i,
  /\b\d(?:\.\d)?\s*stars?\b/i,
  /\bbook now\b/i,
  /\binstantly book\b/i,
  /\bpay now\b/i,
  /\bwe will charge\b/i,
  /\b\d{1,6}\s+[A-Za-z]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|circle|cir)\b/i,
];

function memory(): GolfStorage & { data: Map<string, string> } {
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

function assertClean(text: string, house: GolfHouseScope, label: string) {
  assert.deepEqual(golfCopyViolations(text), [], label);
  assert.deepEqual(golfAmenityLeaks(house, text), [], label);
  for (const pattern of BANNED) assert.doesNotMatch(text, pattern, `${label} ${pattern}`);
}

test('monthToGolfSeason maps winter, spring, summer, autumn, and the summer fallback', () => {
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToGolfSeason(month), 'winter', String(month));
  for (const month of [4, 5]) assert.equal(monthToGolfSeason(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToGolfSeason(month), 'summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToGolfSeason(month), 'autumn', String(month));
  assert.equal(monthToGolfSeason(), 'summer');
  assert.equal(monthToGolfSeason(undefined), 'summer');
  assert.equal(monthToGolfSeason(0), 'summer');
  assert.equal(monthToGolfSeason(13), 'summer');
  assert.equal(monthToGolfSeason(-4), 'summer');
  assert.equal(monthToGolfSeason(1.5), 'summer');
  assert.equal(monthToGolfSeason(Number.NaN), 'summer');
});

test('buildFoursomePlan balances groups and clamps to published house sleeps', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(golfSleeps('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(golfSleeps('river'), SLEEPS.river);
  assert.equal(golfSleeps('ranch'), SLEEPS.ranch);
  assert.equal(golfSleeps('lindon'), SLEEPS.lindon);
  assert.equal(golfSleeps('together'), SLEEPS_TOGETHER);

  assert.deepEqual(buildFoursomePlan('river', 1).groups, [1]);
  assert.deepEqual(buildFoursomePlan('river', 4).groups, [4]);
  assert.deepEqual(buildFoursomePlan('river', 5).groups, [3, 2]);
  assert.deepEqual(buildFoursomePlan('river', 5.8).groups, [3, 2]);
  assert.deepEqual(buildFoursomePlan('river', 6).groups, [3, 3]);
  assert.deepEqual(buildFoursomePlan('river', 9).groups, [3, 3, 3]);
  assert.deepEqual(buildFoursomePlan('river', 10).groups, [4, 3, 3]);
  assert.deepEqual(buildFoursomePlan('river', Number.NaN).groups, [4]);

  const five = buildFoursomePlan('river', 5);
  assert.equal(five.cartPairs, 3);
  assert.equal(five.hydrationBottles, 10);
  assert.equal(five.cartLabel, '3 cart pairs');
  assert.equal(five.bottleLabel, '10 hydration bottles');
  assert.match(five.altitudeNotes.join(' '), /8 to 10 percent/);
  assert.match(five.cartNote, /second cart/);
  assert.equal(five.cartNote, GOLF_CART_NOTE);

  const solo = buildFoursomePlan('lindon', 1);
  assert.deepEqual(solo.groups, [1]);
  assert.equal(solo.cartPairs, 1);
  assert.equal(solo.cartLabel, '1 cart pair');
  assert.equal(solo.hydrationBottles, 2);

  assert.equal(buildFoursomePlan('river', 0).players, 1);
  assert.equal(buildFoursomePlan('river', -8).players, 1);
  assert.equal(buildFoursomePlan('river', SLEEPS.river + 5).players, SLEEPS.river);
  assert.equal(buildFoursomePlan('ranch', 100).players, SLEEPS.ranch);
  assert.equal(buildFoursomePlan('lindon', 100).players, SLEEPS.lindon);
  assert.equal(buildFoursomePlan('together', 100).players, SLEEPS_TOGETHER);
  assert.equal(buildFoursomePlan('together', 100).maxPlayers, SLEEPS_TOGETHER);
  assert.equal(buildFoursomePlan('motel', 9).house, 'together');
  assert.equal(buildFoursomePlan('motel', 9).maxPlayers, SLEEPS_TOGETHER);

  for (const house of GOLF_HOUSES) {
    const max = golfSleeps(house);
    for (let count = 2; count <= max; count += 1) {
      const plan = buildFoursomePlan(house, count);
      assert.equal(plan.players, count, `${house} ${count}`);
      assert.equal(
        plan.groups.reduce((sum, size) => sum + size, 0),
        count,
        `${house} ${count} sum`,
      );
      assert.equal(plan.groups.includes(1), false, `${house} ${count} solo`);
      assert.ok(
        plan.groups.every((size) => size >= 2 && size <= 4),
        `${house} ${count} sizes`,
      );
      const spread = Math.max(...plan.groups) - Math.min(...plan.groups);
      assert.ok(spread <= 1, `${house} ${count} spread`);
      assert.equal(
        plan.cartPairs,
        plan.groups.reduce((sum, size) => sum + Math.ceil(size / 2), 0),
      );
      assert.equal(plan.hydrationBottles, count * 2);
    }
  }
});

test('staging copy stays on the house that actually has the amenity', () => {
  const river = golfStaging('river').lines.join(' ');
  assert.match(river, /heated game garage/i);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|barbecue|Lindon House/i);

  const ranch = golfStaging('ranch').lines.join(' ');
  assert.match(ranch, /downhill/i);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.doesNotMatch(ranch, /barrel sauna|sauna|septic|EV charger|riverfront|river frontage|game garage|Main Lodge|Rec Wing/i);

  const lindon = golfStaging('lindon').lines.join(' ');
  assert.match(lindon, /entry and porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /barbecue grill/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|EV charger|game room|pool table|arcade|game garage|casita|pergola/i);

  const together = golfStaging('together').lines.join(' ');
  assert.match(together, /River and Ranch only/);
  assert.match(together, /Split valley-course cars from the Ranch/);
  assert.match(together, /Provo Canyon from the River House/);
  assert.doesNotMatch(together, /Lindon House|barbecue|grill/i);

  for (const house of GOLF_HOUSES) {
    const html = renderToStaticMarkup(createElement(UtahGolfGuide, { house, month: 8 }));
    assertClean(html, house, `staging render ${house}`);
    if (house === 'river') {
      assert.match(html, /heated game garage/i);
      assert.doesNotMatch(html, /pool table|arcade|fenced yard|casita|pergola|barbecue/i);
    }
    if (house === 'ranch') {
      assert.match(html, /pool table/i);
      assert.doesNotMatch(html, /barrel sauna|\bsauna\b|septic|EV charger|riverfront|game garage/i);
    }
    if (house === 'lindon') {
      assert.match(html, /fenced yard/i);
      assert.match(html, /barbecue/i);
      assert.doesNotMatch(html, /hot tub|\bsauna\b|game room|pool table|arcade/i);
    }
    if (house === 'together') {
      assert.match(html, /Split valley-course cars from the Ranch/);
      assert.doesNotMatch(html, /Lindon House/i);
    }
  }
});

test('catalog and render guards reject phones, prices, hours, ratings, and booking language', () => {
  assert.deepEqual(
    UTAH_GOLF_SPOTS.map((item) => item.id),
    [
      'soldier-hollow',
      'wasatch-mountain',
      'hobble-creek',
      'timpanogos',
      'fox-hollow',
      'gladstan',
      'jolleys-ranch',
      'art-dye',
      'bicentennial',
      'utah-valley-simulators',
    ],
  );
  assert.deepEqual(
    UTAH_GOLF_SPOTS.map((item) => item.name),
    [
      'Soldier Hollow Golf Course',
      'Wasatch Mountain State Park Golf Course',
      'Hobble Creek Golf Course',
      'Timpanogos Golf Club',
      'Fox Hollow Golf Club',
      'Gladstan Golf Course',
      "Jolley's Ranch Disc Golf",
      'Art Dye Park Disc Golf',
      'Bicentennial Park Disc Golf',
      'Utah Valley indoor golf simulator lounges',
    ],
  );
  assert.equal(golfSpotsFor('golf').length, 6);
  assert.equal(golfSpotsFor('disc_golf').length, 3);
  assert.equal(golfSpotsFor('indoor').length, 1);
  assert.equal(golfSpotsFor('all').length, 10);
  assert.equal(golfSpotsFor('nope').length, 10);
  assert.match(UTAH_GOLF_SPOTS[9]?.detail ?? '', /winter/i);
  assert.match(UTAH_GOLF_SPOTS[9]?.detail ?? '', /snow-covered/);
  assert.match(UTAH_GOLF_SPOTS[1]?.detail ?? '', /Lake layout/);
  assert.match(UTAH_GOLF_SPOTS[1]?.detail ?? '', /Mountain layout/);

  for (const house of GOLF_HOUSES) {
    assertClean(golfHousePublicCopy(house), house, `public ${house}`);
    const html = renderToStaticMarkup(createElement(UtahGolfGuide, { house, month: 6 }));
    assertClean(html, house, `html ${house}`);
  }
});

test('honesty notice is in the render and the plain-text tee-day sheet', () => {
  assert.match(GOLF_HONESTY, /snowpack/);
  assert.match(GOLF_HONESTY, /aeration/);
  assert.match(GOLF_HONESTY, /map link/);
  for (const house of GOLF_HOUSES) {
    const html = renderToStaticMarkup(createElement(UtahGolfGuide, { house, month: 7 }));
    assert.match(html, /data-bot="utah-golf-honesty"/);
    assert.ok(html.includes('Course Season'));
    assert.ok(html.includes('Mountain course open dates shift'));
    assert.ok(html.includes(GOLF_HONESTY) || html.includes(GOLF_HONESTY.replaceAll("'", '&#x27;')));
    const sheet = formatGolfDaySheet({ house, month: 7, players: 4 });
    assert.ok(sheet.includes(GOLF_HONESTY));
    assert.ok(sheet.includes('Course Season & Booking Honesty'));
    assert.ok(sheet.includes(GOLF_HOUSE_LABEL[house]));
    assertClean(sheet, house, `sheet ${house}`);
  }
});

test('course links are Google Maps searches without phones, prices, or street addresses', () => {
  for (const item of UTAH_GOLF_SPOTS) {
    const parsed = new URL(item.url);
    assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
    assert.equal(parsed.searchParams.get('api'), '1');
    assert.equal(parsed.searchParams.get('query'), item.query);
    assert.equal(item.url, golfMapsSearchUrl(item.query));
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.url, /801-|435-|385-|\$/);
    assert.doesNotMatch(decodeURIComponent(item.url), /\b\d{1,6}\s+[A-Za-z]+\s+(?:street|avenue|road|drive|lane|circle)\b/i);
  }
  const html = renderToStaticMarkup(createElement(UtahGolfGuide, { house: 'together', month: 8 }));
  assert.equal(html.split('data-bot="utah-golf-map"').length - 1, 10);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?/);
  assert.match(html, /data-spot="soldier-hollow"/);
  assert.match(html, /data-spot="utah-valley-simulators"/);
  assert.doesNotMatch(html, /tel:/);
});

test('scrubGolfNote strips phones, prices, codes, booking words, and wrong-house amenities', () => {
  const dirty =
    'See you after the round. Call 801-555-1212 or 435-555-0199 or (385) 555-0148 or +1 801-555-0100. Greens fee $85 and 25 dollars and USD 15. Door code 4491. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating and rated 4.8.';
  const clean = scrubGolfNote(dirty, 'river');
  assert.match(clean, /See you after the round/);
  assert.doesNotMatch(clean, /801|435|385|\$|door code|wi-?fi|password|book now|instantly book|pay now|we will charge|5 star|rated/i);
  assert.deepEqual(golfCopyViolations(clean), []);
  assert.equal(scrubGolfNote('   ', 'river'), '');
  assert.equal(scrubGolfNote(42, 'river'), '');
  assert.equal(scrubGolfNote('Canyon ', 'river'), 'Canyon ');
  assert.equal(scrubGolfNote('Bags by the garage.', 'river'), 'Bags by the garage.');
  assert.equal(scrubGolfNote('Pool table after the round.', 'river'), 'after the round.');
  assert.equal(scrubGolfNote('Grill burgers after the round.', 'river'), 'burgers after the round.');
  assert.equal(scrubGolfNote('Hot tub after the round.', 'river'), 'Hot tub after the round.');
  assert.equal(scrubGolfNote('Pergola hot tub after nine.', 'ranch'), 'Pergola hot tub after nine.');
  assert.doesNotMatch(scrubGolfNote('Pergola hot tub, not the barrel sauna. Septic and EV charger on the riverfront.', 'ranch'), /sauna|septic|EV charger|riverfront/i);
  assert.equal(scrubGolfNote('Hot tub tonight.', 'lindon'), 'tonight.');
  assert.equal(scrubGolfNote('Grill burgers on the porch.', 'lindon'), 'Grill burgers on the porch.');
  const compound = scrubGolfNote('Meet at the Lindon House then grill burgers.', 'together');
  assert.match(compound, /Meet at the then burgers/);
  assert.doesNotMatch(compound, /Lindon House|\bgrill\b/i);
  const long = scrubGolfNote(`${'Canyon '.repeat(80)}day`, 'ranch');
  assert.ok(long.trim().length <= GOLF_NOTE_LIMIT);
  assert.match(long, /Canyon/);
  const sheet = formatGolfDaySheet({
    house: 'river',
    players: 5,
    season: 'winter',
    note: dirty + ' Pool table later.',
    spotIds: ['soldier-hollow'],
  });
  assert.match(sheet, /See you after the round/);
  assert.doesNotMatch(sheet, /801-|\$|book now|pool table/i);
});

test('storage is per house, ignores corrupt JSON, and resets one house', () => {
  assert.equal(GOLF_STORAGE_PREFIX, 'uml-utah-golf-v1');
  assert.equal(golfStorageKey('ranch'), 'uml-utah-golf-v1:ranch');
  const store = memory();
  store.setItem(golfStorageKey('river'), '{not json');
  const broken = loadGolfDraft(store, 'river', 11);
  assert.equal(broken.house, 'river');
  assert.equal(broken.season, 'winter');
  assert.equal(broken.players, 4);
  assert.deepEqual(broken.spotIds, []);
  assert.equal(broken.note, '');

  store.setItem(golfStorageKey('ranch'), '   ');
  assert.equal(loadGolfDraft(store, 'ranch', 4).season, 'spring');
  store.setItem(golfStorageKey('ranch'), JSON.stringify(null));
  assert.equal(loadGolfDraft(store, 'ranch', 8).players, 4);
  store.setItem(golfStorageKey('ranch'), '[]');
  assert.equal(loadGolfDraft(store, 'ranch', 10).season, 'autumn');
  store.setItem(golfStorageKey('ranch'), 'x'.repeat(GOLF_STORAGE_LIMIT + 1));
  assert.equal(loadGolfDraft(store, 'ranch', 6).season, 'summer');
  store.setItem(
    golfStorageKey('lindon'),
    JSON.stringify({ v: GOLF_STORAGE_VERSION, house: 'ranch', players: 9, note: 'nope' }),
  );
  const rejected = loadGolfDraft(store, 'lindon', 7);
  assert.equal(rejected.house, 'lindon');
  assert.equal(rejected.players, 4);
  assert.equal(rejected.note, '');
  assert.equal(rejected.season, 'summer');

  saveGolfDraft(
    store,
    createGolfDraft({
      house: 'river',
      season: 'autumn',
      sport: 'golf',
      players: 5,
      spotIds: ['gladstan', 'missing'],
      note: 'Call 801-555-1212. Payson day.',
    }),
  );
  saveGolfDraft(
    store,
    createGolfDraft({
      house: 'lindon',
      season: 'summer',
      sport: 'disc_golf',
      players: 3,
      note: 'Lindon porch',
    }),
  );
  const ranchBefore = store.getItem(golfStorageKey('lindon'));
  saveGolfDraft(store, createGolfDraft({ house: 'river', note: 'River only', players: 6, season: 'autumn', sport: 'golf' }));
  assert.equal(store.getItem(golfStorageKey('lindon')), ranchBefore);

  const riverSaved = loadGolfDraft(store, 'river', 6);
  assert.equal(riverSaved.season, 'autumn');
  assert.equal(riverSaved.players, 6);
  assert.equal(riverSaved.sport, 'golf');
  assert.equal(riverSaved.note, 'River only');
  const rawRiver = store.getItem(golfStorageKey('river')) ?? '';
  assert.equal(rawRiver.includes('801-'), false);
  assert.match(rawRiver, /River only/);
  const parsed = JSON.parse(store.getItem(golfStorageKey('river')) ?? '{}') as { v: number; house: string; spotIds: string[] };
  assert.equal(parsed.v, GOLF_STORAGE_VERSION);
  assert.equal(parsed.house, 'river');

  const lindonSaved = loadGolfDraft(store, 'lindon', 1);
  assert.equal(lindonSaved.note, 'Lindon porch');
  assert.equal(lindonSaved.players, 3);
  assert.equal(lindonSaved.sport, 'disc_golf');
  assert.equal(lindonSaved.season, 'summer');

  const fresh = resetGolfDraft(store, 'river', 4);
  assert.equal(store.getItem(golfStorageKey('river')), null);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'spring');
  assert.equal(fresh.players, 4);
  assert.match(store.getItem(golfStorageKey('lindon')) ?? '', /Lindon porch/);

  const throwing: GolfStorage = {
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
  assert.equal(loadGolfDraft(throwing, 'ranch', 5).season, 'spring');
  assert.doesNotThrow(() => saveGolfDraft(throwing, createGolfDraft({ house: 'ranch', month: 5 })));
  assert.equal(resetGolfDraft(throwing, 'ranch', 5).house, 'ranch');
  assert.deepEqual(toggleGolfSpot([], 'soldier-hollow'), ['soldier-hollow']);
  assert.deepEqual(toggleGolfSpot(['fox-hollow', 'soldier-hollow'], 'soldier-hollow'), ['fox-hollow']);
  assert.deepEqual(toggleGolfSpot(['nope'], 'nope'), []);
});

test('tee-day sheet lists saved courses, the foursome split, and the season', () => {
  const sheet = formatGolfDaySheet({
    house: 'ranch',
    month: 8,
    players: 10,
    season: 'summer',
    sport: 'golf',
    spotIds: ['soldier-hollow', 'fox-hollow', 'not-a-course'],
    note: 'Meet after breakfast',
  });
  assert.match(sheet, /Utah Mountain Golf Tee-Day Sheet/);
  assert.match(sheet, /House: Utah Mountain Ranch/);
  assert.match(sheet, /Season: Summer/);
  assert.match(sheet, /8 to 10 percent/);
  assert.match(sheet, /Players: 10/);
  assert.match(sheet, /Foursome split: 4 \+ 3 \+ 3/);
  assert.match(sheet, /6 cart pairs/);
  assert.match(sheet, /20 hydration bottles/);
  assert.match(sheet, /Soldier Hollow Golf Course/);
  assert.match(sheet, /Fox Hollow Golf Club/);
  assert.match(sheet, /Lindon foothills/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(sheet, /pergola/i);
  assert.match(sheet, /Meet after breakfast/);
  assert.ok(sheet.includes(GOLF_HONESTY));
  assert.doesNotMatch(sheet, /not-a-course|barrel sauna|Lindon House/i);

  const winter = formatGolfDaySheet({
    house: 'river',
    players: 5,
    season: 'winter',
    spotIds: ['soldier-hollow', 'utah-valley-simulators'],
    note: 'Bags in the garage',
  });
  assert.match(winter, /Season: Winter/);
  assert.match(winter, /snow-covered/);
  assert.match(winter, /Foursome split: 3 \+ 2/);
  assert.match(winter, /Players: 5/);
  assert.match(winter, /3 cart pairs/);
  assert.match(winter, /10 hydration bottles/);
  assert.match(winter, /Soldier Hollow Golf Course/);
  assert.match(winter, /simulator lounges/i);
  assert.match(winter, /Continue up Provo Canyon toward Midway/);
  assert.match(winter, /heated game garage/i);
  assert.match(winter, /Bags in the garage/);
  assert.equal(winter.includes('None saved yet.'), false);

  const empty = formatGolfDaySheet({ house: 'together', players: 9, month: 9 });
  assert.match(empty, /Season: Autumn/);
  assert.match(empty, /Players: 9/);
  assert.match(empty, /Foursome split: 3 \+ 3 \+ 3/);
  assert.match(empty, /None saved yet/);
  assert.match(empty, /River \+ Ranch Together/);
  assert.match(empty, new RegExp(`Up to ${SLEEPS_TOGETHER} players`));
  assert.doesNotMatch(empty, /Lindon House/);

  const capped = formatGolfDaySheet({ house: 'together', players: 80, month: 2 });
  assert.match(capped, new RegExp(`Players: ${SLEEPS_TOGETHER}`));
  assert.match(capped, /Season: Winter/);
  assert.doesNotMatch(capped, /Players: 80/);
});

test('SSR smoke render covers all four house scopes', () => {
  for (const house of GOLF_HOUSES) {
    const html = renderToStaticMarkup(createElement(UtahGolfGuide, { house, month: 8 }));
    assert.match(html, /<section[^>]*data-bot="utah-golf-guide"/);
    assert.equal(html.split('id="utah-golf-guide"').length - 1, 1, house);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer"/);
    assert.match(html, /data-sport="all"/);
    assert.match(html, /data-split="4"/);
    assert.match(html, /data-carts="2"/);
    assert.match(html, /data-bottles="8"/);
    assert.match(html, new RegExp(`data-sleeps="${golfSleeps(house)}"`));
    assert.match(html, new RegExp(`Up to ${golfSleeps(house)} players`));
    assert.equal(html.split('data-bot="utah-golf-card"').length - 1, 10, house);
    assert.match(html, /data-bot="utah-golf-copy"/);
    assert.match(html, /data-bot="utah-golf-reset"/);
    assert.match(html, /data-bot="utah-golf-note"/);
    assert.match(html, /data-bot="utah-golf-sheet"/);
    assert.match(html, /data-bot="utah-golf-staging"/);
    assert.ok(html.includes(GOLF_HONESTY) || html.includes(GOLF_HONESTY.replaceAll("'", '&#x27;')));
    assertClean(html, house, `smoke ${house}`);
  }

  const winter = renderToStaticMarkup(createElement(UtahGolfGuide, { house: 'river', month: 12 }));
  assert.match(winter, /data-season="winter"/);
  assert.match(winter, /snow-covered/);
  assert.match(winter, /indoor simulator/i);

  const march = renderToStaticMarkup(createElement(UtahGolfGuide, { house: 'river', month: 3 }));
  assert.match(march, /data-season="winter"/);

  const spring = renderToStaticMarkup(createElement(UtahGolfGuide, { house: 'ranch', month: 5 }));
  assert.match(spring, /data-season="spring"/);
  assert.match(spring, /snowmelt/);

  const autumn = renderToStaticMarkup(createElement(UtahGolfGuide, { house: 'lindon', month: 10 }));
  assert.match(autumn, /data-season="autumn"/);
  assert.match(autumn, /foliage/);

  const fallback = renderToStaticMarkup(createElement(UtahGolfGuide, { house: 'together' }));
  assert.match(fallback, /data-season="summer"/);
  assert.match(fallback, /8 to 10 percent/);
  assert.match(fallback, /data-house="together"/);
});
