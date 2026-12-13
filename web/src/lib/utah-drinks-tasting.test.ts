import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahDrinksTastingGuide } from '../components/UtahDrinksTastingGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  DRINKS_BAC_NOTICE,
  DRINKS_DABS_NOTICE,
  DRINKS_DEFAULT_GUESTS,
  DRINKS_HOUSES,
  DRINKS_HOUSE_LABEL,
  DRINKS_NOTE_LIMIT,
  DRINKS_SEASON_NOTE,
  DRINKS_STORAGE_LIMIT,
  DRINKS_STORAGE_PREFIX,
  DRINKS_STORAGE_VERSION,
  UTAH_DRINKS_SPOTS,
  clampDrinksGuests,
  createDrinksDraft,
  drinksAmenityLeaks,
  drinksChecklistItems,
  drinksCopyViolations,
  drinksHosting,
  drinksHousePublicCopy,
  drinksMapsSearchUrl,
  drinksSleeps,
  drinksSpotsFor,
  drinksStayHouses,
  drinksStayRhythm,
  drinksStorageKey,
  formatDrinksSheet,
  loadDrinksDraft,
  monthToDrinksSeason,
  resetDrinksDraft,
  resolveDrinksHouse,
  saveDrinksDraft,
  scrubDrinksNote,
  toggleDrinksSpot,
  type DrinksHouseScope,
  type DrinksStorage,
} from './utah-drinks-tasting.ts';

function memory(): DrinksStorage & { data: Map<string, string> } {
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

function assertClean(text: string, house: DrinksHouseScope, label: string) {
  assert.deepEqual(drinksCopyViolations(text), [], `${label} violations`);
  assert.deepEqual(drinksAmenityLeaks(house, text), [], `${label} amenities`);
  assert.doesNotMatch(text, /801-\d|435-\d|385-\d/);
  assert.doesNotMatch(text, /\$\d/);
  assert.doesNotMatch(text, /\b(?:book now|instantly book|pay now|we will charge)\b/i);
  assert.doesNotMatch(text, /\b\d(?:\.\d)?\s*stars?\b/i);
  assert.doesNotMatch(text, /\b\d{1,6}\s+[A-Za-z]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|circle|cir)\b/i);
}

