import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahSweetTreatsGuide } from '../components/UtahSweetTreatsGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, STAY_CHECKOUT, houseStay } from './house-stay.ts';
import {
  TREAT_CATEGORIES,
  TREAT_CORRIDOR_IDS,
  TREAT_DIETARY,
  TREAT_RATIOS,
  TREAT_STOPS,
  TREATS_ALLERGY_NOTICE,
  TREATS_DEFAULT_GUESTS,
  TREATS_HOUSES,
  TREATS_NOTE_LIMIT,
  TREATS_SEASON_FALLBACK,
  TREATS_SHEET_TITLE,
  TREATS_STORAGE_LIMIT,
  TREATS_STORAGE_PREFIX,
  TREATS_SUNDAY_NOTICE,
  buildTreatsPlan,
  clampTreatsGuests,
  createTreatsDraft,
  formatTreatsSheet,
  loadTreatsDraft,
  monthToTreatsSeason,
  resetTreatsDraft,
  saveTreatsDraft,
  scrubTreatsNote,
  toggleTreatCategory,
  treatsCatalogText,
  treatsDepartureLine,
  treatsMapSearchUrl,
  treatsSleepCap,
  treatsStayClocks,
  treatsStayHouses,
  treatsStorageKey,
  type TreatsHouseScope,
  type TreatsStorage,
} from './utah-sweet-treats.ts';

const lib = readFileSync(new URL('./utah-sweet-treats.ts', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../components/UtahSweetTreatsGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}|\b801[\s.-]/;
const CLOCK = /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
const SHOP_HOURS = /\b(?:opens?|closes?|closing)\s+(?:at|from|daily|until)\b/i;
const RATING = /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we['’]ll\s+charge)\b/i;
const NUMBERED_STREET = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|blvd|boulevard|drive|dr|lane|ln|way|court|ct)\b/i;

function memory(): TreatsStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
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

function render(house?: TreatsHouseScope, month?: number): string {
  if (house === undefined) return renderToStaticMarkup(createElement(UtahSweetTreatsGuide));
  return renderToStaticMarkup(createElement(UtahSweetTreatsGuide, month === undefined ? { house } : { house, month }));
}

function stripToken(text: string, token: string): string {
  if (!token) return text;
  return text.split(token).join(' ');
}

function stripClocks(text: string): string {
  let next = text;
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    next = stripToken(next, houseStay(id).checkIn);
    next = stripToken(next, houseStay(id).checkOut);
    next = stripToken(next, quietHoursSentence(id));
  }
  return next;
}

function assertHas(text: string, phrases: readonly string[], label: string) {
  const haystack = text.toLowerCase();
  for (const phrase of phrases) {
    assert.equal(haystack.includes(phrase.toLowerCase()), true, `${label} missing "${phrase}"`);
  }
}

function assertMissing(text: string, phrases: readonly string[], label: string) {
  const haystack = text.toLowerCase();
  for (const phrase of phrases) {
    assert.equal(haystack.includes(phrase.toLowerCase()), false, `${label} leaked "${phrase}"`);
  }
}

