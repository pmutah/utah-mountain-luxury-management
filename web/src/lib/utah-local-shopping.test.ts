import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahLocalShoppingGuide } from '../components/UtahLocalShoppingGuide.tsx';
import {
  SHOPPING_ACCESS_FILTERS,
  SHOPPING_CATEGORIES,
  SHOPPING_DEFAULT_GUESTS,
  SHOPPING_HOUSES,
  SHOPPING_MAP_HONESTY,
  SHOPPING_NOTE_LIMIT,
  SHOPPING_NOTICE_TITLE,
  SHOPPING_SEASONS,
  SHOPPING_SEASON_FALLBACK,
  SHOPPING_SEASON_PROFILE,
  SHOPPING_STORAGE_LIMIT,
  SHOPPING_STORAGE_PREFIX,
  SHOPPING_SUNDAY_NOTICE,
  UTAH_SHOPPING_DISTRICTS,
  clampShoppingGuests,
  createShoppingPlan,
  districtsFor,
  formatShoppingSheet,
  loadShoppingPlan,
  monthToShoppingSeason,
  publishedShoppingClocks,
  resetShoppingPlan,
  saveShoppingPlan,
  scrubShoppingNote,
  shoppingChecklist,
  shoppingMapSearchUrl,
  shoppingPublicCopy,
  shoppingReturnText,
  shoppingSleepCap,
  shoppingStayIds,
  shoppingStorageKey,
  type ShoppingHouseScope,
  type ShoppingSeason,
  type ShoppingStorage,
} from './utah-local-shopping.ts';