test('monthToDrinksSeason maps winter, spring, summer, autumn, and the summer fallback', () => {
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToDrinksSeason(month), 'winter', String(month));
  for (const month of [4, 5]) assert.equal(monthToDrinksSeason(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToDrinksSeason(month), 'summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToDrinksSeason(month), 'autumn', String(month));
  assert.equal(monthToDrinksSeason(), 'summer');
  assert.equal(monthToDrinksSeason(undefined), 'summer');
  assert.equal(monthToDrinksSeason(0), 'summer');
  assert.equal(monthToDrinksSeason(13), 'summer');
  assert.equal(monthToDrinksSeason(-4), 'summer');
  assert.equal(monthToDrinksSeason(1.5), 'summer');
  assert.equal(monthToDrinksSeason(Number.NaN), 'summer');
  assert.match(DRINKS_SEASON_NOTE.winter, /mulled cider/i);
  assert.match(DRINKS_SEASON_NOTE.winter, /cocoa/i);
  assert.match(DRINKS_SEASON_NOTE.summer, /spritzer/i);
  assert.match(DRINKS_SEASON_NOTE.summer, /patio/i);
});

test('guest counts clamp to SLEEPS and SLEEPS_TOGETHER, and together is River plus Ranch only', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(drinksSleeps('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(drinksSleeps('river'), SLEEPS.river);
  assert.equal(drinksSleeps('ranch'), SLEEPS.ranch);
  assert.equal(drinksSleeps('lindon'), SLEEPS.lindon);
  assert.equal(drinksSleeps('together'), SLEEPS_TOGETHER);
  assert.deepEqual(drinksStayHouses('together'), ['river', 'ranch']);
  assert.equal(drinksStayHouses('together').includes('lindon'), false);
  assert.deepEqual(drinksStayHouses('lindon'), ['lindon']);
  assert.equal(resolveDrinksHouse('motel'), 'together');
  assert.equal(clampDrinksGuests('river', 0), 1);
  assert.equal(clampDrinksGuests('river', -8), 1);
  assert.equal(clampDrinksGuests('river', 5.8), 5);
  assert.equal(clampDrinksGuests('river', Number.NaN), DRINKS_DEFAULT_GUESTS);
  assert.equal(clampDrinksGuests('river', SLEEPS.river + 5), SLEEPS.river);
  assert.equal(clampDrinksGuests('ranch', 100), SLEEPS.ranch);
  assert.equal(clampDrinksGuests('lindon', 100), SLEEPS.lindon);
  assert.equal(clampDrinksGuests('together', 100), SLEEPS_TOGETHER);
  assert.equal(clampDrinksGuests('motel', 100), SLEEPS_TOGETHER);
  assert.equal(createDrinksDraft({ house: 'together', guests: 80 }).guests, SLEEPS_TOGETHER);
  assert.equal(createDrinksDraft({ house: 'lindon', guests: '30' }).guests, SLEEPS.lindon);
});

test('house hosting stays on the amenities that house actually has', () => {
  const river = drinksHosting('river').lines.join(' ');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /US-189/);
  assert.match(river, /sober driver/i);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|Lindon House|Ranch House/i);

  const ranch = drinksHosting('ranch').lines.join(' ');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /quiet hours/i);
  assert.doesNotMatch(ranch, /sauna|riverbank|riverfront|river bank|Main Lodge|Rec Wing|Lindon House/i);

  const lindon = drinksHosting('lindon').lines.join(' ');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /coffee station/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /quiet hours/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|riverbank|riverfront|pergola|casita|glass/i);

  const together = drinksHosting('together').lines.join(' ');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /only/);
  assert.match(together, /Main Lodge/);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /pergola/i);
  assert.doesNotMatch(together, /Lindon House|fenced yard|stone fireplace|coffee station|covered porch/i);

  for (const house of DRINKS_HOUSES) {
    const html = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house, month: 8 }));
    assertClean(html, house, `hosting ${house}`);
    assert.match(html, new RegExp(`data-house="${house}"`));
    if (house === 'river') {
      assert.match(html, /Main Lodge/);
      assert.match(html, /barrel sauna/i);
      assert.doesNotMatch(html, /fenced yard|pool table|arcade|casita|pergola/i);
    }
    if (house === 'ranch') {
      assert.match(html, /brick fireplace/i);
      assert.match(html, /pergola/i);
      assert.doesNotMatch(html, /sauna|riverbank|riverfront|Main Lodge|Rec Wing/i);
    }
    if (house === 'lindon') {
      assert.match(html, /coffee station/i);
      assert.match(html, /covered porch/i);
      assert.match(html, /stone fireplace/i);
      assert.equal(html.includes('data-hot-tub="no"'), true);
      assert.doesNotMatch(html, /hot tub|sauna|game room|riverbank|unbreakable drinkware|no glass/i);
    }
    if (house === 'together') {
      assert.match(html, /River House and the Ranch House only/);
      assert.match(html, /barrel sauna/i);
      assert.doesNotMatch(html, /Lindon House|fenced yard|stone fireplace|coffee station/i);
      assert.equal(drinksSleeps('together'), SLEEPS_TOGETHER);
    }
  }
});

