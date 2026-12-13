import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahSnowPlayGuide } from '../components/UtahSnowPlayGuide.tsx';
import {
  AGE_DETAIL,
  AGE_LABEL,
  CATEGORY_DETAIL,
  CATEGORY_LABEL,
  DEFAULT_SNOW_PLAY_GROUP,
  PEAKS_ICE_ID,
  SNOW_PLAY_AGES,
  SNOW_PLAY_AVALANCHE_URL,
  SNOW_PLAY_CATEGORY_FILTERS,
  SNOW_PLAY_COPY_LABEL,
  SNOW_PLAY_GUIDE_DECK,
  SNOW_PLAY_GUIDE_HEADING,
  SNOW_PLAY_HOUSE_LABEL,
  SNOW_PLAY_HOUSE_TITLE,
  SNOW_PLAY_RESET_LABEL,
  SNOW_PLAY_SAFETY_NOTICE,
  SNOW_PLAY_SAFETY_TITLE,
  SNOW_PLAY_STORAGE_PREFIX,
  SNOW_PLAY_UDOT_URL,
  SNOW_PLAY_WINDOWS,
  UTAH_SNOW_PLAY_SPOTS,
  WINDOW_COPY,
  buildSnowPlayPlan,
  defaultSnowPlayState,
  formatSnowPlaySheet,
  houseSnowPlayDrying,
  houseSnowPlayRules,
  loadSnowPlayPlan,
  maxSnowPlayGroup,
  monthToSnowPlayWindow,
  orderedSnowPlaySpots,
  publishedStayRhythm,
  resetSnowPlayPlan,
  saveSnowPlayPlan,
  scrubSnowPlayNote,
  snowGearLines,
  snowPlayHouses,
  snowPlayMapsSearchUrl,
  snowPlayStayFacts,
  snowPlayStorageKey,
  type SnowPlayHouseScope,
  type SnowPlayStorage,
} from './utah-snow-play.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-snow-play.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(fileURLToPath(new URL('../components/UtahSnowPlayGuide.tsx', import.meta.url)), 'utf8');

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.\s]\d{3}\b|\+\d{10,15}\b/;
const PRICE = /\$|\b(?:dollars|usd)\b/i;
const RATING = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const VENUE_HOURS = /\bopen\s+(?:daily|from|until|at)\b|\bcloses?\s+at\b|\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i;
const ADDRESS = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;
const SECRET = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