test('monthToTreatsSeason maps winter, spring, summer, autumn, and falls back', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(monthToTreatsSeason(month), 'winter', String(month));
  for (const month of [4, 5, 6]) assert.equal(monthToTreatsSeason(month), 'spring', String(month));
  for (const month of [7, 8]) assert.equal(monthToTreatsSeason(month), 'summer', String(month));
  for (const month of [9, 10, 11]) assert.equal(monthToTreatsSeason(month), 'autumn', String(month));

  assert.equal(monthToTreatsSeason(undefined), monthToTreatsSeason(new Date().getMonth() + 1));
  assert.equal(monthToTreatsSeason(), monthToTreatsSeason(new Date().getMonth() + 1));
  assert.equal(monthToTreatsSeason(null), TREATS_SEASON_FALLBACK);
  assert.equal(monthToTreatsSeason(0), TREATS_SEASON_FALLBACK);
  assert.equal(monthToTreatsSeason(13), TREATS_SEASON_FALLBACK);
  assert.equal(monthToTreatsSeason(6.5), TREATS_SEASON_FALLBACK);
  assert.equal(monthToTreatsSeason(Number.NaN), TREATS_SEASON_FALLBACK);
  assert.equal(TREATS_SEASON_FALLBACK, 'winter');

  assert.equal(createTreatsDraft({ month: 1 }).season, 'winter');
  assert.equal(createTreatsDraft({ month: 6 }).season, 'spring');
  assert.equal(createTreatsDraft({ month: 8 }).season, 'summer');
  assert.equal(createTreatsDraft({ month: 10 }).season, 'autumn');
  assert.equal(createTreatsDraft({ month: 1, season: 'summer' }).season, 'summer');
  assert.equal(createTreatsDraft({ season: 'monsoon', month: 8 }).season, TREATS_SEASON_FALLBACK);
  assert.equal(createTreatsDraft({ house: 'river' }).season, monthToTreatsSeason());

  const winter = decode(render('river', 1));
  const spring = decode(render('ranch', 5));
  const summer = decode(render('lindon', 8));
  const autumn = decode(render('together', 10));
  assert.match(render('river', 1), /data-season="winter"/);
  assert.match(render('ranch', 6), /data-season="spring"/);
  assert.match(render('lindon', 8), /data-season="summer"/);
  assert.match(render('together', 11), /data-season="autumn"/);
  assert.match(winter, /pastry boxes lead the trail/);
  assert.match(winter, /indoor counter/);
  assert.doesNotMatch(winter, /evening mug/);
  assert.match(spring, /Fruit pastries/);
  assert.doesNotMatch(spring, /indoor counter/);
  assert.doesNotMatch(spring, /evening mug/);
  assert.match(summer, /Ice cream leads the daytime treats/);
  assert.match(summer, /evening mug/);
  assert.doesNotMatch(summer, /indoor counter/);
  assert.match(autumn, /Pie and pastry lead/);
  assert.doesNotMatch(autumn, /indoor counter/);
  assert.doesNotMatch(autumn, /evening mug/);
  assert.doesNotMatch(summer, /pastry boxes lead the trail/);
  assert.match(render('together'), new RegExp(`data-season="${monthToTreatsSeason()}"`));
});