test('Utah 0.05% BAC, designated driver, DABS Sunday closure, and physical ID stay on every house and sheet', () => {
  assert.match(DRINKS_BAC_NOTICE, /0\.05%/);
  assert.match(DRINKS_BAC_NOTICE, /designated driver/i);
  assert.match(DRINKS_BAC_NOTICE, /US-189/);
  assert.match(DRINKS_DABS_NOTICE, /physical photo ID/i);
  assert.match(DRINKS_DABS_NOTICE, /DABS/);
  assert.match(DRINKS_DABS_NOTICE, /Sundays/);
  assert.match(DRINKS_DABS_NOTICE, /holidays/);
  assert.match(DRINKS_DABS_NOTICE, /21\+/);
  assert.deepEqual(drinksCopyViolations(DRINKS_BAC_NOTICE), []);
  assert.deepEqual(drinksCopyViolations(DRINKS_DABS_NOTICE), []);

  for (const house of DRINKS_HOUSES) {
    const html = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house, month: 7 }));
    assert.match(html, /data-bot="utah-drinks-bac"/);
    assert.match(html, /data-bot="utah-drinks-dabs"/);
    assert.ok(html.includes(DRINKS_BAC_NOTICE), house);
    assert.ok(html.includes(DRINKS_DABS_NOTICE), house);
    assert.ok(html.includes('0.05%'), house);
    assert.match(html, /designated driver/i);
    assert.match(html, /physical photo ID/i);
    assert.match(html, /Sundays/);
    const quiet = quietHoursSentence(house === 'together' ? 'river' : house);
    assert.ok(quiet.length > 0, house);
    assert.ok(html.includes(quiet), `${house} quiet`);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn), `${house} check-in`);
    assert.ok(html.includes(houseStay(house === 'together' ? 'ranch' : house).checkOut), `${house} check-out`);
    const sheet = formatDrinksSheet({ house, month: 7, guests: 4 });
    assert.ok(sheet.includes(DRINKS_BAC_NOTICE), `${house} sheet bac`);
    assert.ok(sheet.includes(DRINKS_DABS_NOTICE), `${house} sheet dabs`);
    assert.ok(sheet.includes(quiet), `${house} sheet quiet`);
    assert.match(sheet, /Evening Sips & DABS Sheet/);
    assert.match(sheet, /designated driver/i);
    assert.match(sheet, /physical photo ID/i);
    assert.match(sheet, /Sundays/);
    assert.ok(sheet.includes(drinksStayRhythm(house)));
    assertClean(sheet, house, `notice sheet ${house}`);
  }
});

test('zero_proof_only hides 21+ distillery and brewery stops and keeps family cider', () => {
  const zero = drinksSpotsFor('zero_proof_only', 'all');
  const zeroIds = zero.map((item) => item.id);
  assert.equal(zeroIds.includes('high-west'), false);
  assert.equal(zeroIds.includes('heber-valley-brewing'), false);
  assert.equal(zeroIds.includes('park-city-brewing'), false);
  assert.equal(zeroIds.includes('offset-bier'), false);
  assert.equal(zeroIds.includes('utah-dabs-lookup'), false);
  assert.equal(zeroIds.includes('strap-tank'), true);
  assert.equal(zeroIds.includes('sundance-foundry-owl'), true);
  assert.equal(zeroIds.includes('utah-county-cider-mocktail'), true);
  assert.equal(zero.every((item) => item.ageAccess !== 'twenty_one_plus_only'), true);
  assert.equal(zero.some((item) => item.category === 'alpine_distillery'), false);
  assert.deepEqual(
    drinksSpotsFor('zero_proof_only', 'craft_brewery').map((item) => item.id),
    ['strap-tank'],
  );
  assert.deepEqual(drinksSpotsFor('zero_proof_only', 'alpine_distillery').map((item) => item.id), []);
  assert.equal(drinksSpotsFor('mixed_zero_proof_friendly', 'all').length, UTAH_DRINKS_SPOTS.length);
  assert.equal(drinksSpotsFor('twenty_one_plus_tasting', 'alpine_distillery')[0]?.id, 'high-west');
  assert.match(UTAH_DRINKS_SPOTS.find((item) => item.id === 'high-west')?.detail ?? '', /family dining/i);
  assert.match(UTAH_DRINKS_SPOTS.find((item) => item.id === 'strap-tank')?.detail ?? '', /dining room/i);
  assert.match(UTAH_DRINKS_SPOTS.find((item) => item.id === 'sundance-foundry-owl')?.detail ?? '', /zero-proof/i);

  const sheet = formatDrinksSheet({
    house: 'lindon',
    style: 'zero_proof_only',
    category: 'all',
    spotIds: ['high-west', 'offset-bier', 'utah-county-cider-mocktail'],
    month: 7,
  });
  assert.doesNotMatch(sheet, /High West|Offset Bier/);
  assert.match(sheet, /orchard cider/i);
  assert.doesNotMatch(sheet, /hot tub|sauna|unbreakable drinkware/i);
  assert.ok(sheet.includes(DRINKS_BAC_NOTICE));
  assert.ok(sheet.includes(DRINKS_DABS_NOTICE));
});