function memoryStore(): SnowPlayStorage & { data: Map<string, string> } {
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

function guestCorpus(house: SnowPlayHouseScope): string {
  return [
    SNOW_PLAY_HOUSE_LABEL[house],
    SNOW_PLAY_HOUSE_TITLE[house],
    houseSnowPlayDrying(house),
    SNOW_PLAY_SAFETY_TITLE,
    SNOW_PLAY_SAFETY_NOTICE,
    SNOW_PLAY_GUIDE_DECK,
    SNOW_PLAY_GUIDE_HEADING,
    SNOW_PLAY_COPY_LABEL,
    SNOW_PLAY_RESET_LABEL,
    ...SNOW_PLAY_WINDOWS.flatMap((id) => [WINDOW_COPY[id].label, WINDOW_COPY[id].detail]),
    ...SNOW_PLAY_CATEGORY_FILTERS.flatMap((id) => [CATEGORY_LABEL[id], CATEGORY_DETAIL[id]]),
    ...SNOW_PLAY_AGES.flatMap((id) => [AGE_LABEL[id], AGE_DETAIL[id]]),
    ...UTAH_SNOW_PLAY_SPOTS.flatMap((spot) => [spot.name, spot.area, spot.tag, spot.cue, spot.mapsQuery, spot.mapsUrl]),
    ...snowGearLines(house, DEFAULT_SNOW_PLAY_GROUP).map((line) => line.label),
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

function renderHouse(house: SnowPlayHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahSnowPlayGuide, { house, month }));
}

test('monthToSnowPlayWindow maps peak winter, early and late snow, and warm-month off-season', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(monthToSnowPlayWindow(month), 'peak_winter', `month ${month}`);
  for (const month of [11, 4]) assert.equal(monthToSnowPlayWindow(month), 'early_late_snow', `month ${month}`);
  for (const month of [5, 6, 7, 8, 9, 10]) {
    assert.equal(monthToSnowPlayWindow(month), 'off_season_planning', `month ${month}`);
  }
  assert.equal(monthToSnowPlayWindow(), 'peak_winter');
  assert.equal(monthToSnowPlayWindow(undefined), 'peak_winter');
  assert.equal(monthToSnowPlayWindow(0), 'peak_winter');
  assert.equal(monthToSnowPlayWindow(13), 'peak_winter');
  assert.equal(monthToSnowPlayWindow(6.5), 'peak_winter');
  assert.equal(monthToSnowPlayWindow(Number.NaN), 'peak_winter');
  assert.equal(monthToSnowPlayWindow(Number.POSITIVE_INFINITY), 'peak_winter');
  assert.match(WINDOW_COPY.off_season_planning.detail, /off-season/);
  assert.match(WINDOW_COPY.off_season_planning.detail, /winter-planning/);
  assert.match(WINDOW_COPY.off_season_planning.detail, /May.October/);
  assert.match(WINDOW_COPY.off_season_planning.detail, /Peaks Ice Arena/);
  assert.match(WINDOW_COPY.off_season_planning.detail, /year-round indoor skating/i);
  assert.doesNotMatch(WINDOW_COPY.peak_winter.detail, /off-season|winter-planning/);
  assert.doesNotMatch(WINDOW_COPY.early_late_snow.detail, /off-season|winter-planning/);
});

