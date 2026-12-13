import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahHarvestGuide } from '../components/UtahHarvestGuide.tsx';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  HARVEST_CORRIDORS,
  HARVEST_DEFAULT_GUESTS,
  HARVEST_GOODS,
  HARVEST_HAUL_RATIOS,
  HARVEST_HOURS_NOTICE,
  HARVEST_HOUSES,
  HARVEST_NOTE_LIMIT,
  HARVEST_SEASON_FALLBACK,
  HARVEST_STAGING,
  HARVEST_STORAGE_PREFIX,
  HARVEST_WASH_TIP,
  buildHarvestHaulPlan,
  clampHarvestGuests,
  createHarvestDraft,
  formatHarvestRunSheet,
  goodsForSeason,
  harvestCatalogText,
  harvestSleepCap,
  harvestStorageKey,
  loadHarvestDraft,
  monthToHarvestSeason,
  resetHarvestDraft,
  saveHarvestDraft,
  scrubHarvestNote,
  toggleHarvestStop,
  type HarvestDraft,
  type HarvestHouseScope,
  type HarvestSeason,
  type HarvestStorage,
} from './utah-harvest.ts';

const lib = readFileSync(new URL('./utah-harvest.ts', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../components/UtahHarvestGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}/;
const CLOCK = /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
const EXACT_DATE =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
const RATING = /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we['’]ll\s+charge)\b/i;
const WEEKDAY = /\b(?:monday|tuesday|wednesday|thursday|friday|saturday)\b/i;
const DOLLAR = String.fromCharCode(36);

function memory() {
  const data: Record<string, string> = {};
  const store: HarvestStorage & { data: Record<string, string> } = {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
    removeItem(key) {
      delete data[key];
    },
  };
  return store;
}

function decode(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function render(house: HarvestHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahHarvestGuide, { house, month }));
}

function haulMath(guests: number, season: HarvestSeason) {
  const ratio = HARVEST_HAUL_RATIOS[season];
  const coolers = Math.max(1, Math.ceil(guests / ratio.guestsPerCooler));
  return {
    baskets: Math.max(1, Math.ceil(guests / ratio.guestsPerBasket)),
    coolers,
    icePacks: coolers * ratio.icePacksPerCooler,
    boxes: Math.max(1, Math.ceil(guests / ratio.guestsPerBox)),
  };
}

test('monthToHarvestSeason maps winter, spring, summer, autumn, and falls back', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(monthToHarvestSeason(month), 'winter', String(month));
  for (const month of [4, 5, 6]) assert.equal(monthToHarvestSeason(month), 'spring', String(month));
  for (const month of [7, 8]) assert.equal(monthToHarvestSeason(month), 'summer', String(month));
  for (const month of [9, 10, 11]) assert.equal(monthToHarvestSeason(month), 'autumn', String(month));

  assert.equal(monthToHarvestSeason(undefined), monthToHarvestSeason(new Date().getMonth() + 1));
  assert.equal(monthToHarvestSeason(null), HARVEST_SEASON_FALLBACK);
  assert.equal(monthToHarvestSeason(0), HARVEST_SEASON_FALLBACK);
  assert.equal(monthToHarvestSeason(13), HARVEST_SEASON_FALLBACK);
  assert.equal(monthToHarvestSeason(6.5), HARVEST_SEASON_FALLBACK);
  assert.equal(monthToHarvestSeason(Number.NaN), HARVEST_SEASON_FALLBACK);
  assert.equal(HARVEST_SEASON_FALLBACK, 'summer');

  assert.equal(createHarvestDraft({ month: 6 }).season, 'spring');
  assert.equal(createHarvestDraft({ month: 8 }).season, 'summer');
  assert.equal(createHarvestDraft({ month: 10 }).season, 'autumn');
  assert.equal(createHarvestDraft({ month: 12 }).season, 'winter');
  assert.equal(createHarvestDraft({ month: 1, season: 'summer' }).season, 'summer');
  assert.equal(createHarvestDraft({ season: 'monsoon', month: 1 }).season, HARVEST_SEASON_FALLBACK);
  assert.equal(createHarvestDraft({ house: 'nope' }).house, 'together');

  const spring = render('river', 6);
  const summer = render('ranch', 8);
  const winter = render('lindon', 1);
  assert.match(spring, /data-season="spring"/);
  assert.match(summer, /data-season="summer"/);
  assert.match(winter, /data-season="winter"/);
  assert.match(decode(summer), /Utah peaches/);
  assert.match(decode(winter), /closed for winter dormancy/i);
  assert.match(spring, /data-bot="harvest-good-asparagus"/);
  assert.doesNotMatch(summer, /data-bot="harvest-good-asparagus"/);
  assert.match(render('together'), new RegExp(`data-season="${monthToHarvestSeason()}"`));
});