test('stop links are Google Maps searches without street addresses, phones, or prices', () => {
  assert.equal(UTAH_DRINKS_SPOTS.length, 8);
  for (const item of UTAH_DRINKS_SPOTS) {
    const parsed = new URL(item.url);
    assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
    assert.equal(parsed.searchParams.get('api'), '1');
    assert.equal(parsed.searchParams.get('query'), item.query);
    assert.equal(item.url, drinksMapsSearchUrl(item.query));
    assert.equal(/\d/.test(item.query), false, item.id);
    assert.doesNotMatch(item.query, /@|\$|801-|street|avenue|road|drive/i);
    assert.doesNotMatch(item.url, /801-|435-|385-|\$/);
    assert.doesNotMatch(decodeURIComponent(item.url), /\b\d{1,6}\s+[A-Za-z]+\s+(?:street|avenue|road|drive|lane)\b/i);
    assert.deepEqual(drinksCopyViolations(`${item.name}\n${item.area}\n${item.detail}\n${item.query}`), [], item.id);
  }
  const html = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'together', month: 8 }));
  assert.equal(html.split('data-bot="utah-drinks-map"').length - 1, 8);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?/);
  assert.match(html, /data-spot="strap-tank"/);
  assert.match(html, /data-spot="high-west"/);
  assert.match(html, /data-spot="utah-dabs-lookup"/);
  assert.doesNotMatch(html, /tel:/);
});

test('public copy and renders stay free of invented prices, phones, hours, ratings, and booking pushes', () => {
  assert.deepEqual(drinksCopyViolations('Tasting at 9:30 PM.'), ['hours']);
  assert.deepEqual(drinksCopyViolations('Call 801-555-1212.'), ['phone']);
  assert.ok(drinksCopyViolations('Pour fee $18.').includes('price'));
  assert.ok(drinksCopyViolations('Book now.').includes('booking'));
  assert.ok(drinksCopyViolations('A 5 star rating.').includes('rating'));
  assert.ok(drinksCopyViolations('Meet at 12 Main Street.').includes('address'));
  assert.ok(drinksCopyViolations('Listed at 6.5% ABV.').includes('abv'));
  assert.deepEqual(drinksCopyViolations(`Stay line ${houseStay('river').checkIn} is not enough alone.`), ['hours']);

  for (const house of DRINKS_HOUSES) {
    assertClean(drinksHousePublicCopy(house), house, `public ${house}`);
    const html = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house, month: 6 }));
    assertClean(html, house, `html ${house}`);
    assert.doesNotMatch(html, /\b(?:book now|instantly book|pay now|we will charge)\b/i);
    assert.doesNotMatch(html, /\$\d|\b\d(?:\.\d)?\s*stars?\b/i);
  }
});

