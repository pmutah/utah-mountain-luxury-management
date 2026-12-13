import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahOhvBackcountryGuide } from '../components/UtahOhvBackcountryGuide.tsx';
import {
  DEFAULT_OHV_RIDERS,
  MODE_COPY,
  OHV_AVALANCHE_URL,
  OHV_CHECK_IDS,
  OHV_CHECK_LABEL,
  OHV_CORRIDORS,
  OHV_COPY_LABEL,
  OHV_EDUCATION_NOTICE,
  OHV_EDUCATION_TITLE,
  OHV_EDUCATION_URL,
  OHV_GUIDE_DECK,
  OHV_GUIDE_HEADING,
  OHV_HOUSE_LABEL,
  OHV_HOUSE_TITLE,
  OHV_MODES,
  OHV_NOTICES,
  OHV_RESET_LABEL,
  OHV_STORAGE_LIMIT,
  OHV_STORAGE_PREFIX,
  OHV_TREAD_NOTICE,
  OHV_TREAD_TITLE,
  OHV_WINDOWS,
  WINDOW_COPY,
  buildOhvPlan,
  clampOhvRiders,
  defaultOhvState,
  formatOhvSheet,
  houseOhvRules,
  houseOhvStaging,
  loadOhvPlan,
  maxOhvRiders,
  monthToOhvWindow,
  ohvEmptyCorridorNote,
  ohvGearLines,
  ohvHighPassHonesty,
  ohvHouses,
  ohvMapsSearchUrl,
  ohvStayFacts,
  ohvStorageKey,
  orderedOhvCorridors,
  publishedStayRhythm,
  resetOhvPlan,
  saveOhvPlan,
  scrubOhvNote,
  type OhvHouseScope,
  type OhvStorage,
} from './utah-ohv-backcountry.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-ohv-backcountry.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(
  fileURLToPath(new URL('../components/UtahOhvBackcountryGuide.tsx', import.meta.url)),
  'utf8',
);

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.\s]\d{3}\b|\+\d{10,15}\b/;
const PRICE = /\$|\b(?:dollars|usd)\b/i;
const RATING = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const VENUE_HOURS =
  /\bopen\s+(?:daily|from|until|at)\b|\bcloses?\s+at\b|\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i;
const ADDRESS =
  /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;
const SECRET = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

function memoryStore(): OhvStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function guestCorpus(house: OhvHouseScope): string {
  return [
    OHV_HOUSE_LABEL[house],
    OHV_HOUSE_TITLE[house],
    houseOhvStaging(house),
    OHV_EDUCATION_TITLE,
    OHV_EDUCATION_NOTICE,
    OHV_TREAD_TITLE,
    OHV_TREAD_NOTICE,
    OHV_GUIDE_DECK,
    OHV_GUIDE_HEADING,
    OHV_COPY_LABEL,
    OHV_RESET_LABEL,
    ...OHV_WINDOWS.flatMap((id) => [WINDOW_COPY[id].label, WINDOW_COPY[id].detail]),
    ...OHV_MODES.flatMap((id) => [MODE_COPY[id].label, MODE_COPY[id].detail]),
    ...OHV_CHECK_IDS.map((id) => OHV_CHECK_LABEL[id]),
    ...OHV_CORRIDORS.flatMap((corridor) => [
      corridor.name,
      corridor.area,
      corridor.summary,
      corridor.mapsQuery,
      corridor.mapsUrl,
    ]),
    ...ohvGearLines(house, DEFAULT_OHV_RIDERS).map((line) => line.label),
    ...ohvGearLines(house, DEFAULT_OHV_RIDERS, 'winter_snowmobile').map((line) => line.label),
    ohvEmptyCorridorNote('guided_utv_rental', 'winter_snowmobile_only'),
    ohvEmptyCorridorNote('guided_utv_rental', 'spring_fall_desert'),
    ohvEmptyCorridorNote('winter_snowmobile', 'summer_high_country'),
  ].join('\n');
}

function guardProblems(text: string, hours = false): string[] {
  const problems: string[] = [];
  if (PRICE.test(text)) problems.push('price');
  if (PHONE.test(text)) problems.push('phone');
  if (RATING.test(text)) problems.push('rating');
  if (BOOKING.test(text)) problems.push('booking');
  if (SECRET.test(text)) problems.push('secret');
  if (ADDRESS.test(text)) problems.push('address');
  if (hours && VENUE_HOURS.test(text)) problems.push('hours');
  return problems;
}

function renderHouse(house: OhvHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahOhvBackcountryGuide, { house, month }));
}