test('guest counts clamp to published SLEEPS and together is River plus Ranch only', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(treatsSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(treatsSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(treatsSleepCap('river'), SLEEPS.river);
  assert.equal(treatsSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(treatsSleepCap('lindon'), SLEEPS.lindon);
  assert.deepEqual(treatsStayHouses('together'), ['river', 'ranch']);
  assert.equal(treatsStayHouses('together').includes('lindon'), false);
  assert.deepEqual(treatsStayHouses('river'), ['river']);
  assert.deepEqual(treatsStayHouses('ranch'), ['ranch']);
  assert.deepEqual(treatsStayHouses('lindon'), ['lindon']);

  assert.equal(buildTreatsPlan('together', 999, 'summer').guests, SLEEPS_TOGETHER);
  assert.equal(buildTreatsPlan('together', 999, 'summer').sleepCap, SLEEPS_TOGETHER);
  assert.equal(buildTreatsPlan('river', 80, 'spring').guests, SLEEPS.river);
  assert.equal(buildTreatsPlan('ranch', SLEEPS.ranch + SLEEPS.lindon, 'autumn').guests, SLEEPS.ranch);
  assert.equal(buildTreatsPlan('lindon', 500, 'winter').guests, SLEEPS.lindon);
  assert.equal(clampTreatsGuests('lindon', 0), 1);
  assert.equal(clampTreatsGuests('river', -3), 1);
  assert.equal(clampTreatsGuests('ranch', 'nope'), Math.min(TREATS_DEFAULT_GUESTS, SLEEPS.ranch));
  assert.equal(clampTreatsGuests('together', SLEEPS_TOGETHER + 1), SLEEPS_TOGETHER);
  assert.equal(clampTreatsGuests('lindon', 1), 1);
  assert.equal(createTreatsDraft({ house: 'nope' }).house, 'together');

  const togetherSheet = formatTreatsSheet({ house: 'together', guests: 999, month: 7 });
  assert.match(togetherSheet, new RegExp(`Guests: ${SLEEPS_TOGETHER}`));
  assert.match(togetherSheet, new RegExp(`Published beds: ${SLEEPS_TOGETHER}`));
  assert.doesNotMatch(togetherSheet, new RegExp(`Published beds: ${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}`));
  assert.match(render('lindon', 1), new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
  assert.match(render('together', 1), new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.match(render('river', 1), /data-guests="4"/);

  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /from '\.\/house-rules'/);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /\bSLEEPS\b/);
  assert.match(lib, /houseStay/);
  assert.match(lib, /STAY_CHECKOUT/);
  assert.match(lib, /quietHoursSentence/);
  assert.match(lib, /type HouseId = Parameters<typeof houseStay>\[0\]/);
  assert.match(lib, /export type TreatsHouseScope = HouseId \| 'together'/);
  assert.doesNotMatch(lib, /\bsleeps\s+\d+/i);
  assert.doesNotMatch(ui, /\bsleeps\s+\d+/i);
});

test('house staging stays factual and does not leak wrong-house amenities', () => {
  const riverPlan = buildTreatsPlan('river', 4, 'winter');
  const ranchPlan = buildTreatsPlan('ranch', 4, 'summer');
  const lindonPlan = buildTreatsPlan('lindon', 4, 'autumn');
  const togetherPlan = buildTreatsPlan('together', 4, 'winter');
  const riverText = [riverPlan.staging.title, riverPlan.staging.intro, ...riverPlan.staging.cues].join('\n');
  const ranchText = [ranchPlan.staging.title, ranchPlan.staging.intro, ...ranchPlan.staging.cues].join('\n');
  const lindonText = [lindonPlan.staging.title, lindonPlan.staging.intro, ...lindonPlan.staging.cues].join('\n');
  const togetherText = [togetherPlan.staging.title, togetherPlan.staging.intro, ...togetherPlan.staging.cues].join('\n');
  const riverHtml = decode(render('river', 1));
  const ranchHtml = decode(render('ranch', 8));
  const lindonHtml = decode(render('lindon', 10));
  const togetherHtml = decode(render('together', 1));

  assertHas(riverText, ['Main Lodge', 'large kitchen', 'dining table', 'Rec Wing', 'hot tub', 'barrel sauna', 'quiet hours'], 'river staging');
  assertMissing(
    riverText,
    ['fenced yard', 'pool table', 'arcade', 'game room', 'casita', 'brick fireplace', 'stone fireplace', 'coffee station', 'covered porch', 'swimwear', 'Lindon House', 'Ranch House'],
    'river staging',
  );
  assertHas(riverHtml, ['Main Lodge', 'large kitchen', 'dining table', 'Rec Wing', 'hot tub', 'barrel sauna', 'quiet hours'], 'river page');
  assertMissing(
    riverHtml,
    ['fenced yard', 'pool table', 'arcade', 'game room', 'casita', 'brick fireplace', 'stone fireplace', 'coffee station', 'covered porch', 'swimwear', 'Lindon House', 'Ranch House'],
    'river page',
  );

  assertHas(ranchText, ['main kitchen', 'brick fireplace', 'cocoa-and-pie', 'fenced yard', 'ice-cream social', 'detached casita', 'quiet evening'], 'ranch staging');
  assertMissing(
    ranchText,
    ['barrel sauna', 'sauna', 'riverbank', 'riverfront', 'river front', 'hot tub', 'Main Lodge', 'Rec Wing', 'pool table', 'arcade', 'coffee station', 'stone fireplace', 'covered porch', 'swimwear', 'Lindon House', 'River House'],
    'ranch staging',
  );
  assertHas(ranchHtml, ['main kitchen', 'brick fireplace', 'cocoa-and-pie', 'fenced yard', 'ice-cream social', 'detached casita'], 'ranch page');
  assertMissing(
    ranchHtml,
    ['barrel sauna', 'sauna', 'riverbank', 'riverfront', 'hot tub', 'Main Lodge', 'Rec Wing', 'pool table', 'arcade', 'coffee station', 'stone fireplace', 'covered porch', 'swimwear', 'Lindon House', 'River House'],
    'ranch page',
  );

  assertHas(lindonText, ['coffee station', 'stone fireplace', 'covered porch', 'fenced yard', 'Ice-cream cones'], 'lindon staging');
  assertMissing(
    lindonText,
    ['hot tub', 'barrel sauna', 'sauna', 'game room', 'pool table', 'arcade', 'swimwear', 'swimsuit', 'Main Lodge', 'Rec Wing', 'casita', 'brick fireplace', 'riverbank', 'riverfront', 'River House', 'Ranch House'],
    'lindon staging',
  );
  assertHas(lindonHtml, ['coffee station', 'stone fireplace', 'covered porch', 'fenced yard', 'Ice-cream cones'], 'lindon page');
  assertMissing(
    lindonHtml,
    ['hot tub', 'sauna', 'game room', 'pool table', 'arcade', 'swimwear', 'swimsuit', 'Main Lodge', 'Rec Wing', 'casita', 'brick fireplace', 'riverbank', 'riverfront', 'River House', 'Ranch House'],
    'lindon page',
  );

  assertHas(
    togetherText,
    ['River House', 'Ranch House', 'Main Lodge', 'Rec Wing', 'hot tub', 'barrel sauna', 'brick fireplace', 'fenced yard', 'detached casita', 'Lindon House is not part of this stay'],
    'together staging',
  );
  assertMissing(togetherText, ['coffee station', 'stone fireplace', 'covered porch', 'swimwear', 'game room', 'pool table', 'arcade'], 'together staging');
  assertHas(togetherHtml, ['River House', 'Ranch House', 'Main Lodge', 'brick fireplace', 'Lindon House is not part of this stay'], 'together page');
  assertMissing(togetherHtml, ['coffee station', 'stone fireplace', 'covered porch', 'swimwear', 'game room', 'pool table', 'arcade'], 'together page');
  assert.equal(togetherHtml.toLowerCase().includes('lindon house'), true);
  assert.equal(treatsStayHouses('together').join(','), 'river,ranch');
});

test('Sunday-hours and allergy notices are always present', () => {
  assert.match(TREATS_SUNDAY_NOTICE, /Utah Sunday-hours notice/);
  assert.match(TREATS_SUNDAY_NOTICE, /Utah Valley/);
  assert.match(TREATS_SUNDAY_NOTICE, /Heber Valley/);
  assert.match(TREATS_SUNDAY_NOTICE, /close on Sunday/);
  assert.match(TREATS_SUNDAY_NOTICE, /Verify live hours/);
  assert.match(TREATS_ALLERGY_NOTICE, /Allergy and cross-contact notice/);
  assert.match(TREATS_ALLERGY_NOTICE, /confirm ingredients directly at the counter/);
  assert.match(TREATS_ALLERGY_NOTICE, /Nut and dairy cross-contact/);

  for (const house of TREATS_HOUSES) {
    const sheet = formatTreatsSheet({ house, month: 5 });
    const html = decode(render(house, 5));
    assert.match(sheet, /Utah Sunday-hours notice/);
    assert.match(sheet, /Allergy and cross-contact notice/);
    assert.match(sheet, /confirm ingredients directly at the counter/);
    assert.match(sheet, /close on Sunday/);
    assert.match(html, /data-bot="sweet-treats-sunday-notice"/);
    assert.match(html, /data-bot="sweet-treats-allergy-notice"/);
    assert.match(html, /Utah Sunday-hours notice/);
    assert.match(html, /Allergy and cross-contact notice/);
    assert.match(html, /confirm ingredients directly at the counter/);
    assert.match(html, /Nut and dairy cross-contact/);
  }
});

test('map links are Google searches without addresses, phones, or prices', () => {
  assert.ok(TREAT_STOPS.length >= 8);
  const ids = TREAT_STOPS.map((stop) => stop.id);
  assert.equal(new Set(ids).size, ids.length);
  const queries = TREAT_STOPS.map((stop) => stop.query);
  assert.equal(new Set(queries).size, queries.length);
  for (const id of TREAT_CORRIDOR_IDS) {
    assert.equal(TREAT_STOPS.some((stop) => stop.corridorId === id), true, id);
  }
  for (const category of TREAT_CATEGORIES) {
    assert.equal(TREAT_STOPS.some((stop) => stop.category === category), true, category);
  }
  assert.match(treatsCatalogText(), /Swiss bakery and creamery heritage/);

  for (const stop of TREAT_STOPS) {
    assert.equal(stop.mapUrl, treatsMapSearchUrl(stop.query));
    const url = new URL(stop.mapUrl);
    assert.equal(url.origin, 'https://www.google.com');
    assert.equal(url.pathname, '/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), stop.query);
    assert.doesNotMatch(stop.query, NUMBERED_STREET);
    assert.doesNotMatch(stop.query, PHONE);
    assert.equal(stop.query.includes('@'), false);
    assert.equal(stop.query.includes(String.fromCharCode(36)), false);
    assert.doesNotMatch(stop.query, CLOCK);
    assert.doesNotMatch(stop.query, BOOKING);
    assert.doesNotMatch(`${stop.name} ${stop.blurb} ${stop.offSeasonNote}`, BOOKING);
  }

  const html = decode(render('together', 6));
  for (const stop of TREAT_STOPS) {
    assert.equal(html.includes(`data-bot="sweet-treats-map-${stop.id}"`), true, stop.id);
    assert.equal(html.includes(stop.mapUrl), true, stop.mapUrl);
  }
  assert.match(html, /Swiss bakery and creamery heritage/);
});

test('published copy has no invented prices, phones, shop hours, ratings, or booking pushes', () => {
  const dollar = String.fromCharCode(36);
  const catalog = treatsCatalogText();
  const pages = TREATS_HOUSES.map((house) => decode(render(house, house === 'river' ? 1 : 8)));
  const bundle = [catalog, ...pages].join('\n');
  const stripped = stripClocks(bundle);

  assert.equal(bundle.includes(dollar), false);
  assert.equal(bundle.includes('@'), false);
  assert.doesNotMatch(bundle, /\b801[\s.-]/);
  assert.doesNotMatch(bundle, PHONE);
  assert.doesNotMatch(bundle, BOOKING);
  assert.doesNotMatch(bundle, RATING);
  assert.doesNotMatch(bundle, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(stripped, CLOCK);
  assert.doesNotMatch(stripped, SHOP_HOURS);
  assert.doesNotMatch(stripped, NUMBERED_STREET);
  assert.doesNotMatch(lib, /\d{1,2}:\d{2}/);
  assert.doesNotMatch(ui, /\d{1,2}:\d{2}/);
  assert.doesNotMatch(lib, /\b\d{1,2}\s*(?:am|pm)\b/i);
  assert.doesNotMatch(ui, /\b\d{1,2}\s*(?:am|pm)\b/i);
  assert.doesNotMatch(lib, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(ui, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(lib, /\b801[\s.-]/);
  assert.doesNotMatch(ui, /\b801[\s.-]/);
  assert.match(catalog, /These are serving counts only/);
  assert.match(catalog, /Utah Sunday-hours notice/);
  assert.match(catalog, /confirm ingredients directly at the counter/);
});

test('note scrubber removes secrets, 801 phones, emails, prices, booking pushes, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(scrubTreatsNote('Set the pie on the dining table. The pool table can wait.', 'river'), 'Set the pie on the dining table.');
  assert.equal(scrubTreatsNote('Dining table first. Then the fenced yard.', 'river'), 'Dining table first.');
  assert.equal(scrubTreatsNote('Pastry first. Then the arcade.', 'river'), 'Pastry first.');
  assert.equal(scrubTreatsNote('Cocoa at the brick fireplace. A barrel sauna after.', 'ranch'), 'Cocoa at the brick fireplace.');
  assert.equal(scrubTreatsNote('Pie on the lawn. Walk the riverbank after.', 'ranch'), 'Pie on the lawn.');
  assert.equal(scrubTreatsNote('Cones on the covered porch. Pack swimwear for the hot tub.', 'lindon'), 'Cones on the covered porch.');
  assert.equal(
    scrubTreatsNote('Barrel sauna after cocoa at the River House. Use the coffee station too.', 'together'),
    'Barrel sauna after cocoa at the River House.',
  );
  assert.equal(scrubTreatsNote('Ranch fireplace pie. Stage at the Lindon House.', 'together'), 'Ranch fireplace pie.');
  assert.equal(scrubTreatsNote('Ice cream on the fenced yard.', 'together'), 'Ice cream on the fenced yard.');
  assert.equal(scrubTreatsNote('Pie tonight. Coffee station later.', undefined), 'Pie tonight.');
  assert.equal(scrubTreatsNote(null, 'river'), '');
  assert.equal(scrubTreatsNote(undefined, 'ranch'), '');
  assert.equal(scrubTreatsNote('Cocoa\u0000 tonight.', 'river'), 'Cocoa tonight.');
  assert.equal(scrubTreatsNote('a'.repeat(2000), 'lindon').length, TREATS_NOTE_LIMIT);

  const dirty = [
    'Save a cocoa mug for the kids.',
    'Door code is 4491.',
    'Wi-Fi password is alpine-guest.',
    'Call 801-555-0199 before you drive.',
    'Write treats@example.com on the box.',
    `The dozen is ${dollar}18.`,
    'That is 18 dollars.',
    'Book now if you want a table.',
    'Instantly book the tasting.',
    'Pay now to hold it.',
    'We will charge the group later.',
    "We'll charge the card.",
    'The shop opens at 9:00 AM.',
    'Meet on March 3.',
  ].join(' ');
  assert.equal(scrubTreatsNote(dirty, 'river'), 'Save a cocoa mug for the kids.');

  const sheet = formatTreatsSheet({ house: 'lindon', month: 8, note: 'Porch cones. Hot tub later.' });
  assert.match(sheet, /Porch cones/);
  assert.doesNotMatch(sheet, /Hot tub/i);
  assert.match(sheet, /Utah Sunday-hours notice/);
  assert.equal(sheet.includes(dollar), false);
  assert.equal(sheet.includes('801'), false);
});

test('plans persist per house and recover from corrupt JSON', () => {
  assert.equal(TREATS_STORAGE_PREFIX, 'uml-utah-sweet-treats-v1');
  for (const house of TREATS_HOUSES) {
    assert.equal(treatsStorageKey(house), `uml-utah-sweet-treats-v1:${house}`);
  }

  const store = memory();
  saveTreatsDraft(store, createTreatsDraft({ house: 'river', month: 1, note: 'River cocoa night.' }));
  saveTreatsDraft(store, createTreatsDraft({ house: 'ranch', month: 7, note: 'Ranch pie night.' }));
  assert.equal(store.getItem('uml-utah-sweet-treats-v1:lindon'), null);
  assert.match(store.getItem('uml-utah-sweet-treats-v1:river') ?? '', /River cocoa night/);
  assert.doesNotMatch(store.getItem('uml-utah-sweet-treats-v1:ranch') ?? '', /River cocoa/);
  assert.match(store.getItem('uml-utah-sweet-treats-v1:ranch') ?? '', /Ranch pie night/);
  assert.equal(resetTreatsDraft(store, 'river', 1).house, 'river');
  assert.equal(store.getItem('uml-utah-sweet-treats-v1:river'), null);
  assert.match(store.getItem('uml-utah-sweet-treats-v1:ranch') ?? '', /Ranch pie night/);

  const lindonKey = treatsStorageKey('lindon');
  store.setItem(lindonKey, '{');
  const broken = loadTreatsDraft(store, 'lindon', 3);
  assert.equal(broken.saved, false);
  assert.equal(broken.draft.house, 'lindon');
  assert.equal(broken.draft.season, 'winter');

  store.setItem(lindonKey, '[]');
  assert.equal(loadTreatsDraft(store, 'lindon', 8).saved, false);
  store.setItem(lindonKey, '   ');
  assert.equal(loadTreatsDraft(store, 'lindon', 8).saved, false);
  store.setItem(lindonKey, JSON.stringify({ v: 2, house: 'lindon', season: 'summer' }));
  assert.equal(loadTreatsDraft(store, 'lindon', 8).saved, false);
  store.setItem(lindonKey, JSON.stringify({ v: 1, house: 'river', season: 'summer' }));
  assert.equal(loadTreatsDraft(store, 'lindon', 1).saved, false);
  assert.equal(loadTreatsDraft(store, 'lindon', 1).draft.season, 'winter');
  store.setItem(lindonKey, 'x'.repeat(TREATS_STORAGE_LIMIT + 1));
  assert.equal(loadTreatsDraft(store, 'lindon', 8).saved, false);

  store.setItem(
    lindonKey,
    JSON.stringify({
      v: 1,
      house: 'lindon',
      season: 'nope',
      guests: 99,
      stopIds: ['nope', 'valley-bakery', 'valley-bakery'],
      note: 'Porch cones.',
    }),
  );
  const recovered = loadTreatsDraft(store, 'lindon', 8);
  assert.equal(recovered.saved, true);
  assert.equal(recovered.draft.season, TREATS_SEASON_FALLBACK);
  assert.equal(recovered.draft.guests, SLEEPS.lindon);
  assert.deepEqual(recovered.draft.stopIds, ['valley-bakery']);
  assert.equal(recovered.draft.note, 'Porch cones.');

  store.setItem(lindonKey, JSON.stringify({ v: 1, house: 'lindon', note: 'Porch cones.' }));
  const monthLed = loadTreatsDraft(store, 'lindon', 8);
  assert.equal(monthLed.saved, true);
  assert.equal(monthLed.draft.season, 'summer');
  assert.equal(monthLed.draft.guests, TREATS_DEFAULT_GUESTS);

  const angry: TreatsStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('no');
    },
  };
  assert.equal(loadTreatsDraft(angry, 'ranch', 8).saved, false);
  assert.doesNotThrow(() => saveTreatsDraft(angry, createTreatsDraft({ house: 'ranch', month: 8 })));
  assert.equal(resetTreatsDraft(angry, 'ranch', 8).season, 'summer');
  assert.equal(loadTreatsDraft(null, 'river', 1).saved, false);
  assert.doesNotThrow(() => saveTreatsDraft(undefined, createTreatsDraft({ house: 'river' })));

  const clean = memory();
  saveTreatsDraft(clean, createTreatsDraft({ house: 'river', note: 'Call 801-555-0199. Cocoa instead.' }));
  const raw = clean.getItem('uml-utah-sweet-treats-v1:river') ?? '';
  assert.equal(raw.includes('801'), false);
  assert.equal(raw.includes(String.fromCharCode(36)), false);
  assert.match(raw, /Cocoa instead/);
  assert.equal(createTreatsDraft({ house: 'river', stopIds: ['valley-bakery', 'valley-bakery', 'nope'] }).stopIds.length, 1);
});

test('serving counts follow dozen and box ratios and dietary reminders stay price-free', () => {
  const winter = buildTreatsPlan('river', SLEEPS.river, 'winter');
  assert.equal(winter.dozens, Math.ceil(SLEEPS.river / TREAT_RATIOS.winter.guestsPerDozen));
  assert.equal(winter.boxes, Math.ceil(SLEEPS.river / TREAT_RATIOS.winter.guestsPerBox));
  assert.equal(winter.mugs, SLEEPS.river);
  assert.match(winter.servingLine, /serving counts only/i);
  assert.equal(winter.servingLine.includes(String.fromCharCode(36)), false);
  assert.doesNotMatch(winter.servingLine, /801-|dollars|usd/i);

  const summer = buildTreatsPlan('lindon', 1, 'summer');
  assert.equal(summer.dozens, 1);
  assert.equal(summer.boxes, 1);
  assert.equal(summer.mugs, 1);
  assert.match(summer.servingLine, /1 dozen pastries or cookies/);
  assert.match(summer.servingLine, /1 share box/);
  assert.match(summer.servingLine, /1 cocoa mug/);

  const flagged = createTreatsDraft({
    house: 'ranch',
    month: 10,
    dietary: ['nut-aware', 'gluten-conscious', 'nope', 'dairy-free'],
  });
  assert.deepEqual(flagged.dietary, ['gluten-conscious', 'dairy-free', 'nut-aware']);
  const flaggedSheet = formatTreatsSheet(flagged);
  assert.match(flaggedSheet, /Gluten-conscious/);
  assert.match(flaggedSheet, /Dairy-free/);
  assert.match(flaggedSheet, /Nut-aware/);
  assert.match(flaggedSheet, /confirm ingredients directly at the counter/);
  assert.doesNotMatch(flaggedSheet, /No extra dietary flags selected/);
  assert.match(formatTreatsSheet({ house: 'ranch', month: 10 }), /No extra dietary flags selected/);

  const allCategories = createTreatsDraft({ house: 'river', month: 1 });
  assert.deepEqual(allCategories.categories, [...TREAT_CATEGORIES]);
  assert.deepEqual(createTreatsDraft({ house: 'river', categories: [] }).categories, []);
  assert.deepEqual(createTreatsDraft({ house: 'river', categories: ['cocoa_apres', 'nope'] }).categories, ['cocoa_apres']);
  const toggled = toggleTreatCategory(allCategories, 'cocoa_apres');
  assert.equal(toggled.categories.includes('cocoa_apres'), false);
  assert.equal(toggled.categories.length, TREAT_CATEGORIES.length - 1);

  const dozens = Math.max(1, Math.ceil(4 / TREAT_RATIOS.winter.guestsPerDozen));
  const boxes = Math.max(1, Math.ceil(4 / TREAT_RATIOS.winter.guestsPerBox));
  const html = render('river', 1);
  assert.match(html, new RegExp(`data-bot="sweet-treats-dozens"[^>]*data-count="${dozens}"`));
  assert.match(html, new RegExp(`data-bot="sweet-treats-boxes"[^>]*data-count="${boxes}"`));
  assert.match(html, /data-bot="sweet-treats-mugs"[^>]*data-count="4"/);
  assert.equal(TREAT_DIETARY.length, 3);
});

test('stay clocks come from published check-in, checkout, and quiet hours', () => {
  const fireplace = STAY_CHECKOUT.find((line) => /fireplace/i.test(line));
  assert.ok(fireplace);
  assert.equal(treatsDepartureLine(), fireplace);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const clocks = treatsStayClocks(house);
    assert.equal(clocks.checkIn, houseStay(house).checkIn);
    assert.equal(clocks.checkOut, houseStay(house).checkOut);
    assert.equal(clocks.quietHours, quietHoursSentence(house));
    const html = decode(render(house, 4));
    assert.equal(html.includes(clocks.checkIn), true, house);
    assert.equal(html.includes(clocks.checkOut), true, house);
    assert.equal(html.includes(clocks.quietHours), true, house);
    assert.equal(html.includes(fireplace), true, house);
    assert.doesNotMatch(stripClocks(html), CLOCK);
  }

  const together = treatsStayClocks('together');
  assert.equal(together.checkIn, houseStay('river').checkIn);
  assert.equal(together.checkIn, houseStay('ranch').checkIn);
  assert.equal(together.checkOut, houseStay('river').checkOut);
  assert.equal(together.quietHours, quietHoursSentence('river'));
  assert.equal(together.quietHours, quietHoursSentence('ranch'));
  const togetherHtml = decode(render('together', 4));
  assert.equal(togetherHtml.includes(together.checkIn), true);
  assert.equal(togetherHtml.includes(together.quietHours), true);
  assert.match(formatTreatsSheet({ house: 'lindon', month: 4 }), new RegExp(`Check-in: ${houseStay('lindon').checkIn}`));
  assert.match(formatTreatsSheet({ house: 'lindon', month: 4 }), new RegExp(`Check-out: ${houseStay('lindon').checkOut}`));
});

test('SSR renders all four house scopes', () => {
  assert.match(ui, /data-bot="utah-sweet-treats-guide"/);
  assert.match(ui, /house = 'together'/);
  assert.match(ui, /UtahSweetTreatsGuideProps/);
  assert.match(lib, /uml-utah-sweet-treats-v1/);

  const bare = render();
  assert.match(bare, /data-bot="utah-sweet-treats-guide"/);
  assert.match(bare, /data-house="together"/);
  assert.match(bare, new RegExp(`data-season="${monthToTreatsSeason()}"`));
  assert.match(bare, /Sweet Treats Trail Sheet/);
  assert.equal(TREATS_SHEET_TITLE, 'Sweet Treats Trail Sheet');

  for (const house of TREATS_HOUSES) {
    const html = render(house, 10);
    assert.match(html, /data-bot="utah-sweet-treats-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="autumn"/);
    assert.match(html, new RegExp(`data-sleep-cap="${house === 'together' ? SLEEPS_TOGETHER : SLEEPS[house]}"`));
    assert.match(html, /Sweet Treats Trail Sheet/);
    assert.match(html, /data-bot="sweet-treats-sunday-notice"/);
    assert.match(html, /data-bot="sweet-treats-allergy-notice"/);
    assert.match(html, /data-bot="sweet-treats-sheet"/);
    assert.match(html, /data-bot="sweet-treats-staging"/);
    assert.match(html, /google\.com\/maps\/search\//);
    assert.match(html, /data-bot="sweet-treats-copy"/);
    assert.match(html, /data-bot="sweet-treats-reset"/);
    assert.doesNotMatch(html, BOOKING);
  }
});