test('scrubDrinksNote strips phones, emails, prices, codes, booking words, and wrong-house amenities', () => {
  const dirty =
    'See you tonight. Call 801-555-1212 or 435-555-0199 or (385) 555-0148. Write guest@example.com. Fee $18 and 25 dollars and USD 15. Door code 4491. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating and rated 4.8. Opens at 9:00 PM.';
  const clean = scrubDrinksNote(dirty, 'river');
  assert.match(clean, /See you tonight/);
  assert.doesNotMatch(clean, /801|435|385|@|\$|door code|wi-?fi|password|book now|instantly book|pay now|we will charge|star|rated|9:00/i);
  assert.deepEqual(drinksCopyViolations(clean), []);
  assert.equal(scrubDrinksNote('   ', 'river'), '');
  assert.equal(scrubDrinksNote(42, 'river'), '');
  assert.equal(scrubDrinksNote('801-555-1212', 'river'), '');
  assert.equal(scrubDrinksNote('Cider on the dining table.', 'river'), 'Cider on the dining table.');
  assert.equal(scrubDrinksNote('Pool table after cider.', 'river'), 'after cider.');
  assert.doesNotMatch(scrubDrinksNote('Meet at the fenced yard then arcade.', 'river'), /fenced yard|arcade/i);
  assert.match(scrubDrinksNote('Hot tub after cider.', 'river'), /Hot tub/);
  assert.match(scrubDrinksNote('Sober driver on US-189 tonight.', 'river'), /US-189/);
  assert.doesNotMatch(
    scrubDrinksNote('Skip the barrel sauna and the riverbank.', 'ranch'),
    /sauna|riverbank/i,
  );
  assert.match(scrubDrinksNote('Pergola hot tub after nine.', 'ranch'), /Pergola hot tub/);
  const lindonNote = scrubDrinksNote('No glass near the hot tub. Game room later.', 'lindon');
  assert.doesNotMatch(lindonNote, /hot tub|glass|sauna|game room/i);
  assert.match(scrubDrinksNote('Stone fireplace cocoa.', 'lindon'), /Stone fireplace/);
  const compound = scrubDrinksNote('Meet at the Lindon House coffee station.', 'together');
  assert.doesNotMatch(compound, /Lindon House|coffee station/i);
  assert.match(scrubDrinksNote('Hot tub cocoa.', 'together'), /Hot tub/);
  const long = scrubDrinksNote(`${'Canyon '.repeat(80)}day`, 'ranch');
  assert.ok(long.length <= DRINKS_NOTE_LIMIT);
  assert.match(long, /Canyon/);
  const sheet = formatDrinksSheet({
    house: 'river',
    guests: 5,
    season: 'winter',
    note: `${dirty} Pool table later.`,
    spotIds: ['strap-tank'],
  });
  assert.match(sheet, /See you tonight/);
  assert.doesNotMatch(sheet, /801-|\$|book now|pool table/i);
});

