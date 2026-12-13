import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahBoatingMarinasGuide } from '../components/UtahBoatingMarinasGuide.tsx';
import {
  BOATING_CALM_LABEL,
  BOATING_COPY_LABEL,
  BOATING_GUIDE_DECK,
  BOATING_GUIDE_HEADING,
  BOATING_HOUSE_LABEL,
  BOATING_HOUSE_TITLE,
  BOATING_MARINAS,
  BOATING_PACK_IDS,
  BOATING_RESET_LABEL,
  BOATING_SAFETY_NOTICE,
  BOATING_SAFETY_TITLE,
  BOATING_SHEET_TITLE,
  BOATING_STORAGE_LIMIT,
  BOATING_STORAGE_PREFIX,
  BOATING_STYLE_COPY,
  BOATING_STYLES,
  BOATING_WINDOW_COPY,
  BOATING_WINDOWS,
  DEFAULT_BOATING_GROUP,
  SPRING_COLD_NOTICE,
  WINTER_RAMP_NOTICE,
  boatingColdNote,
  boatingEmptyMarinaNote,
  boatingGearLines,
  boatingHouses,
  boatingMapsSearchUrl,
  boatingPackLabel,
  boatingRampNote,
  boatingStayFacts,
  boatingStorageKey,
  buildBoatingPlan,
  clampBoatingGroup,
  defaultBoatingState,
  formatBoatingSheet,
  houseBoatingRules,
  houseBoatingStaging,
  isNearBoatingMarina,
  loadBoatingPlan,
  maxBoatingGroup,
  monthToBoatingWindow,
  orderedBoatingMarinas,
  publishedBoatingRhythm,
  resetBoatingPlan,
  saveBoatingPlan,
  scrubBoatingNote,
  toggleBoatingMarina,
  toggleBoatingPack,
  type BoatingHouseScope,
  type BoatingStorage,
} from './utah-boating-marinas.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-boating-marinas.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(
  fileURLToPath(new URL('../components/UtahBoatingMarinasGuide.tsx', import.meta.url)),
  'utf8',
);

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.\s]\d{3}\b|\+\d{10,15}\b/;
const PRICE = /\$|\b(?:dollars|usd)\b|\bfee\b|\bfuel\b/i;
const RATING = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const VENUE_HOURS =
  /\bopen\s+(?:daily|from|until|at)\b|\bcloses?\s+at\b|\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i;
const ADDRESS =
  /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;
const SECRET = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
const TEMPERATURE = /\b\d+\s*°\s*f\b|\b\d+\s*degrees?\b/i;
const CAPACITY = /\b(?:holds|capacity)\b|\b(?:passengers?|slips?)\s+\d|\b\d+\s+(?:passengers?|slips?|boats?)\b/i;

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

function memoryStore(): BoatingStorage & { data: Map<string, string> } {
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

function guestCorpus(house: BoatingHouseScope): string {
  return [
    BOATING_HOUSE_LABEL[house],
    BOATING_HOUSE_TITLE[house],
    houseBoatingStaging(house),
    BOATING_SAFETY_TITLE,
    BOATING_SAFETY_NOTICE,
    WINTER_RAMP_NOTICE,
    SPRING_COLD_NOTICE,
    BOATING_GUIDE_DECK,
    BOATING_GUIDE_HEADING,
    BOATING_COPY_LABEL,
    BOATING_RESET_LABEL,
    BOATING_CALM_LABEL,
    BOATING_SHEET_TITLE,
    ...BOATING_WINDOWS.flatMap((id) => [BOATING_WINDOW_COPY[id].label, BOATING_WINDOW_COPY[id].detail]),
    ...BOATING_STYLES.flatMap((id) => [BOATING_STYLE_COPY[id].label, BOATING_STYLE_COPY[id].detail]),
    ...BOATING_PACK_IDS.map((id) => boatingPackLabel(house, id)),
    ...BOATING_MARINAS.flatMap((marina) => [marina.name, marina.area, marina.summary, marina.mapsQuery, marina.mapsUrl]),
    boatingEmptyMarinaNote('mountain_reservoir_pontoon', true),
    boatingEmptyMarinaNote('wake_watersports', true),
    boatingEmptyMarinaNote('family_marina_launch', false),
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
  if (TEMPERATURE.test(text)) problems.push('temperature');
  if (CAPACITY.test(text)) problems.push('capacity');
  if (hours && VENUE_HOURS.test(text)) problems.push('hours');
  return problems;
}

function renderHouse(house: BoatingHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahBoatingMarinasGuide, { house, month }));
}