test('guest counts clamp to published SLEEPS and together is River plus Ranch only', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(harvestSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(harvestSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(harvestSleepCap('river'), SLEEPS.river);
  assert.equal(harvestSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(harvestSleepCap('lindon'), SLEEPS.lindon);

  assert.equal(buildHarvestHaulPlan('together', 999, 'summer').guests, SLEEPS_TOGETHER);
  assert.equal(buildHarvestHaulPlan('together', 999, 'summer').sleepCap, SLEEPS_TOGETHER);
  assert.equal(buildHarvestHaulPlan('river', 80, 'spring').guests, SLEEPS.river);
  assert.equal(buildHarvestHaulPlan('ranch', SLEEPS.ranch + SLEEPS.lindon, 'autumn').guests, SLEEPS.ranch);
  assert.equal(buildHarvestHaulPlan('lindon', 500, 'winter').guests, SLEEPS.lindon);
  assert.equal(clampHarvestGuests('lindon', 0), 1);
  assert.equal(clampHarvestGuests('river', -3), 1);
  assert.equal(clampHarvestGuests('ranch', 'nope'), Math.min(HARVEST_DEFAULT_GUESTS, SLEEPS.ranch));

  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /\bSLEEPS\b/);
  assert.doesNotMatch(lib, /\bsleeps\s+\d+/i);
  assert.doesNotMatch(lib, /together sleep \d/i);
  assert.doesNotMatch(ui, /\bsleeps\s+\d+/i);

  const together = render('together', 8);
  assert.match(together, new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.match(together, /data-guests="4"/);
  assert.doesNotMatch(together, new RegExp(`data-sleep-cap="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(render('river', 8), new RegExp(`data-sleep-cap="${SLEEPS.river}"`));
  assert.match(render('ranch', 8), new RegExp(`data-sleep-cap="${SLEEPS.ranch}"`));
  assert.match(render('lindon', 8), new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
});

test('catalog copy and rendered markup stay free of phones, prices, hours, ratings, and booking words', () => {
  const catalog = harvestCatalogText();
  const markup = HARVEST_HOUSES.map((house) => decode(render(house, 8))).join('\n');
  const spoken = `${catalog}\n${markup}`;

  assert.doesNotMatch(spoken, PHONE);
  assert.doesNotMatch(spoken, /801-|385-|435-/);
  assert.equal(spoken.includes(DOLLAR), false);
  assert.doesNotMatch(spoken, /\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b/i);
  assert.doesNotMatch(spoken, CLOCK);
  assert.doesNotMatch(spoken, EXACT_DATE);
  assert.doesNotMatch(spoken, WEEKDAY);
  assert.doesNotMatch(spoken, RATING);
  assert.doesNotMatch(spoken, BOOKING);
  assert.doesNotMatch(spoken, /\b(?:door\s*codes?|wi-?fi|passwords?)\b/i);
  assert.doesNotMatch(lib + ui, /801-|385-|435-/);
  assert.doesNotMatch(lib + ui, /book now|instantly book|pay now|we will charge/i);

  for (const house of HARVEST_HOUSES) {
    const sheet = formatHarvestRunSheet({ house, season: 'summer', guests: 4 });
    assert.equal(sheet.includes(DOLLAR), false);
    assert.doesNotMatch(sheet, PHONE);
    assert.doesNotMatch(sheet, BOOKING);
    assert.doesNotMatch(sheet, CLOCK);
    assert.doesNotMatch(sheet, RATING);
  }
});

test('staging cues stay house-true with no cross-house amenity leakage', () => {
  const river = decode(render('river', 8));
  assert.match(river, /Provo Canyon River House/);
  assert.match(river, /Main Lodge full kitchen/);
  assert.match(river, /Recreation Wing kitchenette/);
  assert.match(river, /sealed indoors overnight/i);
  assert.match(river, /canyon wildlife/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|barbecue|covered porch|utah mountain ranch|lindon house/i);

  const ranch = decode(render('ranch', 8));
  assert.match(ranch, /Utah Mountain Ranch/);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /detached casita kitchenette/i);
  assert.match(ranch, /fenced lawn/i);
  assert.match(ranch, /quick downhill jump/i);
  assert.doesNotMatch(ranch, /sauna|septic|\bEV\b|riverfront|main lodge|recreation wing|hot tub|game room|river house/i);

  const lindon = decode(render('lindon', 8));
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /bright residential kitchen/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /historic Lindon orchard foothills/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|\bEV\b|game room|kitchenette|casita|main lodge|recreation wing/i);

  const together = decode(render('together', 7));
  assert.match(together, /Provo Canyon River House/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /The Lindon House is not part of this stay/);
  assert.match(together, /valley orchard runs/i);
  assert.match(together, /Heber market runs/i);
  assert.match(together, /Main Lodge/);
  assert.match(together, /detached casita kitchenette/i);
  assert.match(together, /fenced lawn/i);
  assert.doesNotMatch(together, /barbecue|covered porch|hot tub|sauna|game room|pool table|arcade|septic|\bEV\b|riverfront/i);
  assert.equal(HARVEST_STAGING.together.intro.includes('Lindon House'), true);
  assert.equal(HARVEST_STAGING.river.intro.includes('Utah Mountain Ranch'), false);
  assert.equal(HARVEST_STAGING.ranch.cues.join(' ').includes('Main Lodge'), false);
});

test('Seasonal and Sunday Hours Notice is on every render and every run sheet', () => {
  for (const house of HARVEST_HOUSES) {
    const html = decode(render(house, house === 'lindon' ? 1 : 8));
    assert.equal(html.includes(HARVEST_HOURS_NOTICE), true, house);
    assert.match(html, /data-bot="harvest-hours-notice"/);
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      const sheet = formatHarvestRunSheet({ house, season, guests: 3 });
      assert.equal(sheet.includes(HARVEST_HOURS_NOTICE), true, `${house} ${season}`);
      assert.notEqual(sheet.indexOf(HARVEST_HOURS_NOTICE), sheet.lastIndexOf(HARVEST_HOURS_NOTICE));
      assert.ok(sheet.indexOf(HARVEST_HOURS_NOTICE) < 80);
    }
  }
  assert.match(HARVEST_HOURS_NOTICE, /close on Sundays/);
  assert.match(HARVEST_HOURS_NOTICE, /week to week/);
  assert.match(HARVEST_HOURS_NOTICE, /map link before driving/);
  assert.doesNotMatch(HARVEST_HOURS_NOTICE, CLOCK);
});

test('corridor links are Google Maps searches without phones, addresses, or prices', () => {
  assert.ok(HARVEST_CORRIDORS.length >= 5);
  const names = HARVEST_CORRIDORS.map((stop) => `${stop.name} ${stop.area}`).join('\n');
  assert.match(names, /Provo Farmers Market/);
  assert.match(names, /Pioneer Park/);
  assert.match(names, /Lindon and Orem/);
  assert.match(names, /Provo Canyon and Sundance/);
  assert.match(names, /Heber Valley and Midway/);
  assert.match(names, /Payson and Santaquin/);
  assert.match(names, /Utah Fruit Way/);

  for (const stop of HARVEST_CORRIDORS) {
    const url = new URL(stop.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), stop.query);
    assert.equal(stop.mapUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.query)}`);
    assert.doesNotMatch(stop.mapUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(stop.query.includes(DOLLAR), false);
    assert.doesNotMatch(stop.query, PHONE);
    assert.doesNotMatch(stop.query, /\d/);
    assert.doesNotMatch(stop.query, /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln)\b/);
    assert.equal(stop.drive.includes(DOLLAR), false);
  }

  const html = render('together', 9);
  for (const stop of HARVEST_CORRIDORS) {
    assert.ok(html.includes(stop.mapUrl.replaceAll('&', '&amp;')), stop.id);
    assert.match(html, new RegExp(`data-bot="harvest-map-${stop.id}"`));
  }
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.equal(html.match(/target="_blank"/g)?.length, HARVEST_CORRIDORS.length);
});

test('scrubHarvestNote strips phones, prices, codes, booking words, and wrong-house amenities', () => {
  assert.equal(
    scrubHarvestNote(
      'Bring two baskets for peaches. Call 801-555-0199 tonight. The flat was $18. Book now. Door code 4412. Skip the sauna.',
      'ranch',
    ),
    'Bring two baskets for peaches.',
  );
  assert.equal(
    scrubHarvestNote('Stage the cooler. Wi-Fi password is canyon-guest. We will charge the group. Instantly book a table.', 'river'),
    'Stage the cooler.',
  );
  assert.equal(
    scrubHarvestNote('Wash the cherries. The casita and the fenced yard and the pool table and the arcade are elsewhere. Utah Mountain Ranch is a different stay.', 'river'),
    'Wash the cherries.',
  );
  assert.equal(
    scrubHarvestNote('Pack the cooler. Use the sauna. The EV charger is by the riverfront. Septic talk stays off the sheet. Pay now.', 'ranch'),
    'Pack the cooler.',
  );
  assert.equal(scrubHarvestNote('Taste fruit on the fenced lawn. The Main Lodge is the other house.', 'ranch'), 'Taste fruit on the fenced lawn.');
  assert.equal(
    scrubHarvestNote('Bring jam for the porch. The hot tub is not part of this house. Skip the sauna and the game room. A jar was 12 dollars.', 'lindon'),
    'Bring jam for the porch.',
  );
  assert.equal(
    scrubHarvestNote('Use the barbecue grill on the covered porch. The kitchenette is a different house.', 'lindon'),
    'Use the barbecue grill on the covered porch.',
  );
  assert.equal(
    scrubHarvestNote('Stage coolers at the Ranch. The Lindon House barbecue is a different stay. Meet at 9:00 am. June 14 was only a guess.', 'together'),
    'Stage coolers at the Ranch.',
  );
  assert.equal(scrubHarvestNote('Call (385) 555-0199 or 435.555.0100.', 'lindon'), '');
  assert.equal(scrubHarvestNote(801, 'river'), '');
  const long = scrubHarvestNote(`${'Peaches '.repeat(300)}`, 'river');
  assert.ok(long.length <= HARVEST_NOTE_LIMIT);
  assert.match(long, /^Peaches/);
});

test('localStorage keys stay per house, corrupt JSON falls back, and reset touches one house', () => {
  const store = memory();
  const river = createHarvestDraft({
    house: 'river',
    season: 'summer',
    guests: 6,
    stopIds: ['provo-canyon-sundance'],
    checkedIds: ['peaches'],
    note: 'Chill the peaches.',
  });
  const lindon = createHarvestDraft({
    house: 'lindon',
    season: 'spring',
    guests: 3,
    stopIds: ['lindon-orem-orchards'],
    checkedIds: ['asparagus'],
    note: 'Asparagus morning.',
  });
  const ranch = createHarvestDraft({
    house: 'ranch',
    season: 'autumn',
    guests: 900,
    stopIds: ['fruit-way', 'not-real'],
    note: 'Call 801-555-0100. Cider on the lawn.',
  });
  saveHarvestDraft(store, river);
  saveHarvestDraft(store, lindon);
  saveHarvestDraft(store, ranch);

  assert.equal(harvestStorageKey('river'), `${HARVEST_STORAGE_PREFIX}:river`);
  assert.match(store.data[harvestStorageKey('river')] ?? '', /peaches/);
  assert.doesNotMatch(store.data[harvestStorageKey('lindon')] ?? '', /peaches/);
  assert.equal(loadHarvestDraft(store, 'ranch').draft.guests, SLEEPS.ranch);
  assert.deepEqual(loadHarvestDraft(store, 'ranch').draft.stopIds, ['fruit-way']);
  assert.equal(loadHarvestDraft(store, 'ranch').draft.note, 'Cider on the lawn.');
  assert.equal(loadHarvestDraft(store, 'river').saved, true);
  assert.equal(loadHarvestDraft(store, 'river').draft.guests, 6);

  store.data[harvestStorageKey('together')] = '{not json';
  const broken = loadHarvestDraft(store, 'together', 10);
  assert.equal(broken.saved, false);
  assert.equal(broken.draft.house, 'together');
  assert.equal(broken.draft.season, 'autumn');
  assert.equal(broken.draft.note, '');
  assert.equal(loadHarvestDraft(store, 'river').saved, true);

  store.data[harvestStorageKey('ranch')] = JSON.stringify({ v: 1, house: 'lindon', season: 'winter', guests: 2, note: 'Wrong key' });
  assert.equal(loadHarvestDraft(store, 'ranch').saved, false);
  assert.equal(loadHarvestDraft(store, 'lindon').draft.note, 'Asparagus morning.');

  const reset = resetHarvestDraft(store, 'river', 4);
  assert.equal(store.data[harvestStorageKey('river')], undefined);
  assert.equal(reset.house, 'river');
  assert.equal(reset.season, 'spring');
  assert.equal(reset.note, '');
  assert.match(store.data[harvestStorageKey('lindon')] ?? '', /Asparagus morning/);
  assert.equal(loadHarvestDraft(store, 'lindon').saved, true);

  const blocked: HarvestStorage = {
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
  assert.equal(loadHarvestDraft(blocked, 'ranch').saved, false);
  assert.doesNotThrow(() => saveHarvestDraft(blocked, river));
  assert.equal(resetHarvestDraft(blocked, 'lindon', 8).season, 'summer');
  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\b|\bdocument\b/);
  assert.match(ui, /localStorage/);
  assert.match(ui, /loadHarvestDraft\(/);
  assert.match(ui, /saveHarvestDraft\(/);
  assert.match(ui, /resetHarvestDraft\(/);
});

test('the plain-text run sheet reflects saved stops, headcount, and season', () => {
  const sheet = formatHarvestRunSheet({
    house: 'ranch',
    season: 'autumn',
    guests: 9,
    stopIds: ['fruit-way', 'heber-midway'],
    checkedIds: ['honeycrisp', 'cider-donuts'],
    note: 'Bring a flat. Sauna later. $12. 801-555-0199. Book now.',
  });
  const expected = haulMath(9, 'autumn');
  assert.match(sheet, /Utah Mountain Harvest Run Sheet/);
  assert.match(sheet, /Utah Mountain Ranch/);
  assert.match(sheet, /Season: Autumn \(September through November\)/);
  assert.match(sheet, /Guests: 9/);
  assert.match(sheet, new RegExp(`Published beds: ${SLEEPS.ranch}`));
  assert.match(sheet, /Payson and Santaquin Utah Fruit Way/);
  assert.match(sheet, /Heber Valley and Midway/);
  assert.match(sheet, /south-county u-pick belt/);
  assert.match(sheet, new RegExp(`U-pick baskets or flats: ${expected.baskets}`));
  assert.match(sheet, new RegExp(`Coolers: ${expected.coolers}`));
  assert.match(sheet, new RegExp(`Ice packs: ${expected.icePacks}`));
  assert.match(sheet, new RegExp(`Collapsible boxes: ${expected.boxes}`));
  assert.match(sheet, /\[x\] Honeycrisp apples/);
  assert.match(sheet, /\[x\] Cider donuts/);
  assert.match(sheet, /\[ \] Jonathan apples/);
  assert.match(sheet, /fenced lawn/i);
  assert.match(sheet, /detached casita kitchenette/i);
  assert.equal(sheet.includes(HARVEST_HOURS_NOTICE), true);
  assert.match(sheet, /Bring a flat/);
  assert.doesNotMatch(sheet, /Provo Farmers Market/);
  assert.doesNotMatch(sheet, /sauna|\$|801-|book now/i);
  assert.doesNotMatch(sheet, /Main Lodge|Recreation Wing/);

  const capped = formatHarvestRunSheet({ house: 'together', season: 'summer', guests: 1000, stopIds: ['provo-farmers-market'] });
  assert.match(capped, new RegExp(`Guests: ${SLEEPS_TOGETHER}`));
  assert.match(capped, /Provo Farmers Market corridor/);
  assert.doesNotMatch(capped, /Guests: 1000/);
  assert.doesNotMatch(capped, /Lindon House barbecue|covered porch/i);

  const winter = formatHarvestRunSheet({ house: 'lindon', season: 'winter', guests: 2, stopIds: ['fruit-way'], checkedIds: ['honey', 'jam'] });
  assert.match(winter, /Season: Winter \(December through March\)/);
  assert.match(winter, /Market totes: /);
  assert.match(winter, /closed for winter dormancy/i);
  assert.match(winter, /\[x\] Utah raw mountain honey/);
  assert.match(winter, /bright residential kitchen/i);
  assert.equal(winter.includes(HARVEST_WASH_TIP), true);
  assert.doesNotMatch(winter, /hot tub|sauna|kitchenette|casita/i);

  const draft: HarvestDraft = createHarvestDraft({ house: 'river', stopIds: [] });
  draft.stopIds = toggleHarvestStop(toggleHarvestStop(draft, 'fruit-way'), 'provo-farmers-market').stopIds;
  assert.deepEqual(draft.stopIds, ['provo-farmers-market', 'fruit-way']);
});

test('haul sizing follows the season ratios and keeps the wash tip', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    for (const guests of [1, 4, SLEEPS.lindon, SLEEPS.river, SLEEPS_TOGETHER]) {
      const plan = buildHarvestHaulPlan('together', guests, season);
      const expected = haulMath(Math.min(guests, SLEEPS_TOGETHER), season);
      assert.equal(plan.baskets, expected.baskets, season);
      assert.equal(plan.coolers, expected.coolers, season);
      assert.equal(plan.icePacks, expected.icePacks, season);
      assert.equal(plan.boxes, expected.boxes, season);
      assert.equal(plan.prep.includes(HARVEST_WASH_TIP), true);
    }
  }
  const party = SLEEPS.ranch;
  assert.ok(buildHarvestHaulPlan('ranch', party, 'summer').baskets > buildHarvestHaulPlan('ranch', party, 'winter').baskets);
  assert.match(buildHarvestHaulPlan('river', 4, 'winter').prep, /closed for winter dormancy/i);
  assert.equal(buildHarvestHaulPlan('river', 4, 'winter').basketLabel, 'Market totes');
  assert.equal(buildHarvestHaulPlan('river', 4, 'summer').basketLabel, 'U-pick baskets or flats');
  assert.equal(goodsForSeason('summer').some((good) => good.id === 'peaches'), true);
  assert.equal(goodsForSeason('winter').some((good) => good.id === 'peaches'), false);
  assert.equal(goodsForSeason('spring').some((good) => good.id === 'sweet-cherries'), true);
  assert.equal(HARVEST_GOODS.length >= 12, true);
});

test('UtahHarvestGuide SSR smoke renders all four scopes with the harvest root', () => {
  for (const house of HARVEST_HOUSES) {
    const html = render(house, 8);
    assert.equal(html.match(/<section[^>]*data-bot="utah-harvest-guide"/g)?.length, 1, house);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-bot="harvest-copy"/);
    assert.match(html, /data-bot="harvest-reset"/);
    assert.match(html, /data-bot="harvest-note"/);
    assert.match(html, /data-bot="harvest-staging"/);
    assert.match(html, /data-bot="harvest-run-sheet"/);
    assert.match(html, /data-bot="harvest-guests-less"/);
    assert.match(html, /data-bot="harvest-guests-more"/);
    assert.match(decode(html), /Farmers markets, orchards, and u-pick/);
  }
  assert.match(ui, /export function UtahHarvestGuide\(\{ house = 'together', month \}: UtahHarvestGuideProps\)/);
  assert.match(ui, /data-bot="utah-harvest-guide"/);
  assert.match(ui, /export type UtahHarvestGuideProps = \{ house\?: HarvestHouseScope; month\?: number \}/);
});