test('storage is per house, ignores corrupt JSON, and resets one house', () => {
  assert.equal(DRINKS_STORAGE_PREFIX, 'uml-utah-drinks-tasting-v1');
  assert.equal(drinksStorageKey('ranch'), 'uml-utah-drinks-tasting-v1:ranch');
  const store = memory();
  store.setItem(drinksStorageKey('river'), '{not json');
  const broken = loadDrinksDraft(store, 'river', 11);
  assert.equal(broken.house, 'river');
  assert.equal(broken.season, 'winter');
  assert.equal(broken.guests, DRINKS_DEFAULT_GUESTS);
  assert.deepEqual(broken.spotIds, []);
  assert.equal(broken.note, '');
  assert.equal(broken.checks.driver, false);

  store.setItem(drinksStorageKey('ranch'), '   ');
  assert.equal(loadDrinksDraft(store, 'ranch', 4).season, 'spring');
  store.setItem(drinksStorageKey('ranch'), JSON.stringify(null));
  assert.equal(loadDrinksDraft(store, 'ranch', 8).guests, DRINKS_DEFAULT_GUESTS);
  store.setItem(drinksStorageKey('ranch'), '[]');
  assert.equal(loadDrinksDraft(store, 'ranch', 10).season, 'autumn');
  store.setItem(drinksStorageKey('ranch'), 'x'.repeat(DRINKS_STORAGE_LIMIT + 1));
  assert.equal(loadDrinksDraft(store, 'ranch', 6).season, 'summer');
  store.setItem(
    drinksStorageKey('lindon'),
    JSON.stringify({ v: DRINKS_STORAGE_VERSION, house: 'ranch', guests: 9, note: 'nope' }),
  );
  const rejected = loadDrinksDraft(store, 'lindon', 7);
  assert.equal(rejected.house, 'lindon');
  assert.equal(rejected.guests, DRINKS_DEFAULT_GUESTS);
  assert.equal(rejected.note, '');
  assert.equal(rejected.season, 'summer');
  store.setItem(
    drinksStorageKey('lindon'),
    JSON.stringify({ v: 2, house: 'lindon', guests: 3, note: 'Porch cider' }),
  );
  assert.equal(loadDrinksDraft(store, 'lindon', 8).note, '');

  saveDrinksDraft(
    store,
    createDrinksDraft({
      house: 'river',
      season: 'autumn',
      style: 'twenty_one_plus_tasting',
      category: 'craft_brewery',
      guests: 5,
      spotIds: ['strap-tank', 'missing'],
      checks: { driver: true, physicalId: true, sundayDabs: false, unbreakableDrinkware: true },
      note: 'Call 801-555-1212. Dining table cider.',
    }),
  );
  const firstRiver = store.getItem(drinksStorageKey('river')) ?? '';
  assert.equal(firstRiver.includes('801-'), false);
  assert.match(firstRiver, /Dining table cider/);
  const firstParsed = JSON.parse(firstRiver) as {
    checks: { unbreakableDrinkware: boolean };
    spotIds: string[];
    style: string;
    category: string;
  };
  assert.equal(firstParsed.checks.unbreakableDrinkware, true);
  assert.deepEqual(firstParsed.spotIds, ['strap-tank']);
  assert.equal(firstParsed.style, 'twenty_one_plus_tasting');
  assert.equal(firstParsed.category, 'craft_brewery');
  saveDrinksDraft(
    store,
    createDrinksDraft({
      house: 'lindon',
      season: 'summer',
      style: 'zero_proof_only',
      guests: 3,
      checks: { driver: true, physicalId: false, sundayDabs: true, unbreakableDrinkware: true },
      note: 'Porch cider',
    }),
  );
  const lindonRaw = store.getItem(drinksStorageKey('lindon'));
  saveDrinksDraft(store, createDrinksDraft({ house: 'river', note: 'River only', guests: 6, season: 'autumn' }));
  assert.equal(store.getItem(drinksStorageKey('lindon')), lindonRaw);

  const riverSaved = loadDrinksDraft(store, 'river', 6);
  assert.equal(riverSaved.season, 'autumn');
  assert.equal(riverSaved.guests, 6);
  assert.equal(riverSaved.note, 'River only');
  assert.equal(riverSaved.checks.unbreakableDrinkware, false);
  const rawRiver = store.getItem(drinksStorageKey('river')) ?? '';
  assert.equal(rawRiver.includes('801-'), false);
  const parsed = JSON.parse(rawRiver) as { v: number; house: string; spotIds: string[] };
  assert.equal(parsed.v, DRINKS_STORAGE_VERSION);
  assert.equal(parsed.house, 'river');

  const lindonSaved = loadDrinksDraft(store, 'lindon', 1);
  assert.equal(lindonSaved.note, 'Porch cider');
  assert.equal(lindonSaved.guests, 3);
  assert.equal(lindonSaved.style, 'zero_proof_only');
  assert.equal(lindonSaved.checks.driver, true);
  assert.equal(lindonSaved.checks.unbreakableDrinkware, false);
  assert.equal(lindonSaved.season, 'summer');

  const fresh = resetDrinksDraft(store, 'river', 4);
  assert.equal(store.getItem(drinksStorageKey('river')), null);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'spring');
  assert.equal(fresh.guests, DRINKS_DEFAULT_GUESTS);
  assert.match(store.getItem(drinksStorageKey('lindon')) ?? '', /Porch cider/);

  const throwing: DrinksStorage = {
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
  assert.equal(loadDrinksDraft(throwing, 'ranch', 5).season, 'spring');
  assert.doesNotThrow(() => saveDrinksDraft(throwing, createDrinksDraft({ house: 'ranch', month: 5 })));
  assert.equal(resetDrinksDraft(throwing, 'ranch', 5).house, 'ranch');
  assert.deepEqual(toggleDrinksSpot([], 'strap-tank'), ['strap-tank']);
  assert.deepEqual(toggleDrinksSpot(['offset-bier'], 'strap-tank'), ['strap-tank', 'offset-bier']);
  assert.deepEqual(toggleDrinksSpot(['strap-tank'], 'strap-tank'), []);
  assert.deepEqual(toggleDrinksSpot(['nope'], 'nope'), []);
});