test('monthToBoatingWindow maps the four boating seasons and keeps winter ramps and spring cold water honest', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(monthToBoatingWindow(month), 'winter_ice_and_closed_ramps', `month ${month}`);
  for (const month of [4, 5]) assert.equal(monthToBoatingWindow(month), 'spring_cold_water_shock_watch', `month ${month}`);
  for (const month of [6, 7, 8]) assert.equal(monthToBoatingWindow(month), 'summer_prime_marina_season', `month ${month}`);
  for (const month of [9, 10, 11]) assert.equal(monthToBoatingWindow(month), 'autumn_crisp_sunset_cruises', `month ${month}`);
  assert.equal(monthToBoatingWindow(), 'summer_prime_marina_season');
  assert.equal(monthToBoatingWindow(undefined), 'summer_prime_marina_season');
  assert.equal(monthToBoatingWindow(0), 'summer_prime_marina_season');
  assert.equal(monthToBoatingWindow(13), 'summer_prime_marina_season');
  assert.equal(monthToBoatingWindow(6.5), 'summer_prime_marina_season');
  assert.equal(monthToBoatingWindow(Number.NaN), 'summer_prime_marina_season');
  assert.equal(monthToBoatingWindow(Number.POSITIVE_INFINITY), 'summer_prime_marina_season');

  assert.match(BOATING_WINDOW_COPY.winter_ice_and_closed_ramps.detail, /ice/);
  assert.match(BOATING_WINDOW_COPY.winter_ice_and_closed_ramps.detail, /closed launch ramps/);
  assert.match(BOATING_WINDOW_COPY.winter_ice_and_closed_ramps.detail, /Deer Creek/);
  assert.match(BOATING_WINDOW_COPY.winter_ice_and_closed_ramps.detail, /Jordanelle/);
  assert.match(BOATING_WINDOW_COPY.winter_ice_and_closed_ramps.detail, /Utah Lake/);
  assert.ok(BOATING_WINDOW_COPY.winter_ice_and_closed_ramps.detail.includes(WINTER_RAMP_NOTICE));
  assert.match(BOATING_WINDOW_COPY.spring_cold_water_shock_watch.detail, /cold-water shock/);
  assert.match(BOATING_WINDOW_COPY.spring_cold_water_shock_watch.detail, /temperatures/);
  assert.match(BOATING_WINDOW_COPY.spring_cold_water_shock_watch.detail, /Deer Creek/);
  assert.match(BOATING_WINDOW_COPY.spring_cold_water_shock_watch.detail, /Jordanelle/);
  assert.ok(BOATING_WINDOW_COPY.spring_cold_water_shock_watch.detail.includes(SPRING_COLD_NOTICE));
  assert.doesNotMatch(BOATING_WINDOW_COPY.summer_prime_marina_season.detail, /closed launch ramps/);
  assert.doesNotMatch(BOATING_WINDOW_COPY.summer_prime_marina_season.detail, /cold-water shock/);
  assert.doesNotMatch(BOATING_WINDOW_COPY.autumn_crisp_sunset_cruises.detail, /closed launch ramps/);
  assert.match(BOATING_WINDOW_COPY.autumn_crisp_sunset_cruises.detail, /sunset/);
  assert.match(BOATING_WINDOW_COPY.summer_prime_marina_season.detail, /pontoon/i);

  assert.match(boatingRampNote('summer_prime_marina_season', 1), /closed launch ramps/);
  assert.match(boatingRampNote('summer_prime_marina_season', 12), /ice/);
  assert.match(boatingRampNote('winter_ice_and_closed_ramps', 7), /closed launch ramps/);
  assert.equal(boatingRampNote('summer_prime_marina_season', 7), '');
  assert.equal(boatingRampNote('autumn_crisp_sunset_cruises', 10), '');
  assert.equal(boatingRampNote('summer_prime_marina_season'), '');
  assert.match(boatingRampNote('winter_ice_and_closed_ramps'), /Deer Creek/);

  assert.match(boatingColdNote('summer_prime_marina_season', 4), /cold-water shock/);
  assert.match(boatingColdNote('summer_prime_marina_season', 5), /temperatures/);
  assert.match(boatingColdNote('spring_cold_water_shock_watch', 8), /cold-water shock/);
  assert.match(boatingColdNote('spring_cold_water_shock_watch', 10), /Jordanelle/);
  assert.equal(boatingColdNote('summer_prime_marina_season', 7), '');
  assert.equal(boatingColdNote('autumn_crisp_sunset_cruises', 10), '');
  assert.equal(boatingColdNote('summer_prime_marina_season'), '');
  assert.match(boatingColdNote('spring_cold_water_shock_watch'), /mountain-reservoir water temperatures/);

  const winterSheet = formatBoatingSheet(defaultBoatingState('river', 1), 1);
  assert.match(winterSheet, /closed launch ramps/);
  assert.match(winterSheet, /frozen or closed ramp/);
  assert.doesNotMatch(winterSheet, /cold-water shock/);
  const springSheet = formatBoatingSheet(defaultBoatingState('ranch', 4), 4);
  assert.match(springSheet, /cold-water shock/);
  assert.match(springSheet, /water temperatures/);
  assert.doesNotMatch(springSheet, /closed launch ramps/);
  const summerSheet = formatBoatingSheet(defaultBoatingState('lindon', 7), 7);
  assert.doesNotMatch(summerSheet, /closed launch ramps/);
  assert.doesNotMatch(summerSheet, /cold-water shock/);
  const forced = formatBoatingSheet(
    { ...defaultBoatingState('together', 7), window: 'summer_prime_marina_season' },
    1,
  );
  assert.match(forced, /closed launch ramps/);
});