test('monthToOhvWindow maps summer high country, spring and autumn desert, and winter snowmobile closure', () => {
  for (const month of [6, 7, 8, 9]) assert.equal(monthToOhvWindow(month), 'summer_high_country', `month ${month}`);
  for (const month of [4, 5, 10, 11]) assert.equal(monthToOhvWindow(month), 'spring_fall_desert', `month ${month}`);
  for (const month of [12, 1, 2, 3]) assert.equal(monthToOhvWindow(month), 'winter_snowmobile_only', `month ${month}`);
  assert.equal(monthToOhvWindow(), 'summer_high_country');
  assert.equal(monthToOhvWindow(undefined), 'summer_high_country');
  assert.equal(monthToOhvWindow(0), 'summer_high_country');
  assert.equal(monthToOhvWindow(13), 'summer_high_country');
  assert.equal(monthToOhvWindow(6.5), 'summer_high_country');
  assert.equal(monthToOhvWindow(Number.NaN), 'summer_high_country');
  assert.equal(monthToOhvWindow(Number.POSITIVE_INFINITY), 'summer_high_country');

  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /snow-closed/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /American Fork Canyon/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /Tibble Fork/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /Mineral Basin/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /Forest Lake/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /Mirror Lake/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /Daniels Summit/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /Strawberry/);
  assert.match(WINDOW_COPY.winter_snowmobile_only.detail, /snowmobile/i);
  assert.doesNotMatch(WINDOW_COPY.summer_high_country.detail, /snow-closed/);

  assert.match(WINDOW_COPY.spring_fall_desert.detail, /snow-closed/);
  assert.match(WINDOW_COPY.spring_fall_desert.detail, /late spring/);
  assert.match(WINDOW_COPY.spring_fall_desert.detail, /Five Mile Pass/);
  assert.match(WINDOW_COPY.spring_fall_desert.detail, /American Fork Canyon/);
  assert.match(ohvHighPassHonesty('summer_high_country', 1), /snow-closed/);
  assert.match(ohvHighPassHonesty('summer_high_country', 5), /Five Mile Pass/);
  assert.equal(ohvHighPassHonesty('summer_high_country', 7), '');
  assert.match(ohvHighPassHonesty('winter_snowmobile_only', 7), /snow-closed/);
  assert.equal(ohvHighPassHonesty('summer_high_country'), '');
});