test('evening sheet lists saved stops, the season, the guest cap, and the safety notices', () => {
  const sheet = formatDrinksSheet({
    house: 'ranch',
    month: 8,
    guests: 10,
    season: 'summer',
    style: 'mixed_zero_proof_friendly',
    spotIds: ['strap-tank', 'sundance-foundry-owl', 'not-a-stop'],
    note: 'Meet after breakfast',
    checks: { driver: true, physicalId: false, sundayDabs: true, unbreakableDrinkware: true },
  });
  assert.match(sheet, /Evening Sips & DABS Sheet/);
  assert.match(sheet, /House: Ranch House/);
  assert.match(sheet, /Season: Summer/);
  assert.match(sheet, /spritzer/i);
  assert.match(sheet, /Guests: 10/);
  assert.match(sheet, new RegExp(`of ${SLEEPS.ranch}`));
  assert.match(sheet, /Strap Tank Brewing/);
  assert.match(sheet, /Sundance Foundry Grill/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(sheet, /Lindon foothills/);
  assert.match(sheet, /pergola/i);
  assert.match(sheet, /Ready: Designated driver/);
  assert.match(sheet, /Still open: Valid physical photo IDs/);
  assert.match(sheet, /Meet after breakfast/);
  assert.ok(sheet.includes(DRINKS_BAC_NOTICE));
  assert.ok(sheet.includes(DRINKS_DABS_NOTICE));
  assert.ok(sheet.includes(quietHoursSentence('ranch')));
  assert.doesNotMatch(sheet, /not-a-stop|barrel sauna|Lindon House/i);

  const empty = formatDrinksSheet({ house: 'together', guests: 9, month: 9 });
  assert.match(empty, /Season: Autumn/);
  assert.match(empty, /Guests: 9/);
  assert.match(empty, /None saved yet/);
  assert.match(empty, /River House and Ranch House/);
  assert.match(empty, /River House and the Ranch House only/);
  assert.match(empty, new RegExp(`Up to ${SLEEPS_TOGETHER} guests`));
  assert.doesNotMatch(empty, /Lindon House/);

  const capped = formatDrinksSheet({ house: 'together', guests: 80, month: 2 });
  assert.match(capped, new RegExp(`Guests: ${SLEEPS_TOGETHER} of ${SLEEPS_TOGETHER}`));
  assert.match(capped, /Season: Winter/);
  assert.match(capped, /mulled cider/i);
  assert.doesNotMatch(capped, /Guests: 80/);
});

test('unbreakable drinkware is on River and Ranch only, and seasons follow the month', () => {
  assert.equal(drinksChecklistItems('lindon').some((item) => item.id === 'unbreakableDrinkware'), false);
  assert.match(drinksChecklistItems('river').map((item) => item.label).join(' '), /hot tub/i);
  assert.match(drinksChecklistItems('river').map((item) => item.label).join(' '), /barrel sauna/i);
  assert.match(drinksChecklistItems('ranch').map((item) => item.label).join(' '), /pergola hot tub/i);
  assert.doesNotMatch(drinksChecklistItems('ranch').map((item) => item.label).join(' '), /sauna|riverbank/i);
  assert.doesNotMatch(drinksChecklistItems('lindon').map((item) => item.label).join(' '), /hot tub|sauna|glass/i);
  assert.match(drinksChecklistItems('together').map((item) => item.label).join(' '), /River House hot tub/i);
  assert.match(drinksChecklistItems('together').map((item) => item.label).join(' '), /pergola hot tub/i);
  assert.equal(drinksChecklistItems('river').length, 4);
  assert.equal(drinksChecklistItems('lindon').length, 3);

  const winter = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'river', month: 12 }));
  assert.match(winter, /data-season="winter"/);
  assert.match(winter, /mulled cider/i);
  assert.match(winter, /cocoa/i);
  assert.match(winter, /data-check="unbreakableDrinkware"/);

  const summer = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'ranch', month: 7 }));
  assert.match(summer, /data-season="summer"/);
  assert.match(summer, /spritzer/i);
  assert.match(summer, /patio/i);
  assert.match(summer, /data-check="unbreakableDrinkware"/);

  const lindon = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'lindon', month: 1 }));
  assert.match(lindon, /data-season="winter"/);
  assert.doesNotMatch(lindon, /data-check="unbreakableDrinkware"/);
  assert.equal(lindon.includes('data-hot-tub="no"'), true);
});