test('group size clamps to published sleeps and together leaves Lindon out', () => {
  assert.match(LIB_SOURCE, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.doesNotMatch(LIB_SOURCE, /4:00\s*PM|11:00\s*AM/);
  assert.doesNotMatch(LIB_SOURCE, /sleeps:\s*22|sleeps:\s*20|sleeps:\s*12/);
  assert.equal(maxBoatingGroup('river'), SLEEPS.river);
  assert.equal(maxBoatingGroup('ranch'), SLEEPS.ranch);
  assert.equal(maxBoatingGroup('lindon'), SLEEPS.lindon);
  assert.equal(maxBoatingGroup('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(boatingHouses('together'), ['river', 'ranch']);
  assert.deepEqual(boatingHouses('lindon'), ['lindon']);
  assert.equal(boatingHouses('together').includes('lindon'), false);

  for (const house of HOUSES) {
    const cap = maxBoatingGroup(house);
    assert.equal(buildBoatingPlan(house, 0, 'summer_prime_marina_season', 'mountain_reservoir_pontoon', false).group, 1);
    assert.equal(buildBoatingPlan(house, -4, 'summer_prime_marina_season', 'valley_lake_sailing', false).group, 1);
    assert.equal(buildBoatingPlan(house, Number.NaN, 'summer_prime_marina_season', 'wake_watersports', false).group, 1);
    assert.equal(
      buildBoatingPlan(house, Number.POSITIVE_INFINITY, 'summer_prime_marina_season', 'family_marina_launch', false).group,
      1,
    );
    const topped = buildBoatingPlan(house, cap + SLEEPS.lindon, 'winter_ice_and_closed_ramps', 'mountain_reservoir_pontoon', false);
    assert.equal(topped.group, cap);
    assert.equal(topped.maxGroup, cap);
    assert.equal(topped.gear.find((line) => line.id === 'jackets')?.count, cap);
  }

  assert.equal(clampBoatingGroup('river', 4.9), 4);
  assert.equal(clampBoatingGroup('river', '80'), SLEEPS.river);
  assert.equal(clampBoatingGroup('river', 'nope'), 1);
  assert.equal(defaultBoatingState('lindon', 7).group, DEFAULT_BOATING_GROUP);
  assert.equal(
    boatingGearLines('together', SLEEPS_TOGETHER + 1).find((line) => line.id === 'swimwear')?.count,
    SLEEPS_TOGETHER,
  );
  assert.equal(boatingGearLines('lindon', 3).find((line) => line.id === 'towels')?.count, 3);
});

test('house staging keeps River garage and sauna, Ranch pergola and casita, and Lindon porch without an on-site tub', () => {
  const river = houseBoatingStaging('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /US-189/);
  assert.match(river, /Deer Creek/);
  assert.match(river, /heated game garage/);
  assert.match(river, /tow ropes/);
  assert.match(river, /life vests/);
  assert.match(river, /beach towels/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch|coffee station/,
  );

  const ranch = houseBoatingStaging('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Lindon Marina/);
  assert.match(ranch, /Utah Lake State Park/);
  assert.match(ranch, /Provo Canyon/);
  assert.match(ranch, /Deer Creek/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /game room/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /arcade/);
  assert.match(ranch, /detached casita/);
  assert.doesNotMatch(
    ranch,
    /barrel sauna|\bsauna\b|riverfront|riverbank|heated game garage|covered porch|stone fireplace|coffee station|Lindon House/,
  );

  const lindon = houseBoatingStaging('lindon');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /Lindon Marina/);
  assert.match(lindon, /Utah Lake/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /towels/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|swimwear|heated game garage|pergola|casita|pool table|arcade/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const facts = boatingStayFacts(house);
    assert.equal(facts.length, 1);
    assert.equal(facts[0]?.checkIn, houseStay(house).checkIn);
    assert.equal(facts[0]?.checkOut, houseStay(house).checkOut);
    assert.equal(facts[0]?.quietHours, quietHoursSentence(house));
    assert.match(publishedBoatingRhythm(house), new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(houseBoatingRules(house), new RegExp(quietHoursSentence(house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('together pairs River and Ranch only', () => {
  const staging = houseBoatingStaging('together');
  const facts = boatingStayFacts('together');
  assert.match(staging, /River House/);
  assert.match(staging, /Ranch House/);
  assert.match(staging, /Lindon House is not part of this stay/);
  assert.match(staging, /heated game garage/);
  assert.match(staging, /barrel sauna/);
  assert.match(staging, /hot tub/);
  assert.match(staging, /US-189/);
  assert.match(staging, /quiet hours/i);
  assert.match(staging, /brick fireplace/);
  assert.match(staging, /pergola hot tub/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /game room/);
  assert.match(staging, /pool table/);
  assert.match(staging, /arcade/);
  assert.match(staging, /casita/);
  assert.match(staging, /Lindon Marina/);
  assert.match(staging, /Deer Creek/);
  assert.doesNotMatch(staging, /covered porch|stone fireplace|coffee station/);
  assert.deepEqual(
    facts.map((fact) => fact.house),
    ['river', 'ranch'],
  );
  assert.equal(facts[0]?.checkIn, houseStay('river').checkIn);
  assert.equal(facts[1]?.checkOut, houseStay('ranch').checkOut);
  assert.equal(facts[0]?.quietHours, quietHoursSentence('river'));
  assert.equal(facts[1]?.quietHours, quietHoursSentence('ranch'));
  assert.match(publishedBoatingRhythm('together'), /River House/);
  assert.match(publishedBoatingRhythm('together'), /Ranch House/);
  assert.doesNotMatch(publishedBoatingRhythm('together'), /Lindon House/);
  assert.equal(maxBoatingGroup('together'), SLEEPS.river + SLEEPS.ranch);
  assert.equal(maxBoatingGroup('nope'), SLEEPS_TOGETHER);
});

test('USCG life jackets, wind squalls, Clean-Drain-Dry, and DEQ advisories are on every sheet and every stay', () => {
  for (const house of HOUSES) {
    for (const month of [1, 4, 7, 10]) {
      const sheet = formatBoatingSheet(defaultBoatingState(house, month), month);
      const html = renderHouse(house, month);
      assert.ok(sheet.includes(BOATING_SAFETY_TITLE), `${house} ${month} title`);
      assert.ok(sheet.includes(BOATING_SAFETY_NOTICE), `${house} ${month} notice`);
      assert.ok(html.includes(BOATING_SAFETY_NOTICE), `${house} ${month} html`);
      assert.match(html, /data-bot="utah-boating-safety-notice"/);
      assert.match(sheet, /U\.S\. Coast Guard-approved life jackets/);
      assert.match(sheet, /every passenger aboard/);
      assert.match(sheet, /children required to wear them on deck/);
      assert.match(sheet, /sober designated boat operator/);
      assert.match(sheet, /BUI laws strictly enforced/);
      assert.match(sheet, /rental\/boater education checks/);
      assert.match(sheet, /steep wind chop/);
      assert.match(sheet, /sudden afternoon lightning/);
      assert.match(sheet, /head back to the marina early/);
      assert.match(sheet, /Utah DWR Clean-Drain-Dry/);
      assert.match(sheet, /quagga-mussel/);
      assert.match(sheet, /Utah DEQ water-quality advisories/);
      assert.match(html, /U\.S\. Coast Guard-approved life jackets/);
      assert.match(html, /Clean-Drain-Dry/);
      assert.match(html, /quagga-mussel/);
      assert.match(html, /water-quality advisories/);
      assert.match(html, /Utah Boating Safety, Weather &amp; Quagga-Mussel Law/);
    }
  }
});

test('map links are Google searches and guest copy invents no prices, phones, hours, ratings, or booking pitches', () => {
  assert.equal(BOATING_MARINAS.length, 5);
  const names = BOATING_MARINAS.map((marina) => `${marina.name} ${marina.summary}`).join('\n');
  assert.match(names, /Deer Creek Reservoir and Island Marina/);
  assert.match(names, /Wasatch Back/);
  assert.match(names, /pontoons, wake boats, and sailing/);
  assert.match(names, /Jordanelle State Park Hailstone Marina/);
  assert.match(names, /wide open wake zones/);
  assert.match(names, /Lindon Marina/);
  assert.match(names, /calm sunset sailing/);
  assert.match(names, /Utah Lake State Park Marina/);
  assert.match(names, /launch ramps/);
  assert.match(names, /American Fork Boat Harbor/);
  assert.match(names, /north shore/);
  for (const marina of BOATING_MARINAS) {
    assert.equal(marina.mapsUrl, boatingMapsSearchUrl(marina.mapsQuery));
    assert.equal(marina.mapsUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(marina.mapsQuery)}`);
    assert.match(marina.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(marina.mapsUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(/\d/.test(marina.mapsQuery), false);
    assert.equal(guardProblems(`${marina.name}\n${marina.area}\n${marina.summary}\n${marina.mapsQuery}`, true).length, 0);
  }

  for (const house of HOUSES) {
    const corpus = guestCorpus(house);
    assert.deepEqual(guardProblems(corpus, true), [], house);
    const html = renderHouse(house, 7);
    assert.deepEqual(guardProblems(html), [], house);
    assert.doesNotMatch(html, BOOKING);
    assert.doesNotMatch(html, TEMPERATURE);
    assert.doesNotMatch(html, /tel:/);
  }
  assert.doesNotMatch(LIB_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(UI_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(`${LIB_SOURCE}\n${UI_SOURCE}`, /\$\d/);
  assert.doesNotMatch(LIB_SOURCE, /801-\d{3}-\d{4}/);
});

test('water style and calm-morning filters shortlist the five marinas without hiding winter ramp honesty', () => {
  assert.deepEqual(
    orderedBoatingMarinas('river', 'mountain_reservoir_pontoon', false).map((marina) => marina.id),
    ['deer-creek'],
  );
  assert.deepEqual(
    orderedBoatingMarinas('ranch', 'valley_lake_sailing', false).map((marina) => marina.id),
    ['lindon-marina'],
  );
  assert.deepEqual(
    orderedBoatingMarinas('lindon', 'family_marina_launch', true).map((marina) => marina.id),
    ['utah-lake-state-park', 'american-fork-harbor'],
  );
  assert.deepEqual(
    orderedBoatingMarinas('together', 'wake_watersports', false).map((marina) => marina.id),
    ['jordanelle-hailstone'],
  );
  assert.deepEqual(orderedBoatingMarinas('river', 'mountain_reservoir_pontoon', true), []);
  assert.deepEqual(orderedBoatingMarinas('ranch', 'wake_watersports', true), []);
  assert.match(boatingEmptyMarinaNote('mountain_reservoir_pontoon', true), /Deer Creek/);
  assert.match(boatingEmptyMarinaNote('wake_watersports', true), /Jordanelle/);
  assert.match(boatingEmptyMarinaNote('mountain_reservoir_pontoon', true), /Calm-morning beginner water/);
  assert.equal(isNearBoatingMarina('river', 'deer-creek'), true);
  assert.equal(isNearBoatingMarina('river', 'jordanelle-hailstone'), false);
  assert.equal(isNearBoatingMarina('ranch', 'lindon-marina'), true);
  assert.equal(isNearBoatingMarina('ranch', 'deer-creek'), true);
  assert.equal(isNearBoatingMarina('ranch', 'jordanelle-hailstone'), false);
  assert.equal(isNearBoatingMarina('lindon', 'lindon-marina'), true);
  assert.equal(isNearBoatingMarina('lindon', 'deer-creek'), false);
  assert.equal(isNearBoatingMarina('together', 'deer-creek'), true);
  assert.equal(isNearBoatingMarina('together', 'lindon-marina'), true);
  assert.equal(isNearBoatingMarina('together', 'jordanelle-hailstone'), false);

  const base = defaultBoatingState('river', 7);
  const saved = toggleBoatingMarina(base, 'deer-creek');
  assert.deepEqual(saved.marinaIds, ['deer-creek']);
  assert.deepEqual(toggleBoatingMarina(saved, 'deer-creek').marinaIds, []);
  assert.equal(toggleBoatingMarina(base, 'not-a-marina'), base);
  const packed = toggleBoatingPack(base, 'jackets');
  assert.equal(packed.packs.jackets, true);
  assert.equal(toggleBoatingPack(packed, 'jackets').packs.jackets, false);
  assert.equal(toggleBoatingPack(base, 'nope').packs.jackets, false);

  const winterSheet = formatBoatingSheet(defaultBoatingState('river', 1), 1);
  assert.match(winterSheet, /closed launch ramps/);
  const summerSheet = formatBoatingSheet(defaultBoatingState('river', 7), 7);
  assert.match(summerSheet, /U\.S\. Coast Guard-approved life jackets/);
  assert.doesNotMatch(summerSheet, /closed launch ramps/);
});

test('marina day pack stays factual for each house, with Lindon swimwear and life vests labeled off-site only', () => {
  const riverGear = boatingGearLines('river', 4)
    .map((line) => line.label)
    .join('\n');
  assert.match(riverGear, /heated game garage/);
  assert.match(riverGear, /hot tub/);
  assert.match(riverGear, /barrel sauna/);
  assert.match(riverGear, /Tow ropes dried in the heated game garage/);
  assert.match(riverGear, /Beach towels dried in the heated game garage/);
  assert.doesNotMatch(riverGear, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|covered porch|game room/);

  const ranchGear = boatingGearLines('ranch', 4)
    .map((line) => line.label)
    .join('\n');
  assert.match(ranchGear, /pergola hot tub/);
  assert.match(ranchGear, /fenced yard/);
  assert.match(ranchGear, /brick fireplace/);
  assert.match(ranchGear, /game room/);
  assert.doesNotMatch(ranchGear, /barrel sauna|\bsauna\b|heated game garage|riverfront|riverbank|covered porch|stone fireplace/);

  const lindonGear = boatingGearLines('lindon', 2)
    .map((line) => line.label)
    .join('\n');
  assert.match(lindonGear, /Swimwear for the off-site lake and marina day only/);
  assert.match(lindonGear, /Life jackets and life vests for the off-site lake and marina day only/);
  assert.match(lindonGear, /Tow ropes for the off-site lake and marina day only/);
  assert.match(lindonGear, /covered porch/);
  assert.match(lindonGear, /stone fireplace/);
  assert.doesNotMatch(lindonGear, /hot tub|\bsauna\b|game room|heated game garage|pergola|casita/);
  assert.equal(boatingPackLabel('lindon', 'swimwear').includes('hot tub'), false);
  assert.equal(boatingPackLabel('lindon', 'jackets').includes('sauna'), false);
  assert.match(houseBoatingStaging('lindon'), /covered porch/);
  assert.doesNotMatch(houseBoatingStaging('lindon'), /swimwear|hot tub|\bsauna\b|game room/);

  const togetherGear = boatingGearLines('together', 6)
    .map((line) => line.label)
    .join('\n');
  assert.match(togetherGear, /barrel sauna/);
  assert.match(togetherGear, /pergola hot tub/);
  assert.match(togetherGear, /heated game garage/);
  assert.match(togetherGear, /brick fireplace/);
  assert.match(togetherGear, /game room/);
  assert.match(togetherGear, /fenced yard/);
  assert.doesNotMatch(togetherGear, /covered porch|stone fireplace|Lindon House|coffee station/);
});

test('note scrubber removes secrets, phones, prices, booking pitches, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubBoatingNote(
      'river',
      'Dry life vests in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. The fenced yard and the pool table and the arcade belong elsewhere.',
    ),
    'Dry life vests in the heated game garage.',
  );
  assert.equal(
    scrubBoatingNote(
      'river',
      'Use the hot tub and barrel sauna. The casita and the pergola are a different house. Instantly book a pontoon.',
    ),
    'Use the hot tub and barrel sauna.',
  );
  assert.equal(
    scrubBoatingNote(
      'ranch',
      'Rinse gear by the fenced yard and use the pergola hot tub. Use the barrel sauna. The riverfront is a different house. Pay now.',
    ),
    'Rinse gear by the fenced yard and use the pergola hot tub.',
  );
  assert.equal(
    scrubBoatingNote(
      'lindon',
      'Unwind by the stone fireplace. Soak in the hot tub. The barrel sauna is the other house. A launch was 12 dollars.',
    ),
    'Unwind by the stone fireplace.',
  );
  assert.equal(
    scrubBoatingNote('lindon', 'Pack swimwear for the off-site lake and marina day only. The game room is downstairs.'),
    'Pack swimwear for the off-site lake and marina day only.',
  );
  assert.equal(
    scrubBoatingNote(
      'together',
      'Use the barrel sauna and the pergola hot tub. The Lindon House covered porch is a different stay. The stone fireplace is a different house.',
    ),
    'Use the barrel sauna and the pergola hot tub.',
  );
  assert.equal(scrubBoatingNote('lindon', `Bring towels. The snack was ${dollar}4.`), 'Bring towels.');
  assert.equal(scrubBoatingNote('river', 'Island Marina is up the canyon. Call 801-555-0199.'), 'Island Marina is up the canyon.');
  assert.equal(scrubBoatingNote('river', 'Bring layers. Skip the 5-star review. We will charge the group.'), 'Bring layers.');
  assert.equal(scrubBoatingNote('ranch', 'Bring layers. guest@example.com is not for the sheet.'), 'Bring layers.');
  assert.equal(scrubBoatingNote('lindon', 'Call (801) 555-0199 or 801-555-0100.'), '');
  assert.equal(scrubBoatingNote('river', 'Text 801- before you launch.'), '');
  assert.equal(scrubBoatingNote('river', 801), '');
  assert.equal(scrubBoatingNote('river', null), '');
  assert.equal(
    scrubBoatingNote('together', 'Dry towels in the heated game garage. Meet at 9:00 am. June 14 was only a guess.'),
    'Dry towels in the heated game garage.',
  );
  const long = scrubBoatingNote('river', 'Layers '.repeat(300));
  assert.ok(long.length <= 800);
  assert.match(long, /Layers/);
});

test('localStorage stays per house and corrupt JSON recovers to the month window', () => {
  const store = memoryStore();
  assert.equal(BOATING_STORAGE_PREFIX, 'uml-utah-boating-marinas-v1');
  assert.equal(boatingStorageKey('river'), `${BOATING_STORAGE_PREFIX}:river`);
  assert.equal(boatingStorageKey('ranch'), `${BOATING_STORAGE_PREFIX}:ranch`);
  assert.equal(boatingStorageKey('together'), `${BOATING_STORAGE_PREFIX}:together`);
  assert.equal(boatingStorageKey('lindon'), `${BOATING_STORAGE_PREFIX}:lindon`);
  assert.equal(boatingStorageKey('nope'), `${BOATING_STORAGE_PREFIX}:together`);
  assert.notEqual(boatingStorageKey('river'), boatingStorageKey('lindon'));
  assert.notEqual(boatingStorageKey('together'), boatingStorageKey('ranch'));

  saveBoatingPlan(store, {
    house: 'river',
    marinaIds: ['deer-creek', 'not-a-marina'],
    group: 80,
    style: 'mountain_reservoir_pontoon',
    window: 'winter_ice_and_closed_ramps',
    calmMorning: true,
    packs: { jackets: true, towels: true },
    note: 'Dry towels in the heated game garage. Call 801-555-0199.',
  });
  saveBoatingPlan(store, {
    house: 'ranch',
    marinaIds: ['lindon-marina'],
    group: 2,
    style: 'valley_lake_sailing',
    window: 'spring_cold_water_shock_watch',
    calmMorning: false,
    note: 'Rinse gear by the fenced yard.',
  });

  const rawRiver = store.getItem(`${BOATING_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('deer-creek'), true);
  assert.equal(rawRiver?.includes('not-a-marina'), false);
  assert.equal(rawRiver?.includes('801'), false);
  assert.equal(rawRiver?.includes('$'), false);
  assert.equal(store.getItem(`${BOATING_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${BOATING_STORAGE_PREFIX}:together`), null);
  assert.equal(store.getItem(`${BOATING_STORAGE_PREFIX}:ranch`)?.includes('lindon-marina'), true);

  const loadedRiver = loadBoatingPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.window, 'winter_ice_and_closed_ramps');
  assert.equal(loadedRiver.state.style, 'mountain_reservoir_pontoon');
  assert.equal(loadedRiver.state.calmMorning, true);
  assert.equal(loadedRiver.state.group, SLEEPS.river);
  assert.deepEqual(loadedRiver.state.marinaIds, ['deer-creek']);
  assert.equal(loadedRiver.state.packs.jackets, true);
  assert.equal(loadedRiver.state.packs.towels, true);
  assert.equal(loadedRiver.state.packs.layers, false);
  assert.equal(loadedRiver.state.note, 'Dry towels in the heated game garage.');
  assert.equal(loadedRiver.state.house, 'river');

  const loadedRanch = loadBoatingPlan(store, 'ranch', 1);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.marinaIds, ['lindon-marina']);
  assert.equal(loadedRanch.state.note, 'Rinse gear by the fenced yard.');
  assert.equal(loadedRanch.state.window, 'spring_cold_water_shock_watch');
  assert.equal(loadedRanch.state.style, 'valley_lake_sailing');
  assert.equal(loadedRanch.state.group, 2);
  assert.equal(loadedRanch.state.calmMorning, false);

  store.setItem(`${BOATING_STORAGE_PREFIX}:lindon`, '{');
  const corrupt = loadBoatingPlan(store, 'lindon', 6);
  assert.equal(corrupt.saved, false);
  assert.equal(corrupt.state.house, 'lindon');
  assert.equal(corrupt.state.window, 'summer_prime_marina_season');
  assert.equal(corrupt.state.style, 'mountain_reservoir_pontoon');
  assert.deepEqual(corrupt.state.marinaIds, []);
  assert.equal(corrupt.state.group, DEFAULT_BOATING_GROUP);
  assert.equal(corrupt.state.calmMorning, false);
  assert.equal(loadBoatingPlan(store, 'lindon', 1).state.window, 'winter_ice_and_closed_ramps');
  assert.equal(loadBoatingPlan(store, 'lindon', 1).state.style, 'mountain_reservoir_pontoon');
  assert.equal(loadBoatingPlan(store, 'lindon', 5).state.window, 'spring_cold_water_shock_watch');
  assert.equal(loadBoatingPlan(store, 'lindon', 5).state.style, 'mountain_reservoir_pontoon');
  store.setItem(`${BOATING_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadBoatingPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${BOATING_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadBoatingPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${BOATING_STORAGE_PREFIX}:lindon`, '   ');
  assert.equal(loadBoatingPlan(store, 'lindon', 10).saved, false);
  assert.equal(loadBoatingPlan(store, 'lindon', 10).state.window, 'autumn_crisp_sunset_cruises');
  assert.equal(loadBoatingPlan(store, 'lindon', 10).state.style, 'valley_lake_sailing');
  store.setItem(
    `${BOATING_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', marinaIds: ['lindon-marina'], note: 'wrong house' }),
  );
  assert.equal(loadBoatingPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadBoatingPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadBoatingPlan(store, 'lindon', 3).state.window, 'winter_ice_and_closed_ramps');
  store.setItem(
    `${BOATING_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 2, house: 'lindon', marinaIds: ['deer-creek'] }),
  );
  assert.equal(loadBoatingPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadBoatingPlan(store, 'lindon', 11).state.window, 'autumn_crisp_sunset_cruises');
  store.setItem(`${BOATING_STORAGE_PREFIX}:lindon`, 'x'.repeat(BOATING_STORAGE_LIMIT + 1));
  assert.equal(loadBoatingPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadBoatingPlan(store, 'lindon', 7).state.window, 'summer_prime_marina_season');
  assert.equal(loadBoatingPlan(store, 'river', 8).saved, true);
  assert.equal(loadBoatingPlan(store, 'ranch', 4).saved, true);

  const reset = resetBoatingPlan(store, 'river', 4);
  assert.equal(store.getItem(`${BOATING_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.window, 'spring_cold_water_shock_watch');
  assert.equal(reset.style, 'mountain_reservoir_pontoon');
  assert.deepEqual(reset.marinaIds, []);
  assert.equal(store.getItem(`${BOATING_STORAGE_PREFIX}:ranch`)?.includes('lindon-marina'), true);
  assert.equal(store.getItem(`${BOATING_STORAGE_PREFIX}:ranch`)?.includes('deer-creek'), false);

  const blocked: BoatingStorage = {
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
  assert.equal(loadBoatingPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(loadBoatingPlan(blocked, 'ranch', 8).state.window, 'summer_prime_marina_season');
  assert.equal(saveBoatingPlan(blocked, { house: 'ranch', group: 2 }).group, 2);
  assert.equal(resetBoatingPlan(blocked, 'ranch', 1).window, 'winter_ice_and_closed_ramps');
  assert.equal(saveBoatingPlan(null, { house: 'lindon', group: 3 }).group, 3);
  assert.equal(loadBoatingPlan(null, 'together', 10).state.window, 'autumn_crisp_sunset_cruises');
  assert.equal(loadBoatingPlan(null, 'together', 10).state.style, 'valley_lake_sailing');
});

test('SSR render exposes the boating and marina guide for every stay scope', () => {
  for (const house of HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-boating-marinas-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="summer_prime_marina_season"/);
    assert.match(html, /data-style="mountain_reservoir_pontoon"/);
    assert.match(html, /data-calm="no"/);
    assert.match(html, /data-ramp="no"/);
    assert.match(html, /data-cold="no"/);
    assert.match(html, new RegExp(`data-storage-key="${BOATING_STORAGE_PREFIX}:${house}"`));
    assert.match(html, new RegExp(`data-max="${maxBoatingGroup(house)}"`));
    assert.match(html, new RegExp(`data-group="${DEFAULT_BOATING_GROUP}"`));
    assert.match(html, /data-bot="utah-boating-copy"/);
    assert.match(html, /data-bot="utah-boating-reset"/);
    assert.match(html, /data-bot="utah-boating-sheet"/);
    assert.match(html, /data-bot="utah-boating-rules"/);
    assert.match(html, /data-bot="utah-boating-stay-rhythm"/);
    assert.match(html, /data-bot="utah-boating-safety-notice"/);
    assert.match(html, /data-bot="utah-boating-pack-swimwear"/);
    assert.match(html, /data-bot="utah-boating-calm"/);
    assert.match(html, /Copy Boating &amp; Marina Day Sheet/);
    assert.match(html, /Reset this house/);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn));
    assert.ok(html.includes(quietHoursSentence(house === 'together' ? 'river' : house)));
    assert.ok(html.includes(BOATING_SAFETY_NOTICE));
    assert.match(html, /data-bot="utah-boating-marina-deer-creek"/);
    assert.match(html, /data-bot="utah-boating-map-deer-creek"/);
    assert.doesNotMatch(html, /data-bot="utah-boating-marina-jordanelle-hailstone"/);
    assert.doesNotMatch(html, /data-bot="utah-boating-marina-lindon-marina"/);
    const deerCreek = BOATING_MARINAS.find((marina) => marina.id === 'deer-creek');
    assert.ok(deerCreek);
    assert.ok(html.includes(deerCreek.mapsUrl.replaceAll('&', '&amp;')));
    assert.match(html, /google\.com\/maps\/search/);
    assert.doesNotMatch(html, /data-bot="utah-boating-ramp-notice"/);
    assert.doesNotMatch(html, /data-bot="utah-boating-cold-notice"/);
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
  assert.match(together, /game room/);
  assert.match(together, /pool table/);
  assert.match(together, /detached casita/);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station/);

  const river = renderHouse('river', 7);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /hot tub/);
  assert.match(river, /US-189/);
  assert.match(river, /life vests/);
  assert.match(river, /tow ropes/);
  assert.match(river, /beach towels/);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch|coffee station/,
  );

  const ranch = renderHouse('ranch', 7);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /game room/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /arcade/);
  assert.match(ranch, /Lindon Marina/);
  assert.match(ranch, /Utah Lake State Park/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace|riverfront|riverbank|coffee station/);

  const lindon = renderHouse('lindon', 7);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /Swimwear for the off-site lake and marina day only/);
  assert.match(lindon, /Life jackets and life vests for the off-site lake and marina day only/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|pergola|casita|heated game garage/);

  const winter = renderHouse('river', 1);
  assert.match(winter, /data-window="winter_ice_and_closed_ramps"/);
  assert.match(winter, /data-ramp="yes"/);
  assert.match(winter, /data-cold="no"/);
  assert.match(winter, /data-bot="utah-boating-ramp-notice"/);
  assert.match(winter, /closed launch ramps/);
  assert.match(winter, /ice/);
  assert.doesNotMatch(winter, /data-bot="utah-boating-cold-notice"/);

  const spring = renderHouse('ranch', 4);
  assert.match(spring, /data-window="spring_cold_water_shock_watch"/);
  assert.match(spring, /data-style="mountain_reservoir_pontoon"/);
  assert.match(spring, /data-cold="yes"/);
  assert.match(spring, /data-ramp="no"/);
  assert.match(spring, /data-bot="utah-boating-cold-notice"/);
  assert.match(spring, /cold-water shock/);
  assert.match(spring, /water temperatures/);
  assert.doesNotMatch(spring, /data-bot="utah-boating-ramp-notice"/);

  const autumn = renderHouse('lindon', 10);
  assert.match(autumn, /data-window="autumn_crisp_sunset_cruises"/);
  assert.match(autumn, /data-style="valley_lake_sailing"/);
  assert.match(autumn, /data-bot="utah-boating-marina-lindon-marina"/);
  assert.match(autumn, /calm sunset sailing/);
  assert.doesNotMatch(autumn, /data-bot="utah-boating-marina-deer-creek"/);
  assert.doesNotMatch(autumn, /data-ramp="yes"/);
  assert.doesNotMatch(autumn, /data-cold="yes"/);

  const fallback = renderToStaticMarkup(createElement(UtahBoatingMarinasGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-window="summer_prime_marina_season"/);
  assert.match(fallback, /data-style="mountain_reservoir_pontoon"/);
  assert.match(fallback, /data-bot="utah-boating-marinas-guide"/);
  assert.match(UI_SOURCE, /export type BoatingHouseScope = HouseId \| 'together'/);
  assert.match(UI_SOURCE, /export type UtahBoatingMarinasGuideProps = \{ house\?: BoatingHouseScope; month\?: number \}/);
  assert.match(
    UI_SOURCE,
    /export function UtahBoatingMarinasGuide\(\{ house = 'together', month \}: UtahBoatingMarinasGuideProps\)/,
  );
});