test('rider count clamps to published sleeps and together leaves Lindon out', () => {
  assert.match(LIB_SOURCE, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(LIB_SOURCE, /quietHoursSentence/);
  assert.equal(maxOhvRiders('river'), SLEEPS.river);
  assert.equal(maxOhvRiders('ranch'), SLEEPS.ranch);
  assert.equal(maxOhvRiders('lindon'), SLEEPS.lindon);
  assert.equal(maxOhvRiders('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(ohvHouses('together'), ['river', 'ranch']);
  assert.deepEqual(ohvHouses('lindon'), ['lindon']);
  assert.equal(ohvHouses('together').includes('lindon'), false);

  for (const house of HOUSES) {
    const cap = maxOhvRiders(house);
    assert.equal(buildOhvPlan(house, 0, 'summer_high_country', 'guided_utv_rental').riders, 1);
    assert.equal(buildOhvPlan(house, -4, 'summer_high_country', 'guided_utv_rental').riders, 1);
    assert.equal(buildOhvPlan(house, Number.NaN, 'summer_high_country', 'bring_own_ohv').riders, 1);
    assert.equal(buildOhvPlan(house, Number.POSITIVE_INFINITY, 'summer_high_country', 'bring_own_ohv').riders, 1);
    const topped = buildOhvPlan(house, cap + SLEEPS.lindon, 'summer_high_country', 'guided_utv_rental');
    assert.equal(topped.riders, cap);
    assert.equal(topped.maxRiders, cap);
    assert.equal(topped.gear.find((line) => line.id === 'helmets')?.count, cap);
    assert.equal(topped.towVehicles, Math.max(1, Math.ceil(cap / 4)));
  }

  assert.equal(clampOhvRiders('river', 4.9), 4);
  assert.equal(clampOhvRiders('river', '80'), SLEEPS.river);
  assert.equal(clampOhvRiders('river', 'nope'), 1);
  assert.equal(buildOhvPlan('river', 1, 'summer_high_country', 'guided_utv_rental').towVehicles, 1);
  assert.equal(buildOhvPlan('river', 5, 'spring_fall_desert', 'bring_own_ohv').towVehicles, 2);
  assert.equal(defaultOhvState('lindon', 7).riders, DEFAULT_OHV_RIDERS);
  assert.equal(ohvGearLines('lindon', 3).some((line) => line.id === 'swimwear'), false);
  assert.equal(ohvGearLines('lindon', 3).find((line) => line.id === 'coffee')?.count, 3);
  assert.match(ohvGearLines('lindon', 3).map((line) => line.label).join(' '), /Dust neck gaiters/);
  assert.match(ohvGearLines('lindon', 3).map((line) => line.label).join(' '), /Insulated cold layers/);
  assert.match(ohvGearLines('river', 3).map((line) => line.label).join(' '), /barrel sauna/);
  assert.match(ohvGearLines('river', 3, 'winter_snowmobile').map((line) => line.label).join(' '), /Snowmobile helmets/);
  assert.match(ohvGearLines('ranch', 3).map((line) => line.label).join(' '), /pergola hot tub/);
  assert.doesNotMatch(ohvGearLines('ranch', 3).map((line) => line.label).join(' '), /sauna/);
  assert.match(ohvGearLines('together', 3).map((line) => line.label).join(' '), /hot tub warm-up/);
  assert.equal(
    ohvGearLines('together', SLEEPS_TOGETHER + 1).find((line) => line.id === 'helmets')?.count,
    SLEEPS_TOGETHER,
  );
});

test('house rules keep River garage and soak, Ranch pergola and casita, Lindon porch and stone fireplace', () => {
  const river = houseOhvStaging('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /US-189/);
  assert.match(river, /Vivian Park/);
  assert.match(river, /unlicensed OHV/);
  assert.match(river, /heated game garage/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/,
  );

  const ranch = houseOhvStaging('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /trailer parking/);
  assert.match(ranch, /neighborhood streets/);
  assert.match(ranch, /unlicensed OHV/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /casita/);
  assert.match(ranch, /brick fireplace/);
  assert.doesNotMatch(
    ranch,
    /barrel sauna|\bsauna\b|riverfront|riverbank|heated game garage|covered porch|stone fireplace|Lindon House/,
  );

  const lindon = houseOhvStaging('lindon');
  assert.match(lindon, /freeway/);
  assert.match(lindon, /west-valley/);
  assert.match(lindon, /Five Mile Pass/);
  assert.match(lindon, /American Fork Canyon/);
  assert.match(lindon, /residential streets/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|swimwear|pergola|casita|heated game garage/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const facts = ohvStayFacts(house);
    assert.equal(facts.length, 1);
    assert.equal(facts[0]?.checkIn, houseStay(house).checkIn);
    assert.equal(facts[0]?.checkOut, houseStay(house).checkOut);
    assert.equal(facts[0]?.quietHours, quietHoursSentence(house));
    assert.match(publishedStayRhythm(house), new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(houseOhvRules(house), new RegExp(quietHoursSentence(house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('together pairs River and Ranch only', () => {
  const staging = houseOhvStaging('together');
  const facts = ohvStayFacts('together');
  assert.match(staging, /River House/);
  assert.match(staging, /Ranch House/);
  assert.match(staging, /Lindon House is not part of this stay/);
  assert.match(staging, /heated game garage/);
  assert.match(staging, /barrel sauna/);
  assert.match(staging, /hot tub/);
  assert.match(staging, /brick fireplace/);
  assert.match(staging, /pergola hot tub/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /casita/);
  assert.match(staging, /US-189/);
  assert.match(staging, /quiet hours/i);
  assert.doesNotMatch(staging, /covered porch|stone fireplace/);
  assert.deepEqual(
    facts.map((fact) => fact.house),
    ['river', 'ranch'],
  );
  assert.equal(facts[0]?.checkIn, houseStay('river').checkIn);
  assert.equal(facts[1]?.checkOut, houseStay('ranch').checkOut);
  assert.equal(facts[0]?.quietHours, quietHoursSentence('river'));
  assert.equal(facts[1]?.quietHours, quietHoursSentence('ranch'));
  assert.match(publishedStayRhythm('together'), /River House/);
  assert.match(publishedStayRhythm('together'), /Ranch House/);
  assert.doesNotMatch(publishedStayRhythm('together'), /Lindon House/);
  assert.equal(maxOhvRiders('together'), SLEEPS.river + SLEEPS.ranch);
});

test('education, Tread Lightly, neighborhood, and avalanche notices are on every sheet and every stay', () => {
  for (const house of HOUSES) {
    const sheet = formatOhvSheet(defaultOhvState(house, 7));
    const html = renderHouse(house, 7);
    assert.ok(sheet.includes(OHV_EDUCATION_TITLE), house);
    assert.ok(sheet.includes(OHV_EDUCATION_NOTICE), house);
    assert.ok(sheet.includes(OHV_TREAD_TITLE), house);
    assert.ok(sheet.includes(OHV_TREAD_NOTICE), house);
    assert.match(sheet, /OHV Education Course/);
    assert.match(sheet, /recreation\.utah\.gov/);
    assert.match(sheet, /Youth supervision/);
    assert.match(sheet, /helmet rules/);
    assert.match(sheet, /Tread Lightly/);
    assert.match(sheet, /Motor Vehicle Use Map/);
    assert.match(sheet, /MVUM/);
    assert.match(sheet, /neighborhood streets/);
    assert.match(sheet, /US-189/);
    assert.match(sheet, /spark-arrester/);
    assert.match(sheet, /fire restrictions/);
    assert.match(sheet, /utahavalanchecenter\.org/);
    assert.match(sheet, /Daniels Summit/);
    assert.match(sheet, /Strawberry/);
    assert.match(sheet, /Mirror Lake/);
    assert.ok(html.includes(OHV_EDUCATION_NOTICE), house);
    assert.ok(html.includes(OHV_TREAD_NOTICE), house);
    assert.match(html, /data-bot="utah-ohv-education-notice"/);
    assert.match(html, /data-bot="utah-ohv-tread-notice"/);
    assert.ok(html.includes(`href="${OHV_EDUCATION_URL}"`));
    assert.ok(html.includes(`href="${OHV_AVALANCHE_URL}"`));
    assert.match(html, /data-bot="utah-ohv-backcountry-education"/);
    assert.match(html, /data-bot="utah-ohv-backcountry-avalanche"/);
    for (const notice of OHV_NOTICES) assert.ok(sheet.includes(notice) && html.includes(notice), house);
  }
});

test('map links are Google searches and guest copy invents no prices, phones, hours, ratings, or booking pitches', () => {
  assert.equal(OHV_CORRIDORS.length, 4);
  const names = OHV_CORRIDORS.map((corridor) => `${corridor.name} ${corridor.summary}`).join('\n');
  assert.match(names, /Wasatch Mountain State Park/);
  assert.match(names, /Midway/);
  assert.match(names, /American Fork Canyon/);
  assert.match(names, /Tibble Fork/);
  assert.match(names, /Mineral Basin/);
  assert.match(names, /Forest Lake/);
  assert.match(names, /Daniels Summit/);
  assert.match(names, /Strawberry/);
  assert.match(names, /Five Mile Pass/);
  assert.match(names, /Cedar Fort/);
  for (const corridor of OHV_CORRIDORS) {
    assert.equal(corridor.mapsUrl, ohvMapsSearchUrl(corridor.mapsQuery));
    assert.equal(
      corridor.mapsUrl,
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(corridor.mapsQuery)}`,
    );
    assert.match(corridor.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(corridor.mapsUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(/\d/.test(corridor.mapsQuery), false);
    assert.equal(guardProblems(`${corridor.name}\n${corridor.area}\n${corridor.summary}\n${corridor.mapsQuery}`, true).length, 0);
  }

  for (const house of HOUSES) {
    const corpus = guestCorpus(house);
    assert.deepEqual(guardProblems(corpus, true), [], house);
    const html = renderHouse(house, 7);
    assert.deepEqual(guardProblems(html), [], house);
    assert.doesNotMatch(html, BOOKING);
  }
  assert.doesNotMatch(LIB_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(UI_SOURCE, /book now|instantly book|pay now|we will charge/i);
});

test('experience and season shortlist the four corridors without sending wheeled traffic onto a closed high pass', () => {
  assert.deepEqual(
    orderedOhvCorridors('river', 'guided_utv_rental', 'summer_high_country').map((corridor) => corridor.id),
    ['wasatch-midway', 'daniels-strawberry'],
  );
  assert.deepEqual(
    orderedOhvCorridors('lindon', 'bring_own_ohv', 'summer_high_country').map((corridor) => corridor.id),
    ['five-mile-pass', 'american-fork-canyon', 'wasatch-midway', 'daniels-strawberry'],
  );
  assert.deepEqual(
    orderedOhvCorridors('ranch', 'scenic_4x4_passenger', 'summer_high_country').map((corridor) => corridor.id),
    ['american-fork-canyon', 'wasatch-midway', 'daniels-strawberry'],
  );
  assert.deepEqual(
    orderedOhvCorridors('together', 'bring_own_ohv', 'summer_high_country').map((corridor) => corridor.id),
    ['wasatch-midway', 'american-fork-canyon', 'daniels-strawberry', 'five-mile-pass'],
  );
  assert.deepEqual(
    orderedOhvCorridors('ranch', 'winter_snowmobile', 'winter_snowmobile_only').map((corridor) => corridor.id),
    ['wasatch-midway', 'daniels-strawberry'],
  );
  assert.deepEqual(orderedOhvCorridors('river', 'bring_own_ohv', 'spring_fall_desert').map((corridor) => corridor.id), [
    'five-mile-pass',
  ]);
  assert.deepEqual(
    orderedOhvCorridors('lindon', 'scenic_4x4_passenger', 'winter_snowmobile_only').map((corridor) => corridor.id),
    ['five-mile-pass'],
  );
  assert.deepEqual(orderedOhvCorridors('river', 'guided_utv_rental', 'winter_snowmobile_only'), []);
  assert.deepEqual(orderedOhvCorridors('river', 'winter_snowmobile', 'summer_high_country'), []);
  assert.deepEqual(orderedOhvCorridors('together', 'guided_utv_rental', 'spring_fall_desert'), []);
  assert.match(ohvEmptyCorridorNote('guided_utv_rental', 'winter_snowmobile_only'), /snow-closed/);
  assert.match(ohvEmptyCorridorNote('winter_snowmobile', 'summer_high_country'), /winter/);
  assert.doesNotMatch(ohvEmptyCorridorNote('winter_snowmobile', 'summer_high_country'), /snow-closed/);
});

test('note scrubber removes secrets, phones, prices, booking pitches, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubOhvNote(
      'river',
      'Rinse helmets in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. The fenced yard and the pool table and the arcade belong elsewhere.',
    ),
    'Rinse helmets in the heated game garage.',
  );
  assert.equal(
    scrubOhvNote(
      'river',
      'Recover in the barrel sauna. The casita and the pergola are a different house. Instantly book a tour.',
    ),
    'Recover in the barrel sauna.',
  );
  assert.equal(
    scrubOhvNote(
      'ranch',
      'Air packs in the fenced yard. Use the barrel sauna. The riverfront is a different house. Pay now.',
    ),
    'Air packs in the fenced yard.',
  );
  assert.equal(
    scrubOhvNote(
      'lindon',
      'Warm up by the stone fireplace. Pack swimwear for the hot tub. The barrel sauna is the other house. A jar was 12 dollars.',
    ),
    'Warm up by the stone fireplace.',
  );
  assert.equal(
    scrubOhvNote(
      'together',
      'Recover in the barrel sauna. The Lindon House covered porch is a different stay. The stone fireplace is a different house. Meet at 9:00 am. June 14 was only a guess.',
    ),
    'Recover in the barrel sauna.',
  );
  assert.equal(scrubOhvNote('lindon', `Bring goggles. The snack was ${dollar}4.`), 'Bring goggles.');
  assert.equal(scrubOhvNote('river', 'Bring goggles. Skip the 5-star review. We will charge the group.'), 'Bring goggles.');
  assert.equal(scrubOhvNote('ranch', 'Bring goggles. guest@example.com is not for the sheet.'), 'Bring goggles.');
  assert.equal(scrubOhvNote('lindon', 'Call (801) 555-0199 or 801-555-0100.'), '');
  assert.equal(scrubOhvNote('river', 801), '');
  assert.equal(scrubOhvNote('river', null), '');
  const long = scrubOhvNote('river', 'Goggles '.repeat(300));
  assert.ok(long.length <= 800);
  assert.match(long, /Goggles/);
});

test('localStorage stays per house and corrupt JSON recovers to the month window', () => {
  const store = memoryStore();
  assert.equal(ohvStorageKey('river'), `${OHV_STORAGE_PREFIX}:river`);
  assert.equal(ohvStorageKey('ranch'), `${OHV_STORAGE_PREFIX}:ranch`);
  assert.notEqual(ohvStorageKey('river'), ohvStorageKey('lindon'));
  assert.notEqual(ohvStorageKey('together'), ohvStorageKey('ranch'));

  saveOhvPlan(store, {
    house: 'river',
    corridorIds: ['wasatch-midway', 'not-a-corridor'],
    riders: 80,
    mode: 'bring_own_ohv',
    window: 'winter_snowmobile_only',
    checks: { education: true, mvum: true },
    note: 'Rinse gear in the heated game garage. Call 801-555-0199.',
  });
  saveOhvPlan(store, {
    house: 'ranch',
    corridorIds: ['five-mile-pass'],
    riders: 2,
    mode: 'scenic_4x4_passenger',
    window: 'spring_fall_desert',
    note: 'Air packs in the fenced yard.',
    month: 5,
  });

  const rawRiver = store.getItem(`${OHV_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('wasatch-midway'), true);
  assert.equal(rawRiver?.includes('not-a-corridor'), false);
  assert.equal(rawRiver?.includes('801'), false);
  assert.equal(store.getItem(`${OHV_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${OHV_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadOhvPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.window, 'winter_snowmobile_only');
  assert.equal(loadedRiver.state.mode, 'bring_own_ohv');
  assert.equal(loadedRiver.state.riders, SLEEPS.river);
  assert.deepEqual(loadedRiver.state.corridorIds, ['wasatch-midway']);
  assert.equal(loadedRiver.state.checks.education, true);
  assert.equal(loadedRiver.state.checks.mvum, true);
  assert.equal(loadedRiver.state.checks.registration, false);
  assert.equal(loadedRiver.state.note, 'Rinse gear in the heated game garage.');
  assert.equal(loadedRiver.state.house, 'river');

  const loadedRanch = loadOhvPlan(store, 'ranch', 1);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.corridorIds, ['five-mile-pass']);
  assert.equal(loadedRanch.state.note, 'Air packs in the fenced yard.');
  assert.equal(loadedRanch.state.window, 'spring_fall_desert');
  assert.equal(loadedRanch.state.mode, 'scenic_4x4_passenger');
  assert.equal(loadedRanch.state.riders, 2);

  store.setItem(`${OHV_STORAGE_PREFIX}:lindon`, '{');
  const corrupt = loadOhvPlan(store, 'lindon', 6);
  assert.equal(corrupt.saved, false);
  assert.equal(corrupt.state.house, 'lindon');
  assert.equal(corrupt.state.window, 'summer_high_country');
  assert.equal(corrupt.state.mode, 'guided_utv_rental');
  assert.deepEqual(corrupt.state.corridorIds, []);
  assert.equal(corrupt.state.riders, DEFAULT_OHV_RIDERS);
  assert.equal(loadOhvPlan(store, 'lindon', 1).state.window, 'winter_snowmobile_only');
  assert.equal(loadOhvPlan(store, 'lindon', 1).state.mode, 'winter_snowmobile');
  assert.equal(loadOhvPlan(store, 'lindon', 5).state.window, 'spring_fall_desert');
  store.setItem(`${OHV_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadOhvPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${OHV_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadOhvPlan(store, 'lindon', 9).saved, false);
  store.setItem(
    `${OHV_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', corridorIds: ['five-mile-pass'], note: 'wrong house' }),
  );
  assert.equal(loadOhvPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadOhvPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadOhvPlan(store, 'lindon', 3).state.window, 'winter_snowmobile_only');
  store.setItem(
    `${OHV_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 2, house: 'lindon', corridorIds: ['five-mile-pass'] }),
  );
  assert.equal(loadOhvPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadOhvPlan(store, 'lindon', 11).state.window, 'spring_fall_desert');
  store.setItem(`${OHV_STORAGE_PREFIX}:lindon`, 'x'.repeat(OHV_STORAGE_LIMIT + 1));
  assert.equal(loadOhvPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadOhvPlan(store, 'lindon', 7).state.window, 'summer_high_country');
  assert.equal(loadOhvPlan(store, 'river', 8).saved, true);

  const reset = resetOhvPlan(store, 'river', 4);
  assert.equal(store.getItem(`${OHV_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.window, 'spring_fall_desert');
  assert.equal(reset.mode, 'bring_own_ohv');
  assert.deepEqual(reset.corridorIds, []);
  assert.equal(store.getItem(`${OHV_STORAGE_PREFIX}:ranch`)?.includes('five-mile-pass'), true);

  const blocked: OhvStorage = {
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
  assert.equal(loadOhvPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(loadOhvPlan(blocked, 'ranch', 8).state.window, 'summer_high_country');
  assert.equal(saveOhvPlan(blocked, { house: 'ranch', riders: 2 }).riders, 2);
  assert.equal(resetOhvPlan(blocked, 'ranch', 1).window, 'winter_snowmobile_only');
  assert.equal(saveOhvPlan(null, { house: 'lindon', riders: 3 }).riders, 3);
  assert.equal(loadOhvPlan(null, 'together', 10).state.window, 'spring_fall_desert');
});

test('SSR render exposes the OHV guide for every stay scope', () => {
  for (const house of HOUSES) {
    const html = renderHouse(house, 7);
    const plan = buildOhvPlan(house, DEFAULT_OHV_RIDERS, 'summer_high_country', 'guided_utv_rental');
    assert.match(html, /data-bot="utah-ohv-backcountry-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="summer_high_country"/);
    assert.match(html, /data-mode="guided_utv_rental"/);
    assert.match(html, /data-snow-closure="no"/);
    assert.match(html, new RegExp(`data-storage-key="${OHV_STORAGE_PREFIX}:${house}"`));
    assert.match(html, new RegExp(`data-max="${maxOhvRiders(house)}"`));
    assert.match(html, new RegExp(`data-riders="${DEFAULT_OHV_RIDERS}"`));
    assert.match(html, new RegExp(`data-helmets="${plan.gear.find((line) => line.id === 'helmets')?.count}"`));
    assert.match(html, /data-bot="utah-ohv-backcountry-copy"/);
    assert.match(html, /data-bot="utah-ohv-backcountry-reset"/);
    assert.match(html, /data-bot="utah-ohv-backcountry-sheet"/);
    assert.match(html, /data-bot="utah-ohv-backcountry-rules"/);
    assert.match(html, /data-bot="utah-ohv-backcountry-stay-rhythm"/);
    assert.match(html, /Copy OHV &amp; Backcountry Trail Sheet/);
    assert.match(html, /Reset this house/);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn));
    assert.ok(html.includes(quietHoursSentence(house === 'together' ? 'river' : house)));
    assert.ok(html.includes(OHV_EDUCATION_NOTICE));
    assert.ok(html.includes(OHV_TREAD_NOTICE));
    for (const corridor of orderedOhvCorridors(house, 'guided_utv_rental', 'summer_high_country')) {
      assert.match(html, new RegExp(`data-bot="utah-ohv-backcountry-corridor-${corridor.id}"`));
      assert.match(html, new RegExp(`data-bot="utah-ohv-backcountry-map-${corridor.id}"`));
      assert.ok(html.includes(corridor.mapsUrl.replaceAll('&', '&amp;')), corridor.id);
    }
  }

  const together = renderHouse('together', 7);
  assert.match(together, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(together, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /brick fireplace/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /fenced yard/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/);

  const river = renderHouse('river', 7);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /US-189/);
  assert.match(river, /data-gear="swimwear"/);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/,
  );

  const ranch = renderHouse('ranch', 7);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /casita/);
  assert.match(ranch, /data-gear="swimwear"/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace/);

  const lindon = renderHouse('lindon', 7);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee/i);
  assert.match(lindon, /data-gear="coffee"/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room|pergola|heated game garage/);

  const fallback = renderToStaticMarkup(createElement(UtahOhvBackcountryGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-window="summer_high_country"/);
  assert.match(fallback, /data-mode="guided_utv_rental"/);
  assert.match(fallback, /data-bot="utah-ohv-backcountry-guide"/);
  assert.match(UI_SOURCE, /export type UtahOhvBackcountryGuideProps = \{ house\?: OhvHouseScope; month\?: number \}/);
  assert.match(
    UI_SOURCE,
    /export function UtahOhvBackcountryGuide\(\{ house = 'together', month \}: UtahOhvBackcountryGuideProps\)/,
  );
});

test('winter and shoulder months flag high-pass snow closure and summer does not', () => {
  const january = renderHouse('river', 1);
  assert.match(january, /data-window="winter_snowmobile_only"/);
  assert.match(january, /data-mode="winter_snowmobile"/);
  assert.match(january, /data-snow-closure="yes"/);
  assert.match(january, /data-month="1"/);
  assert.match(january, /data-bot="utah-ohv-high-pass-snow"/);
  assert.match(january, /snow-closed/);
  assert.match(january, /American Fork Canyon/);
  assert.match(january, /Tibble Fork/);
  assert.match(january, /Mineral Basin/);
  assert.match(january, /Forest Lake/);
  assert.match(january, /Mirror Lake/);
  assert.doesNotMatch(january, /data-bot="utah-ohv-backcountry-corridor-american-fork-canyon"/);
  assert.match(january, /data-bot="utah-ohv-backcountry-corridor-wasatch-midway"/);
  assert.match(january, /data-bot="utah-ohv-backcountry-corridor-daniels-strawberry"/);

  const july = renderHouse('ranch', 7);
  assert.match(july, /data-window="summer_high_country"/);
  assert.match(july, /data-mode="guided_utv_rental"/);
  assert.match(july, /data-snow-closure="no"/);
  assert.doesNotMatch(july, /data-bot="utah-ohv-high-pass-snow"/);
  assert.doesNotMatch(july, /snow-closed/);
  assert.match(july, /utahavalanchecenter\.org/);
  assert.match(july, /recreation\.utah\.gov/);
  assert.doesNotMatch(july, /data-bot="utah-ohv-backcountry-corridor-american-fork-canyon"/);
  assert.doesNotMatch(july, /data-bot="utah-ohv-backcountry-corridor-five-mile-pass"/);

  const may = renderHouse('lindon', 5);
  assert.match(may, /data-window="spring_fall_desert"/);
  assert.match(may, /data-mode="bring_own_ohv"/);
  assert.match(may, /data-snow-closure="yes"/);
  assert.match(may, /Five Mile Pass/);
  assert.match(may, /snow-closed/);
  assert.match(may, /late spring/);
  assert.match(may, /data-bot="utah-ohv-backcountry-corridor-five-mile-pass"/);
  assert.doesNotMatch(may, /data-bot="utah-ohv-backcountry-corridor-american-fork-canyon"/);
  assert.match(may, new RegExp(`data-max="${SLEEPS.lindon}"`));

  const november = renderHouse('together', 11);
  assert.match(november, /data-window="spring_fall_desert"/);
  assert.match(november, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.match(november, /Lindon House is not part of this stay/);
  assert.doesNotMatch(november, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));

  const mixed = formatOhvSheet({ house: 'river', window: 'summer_high_country', riders: 4, mode: 'guided_utv_rental' }, 1);
  assert.match(mixed, /Window: Summer high country/);
  assert.match(mixed, /snow-closed/);
  assert.match(mixed, /American Fork Canyon/);
  assert.ok(mixed.includes(OHV_EDUCATION_NOTICE));
  assert.ok(mixed.includes(OHV_TREAD_NOTICE));
});

test('OHV trail sheet scales gear, drops Lindon swimwear, and keeps the law notices', () => {
  const river = formatOhvSheet({
    house: 'river',
    corridorIds: ['wasatch-midway', 'daniels-strawberry'],
    riders: 6,
    mode: 'guided_utv_rental',
    window: 'summer_high_country',
    note: 'Rinse helmets in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine.',
  });
  assert.match(river, /OHV & Backcountry Trail Sheet/);
  assert.match(river, /House: Provo Canyon River House/);
  assert.match(river, /Window: Summer high country/);
  assert.match(river, /Experience: Guided UTV rental/);
  assert.match(river, /Riders: 6/);
  assert.match(river, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(river, /OHV helmets: 6/);
  assert.match(river, /Goggles: 6/);
  assert.match(river, /Dust neck gaiters: 6/);
  assert.match(river, /Insulated cold layers: 6/);
  assert.match(river, /Swimwear for the hot tub and barrel sauna: 6/);
  assert.match(river, /Tow vehicles: 2/);
  assert.match(river, /Wasatch Mountain State Park/);
  assert.match(river, /Daniels Summit/);
  assert.match(river, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /Rinse helmets in the heated game garage/);
  assert.ok(river.includes(houseStay('river').checkIn));
  assert.ok(river.includes(quietHoursSentence('river')));
  assert.ok(river.includes(OHV_EDUCATION_NOTICE));
  assert.ok(river.includes(OHV_TREAD_NOTICE));
  assert.match(river, /recreation\.utah\.gov/);
  assert.match(river, /utahavalanchecenter\.org/);
  assert.match(river, /neighborhood streets/);
  assert.match(river, /US-189/);
  assert.doesNotMatch(river, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.doesNotMatch(river, /snow-closed/);

  const ranch = formatOhvSheet(defaultOhvState('ranch', 1));
  assert.match(ranch, /Winter snowmobile only/);
  assert.match(ranch, /snow-closed/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /Swimwear for the pergola hot tub: 4/);
  assert.match(ranch, /Snowmobile helmets: 4/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage/);
  assert.ok(ranch.includes(OHV_TREAD_NOTICE));

  const lindon = formatOhvSheet({
    house: 'lindon',
    riders: SLEEPS.lindon + 9,
    window: 'summer_high_country',
    mode: 'bring_own_ohv',
    note: 'Warm up by the stone fireplace.',
  });
  assert.match(lindon, new RegExp(`Riders: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Coffee mugs at the kitchen coffee station: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`OHV helmets: ${SLEEPS.lindon}`));
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /Warm up by the stone fireplace/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room/);
  assert.ok(lindon.includes(OHV_EDUCATION_NOTICE));
  assert.ok(lindon.includes(houseStay('lindon').checkOut));

  const together = formatOhvSheet(defaultOhvState('together', 11));
  assert.match(together, /Spring and autumn desert/);
  assert.match(together, /Five Mile Pass/);
  assert.match(together, /snow-closed/);
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /brick fireplace/);
  assert.match(together, new RegExp(`Overnight cap: ${SLEEPS_TOGETHER}`));
  assert.doesNotMatch(together, /covered porch|stone fireplace/);
  assert.doesNotMatch(together, new RegExp(`Overnight cap: ${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}`));
  assert.match(together, /None saved yet/);
  assert.match(together, /None yet/);
  assert.ok(together.includes(OHV_TREAD_NOTICE));
  assert.ok(together.includes(OHV_EDUCATION_NOTICE));
});