test('group size clamps to published sleeps and together leaves Lindon out', () => {
  assert.match(LIB_SOURCE, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(LIB_SOURCE, /quietHoursSentence/);
  assert.equal(maxSnowPlayGroup('river'), SLEEPS.river);
  assert.equal(maxSnowPlayGroup('ranch'), SLEEPS.ranch);
  assert.equal(maxSnowPlayGroup('lindon'), SLEEPS.lindon);
  assert.equal(maxSnowPlayGroup('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(snowPlayHouses('together'), ['river', 'ranch']);
  assert.deepEqual(snowPlayHouses('lindon'), ['lindon']);
  assert.equal(snowPlayHouses('together').includes('lindon'), false);

  for (const house of HOUSES) {
    const cap = maxSnowPlayGroup(house);
    assert.equal(buildSnowPlayPlan(house, 0, 'peak_winter').groupSize, 1);
    assert.equal(buildSnowPlayPlan(house, -4, 'peak_winter').groupSize, 1);
    assert.equal(buildSnowPlayPlan(house, Number.NaN, 'peak_winter').groupSize, 1);
    assert.equal(buildSnowPlayPlan(house, Number.POSITIVE_INFINITY, 'peak_winter').groupSize, 1);
    const topped = buildSnowPlayPlan(house, cap + SLEEPS.lindon, 'peak_winter');
    assert.equal(topped.groupSize, cap);
    assert.equal(topped.maxGroup, cap);
    assert.equal(topped.gear.find((line) => line.id === 'helmets')?.count, cap);
    assert.equal(topped.vehicles, Math.max(1, Math.ceil(cap / 4)));
  }

  assert.equal(buildSnowPlayPlan('river', 4.9, 'peak_winter').groupSize, 4);
  assert.equal(buildSnowPlayPlan('river', 1, 'peak_winter').vehicles, 1);
  assert.equal(buildSnowPlayPlan('river', 5, 'early_late_snow').vehicles, 2);
  assert.equal(defaultSnowPlayState('lindon', 1).groupSize, DEFAULT_SNOW_PLAY_GROUP);
  assert.equal(snowGearLines('lindon', 3).some((line) => line.id === 'swimwear'), false);
  assert.equal(snowGearLines('lindon', 3).find((line) => line.id === 'cocoa')?.count, 3);
  assert.match(snowGearLines('river', 3).map((line) => line.label).join(' '), /barrel sauna/);
  assert.match(snowGearLines('ranch', 3).map((line) => line.label).join(' '), /pergola hot tub/);
  assert.doesNotMatch(snowGearLines('ranch', 3).map((line) => line.label).join(' '), /sauna/);
  assert.match(snowGearLines('together', 3).map((line) => line.label).join(' '), /hot tub warm-up/);
  assert.equal(snowGearLines('together', SLEEPS_TOGETHER + 1).find((line) => line.id === 'helmets')?.count, SLEEPS_TOGETHER);
});

test('house rules keep River garage and soak, Ranch fireplace and pergola, Lindon porch and stone fireplace', () => {
  const river = houseSnowPlayDrying('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /heated game garage/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /traction/);
  assert.match(river, /tires/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/);

  const ranch = houseSnowPlayDrying('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /game room/);
  assert.match(ranch, /casita/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|riverfront|riverbank|heated game garage|covered porch|stone fireplace|Lindon House/);

  const lindon = houseSnowPlayDrying('lindon');
  assert.match(lindon, /Lindon valley/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee/);
  assert.match(lindon, /cocoa/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|swimwear|pergola|casita|heated game garage/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const facts = snowPlayStayFacts(house);
    assert.equal(facts.length, 1);
    assert.equal(facts[0]?.checkIn, houseStay(house).checkIn);
    assert.equal(facts[0]?.checkOut, houseStay(house).checkOut);
    assert.equal(facts[0]?.quietHours, quietHoursSentence(house));
    assert.match(publishedStayRhythm(house), new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(houseSnowPlayRules(house), new RegExp(quietHoursSentence(house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('together pairs River and Ranch only', () => {
  const drying = houseSnowPlayDrying('together');
  const facts = snowPlayStayFacts('together');
  assert.match(drying, /River House/);
  assert.match(drying, /Utah Mountain Ranch|the Ranch/);
  assert.match(drying, /Lindon House is not part of this stay/);
  assert.match(drying, /heated game garage/);
  assert.match(drying, /barrel sauna/);
  assert.match(drying, /brick fireplace/);
  assert.match(drying, /pergola hot tub/);
  assert.match(drying, /fenced yard/);
  assert.match(drying, /traction/);
  assert.doesNotMatch(drying, /covered porch|stone fireplace/);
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
  assert.equal(maxSnowPlayGroup('together'), SLEEPS.river + SLEEPS.ranch);
});

test('safety and traction notice is on every sheet and every stay', () => {
  for (const house of HOUSES) {
    const sheet = formatSnowPlaySheet(defaultSnowPlayState(house, 1));
    const html = renderHouse(house, 1);
    assert.match(sheet, new RegExp(SNOW_PLAY_SAFETY_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(sheet.includes(SNOW_PLAY_SAFETY_NOTICE), house);
    assert.match(sheet, /groomed, designated tubing lanes/);
    assert.match(sheet, /roads, parking lots, fences, or riverbanks/);
    assert.match(sheet, /utahavalanchecenter\.org/);
    assert.match(sheet, /udottraffic\.utah\.gov/);
    assert.match(sheet, /Provo Canyon/);
    assert.match(sheet, /Wasatch Back/);
    assert.match(sheet, /waterproof layers, mittens, and helmets/i);
    assert.ok(html.includes(SNOW_PLAY_SAFETY_NOTICE), house);
    assert.match(html, /data-bot="utah-snow-play-safety-notice"/);
    assert.match(html, new RegExp(`href="${SNOW_PLAY_AVALANCHE_URL}"`));
    assert.match(html, new RegExp(`href="${SNOW_PLAY_UDOT_URL}"`));
    assert.match(html, /data-bot="utah-snow-play-avalanche"/);
    assert.match(html, /data-bot="utah-snow-play-udot"/);
  }
});

test('map links are Google searches and guest copy invents no prices, phones, hours, ratings, or booking pitches', () => {
  assert.equal(UTAH_SNOW_PLAY_SPOTS.length, 7);
  const names = UTAH_SNOW_PLAY_SPOTS.map((spot) => spot.name).join('\n');
  assert.match(names, /Soldier Hollow Nordic Center/);
  assert.match(names, /Midway Ice Rink/);
  assert.match(names, /Woodward Park City/);
  assert.match(names, /Peaks Ice Arena/);
  assert.match(names, /Sundance Nordic Center/);
  assert.match(names, /Wasatch Mountain State Park/);
  assert.match(names, /Uinta-Wasatch-Cache/);
  for (const spot of UTAH_SNOW_PLAY_SPOTS) {
    assert.equal(spot.mapsUrl, snowPlayMapsSearchUrl(spot.mapsQuery));
    assert.equal(spot.mapsUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.mapsQuery)}`);
    assert.match(spot.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(spot.mapsUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(/\d/.test(spot.mapsQuery), false);
  }
  assert.equal(UTAH_SNOW_PLAY_SPOTS.find((spot) => spot.id === PEAKS_ICE_ID)?.yearRound, true);
  assert.equal(UTAH_SNOW_PLAY_SPOTS.filter((spot) => spot.yearRound).length, 1);

  for (const house of HOUSES) {
    const corpus = guestCorpus(house);
    assert.deepEqual(guardProblems(corpus, true), [], house);
    const html = renderHouse(house, 2);
    assert.deepEqual(guardProblems(html), [], house);
    assert.doesNotMatch(html, BOOKING);
  }
  assert.doesNotMatch(LIB_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(UI_SOURCE, /book now|instantly book|pay now|we will charge/i);
});

test('category and age filters shortlist spots and warm months put Peaks first', () => {
  assert.deepEqual(
    orderedSnowPlaySpots('river', 'all', 'all_ages', 'peak_winter').map((spot) => spot.id),
    [
      'sundance-nordic-snowshoe',
      PEAKS_ICE_ID,
      'soldier-hollow-tubing',
      'wasatch-mountain-snowshoe',
      'midway-ice-rink',
      'uinta-wasatch-cache-trails',
      'woodward-park-city-tubing',
    ],
  );
  assert.deepEqual(orderedSnowPlaySpots('river', 'tubing_hill', 'all_ages', 'peak_winter').map((spot) => spot.id), [
    'soldier-hollow-tubing',
    'woodward-park-city-tubing',
  ]);
  assert.deepEqual(orderedSnowPlaySpots('lindon', 'indoor_ice_backup', 'all_ages', 'off_season_planning').map((spot) => spot.id), [
    PEAKS_ICE_ID,
  ]);
  assert.deepEqual(orderedSnowPlaySpots('river', 'tubing_hill', 'active_snowshoe', 'peak_winter'), []);

  const kids = orderedSnowPlaySpots('ranch', 'all', 'kids_toddlers', 'peak_winter').map((spot) => spot.id);
  assert.equal(kids.includes('sundance-nordic-snowshoe'), false);
  assert.equal(kids.includes('wasatch-mountain-snowshoe'), false);
  assert.equal(kids.includes('soldier-hollow-tubing'), true);
  assert.equal(kids.includes('midway-ice-rink'), true);
  assert.equal(kids.includes(PEAKS_ICE_ID), true);
  assert.equal(kids.includes('uinta-wasatch-cache-trails'), true);

  const active = orderedSnowPlaySpots('together', 'all', 'active_snowshoe', 'early_late_snow').map((spot) => spot.id);
  assert.equal(active.includes('soldier-hollow-tubing'), false);
  assert.equal(active.includes('woodward-park-city-tubing'), false);
  assert.equal(active.includes('midway-ice-rink'), false);
  assert.equal(active.includes('sundance-nordic-snowshoe'), true);
  assert.equal(active.includes('wasatch-mountain-snowshoe'), true);
  assert.equal(active.includes(PEAKS_ICE_ID), true);

  assert.equal(orderedSnowPlaySpots('river', 'all', 'all_ages', 'off_season_planning')[0]?.id, PEAKS_ICE_ID);
  assert.equal(orderedSnowPlaySpots('lindon', 'all', 'kids_toddlers', 'off_season_planning')[0]?.id, PEAKS_ICE_ID);
});

test('note scrubber removes secrets, phones, prices, booking pitches, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubSnowPlayNote(
      'river',
      'Dry the sleds in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. The fenced yard and the pool table and the arcade belong elsewhere.',
    ),
    'Dry the sleds in the heated game garage.',
  );
  assert.equal(
    scrubSnowPlayNote('river', 'Warm up in the barrel sauna. The casita and the pergola are a different house. Instantly book a lane.'),
    'Warm up in the barrel sauna.',
  );
  assert.equal(
    scrubSnowPlayNote('ranch', 'Brush snow in the fenced yard. Use the barrel sauna. The riverfront is a different house. Pay now.'),
    'Brush snow in the fenced yard.',
  );
  assert.equal(
    scrubSnowPlayNote(
      'lindon',
      'Make cocoa at the coffee station. Pack swimwear for the hot tub. The barrel sauna is the other house. A jar was 12 dollars.',
    ),
    'Make cocoa at the coffee station.',
  );
  assert.equal(
    scrubSnowPlayNote(
      'together',
      'Warm up in the barrel sauna. The Lindon House covered porch is a different stay. The stone fireplace is a different house. Meet at 9:00 am. June 14 was only a guess.',
    ),
    'Warm up in the barrel sauna.',
  );
  assert.equal(scrubSnowPlayNote('lindon', `Bring mittens. The snack was ${dollar}4.`), 'Bring mittens.');
  assert.equal(scrubSnowPlayNote('river', 'Bring mittens. Skip the 5-star review. We will charge the group.'), 'Bring mittens.');
  assert.equal(scrubSnowPlayNote('ranch', 'Bring mittens. guest@example.com is not for the sheet.'), 'Bring mittens.');
  assert.equal(scrubSnowPlayNote('lindon', 'Call (801) 555-0199 or 801-555-0100.'), '');
  assert.equal(scrubSnowPlayNote('river', 801), '');
  assert.equal(scrubSnowPlayNote('river', null), '');
  const long = scrubSnowPlayNote('river', 'Mittens '.repeat(300));
  assert.ok(long.length <= 800);
  assert.match(long, /Mittens/);
});

test('localStorage stays per house and corrupt JSON recovers to the month window', () => {
  const store = memoryStore();
  assert.equal(snowPlayStorageKey('river'), `${SNOW_PLAY_STORAGE_PREFIX}:river`);
  assert.equal(snowPlayStorageKey('ranch'), `${SNOW_PLAY_STORAGE_PREFIX}:ranch`);
  assert.notEqual(snowPlayStorageKey('river'), snowPlayStorageKey('lindon'));
  assert.notEqual(snowPlayStorageKey('together'), snowPlayStorageKey('ranch'));

  saveSnowPlayPlan(store, {
    house: 'river',
    spotIds: [PEAKS_ICE_ID, 'not-a-spot'],
    groupSize: 80,
    category: 'tubing_hill',
    age: 'kids_toddlers',
    window: 'peak_winter',
    note: 'Dry the sleds. Call 801-555-0199.',
  });
  saveSnowPlayPlan(store, {
    house: 'ranch',
    spotIds: ['soldier-hollow-tubing'],
    groupSize: 2,
    window: 'early_late_snow',
    note: 'Fenced yard snowman.',
    month: 4,
  });

  const rawRiver = store.getItem(`${SNOW_PLAY_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes(PEAKS_ICE_ID), true);
  assert.equal(rawRiver?.includes('not-a-spot'), false);
  assert.equal(rawRiver?.includes('801'), false);
  assert.equal(store.getItem(`${SNOW_PLAY_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${SNOW_PLAY_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadSnowPlayPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.window, 'peak_winter');
  assert.equal(loadedRiver.state.groupSize, SLEEPS.river);
  assert.deepEqual(loadedRiver.state.spotIds, [PEAKS_ICE_ID]);
  assert.equal(loadedRiver.state.age, 'kids_toddlers');
  assert.equal(loadedRiver.state.note, 'Dry the sleds.');
  assert.equal(loadedRiver.state.house, 'river');

  const loadedRanch = loadSnowPlayPlan(store, 'ranch', 1);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.spotIds, ['soldier-hollow-tubing']);
  assert.equal(loadedRanch.state.note, 'Fenced yard snowman.');
  assert.equal(loadedRanch.state.window, 'early_late_snow');
  assert.equal(loadedRanch.state.groupSize, 2);

  store.setItem(`${SNOW_PLAY_STORAGE_PREFIX}:lindon`, '{');
  const corrupt = loadSnowPlayPlan(store, 'lindon', 6);
  assert.equal(corrupt.saved, false);
  assert.equal(corrupt.state.house, 'lindon');
  assert.equal(corrupt.state.window, 'off_season_planning');
  assert.deepEqual(corrupt.state.spotIds, []);
  assert.equal(corrupt.state.groupSize, DEFAULT_SNOW_PLAY_GROUP);
  store.setItem(`${SNOW_PLAY_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadSnowPlayPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${SNOW_PLAY_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadSnowPlayPlan(store, 'lindon', 9).saved, false);
  store.setItem(
    `${SNOW_PLAY_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', spotIds: ['soldier-hollow-tubing'], note: 'wrong house' }),
  );
  assert.equal(loadSnowPlayPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadSnowPlayPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadSnowPlayPlan(store, 'lindon', 3).state.window, 'peak_winter');
  store.setItem(`${SNOW_PLAY_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 2, house: 'lindon', spotIds: [PEAKS_ICE_ID] }));
  assert.equal(loadSnowPlayPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadSnowPlayPlan(store, 'lindon', 11).state.window, 'early_late_snow');
  store.setItem(`${SNOW_PLAY_STORAGE_PREFIX}:lindon`, 'x'.repeat(20001));
  assert.equal(loadSnowPlayPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadSnowPlayPlan(store, 'lindon', 7).state.window, 'off_season_planning');
  assert.equal(loadSnowPlayPlan(store, 'river', 8).saved, true);

  const reset = resetSnowPlayPlan(store, 'river', 4);
  assert.equal(store.getItem(`${SNOW_PLAY_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.window, 'early_late_snow');
  assert.deepEqual(reset.spotIds, []);
  assert.equal(store.getItem(`${SNOW_PLAY_STORAGE_PREFIX}:ranch`)?.includes('soldier-hollow-tubing'), true);

  const blocked: SnowPlayStorage = {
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
  assert.equal(loadSnowPlayPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(loadSnowPlayPlan(blocked, 'ranch', 8).state.window, 'off_season_planning');
  assert.equal(saveSnowPlayPlan(blocked, { house: 'ranch', groupSize: 2 }).groupSize, 2);
  assert.equal(resetSnowPlayPlan(blocked, 'ranch', 1).window, 'peak_winter');
  assert.equal(saveSnowPlayPlan(null, { house: 'lindon', groupSize: 3 }).groupSize, 3);
  assert.equal(loadSnowPlayPlan(null, 'together', 10).state.window, 'off_season_planning');
});

test('SSR render exposes the snow-play guide for every stay scope', () => {
  for (const house of HOUSES) {
    const html = renderHouse(house, 1);
    const plan = buildSnowPlayPlan(house, DEFAULT_SNOW_PLAY_GROUP, 'peak_winter');
    assert.match(html, /data-bot="utah-snow-play-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="peak_winter"/);
    assert.match(html, /data-off-season="no"/);
    assert.match(html, new RegExp(`data-storage-key="${SNOW_PLAY_STORAGE_PREFIX}:${house}"`));
    assert.match(html, new RegExp(`data-max="${maxSnowPlayGroup(house)}"`));
    assert.match(html, new RegExp(`data-group="${DEFAULT_SNOW_PLAY_GROUP}"`));
    assert.match(html, new RegExp(`data-helmets="${plan.gear.find((line) => line.id === 'helmets')?.count}"`));
    assert.match(html, /data-bot="utah-snow-play-copy"/);
    assert.match(html, /data-bot="utah-snow-play-reset"/);
    assert.match(html, /data-bot="utah-snow-play-sheet"/);
    assert.match(html, /data-bot="utah-snow-play-rules"/);
    assert.match(html, /data-bot="utah-snow-play-stay-rhythm"/);
    assert.match(html, /Copy Snow-Play Day Sheet/);
    assert.match(html, />Reset</);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn));
    assert.ok(html.includes(quietHoursSentence(house === 'together' ? 'river' : house)));
    assert.ok(html.includes(SNOW_PLAY_SAFETY_NOTICE));
    for (const spot of UTAH_SNOW_PLAY_SPOTS) {
      assert.match(html, new RegExp(`data-bot="utah-snow-play-spot-${spot.id}"`));
      assert.match(html, new RegExp(`data-bot="utah-snow-play-map-${spot.id}"`));
      assert.ok(html.includes(spot.mapsUrl.replaceAll('&', '&amp;')), spot.id);
    }
  }

  const together = renderHouse('together', 1);
  assert.match(together, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(together, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /brick fireplace/);
  assert.match(together, /pergola hot tub/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/);

  const river = renderHouse('river', 1);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /data-gear="swimwear"/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/);

  const ranch = renderHouse('ranch', 1);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /data-gear="swimwear"/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace/);

  const lindon = renderHouse('lindon', 1);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /cocoa/i);
  assert.match(lindon, /data-gear="cocoa"/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room|pergola|heated game garage/);

  const fallback = renderToStaticMarkup(createElement(UtahSnowPlayGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-window="peak_winter"/);
  assert.match(fallback, /data-bot="utah-snow-play-guide"/);
  assert.match(UI_SOURCE, /export type UtahSnowPlayGuideProps = \{ house\?: SnowPlayHouseScope; month\?: number \}/);
  assert.match(
    UI_SOURCE,
    /export function UtahSnowPlayGuide\(\{ house = 'together', month \}: UtahSnowPlayGuideProps\)/,
  );
});

test('warm months flag off-season planning and highlight year-round indoor skating', () => {
  const july = renderHouse('river', 7);
  assert.match(july, /data-window="off_season_planning"/);
  assert.match(july, /data-off-season="yes"/);
  assert.match(july, /data-month="7"/);
  assert.match(july, /data-bot="utah-snow-play-off-season"/);
  assert.match(july, /data-bot="utah-snow-play-indoor-highlight"/);
  assert.match(july, /off-season/);
  assert.match(july, /winter-planning/);
  assert.match(july, /May.October/);
  assert.match(july, /Peaks Ice Arena/);
  const peaksAt = july.indexOf('data-bot="utah-snow-play-spot-peaks-ice-arena"');
  const sundanceAt = july.indexOf('data-bot="utah-snow-play-spot-sundance-nordic-snowshoe"');
  assert.ok(peaksAt > 0 && peaksAt < sundanceAt);

  const january = renderHouse('ranch', 1);
  assert.match(january, /data-window="peak_winter"/);
  assert.match(january, /data-off-season="no"/);
  assert.doesNotMatch(january, /data-bot="utah-snow-play-off-season"/);
  assert.doesNotMatch(january, /data-bot="utah-snow-play-indoor-highlight"/);
  assert.doesNotMatch(january, /winter-planning/);
  assert.doesNotMatch(january, /is off-season for outdoor/);
  assert.match(january, /Peaks Ice Arena/);

  const april = renderHouse('lindon', 4);
  assert.match(april, /data-window="early_late_snow"/);
  assert.match(april, /data-off-season="no"/);
  assert.doesNotMatch(april, /winter-planning/);
  assert.doesNotMatch(april, /is off-season for outdoor/);

  const november = renderHouse('together', 11);
  assert.match(november, /data-window="early_late_snow"/);
  assert.match(november, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));

  for (const month of [5, 6, 8, 9, 10]) {
    const html = renderHouse('ranch', month);
    assert.match(html, /data-window="off_season_planning"/, `month ${month}`);
    assert.match(html, /off-season/);
    assert.match(html, /winter-planning/);
    assert.match(html, /data-bot="utah-snow-play-indoor-highlight"/);
  }

  const planning = formatSnowPlaySheet({ house: 'river', window: 'peak_winter', groupSize: 4 }, 8);
  assert.match(planning, /Window: Peak winter/);
  assert.match(planning, /off-season/);
  assert.match(planning, /winter-planning/);
  assert.match(planning, /Peaks Ice Arena/);
  assert.ok(planning.includes(SNOW_PLAY_SAFETY_NOTICE));
});

test('snow-play day sheet scales gear, drops Lindon swimwear, and keeps the safety notice', () => {
  const river = formatSnowPlaySheet({
    house: 'river',
    spotIds: ['soldier-hollow-tubing', PEAKS_ICE_ID],
    groupSize: 6,
    category: 'tubing_hill',
    age: 'kids_toddlers',
    window: 'peak_winter',
    note: 'Dry the sleds in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine.',
  });
  assert.match(river, /Snow-Play Day Sheet/);
  assert.match(river, /House: Provo Canyon River House/);
  assert.match(river, /Window: Peak winter/);
  assert.match(river, /Group size: 6/);
  assert.match(river, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(river, /Waterproof layers: 6/);
  assert.match(river, /Mittens: 6/);
  assert.match(river, /Tubing and sledding helmets: 6/);
  assert.match(river, /Swimwear for the hot tub and barrel sauna: 6/);
  assert.match(river, /Cars for winter roads: 2/);
  assert.match(river, /Soldier Hollow Nordic Center/);
  assert.match(river, /Peaks Ice Arena/);
  assert.match(river, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /Dry the sleds in the heated game garage/);
  assert.ok(river.includes(houseStay('river').checkIn));
  assert.ok(river.includes(quietHoursSentence('river')));
  assert.ok(river.includes(SNOW_PLAY_SAFETY_NOTICE));
  assert.match(river, /utahavalanchecenter\.org/);
  assert.match(river, /udottraffic\.utah\.gov/);
  assert.doesNotMatch(river, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.doesNotMatch(river, /off-season|winter-planning/);

  const ranch = formatSnowPlaySheet(defaultSnowPlayState('ranch', 7));
  assert.match(ranch, /off-season/);
  assert.match(ranch, /winter-planning/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /Swimwear for the pergola hot tub: 4/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage/);
  assert.ok(ranch.includes(SNOW_PLAY_SAFETY_NOTICE));

  const lindon = formatSnowPlaySheet({
    house: 'lindon',
    groupSize: SLEEPS.lindon + 9,
    window: 'peak_winter',
    note: 'Make cocoa by the stone fireplace.',
  });
  assert.match(lindon, new RegExp(`Group size: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Cocoa mugs at the kitchen coffee station: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Tubing and sledding helmets: ${SLEEPS.lindon}`));
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /Make cocoa by the stone fireplace/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room/);
  assert.ok(lindon.includes(SNOW_PLAY_SAFETY_NOTICE));
  assert.ok(lindon.includes(houseStay('lindon').checkOut));

  const together = formatSnowPlaySheet(defaultSnowPlayState('together', 11));
  assert.match(together, /Early and late snow/);
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /brick fireplace/);
  assert.match(together, new RegExp(`Overnight cap: ${SLEEPS_TOGETHER}`));
  assert.doesNotMatch(together, /covered porch|stone fireplace/);
  assert.doesNotMatch(together, new RegExp(`Overnight cap: ${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}`));
  assert.match(together, /None saved yet/);
  assert.match(together, /None yet/);
  assert.ok(together.includes(SNOW_PLAY_SAFETY_NOTICE));
});