const libSource = readFileSync(new URL('./utah-local-shopping.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahLocalShoppingGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801\s*[-.]\d{3})/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b|\bdiscounts?\b|\d+\s*%\s*off)/i;
const RATING = /\b(?:rated|star ratings?|five stars|four stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const HOURS = /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
const STREET_ADDRESS =
  /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,4}\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct)\b/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;

const CHECK_IN = houseStay('river').checkIn;
const CHECK_OUT = houseStay('river').checkOut;

function memory(): ShoppingStorage & { data: Map<string, string> } {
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

function renderHouse(house?: ShoppingHouseScope, month?: number): string {
  const props = house === undefined ? (month === undefined ? {} : { month }) : month === undefined ? { house } : { house, month };
  return renderToStaticMarkup(createElement(UtahLocalShoppingGuide, props));
}

function assertOnlyPublishedClocks(text: string): void {
  const found = text.match(/\d{1,2}:\d{2}\s*[AP]M/gi) ?? [];
  const allowed = new Set([CHECK_IN.toUpperCase(), CHECK_OUT.toUpperCase()]);
  for (const time of found) {
    const norm = time.toUpperCase().replace(/\s+/g, ' ');
    assert.equal(allowed.has(norm), true, time);
  }
}

function checklistText(house: ShoppingHouseScope): string {
  return shoppingChecklist(house)
    .map((item) => item.label)
    .join('\n');
}

test('monthToShoppingSeason maps the four shopping vibes and falls back', () => {
  const expected: Record<number, ShoppingSeason> = {
    1: 'winter_apres_and_holiday',
    2: 'winter_apres_and_holiday',
    3: 'winter_apres_and_holiday',
    4: 'spring_gallery_stroll',
    5: 'spring_gallery_stroll',
    6: 'summer_open_air_walk',
    7: 'summer_open_air_walk',
    8: 'summer_open_air_walk',
    9: 'autumn_canyon_markets',
    10: 'autumn_canyon_markets',
    11: 'winter_apres_and_holiday',
    12: 'winter_apres_and_holiday',
  };
  for (const [month, season] of Object.entries(expected)) {
    assert.equal(monthToShoppingSeason(Number(month)), season);
  }
  assert.equal(SHOPPING_SEASON_FALLBACK, 'summer_open_air_walk');
  assert.equal(monthToShoppingSeason(0), SHOPPING_SEASON_FALLBACK);
  assert.equal(monthToShoppingSeason(13), SHOPPING_SEASON_FALLBACK);
  assert.equal(monthToShoppingSeason(6.5), SHOPPING_SEASON_FALLBACK);
  assert.equal(monthToShoppingSeason(Number.NaN), SHOPPING_SEASON_FALLBACK);
  assert.equal(monthToShoppingSeason(Number.POSITIVE_INFINITY), SHOPPING_SEASON_FALLBACK);
  assert.equal(monthToShoppingSeason(), monthToShoppingSeason(new Date().getMonth() + 1));
  assert.deepEqual([...SHOPPING_SEASONS], [
    'winter_apres_and_holiday',
    'spring_gallery_stroll',
    'summer_open_air_walk',
    'autumn_canyon_markets',
  ]);
  assert.match(SHOPPING_SEASON_PROFILE.winter_apres_and_holiday.summary, /apres/i);
  assert.match(SHOPPING_SEASON_PROFILE.winter_apres_and_holiday.summary, /Sundance/);
  assert.match(SHOPPING_SEASON_PROFILE.spring_gallery_stroll.summary, /[Gg]allery/);
  assert.match(SHOPPING_SEASON_PROFILE.summer_open_air_walk.summary, /[Oo]pen-air/);
  assert.match(SHOPPING_SEASON_PROFILE.autumn_canyon_markets.summary, /[Cc]anyon/);
  assert.match(SHOPPING_SEASON_PROFILE.winter_apres_and_holiday.span, /November through March/);
  assert.match(SHOPPING_SEASON_PROFILE.spring_gallery_stroll.span, /April through May/);
  assert.match(SHOPPING_SEASON_PROFILE.summer_open_air_walk.span, /June through August/);
  assert.match(SHOPPING_SEASON_PROFILE.autumn_canyon_markets.span, /September through October/);
  for (const season of SHOPPING_SEASONS) {
    assert.equal(SHOPPING_SEASON_PROFILE[season].id, season);
    assert.doesNotMatch(SHOPPING_SEASON_PROFILE[season].summary, /\d/);
    assert.doesNotMatch(SHOPPING_SEASON_PROFILE[season].span, /\d/);
    assert.doesNotMatch(SHOPPING_SEASON_PROFILE[season].walking, /\d/);
    assert.doesNotMatch(SHOPPING_SEASON_PROFILE[season].summary, HOURS);
    assert.doesNotMatch(SHOPPING_SEASON_PROFILE[season].summary, BOOKING);
    assert.doesNotMatch(SHOPPING_SEASON_PROFILE[season].walking, PRICE);
  }
});

test('guest counts clamp to published sleep caps and stay clocks come from the listing', () => {
  assert.match(libSource, /import \{ SLEEPS, SLEEPS_TOGETHER, houseStay \} from '\.\/house-stay'/);
  assert.match(libSource, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(libSource, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(libSource, /export type ShoppingHouseScope = HouseId \| 'together'/);
  assert.doesNotMatch(libSource, /sleeps:\s*(?:12|20|22)\b/);
  assert.equal(shoppingSleepCap('river'), SLEEPS.river);
  assert.equal(shoppingSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(shoppingSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(shoppingSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(shoppingSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(shoppingStayIds('together'), ['river', 'ranch']);
  assert.equal(shoppingStayIds('together').includes('lindon'), false);
  assert.deepEqual(shoppingStayIds('lindon'), ['lindon']);

  assert.equal(clampShoppingGuests('together', 99), SLEEPS_TOGETHER);
  assert.equal(clampShoppingGuests('river', 100), SLEEPS.river);
  assert.equal(clampShoppingGuests('ranch', 100), SLEEPS.ranch);
  assert.equal(clampShoppingGuests('lindon', '100'), SLEEPS.lindon);
  assert.equal(clampShoppingGuests('lindon', 0), 1);
  assert.equal(clampShoppingGuests('ranch', -4), 1);
  assert.equal(clampShoppingGuests('river', 'many'), SHOPPING_DEFAULT_GUESTS);
  assert.equal(clampShoppingGuests('river', 20.5), 21);
  assert.equal(clampShoppingGuests('river', '21.6'), SLEEPS.river);
  assert.equal(clampShoppingGuests('lindon', '11.2'), 11);
  assert.equal(shoppingSleepCap(createShoppingPlan({ house: 'nope' }).house), SLEEPS_TOGETHER);
  assert.equal(createShoppingPlan({}).house, 'together');
  assert.equal(createShoppingPlan({}).guests, SHOPPING_DEFAULT_GUESTS);

  for (const id of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(publishedShoppingClocks(id).checkIn, houseStay(id).checkIn);
    assert.equal(publishedShoppingClocks(id).checkOut, houseStay(id).checkOut);
    assert.equal(publishedShoppingClocks(id).quietHours, quietHoursSentence(id));
    assert.equal(shoppingReturnText(id).includes(houseStay(id).checkIn), true);
    assert.equal(shoppingReturnText(id).includes(houseStay(id).checkOut), true);
    assert.equal(shoppingReturnText(id).includes(quietHoursSentence(id)), true);
  }
  assert.equal(publishedShoppingClocks('together').checkIn, CHECK_IN);
  assert.equal(publishedShoppingClocks('together').checkOut, CHECK_OUT);
  assert.equal(publishedShoppingClocks('together').quietHours, quietHoursSentence('river'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('ranch'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('lindon'));
  assert.match(quietHoursSentence('river'), /Quiet hours/);
});

test('River House staging uses the heated game garage, hot tub, and barrel sauna', () => {
  const river = shoppingReturnText('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /heated game garage/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(river, /fenced yard|pool table|\barcade\b|\bgame room\b|covered porch|stone fireplace|coffee station|detached casita/i);

  const packed = checklistText('river');
  assert.match(packed, /heated game garage/);
  assert.match(packed, /Swimwear for the hot tub or barrel sauna/);
  assert.match(packed, /Sunday/);
  assert.match(packed, /UDOT/);
  assert.doesNotMatch(packed, /fenced yard|pool table|\barcade\b|covered porch|coffee station/i);
  assert.deepEqual(
    shoppingChecklist('river').map((item) => item.id),
    ['totes', 'shoes', 'sunday-hours', 'udot', 'layers', 'river-garage', 'river-swim'],
  );

  const sheet = formatShoppingSheet({
    house: 'river',
    month: 1,
    guests: 9,
    stopIds: ['sundance-studio', 'not-a-shop'],
    note: 'Bring a tote. Tickets are $20. The fenced yard is elsewhere.',
  });
  assert.match(sheet, /Season: Winter apres and holiday/);
  assert.match(sheet, /^Guests: 9$/m);
  assert.match(sheet, new RegExp(`Published stay: ${SLEEPS.river}`));
  assert.match(sheet, /Sundance Mountain Resort General Store/);
  assert.match(sheet, /google\.com\/maps\/search\//);
  assert.match(sheet, /Bring a tote/);
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /barrel sauna/);
  assert.doesNotMatch(sheet, /\$20/);
  assert.doesNotMatch(sheet, /fenced yard/i);
  assert.doesNotMatch(sheet, /not-a-shop/);
  assert.doesNotMatch(sheet, /pool table|\barcade\b/i);
});

test('Ranch House staging uses the pergola hot tub, brick fireplace, fenced yard, and casita', () => {
  const ranch = shoppingReturnText('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Orem/);
  assert.match(ranch, /Provo Center Street/);
  assert.match(ranch, /Traverse Mountain/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|riverbank|riverfront|river front|heated game garage|main lodge|rec wing/i);

  const packed = checklistText('ranch');
  assert.match(packed, /Swimwear for the pergola hot tub/);
  assert.match(packed, /brick fireplace/);
  assert.match(packed, /fenced yard/);
  assert.match(packed, /detached casita/);
  assert.doesNotMatch(packed, /barrel sauna|\bsauna\b|heated game garage|swimwear for the hot tub or barrel/i);

  const sheet = formatShoppingSheet({ house: 'ranch', month: 6, guests: 10, note: 'Warm up in the barrel sauna. Sit by the brick fireplace.' });
  assert.match(sheet, /pergola hot tub/);
  assert.match(sheet, /brick fireplace/);
  assert.match(sheet, /Sit by the brick fireplace/);
  assert.match(sheet, new RegExp(`Published stay: ${SLEEPS.ranch}`));
  assert.doesNotMatch(sheet, /barrel sauna|\bsauna\b/i);
  assert.doesNotMatch(sheet, /heated game garage/i);
  assert.doesNotMatch(sheet, /riverbank|riverfront/i);
});

test('Lindon House staging uses the covered porch and stone fireplace and omits swimwear', () => {
  const lindon = shoppingReturnText('lindon');
  assert.match(lindon, /valley-corridor/);
  assert.match(lindon, /Orem/);
  assert.match(lindon, /Lehi/);
  assert.match(lindon, /Provo/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /kitchen/);
  assert.match(lindon, /coffee station/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|swimwear|swimsuit|\bgame room\b|barrel/i);

  const packed = checklistText('lindon');
  assert.match(packed, /covered porch/);
  assert.match(packed, /stone fireplace/);
  assert.match(packed, /kitchen and coffee station/);
  assert.match(packed, /Sunday/);
  assert.match(packed, /UDOT/);
  assert.match(packed, /Park City/);
  assert.match(packed, /Sundance/);
  assert.doesNotMatch(packed, /hot tub|\bsauna\b|swimwear|swimsuit|\bgame room\b/i);
  assert.deepEqual(
    shoppingChecklist('lindon').map((item) => item.id),
    ['totes', 'shoes', 'sunday-hours', 'udot', 'layers', 'lindon-porch', 'lindon-coffee', 'lindon-hearth'],
  );

  const sheet = formatShoppingSheet({
    house: 'lindon',
    month: 8,
    guests: 100,
    note: 'Pack swimwear for the hot tub. Steep coffee at the coffee station.',
  });
  assert.match(sheet, new RegExp(`^Guests: ${SLEEPS.lindon}$`, 'm'));
  assert.match(sheet, /covered porch/);
  assert.match(sheet, /stone fireplace/);
  assert.match(sheet, /Steep coffee at the coffee station/);
  assert.match(sheet, /Season: Summer open-air walk/);
  assert.doesNotMatch(sheet, /swimwear|hot tub|\bsauna\b|\bgame room\b/i);
});

test('together pairs the River House and the Ranch House and leaves Lindon out', () => {
  const together = shoppingReturnText('together');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /leaves the Lindon House out/);
  assert.match(together, /Provo Canyon/);
  assert.match(together, /heated game garage/);
  assert.match(together, /Main Lodge/);
  assert.match(together, /Rec Wing/);
  assert.match(together, /hot tub/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /Lindon foothills/);
  assert.match(together, /Orem/);
  assert.match(together, /Provo Center Street/);
  assert.match(together, /Traverse Mountain/);
  assert.match(together, /brick fireplace/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /fenced yard/);
  assert.match(together, /detached casita/);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station|\bpool table\b|\barcade\b/i);

  const ids = shoppingChecklist('together').map((item) => item.id);
  assert.equal(ids.includes('river-garage'), true);
  assert.equal(ids.includes('river-swim'), true);
  assert.equal(ids.includes('ranch-swim'), true);
  assert.equal(ids.includes('ranch-hearth'), true);
  assert.equal(ids.some((id) => id.startsWith('lindon-')), false);
  assert.equal(shoppingSleepCap('together'), SLEEPS.river + SLEEPS.ranch);
  assert.ok(clampShoppingGuests('together', SLEEPS_TOGETHER + SLEEPS.lindon) < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  const sheet = formatShoppingSheet({ house: 'together', month: 10, guests: SLEEPS_TOGETHER + 5 });
  assert.match(sheet, /River House and Ranch House/);
  assert.match(sheet, /leaves the Lindon House out/);
  assert.match(sheet, /Season: Autumn canyon markets/);
  assert.match(sheet, new RegExp(`^Guests: ${SLEEPS_TOGETHER}$`, 'm'));
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /pergola hot tub/);
  assert.doesNotMatch(sheet, /covered porch|stone fireplace|coffee station/i);
});

test('Sunday-hours and winter-road notice is always on the sheet and every house', () => {
  assert.match(SHOPPING_NOTICE_TITLE, /Utah Sunday-Hours & Seasonal-Road Notice/);
  assert.match(SHOPPING_SUNDAY_NOTICE, /reduced or closed Sunday hours/);
  assert.match(SHOPPING_SUNDAY_NOTICE, /seasonal schedules/);
  assert.match(SHOPPING_SUNDAY_NOTICE, /confirm live hours directly before driving/i);
  assert.match(SHOPPING_SUNDAY_NOTICE, /UDOT/);
  assert.match(SHOPPING_SUNDAY_NOTICE, /canyon and pass conditions/);
  assert.match(SHOPPING_SUNDAY_NOTICE, /Park City/);
  assert.match(SHOPPING_SUNDAY_NOTICE, /Sundance/);
  assert.doesNotMatch(SHOPPING_SUNDAY_NOTICE, HOURS);
  assert.doesNotMatch(SHOPPING_SUNDAY_NOTICE, PRICE);
  assert.doesNotMatch(SHOPPING_SUNDAY_NOTICE, PHONE);
  assert.doesNotMatch(SHOPPING_SUNDAY_NOTICE, BOOKING);
  assert.doesNotMatch(SHOPPING_SUNDAY_NOTICE, RATING);
  assert.equal(scrubShoppingNote(SHOPPING_SUNDAY_NOTICE, 'lindon'), SHOPPING_SUNDAY_NOTICE);
  for (const house of SHOPPING_HOUSES) {
    const sheet = formatShoppingSheet({ house, month: 8 });
    assert.match(sheet, /Utah Sunday-Hours & Seasonal-Road Notice/);
    assert.match(sheet, /reduced or closed Sunday hours/);
    assert.match(sheet, /UDOT/);
    assert.match(sheet, /Park City/);
    assert.match(sheet, /Sundance/);
    assert.match(sheet, /Local Shopping & Gallery Stroll Sheet/);
    const html = renderHouse(house, 8);
    assert.match(html, /data-bot="utah-local-shopping-notice"/);
    assert.match(html, /Utah Sunday-Hours (?:&amp;|&) Seasonal-Road Notice/);
    assert.match(html, /reduced or closed Sunday hours/);
    assert.match(html, /UDOT/);
    assert.match(html, /before winter runs to Park City or Sundance/);
    assert.match(html, /data-bot="utah-local-shopping-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
  }
});

test('Google Maps search links stay free of prices, phones, hours, and numbered addresses', () => {
  assert.equal(UTAH_SHOPPING_DISTRICTS.length, 7);
  assert.equal(new Set(UTAH_SHOPPING_DISTRICTS.map((item) => item.id)).size, 7);
  assert.deepEqual(
    UTAH_SHOPPING_DISTRICTS.map((item) => item.name),
    [
      'Sundance Mountain Resort General Store & Art Studio',
      'Downtown Provo Center Street Boutiques, Indie Bookstores & Galleries',
      'University Place',
      'Outlets at Traverse Mountain',
      'Historic Main Street Park City Galleries & Boutiques',
      'Midway & Heber Valley Artisan Shops',
      'Springville Art City & Local Galleries',
    ],
  );
  assert.deepEqual(
    districtsFor('alpine_artisan', 'all').map((item) => item.id),
    ['sundance-studio', 'midway-heber'],
  );
  assert.deepEqual(
    districtsFor('historic_main_street', 'all').map((item) => item.id),
    ['provo-center', 'park-city-main'],
  );
  assert.deepEqual(
    districtsFor('art_galleries', 'all').map((item) => item.id),
    ['provo-center', 'park-city-main', 'springville-art'],
  );
  assert.deepEqual(
    districtsFor('valley_outlets', 'all').map((item) => item.id),
    ['university-place', 'traverse-outlets'],
  );
  assert.deepEqual(
    districtsFor('all', 'stroller').map((item) => item.id),
    ['provo-center', 'university-place', 'traverse-outlets', 'midway-heber', 'springville-art'],
  );
  assert.deepEqual(districtsFor('alpine_artisan', 'stroller').map((item) => item.id), ['midway-heber']);
  assert.equal(districtsFor('nope', 'nope').length, UTAH_SHOPPING_DISTRICTS.length);
  assert.equal(districtsFor('all', 'stroller').every((item) => item.strollerFriendly), true);
  assert.deepEqual(
    UTAH_SHOPPING_DISTRICTS.filter((item) => item.winterRoad).map((item) => item.id),
    ['sundance-studio', 'park-city-main', 'midway-heber'],
  );
  assert.deepEqual(SHOPPING_ACCESS_FILTERS, ['all', 'stroller']);
  for (const category of SHOPPING_CATEGORIES) {
    assert.ok(UTAH_SHOPPING_DISTRICTS.some((item) => item.categories.includes(category)));
  }
  for (const item of UTAH_SHOPPING_DISTRICTS) {
    const url = new URL(item.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), item.query);
    assert.equal(/\d/.test(item.query), false);
    assert.equal(/https?:|@/i.test(item.query), false);
    assert.doesNotMatch(item.query, STREET_ADDRESS);
    assert.doesNotMatch(item.query, PHONE);
    assert.doesNotMatch(item.query, PRICE);
    assert.doesNotMatch(item.name, STREET_ADDRESS);
    assert.doesNotMatch(item.summary, PRICE);
    assert.doesNotMatch(item.summary, PHONE);
    assert.doesNotMatch(item.summary, BOOKING);
    assert.doesNotMatch(item.summary, RATING);
    assert.doesNotMatch(item.summary, HOURS);
    assert.equal(item.summary.includes('@'), false);
    assert.equal(item.mapUrl.includes('%24'), false);
    if (item.winterRoad) assert.match(item.roadNote, /UDOT/);
    for (const season of SHOPPING_SEASONS) {
      assert.doesNotMatch(item.seasonNotes[season], HOURS);
      assert.doesNotMatch(item.seasonNotes[season], PRICE);
      assert.doesNotMatch(item.seasonNotes[season], PHONE);
      assert.doesNotMatch(item.seasonNotes[season], BOOKING);
    }
  }
  assert.match(UTAH_SHOPPING_DISTRICTS.find((item) => item.id === 'traverse-outlets')?.summary ?? '', /I-15/);
  assert.match(UTAH_SHOPPING_DISTRICTS.find((item) => item.id === 'park-city-main')?.roadNote ?? '', /parking/i);
  assert.equal(
    shoppingMapSearchUrl('Downtown Provo Center Street boutiques Provo Utah'),
    'https://www.google.com/maps/search/?api=1&query=Downtown%20Provo%20Center%20Street%20boutiques%20Provo%20Utah',
  );
  assert.equal(
    shoppingMapSearchUrl('Historic Main Street Park City galleries Utah'),
    UTAH_SHOPPING_DISTRICTS.find((item) => item.id === 'park-city-main')?.mapUrl.replace(
      'boutiques%20',
      '',
    ) ?? 'mismatch',
  );
  assert.throws(() => shoppingMapSearchUrl('123 Center Street Provo'), /place name/);
  assert.throws(() => shoppingMapSearchUrl('Call 801-555-0199'), /place name/);
  assert.throws(() => shoppingMapSearchUrl(''), /place name/);
});

test('public copy invents no prices, phones, hours, ratings, or booking push', () => {
  const copy = shoppingPublicCopy();
  assert.match(copy, /Utah Sunday-Hours & Seasonal-Road Notice/);
  assert.match(copy, /Local Shopping & Gallery Stroll Sheet/);
  assert.match(copy, /reduced or closed Sunday hours/);
  assert.match(copy, /UDOT/);
  assert.equal(copy.includes(SHOPPING_MAP_HONESTY), true);
  assert.match(copy, /Sundance Mountain Resort General Store/);
  assert.match(copy, /University Place/);
  assert.match(copy, /Outlets at Traverse Mountain/);
  assert.match(copy, /Springville/);
  assert.doesNotMatch(copy, PRICE);
  assert.doesNotMatch(copy, PHONE);
  assert.doesNotMatch(copy, BOOKING);
  assert.doesNotMatch(copy, RATING);
  assert.doesNotMatch(copy, HOURS);
  assert.doesNotMatch(copy, SECRET);
  assert.doesNotMatch(copy, STREET_ADDRESS);
  assert.equal(copy.includes('@'), false);
  assert.equal(copy.includes('801-'), false);
  assertOnlyPublishedClocks(copy);
  for (const house of SHOPPING_HOUSES) {
    const sheet = formatShoppingSheet({ house, month: 7, guests: 4, stopIds: ['provo-center'] });
    assert.doesNotMatch(sheet, PRICE);
    assert.doesNotMatch(sheet, PHONE);
    assert.doesNotMatch(sheet, BOOKING);
    assert.doesNotMatch(sheet, RATING);
    assert.doesNotMatch(sheet, HOURS);
    assert.doesNotMatch(sheet, STREET_ADDRESS);
    assert.equal(sheet.includes('@'), false);
    assertOnlyPublishedClocks(sheet);
    assert.match(sheet, /Center Street/);
    assert.match(sheet, /google\.com\/maps\/search\//);
  }
  assert.doesNotMatch(libSource, /\bbook now\b/i);
  assert.doesNotMatch(uiSource, /\bbook now\b/i);
  assert.doesNotMatch(libSource, /\binstantly book\b/i);
  assert.doesNotMatch(uiSource, /\bpay now\b/i);
  assert.doesNotMatch(libSource, /\bwe will charge\b/i);
  assert.doesNotMatch(uiSource, /\bwe will charge\b/i);
  assert.doesNotMatch(libSource, /\b\d{3}-\d{3}-\d{4}\b/);
  assert.doesNotMatch(uiSource, /\b\d{3}-\d{3}-\d{4}\b/);
  assert.match(uiSource, /data-bot="utah-local-shopping-guide"/);
  assert.match(uiSource, /export type UtahLocalShoppingGuideProps = \{ house\?: ShoppingHouseScope; month\?: number \}/);
  assert.match(uiSource, /export function UtahLocalShoppingGuide\(\{ house = 'together', month \}: UtahLocalShoppingGuideProps\)/);
});

test('scrubShoppingNote strips phones, emails, prices, codes, booking words, and wrong-house amenities', () => {
  assert.equal(scrubShoppingNote('Bring layers for a canyon afternoon.', 'lindon'), 'Bring layers for a canyon afternoon.');
  assert.equal(scrubShoppingNote('Text 801-555-0199 when you arrive. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubShoppingNote('Call (801) 555-0144 tonight. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubShoppingNote('Email ada@example.com before lunch. Bring water.', 'together'), 'Bring water.');
  assert.equal(scrubShoppingNote('Tickets are $18. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubShoppingNote('Seats were 40 dollars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubShoppingNote('Ask about a discount. Bring totes.', 'river'), 'Bring totes.');
  assert.equal(scrubShoppingNote('Take 20% off the print. Bring totes.', 'lindon'), 'Bring totes.');
  assert.equal(scrubShoppingNote('Door code is 4488. Bring a jacket.', 'river'), 'Bring a jacket.');
  assert.equal(scrubShoppingNote('Wi-Fi password is alpine. Bring a jacket.', 'lindon'), 'Bring a jacket.');
  assert.equal(scrubShoppingNote('Please book now. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubShoppingNote('Instantly book the gallery. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubShoppingNote('Pay now to hold a spot. Bring layers.', 'together'), 'Bring layers.');
  assert.equal(scrubShoppingNote('We will charge a fee later. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubShoppingNote("We'll charge the card. Bring layers.", 'ranch'), 'Bring layers.');
  assert.equal(scrubShoppingNote('This stop is rated five stars. Bring layers.', 'ranch'), 'Bring layers.');
  assert.equal(scrubShoppingNote('The shop is 4.8/5. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(scrubShoppingNote('The store is open from nine. Bring layers.', 'lindon'), 'Bring layers.');
  assert.equal(scrubShoppingNote('The hall is open daily. Bring layers.', 'river'), 'Bring layers.');
  assert.equal(
    scrubShoppingNote('Boutiques close Sundays. Bring layers.', 'river'),
    'Boutiques close Sundays. Bring layers.',
  );
  assert.equal(
    scrubShoppingNote('Unload in the heated game garage. The fenced yard is elsewhere.', 'river'),
    'Unload in the heated game garage.',
  );
  assert.match(scrubShoppingNote('Wind down in the barrel sauna. Bring layers.', 'river'), /barrel sauna/);
  assert.equal(scrubShoppingNote('Use the pool table after the galleries. Keep voices low.', 'river'), 'Keep voices low.');
  assert.equal(
    scrubShoppingNote('Warm up in the barrel sauna. Sit beside the brick fireplace.', 'ranch'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(
    scrubShoppingNote('Walk the riverfront after the outlets. Return to the fenced yard.', 'ranch'),
    'Return to the fenced yard.',
  );
  assert.equal(
    scrubShoppingNote('Pack swimwear for the hot tub. Steep coffee at the coffee station.', 'lindon'),
    'Steep coffee at the coffee station.',
  );
  assert.equal(scrubShoppingNote('Use the game room. Relax on the covered porch.', 'lindon'), 'Relax on the covered porch.');
  assert.equal(
    scrubShoppingNote('Relax in the pergola hot tub. The stone fireplace is a different house.', 'together'),
    'Relax in the pergola hot tub.',
  );
  assert.equal(
    scrubShoppingNote('Head to the Lindon House for tea. Keep the totes in the heated game garage.', 'together'),
    'Keep the totes in the heated game garage.',
  );
  assert.equal(scrubShoppingNote(42, 'river'), '');
  assert.equal(scrubShoppingNote(null, 'ranch'), '');
  assert.equal(scrubShoppingNote('Book now.', 'lindon'), '');
  assert.equal(scrubShoppingNote(`${'Layers. '.repeat(300)}`, 'ranch').length, SHOPPING_NOTE_LIMIT);
  assert.equal(scrubShoppingNote(shoppingReturnText('river').split('\n')[1], 'river').includes('heated game garage'), true);
});

test('storage keys stay per house and corrupt JSON falls back', () => {
  const store = memory();
  saveShoppingPlan(store, {
    house: 'river',
    season: 'summer_open_air_walk',
    guests: 8,
    category: 'alpine_artisan',
    access: 'all',
    stopIds: ['sundance-studio'],
    packedIds: ['river-swim', 'lindon-porch'],
    note: 'Canyon tote day.',
  });
  saveShoppingPlan(store, {
    house: 'ranch',
    season: 'winter_apres_and_holiday',
    guests: 3,
    category: 'valley_outlets',
    access: 'stroller',
    stopIds: ['traverse-outlets'],
    packedIds: ['ranch-hearth'],
    note: 'Outlet day. Tickets are $12.',
  });
  assert.equal(SHOPPING_STORAGE_PREFIX, 'uml-utah-local-shopping-v1');
  assert.equal(shoppingStorageKey('river'), 'uml-utah-local-shopping-v1:river');
  assert.equal(shoppingStorageKey('together'), 'uml-utah-local-shopping-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-local-shopping-v1:river'), true);
  assert.equal(store.data.has('uml-utah-local-shopping-v1:ranch'), true);
  assert.equal(store.data.has('uml-utah-local-shopping-v1:lindon'), false);
  assert.equal(store.data.get('uml-utah-local-shopping-v1:ranch')?.includes('$'), false);
  assert.equal(store.data.get('uml-utah-local-shopping-v1:ranch')?.includes('Outlet day.'), true);

  const loaded = loadShoppingPlan(store, 'river', 1);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.plan.season, 'summer_open_air_walk');
  assert.equal(loaded.plan.guests, 8);
  assert.equal(loaded.plan.category, 'alpine_artisan');
  assert.equal(loaded.plan.access, 'all');
  assert.deepEqual(loaded.plan.stopIds, ['sundance-studio']);
  assert.deepEqual(loaded.plan.packedIds, ['river-swim']);
  assert.equal(loaded.plan.note, 'Canyon tote day.');
  assert.equal(loadShoppingPlan(store, 'ranch', 8).plan.season, 'winter_apres_and_holiday');
  assert.equal(loadShoppingPlan(store, 'ranch', 8).plan.guests, 3);

  store.data.set('uml-utah-local-shopping-v1:lindon', '{');
  const broken = loadShoppingPlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.plan.house, 'lindon');
  assert.equal(broken.plan.season, 'summer_open_air_walk');
  assert.equal(broken.plan.guests, SHOPPING_DEFAULT_GUESTS);
  assert.deepEqual(broken.plan.stopIds, []);
  assert.deepEqual(broken.plan.packedIds, []);
  assert.equal(store.data.has('uml-utah-local-shopping-v1:river'), true);

  store.data.set(
    'uml-utah-local-shopping-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', season: 'winter_apres_and_holiday', guests: 9 }),
  );
  const wrongHouse = loadShoppingPlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.season, 'spring_gallery_stroll');

  store.data.set('uml-utah-local-shopping-v1:lindon', '[]');
  assert.equal(loadShoppingPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-local-shopping-v1:lindon', 'null');
  assert.equal(loadShoppingPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-local-shopping-v1:lindon', '   ');
  assert.equal(loadShoppingPlan(store, 'lindon', 11).saved, false);
  store.data.set(
    'uml-utah-local-shopping-v1:lindon',
    JSON.stringify({ v: 2, house: 'lindon', season: 'summer_open_air_walk' }),
  );
  assert.equal(loadShoppingPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadShoppingPlan(store, 'lindon', 11).plan.season, 'winter_apres_and_holiday');
  store.data.set('uml-utah-local-shopping-v1:lindon', 'x'.repeat(SHOPPING_STORAGE_LIMIT + 1));
  assert.equal(loadShoppingPlan(store, 'lindon', 6).saved, false);

  store.data.set(
    'uml-utah-local-shopping-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      season: 'nope',
      category: 'mountain_boutiques',
      access: 'nope',
      guests: 3,
      stopIds: ['university-place', 'fake'],
      packedIds: ['river-swim', 'lindon-porch', 'lindon-porch'],
      note: 'Porch afternoon.',
    }),
  );
  const healed = loadShoppingPlan(store, 'lindon', 8);
  assert.equal(healed.saved, true);
  assert.equal(healed.plan.season, 'summer_open_air_walk');
  assert.equal(healed.plan.category, 'all');
  assert.equal(healed.plan.access, 'all');
  assert.equal(healed.plan.guests, 3);
  assert.deepEqual(healed.plan.stopIds, ['university-place']);
  assert.deepEqual(healed.plan.packedIds, ['lindon-porch']);
  assert.equal(healed.plan.note, 'Porch afternoon.');

  const fresh = resetShoppingPlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-local-shopping-v1:river'), false);
  assert.equal(store.data.has('uml-utah-local-shopping-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.season, 'winter_apres_and_holiday');
  assert.equal(loadShoppingPlan(store, 'ranch').plan.season, 'winter_apres_and_holiday');
  assert.equal(loadShoppingPlan(store, 'ranch').plan.guests, 3);

  const repair = memory();
  repair.data.set(
    shoppingStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'spring_gallery_stroll',
      category: 'art_galleries',
      access: 'stroller',
      guests: 50,
      stopIds: ['springville-art', 'fake', 'springville-art', 'sundance-studio'],
      packedIds: ['river-garage'],
      note: 'Call 801-555-0199 tonight. Sit with the group.',
    }),
  );
  const repaired = loadShoppingPlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.plan.guests, SLEEPS.river);
  assert.equal(repaired.plan.season, 'spring_gallery_stroll');
  assert.equal(repaired.plan.category, 'art_galleries');
  assert.equal(repaired.plan.access, 'stroller');
  assert.deepEqual(repaired.plan.stopIds, ['sundance-studio', 'springville-art']);
  assert.deepEqual(repaired.plan.packedIds, ['river-garage']);
  assert.equal(repaired.plan.note, 'Sit with the group.');

  const exploding: ShoppingStorage = {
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
  assert.equal(loadShoppingPlan(exploding, 'river', 6).plan.season, 'summer_open_air_walk');
  assert.doesNotThrow(() => saveShoppingPlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetShoppingPlan(exploding, 'river', 6));
  assert.equal(loadShoppingPlan(null, 'ranch', 6).saved, false);
  assert.equal(loadShoppingPlan(null, 'ranch', 6).plan.season, 'summer_open_air_walk');
  assert.equal(saveShoppingPlan(undefined, { house: 'lindon', month: 6 }), undefined);
});

test('the guide renders for every house scope without booking push or invented facts', () => {
  const defaults = renderHouse();
  assert.match(defaults, /data-bot="utah-local-shopping-guide"/);
  assert.match(defaults, /data-house="together"/);
  assert.match(defaults, new RegExp(`data-season="${monthToShoppingSeason()}"`));
  assert.match(defaults, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));
  assert.match(defaults, new RegExp(`data-guests="${SHOPPING_DEFAULT_GUESTS}"`));
  assert.equal(defaults.split('data-bot="utah-local-shopping-map"').length - 1, UTAH_SHOPPING_DISTRICTS.length);
  assert.equal(defaults.split('data-winter-road="yes"').length - 1, 3);
  assert.equal(defaults.split('data-stroller="no"').length - 1, 2);
  assert.match(defaults, /https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
  assert.equal(defaults.includes('801-'), false);
  assert.doesNotMatch(defaults, /tel:/i);
  assert.doesNotMatch(defaults, BOOKING);

  const seasons: ReadonlyArray<readonly [number, ShoppingSeason]> = [
    [1, 'winter_apres_and_holiday'],
    [4, 'spring_gallery_stroll'],
    [8, 'summer_open_air_walk'],
    [10, 'autumn_canyon_markets'],
    [11, 'winter_apres_and_holiday'],
  ];
  for (const [month, season] of seasons) {
    const html = renderHouse('together', month);
    assert.match(html, new RegExp(`data-season="${season}"`));
  }

  const river = renderHouse('river', 1);
  assert.match(river, /data-house="river"/);
  assert.match(river, /heated game garage/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /Swimwear for the hot tub or barrel sauna/);
  assert.match(river, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(river, /Quiet hours/);
  assert.doesNotMatch(river, /fenced yard|pool table|\barcade\b|\bgame room\b|covered porch|stone fireplace|coffee station/i);
  assert.doesNotMatch(river, BOOKING);
  assert.doesNotMatch(river, PRICE);
  assert.doesNotMatch(river, PHONE);
  assert.doesNotMatch(river, RATING);
  assert.doesNotMatch(river, HOURS);

  const ranch = renderHouse('ranch', 7);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Provo Center Street/);
  assert.match(ranch, /Traverse Mountain/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, new RegExp(`data-sleeps="${SLEEPS.ranch}"`));
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|riverbank|riverfront|river front|heated game garage|main lodge|rec wing/i);
  assert.doesNotMatch(ranch, HOURS);
  assert.doesNotMatch(ranch, BOOKING);

  const lindon = renderHouse('lindon', 4);
  assert.match(lindon, /data-season="spring_gallery_stroll"/);
  assert.match(lindon, /valley-corridor/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /kitchen/);
  assert.match(lindon, new RegExp(`data-sleeps="${SLEEPS.lindon}"`));
  assert.match(lindon, /data-item="lindon-porch"/);
  assert.equal(lindon.includes('data-item="river-swim"'), false);
  assert.equal(lindon.includes('data-item="ranch-swim"'), false);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|swimwear|swimsuit|\bgame room\b/i);
  assert.doesNotMatch(lindon, BOOKING);
  assert.doesNotMatch(lindon, PRICE);
  assert.doesNotMatch(lindon, PHONE);

  const together = renderHouse('together', 12);
  assert.match(together, /data-season="winter_apres_and_holiday"/);
  assert.match(together, /leaves the Lindon House out/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /detached casita/);
  assert.match(together, /data-item="river-swim"/);
  assert.match(together, /data-item="ranch-hearth"/);
  assert.equal(together.includes('data-item="lindon-porch"'), false);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station/i);
  assert.match(together, /Local Shopping (?:&amp;|&) Gallery Stroll Sheet/);
  assert.doesNotMatch(together, BOOKING);
  assertOnlyPublishedClocks(together);
});