test('SSR smoke render covers all four house scopes', () => {
  for (const house of DRINKS_HOUSES) {
    const html = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house, month: 8 }));
    assert.match(html, /<section[^>]*data-bot="utah-drinks-tasting-guide"/);
    assert.equal(html.split('id="utah-drinks-tasting-guide"').length - 1, 1, house);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer"/);
    assert.match(html, /data-style="mixed_zero_proof_friendly"/);
    assert.match(html, /data-category="all"/);
    assert.match(html, /data-guests="4"/);
    assert.match(html, new RegExp(`data-sleeps="${drinksSleeps(house)}"`));
    assert.match(html, new RegExp(`Up to ${drinksSleeps(house)} guests`));
    assert.equal(html.split('data-bot="utah-drinks-card"').length - 1, UTAH_DRINKS_SPOTS.length, house);
    assert.match(html, /data-bot="utah-drinks-copy"/);
    assert.match(html, /data-bot="utah-drinks-reset"/);
    assert.match(html, /data-bot="utah-drinks-note"/);
    assert.match(html, /data-bot="utah-drinks-sheet"/);
    assert.match(html, /data-bot="utah-drinks-hosting"/);
    assert.match(html, /data-bot="utah-drinks-checklist"/);
    assert.ok(html.includes(DRINKS_BAC_NOTICE), house);
    assert.ok(html.includes(DRINKS_DABS_NOTICE), house);
    assert.ok(html.includes(DRINKS_HOUSE_LABEL[house]), house);
    assertClean(html, house, `smoke ${house}`);
  }

  const winter = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'river', month: 12 }));
  assert.match(winter, /data-season="winter"/);
  const march = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'river', month: 3 }));
  assert.match(march, /data-season="winter"/);
  const spring = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'ranch', month: 5 }));
  assert.match(spring, /data-season="spring"/);
  const autumn = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, { house: 'lindon', month: 10 }));
  assert.match(autumn, /data-season="autumn"/);
  const fallback = renderToStaticMarkup(createElement(UtahDrinksTastingGuide, {}));
  assert.match(fallback, /data-season="summer"/);
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-hot-tub="yes"/);
});
