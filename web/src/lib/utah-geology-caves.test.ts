import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahGeologyCavesGuide } from '../components/UtahGeologyCavesGuide.tsx';
import {
  DEFAULT_GEOLOGY_GROUP,
  FILTER_COPY,
  GEOLOGY_CATEGORIES,
  GEOLOGY_CHECK_IDS,
  GEOLOGY_CHECK_LABEL,
  GEOLOGY_COPY_LABEL,
  GEOLOGY_ETHICS_NOTICE,
  GEOLOGY_ETHICS_TITLE,
  GEOLOGY_FILTERS,
  GEOLOGY_GUIDE_DECK,
  GEOLOGY_GUIDE_HEADING,
  GEOLOGY_HOUSE_LABEL,
  GEOLOGY_HOUSE_TITLE,
  GEOLOGY_NOTICES,
  GEOLOGY_RECREATION_URL,
  GEOLOGY_RESET_LABEL,
  GEOLOGY_SITES,
  GEOLOGY_STORAGE_LIMIT,
  GEOLOGY_STORAGE_PREFIX,
  GEOLOGY_STORAGE_VERSION,
  GEOLOGY_WINDOWS,
  WINDOW_COPY,
  buildGeologyPlan,
  clampGeologyGroup,
  defaultGeologyState,
  formatGeologySheet,
  geologyCaveHonesty,
  geologyEmptySiteNote,
  geologyGearLines,
  geologyHouses,
  geologyMapsSearchUrl,
  geologyStayFacts,
  geologyStorageKey,
  houseGeologyRules,
  houseGeologyStaging,
  isNearGeologySite,
  loadGeologyPlan,
  maxGeologyGroup,
  monthToGeologyWindow,
  orderedGeologySites,
  publishedStayRhythm,
  resetGeologyPlan,
  saveGeologyPlan,
  scrubGeologyNote,
  type GeologyHouseScope,
  type GeologyStorage,
} from './utah-geology-caves.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-geology-caves.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(
  fileURLToPath(new URL('../components/UtahGeologyCavesGuide.tsx', import.meta.url)),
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

function memoryStore(): GeologyStorage & { data: Map<string, string> } {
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

function guestCorpus(house: GeologyHouseScope): string {
  return [
    GEOLOGY_HOUSE_LABEL[house],
    GEOLOGY_HOUSE_TITLE[house],
    houseGeologyStaging(house),
    GEOLOGY_ETHICS_TITLE,
    GEOLOGY_ETHICS_NOTICE,
    GEOLOGY_GUIDE_DECK,
    GEOLOGY_GUIDE_HEADING,
    GEOLOGY_COPY_LABEL,
    GEOLOGY_RESET_LABEL,
    ...GEOLOGY_WINDOWS.flatMap((id) => [WINDOW_COPY[id].label, WINDOW_COPY[id].detail]),
    ...GEOLOGY_FILTERS.flatMap((id) => [FILTER_COPY[id].label, FILTER_COPY[id].detail]),
    ...GEOLOGY_CHECK_IDS.map((id) => GEOLOGY_CHECK_LABEL[id]),
    ...GEOLOGY_SITES.flatMap((site) => [site.name, site.area, site.summary, site.mapsQuery, site.mapsUrl]),
    ...geologyGearLines(house, DEFAULT_GEOLOGY_GROUP).map((line) => line.label),
    geologyEmptySiteNote('limestone_cave', 'winter_indoor_fossils_and_canyon_strata', false),
    geologyEmptySiteNote('west_desert_rockhounding', 'cave_season_open', true),
    geologyEmptySiteNote('all', 'winter_indoor_fossils_and_canyon_strata', false),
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

function renderHouse(house: GeologyHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahGeologyCavesGuide, { house, month }));
}

test('monthToGeologyWindow maps the cave season, shoulder snow check, and winter Timpanogos closure', () => {
  for (const month of [6, 7, 8, 9]) assert.equal(monthToGeologyWindow(month), 'cave_season_open', `month ${month}`);
  for (const month of [4, 5, 10, 11]) assert.equal(monthToGeologyWindow(month), 'shoulder_snow_check', `month ${month}`);
  for (const month of [12, 1, 2, 3]) {
    assert.equal(monthToGeologyWindow(month), 'winter_indoor_fossils_and_canyon_strata', `month ${month}`);
  }
  assert.equal(monthToGeologyWindow(), 'cave_season_open');
  assert.equal(monthToGeologyWindow(undefined), 'cave_season_open');
  assert.equal(monthToGeologyWindow(0), 'cave_season_open');
  assert.equal(monthToGeologyWindow(13), 'cave_season_open');
  assert.equal(monthToGeologyWindow(6.5), 'cave_season_open');
  assert.equal(monthToGeologyWindow(Number.NaN), 'cave_season_open');
  assert.equal(monthToGeologyWindow(Number.POSITIVE_INFINITY), 'cave_season_open');

  assert.match(WINDOW_COPY.cave_season_open.detail, /Timpanogos Cave/);
  assert.match(WINDOW_COPY.cave_season_open.detail, /American Fork Canyon/);
  assert.match(WINDOW_COPY.cave_season_open.detail, /Recreation\.gov/);
  assert.match(WINDOW_COPY.cave_season_open.detail, /cool even in midsummer/);
  assert.doesNotMatch(WINDOW_COPY.cave_season_open.detail, /winter closure/);

  assert.match(WINDOW_COPY.shoulder_snow_check.detail, /snow/i);
  assert.match(WINDOW_COPY.shoulder_snow_check.detail, /Timpanogos Cave/);
  assert.match(WINDOW_COPY.shoulder_snow_check.detail, /BYU Museum of Paleontology/);
  assert.match(WINDOW_COPY.shoulder_snow_check.detail, /National Park Service/);
  assert.doesNotMatch(WINDOW_COPY.shoulder_snow_check.detail, /winter closure/);

  assert.match(WINDOW_COPY.winter_indoor_fossils_and_canyon_strata.detail, /winter closure/);
  assert.match(WINDOW_COPY.winter_indoor_fossils_and_canyon_strata.detail, /Timpanogos Cave/);
  assert.match(WINDOW_COPY.winter_indoor_fossils_and_canyon_strata.detail, /Do not plan a cave tour/);
  assert.match(WINDOW_COPY.winter_indoor_fossils_and_canyon_strata.detail, /BYU Museum of Paleontology/);
  assert.match(WINDOW_COPY.winter_indoor_fossils_and_canyon_strata.detail, /Lake Bonneville/);

  assert.match(geologyCaveHonesty('cave_season_open', 1), /winter closure/);
  assert.match(geologyCaveHonesty('cave_season_open', 1), /BYU Museum of Paleontology/);
  assert.match(geologyCaveHonesty('cave_season_open', 5), /snow/i);
  assert.equal(geologyCaveHonesty('cave_season_open', 7), '');
  assert.match(geologyCaveHonesty('winter_indoor_fossils_and_canyon_strata', 7), /winter closure/);
  assert.equal(geologyCaveHonesty('cave_season_open'), '');
  assert.match(geologyCaveHonesty('shoulder_snow_check', 12), /winter closure/);

  const cave = GEOLOGY_SITES.find((site) => site.id === 'timpanogos-cave');
  assert.equal(cave?.windows.includes('winter_indoor_fossils_and_canyon_strata'), false);
  assert.equal(cave?.windows.includes('cave_season_open'), true);
  assert.equal(cave?.windows.includes('shoulder_snow_check'), true);
});

test('group size clamps to published sleeps and together leaves Lindon out', () => {
  assert.match(LIB_SOURCE, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(LIB_SOURCE, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(LIB_SOURCE, /quietHoursSentence/);
  assert.doesNotMatch(LIB_SOURCE, /sleeps 2[245]/i);
  assert.equal(maxGeologyGroup('river'), SLEEPS.river);
  assert.equal(maxGeologyGroup('ranch'), SLEEPS.ranch);
  assert.equal(maxGeologyGroup('lindon'), SLEEPS.lindon);
  assert.equal(maxGeologyGroup('together'), SLEEPS_TOGETHER);
  assert.equal(maxGeologyGroup('together'), SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(maxGeologyGroup('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(clampGeologyGroup('river', SLEEPS.river + 1), SLEEPS.river);
  assert.equal(clampGeologyGroup('ranch', 1), 1);
  assert.equal(clampGeologyGroup('lindon', 0), 1);
  assert.equal(clampGeologyGroup('lindon', -4), 1);
  assert.equal(clampGeologyGroup('together', SLEEPS_TOGETHER + 8), SLEEPS_TOGETHER);
  assert.equal(clampGeologyGroup('river', '3'), 3);
  assert.equal(clampGeologyGroup('river', 4.8), 4);
  assert.equal(clampGeologyGroup('river', Number.NaN), 1);
  assert.equal(clampGeologyGroup('river', 'nope'), 1);
  assert.equal(clampGeologyGroup('nope', 3), 3);
  assert.deepEqual([...geologyHouses('together')], ['river', 'ranch']);
  assert.equal(geologyHouses('together').includes('lindon'), false);
  assert.deepEqual([...geologyHouses('lindon')], ['lindon']);
  assert.equal(GEOLOGY_STORAGE_PREFIX, 'uml-utah-geology-caves-v1');
});

test('house staging keeps River garage and soak, Ranch pergola and casita, Lindon porch and stone fireplace', () => {
  const river = houseGeologyStaging('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /heated game garage/);
  assert.match(river, /rock bags/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.match(river, /Bridal Veil/);
  assert.match(river, /Timpanogos Cave/);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/,
  );

  const ranch = houseGeologyStaging('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /American Fork Canyon/);
  assert.match(ranch, /Timpanogos Cave/);
  assert.match(ranch, /Lake Bonneville/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /detached casita/);
  assert.doesNotMatch(
    ranch,
    /barrel sauna|\bsauna\b|riverfront|riverbank|heated game garage|covered porch|stone fireplace|Lindon House/,
  );

  const lindon = houseGeologyStaging('lindon');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /American Fork Canyon/);
  assert.match(lindon, /BYU Earth Science Museum/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|swimwear|pergola|casita|heated game garage|brick fireplace/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const facts = geologyStayFacts(house);
    assert.equal(facts.length, 1);
    assert.equal(facts[0]?.checkIn, houseStay(house).checkIn);
    assert.equal(facts[0]?.checkOut, houseStay(house).checkOut);
    assert.equal(facts[0]?.quietHours, quietHoursSentence(house));
    assert.match(publishedStayRhythm(house), new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(houseGeologyRules(house), new RegExp(quietHoursSentence(house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('together pairs River and Ranch only', () => {
  const staging = houseGeologyStaging('together');
  const facts = geologyStayFacts('together');
  assert.match(staging, /River House/);
  assert.match(staging, /Ranch House/);
  assert.match(staging, /Lindon House is not part of this stay/);
  assert.match(staging, /heated game garage/);
  assert.match(staging, /barrel sauna/);
  assert.match(staging, /hot tub/);
  assert.match(staging, /brick fireplace/);
  assert.match(staging, /pergola hot tub/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /detached casita/);
  assert.match(staging, /Lake Bonneville/);
  assert.match(staging, /quiet hours/i);
  assert.doesNotMatch(staging, /covered porch|stone fireplace|pool table|arcade|game room/);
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
  assert.equal(maxGeologyGroup('together'), SLEEPS.river + SLEEPS.ranch);
  assert.equal(geologyHouses('together').includes('lindon'), false);
});

test('White-Nose, BLM ethics, and desert prep stay on every sheet and every stay', () => {
  for (const house of HOUSES) {
    const sheet = formatGeologySheet(defaultGeologyState(house, 7));
    const html = renderHouse(house, 7);
    assert.ok(sheet.includes(GEOLOGY_ETHICS_TITLE), house);
    assert.ok(sheet.includes(GEOLOGY_ETHICS_NOTICE), house);
    assert.ok(html.includes(GEOLOGY_ETHICS_NOTICE), house);
    assert.match(sheet, /White-Nose Syndrome/);
    assert.match(sheet, /boots, packs, or clothing/);
    assert.match(sheet, /any other cave/);
    assert.match(sheet, /private mining claims/);
    assert.match(sheet, /Bureau of Land Management \(BLM\)/);
    assert.match(sheet, /abundant water/);
    assert.match(sheet, /sun protection/);
    assert.match(sheet, /dirt-road clearance/);
    assert.match(sheet, /West Desert/);
    assert.match(sheet, /seasonal opening windows/);
    assert.match(sheet, /National Park Service/);
    assert.match(html, /data-bot="utah-geology-caves-ethics"/);
    assert.match(html, /White-Nose Syndrome/);
    assert.match(html, /BLM/);
    assert.match(html, /dirt-road clearance/);
    assert.match(html, /West Desert/);
    assert.ok(html.includes(`href="${GEOLOGY_RECREATION_URL}"`));
    assert.match(html, /data-bot="utah-geology-caves-recreation"/);
    for (const notice of GEOLOGY_NOTICES) assert.ok(sheet.includes(notice) && html.includes(notice), house);
  }
});

test('map links are Google searches and guest copy invents no prices, phones, hours, ratings, or booking pitches', () => {
  assert.equal(GEOLOGY_SITES.length, 6);
  assert.deepEqual(
    GEOLOGY_CATEGORIES,
    ['limestone_cave', 'fossil_paleontology', 'canyon_strata', 'west_desert_rockhounding'],
  );
  const names = GEOLOGY_SITES.map((site) => `${site.name} ${site.summary}`).join('\n');
  assert.match(names, /Timpanogos Cave National Monument/);
  assert.match(names, /three decorated limestone caverns/);
  assert.match(names, /American Fork Canyon/);
  assert.match(names, /Recreation\.gov/);
  assert.match(names, /White-Nose Syndrome/);
  assert.match(names, /cool even in midsummer/);
  assert.match(names, /BYU Museum of Paleontology/);
  assert.match(names, /Earth Science Museum/);
  assert.match(names, /Sunday visits are paused/);
  assert.match(names, /Wasatch thrust-fault/);
  assert.match(names, /travertine/);
  assert.match(names, /Provo Canyon/);
  assert.match(names, /Lake Bonneville/);
  assert.match(names, /Pleistocene/);
  assert.match(names, /Wheeler Shale/);
  assert.match(names, /trilobite/);
  assert.match(names, /Millard County/);
  assert.match(names, /Topaz Mountain/);
  assert.match(names, /Thomas Range/);
  assert.match(names, /Juab County/);
  assert.match(names, /rhyolite/);
  assert.match(names, /safety glasses/);
  assert.match(names, /private mining claims/);
  assert.equal(GEOLOGY_SITES.find((site) => site.id === 'topaz-mountain')?.familyAccessible, false);
  assert.equal(GEOLOGY_SITES.find((site) => site.id === 'byu-paleontology')?.familyAccessible, true);

  for (const site of GEOLOGY_SITES) {
    assert.equal(site.mapsUrl, geologyMapsSearchUrl(site.mapsQuery));
    assert.equal(site.mapsUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapsQuery)}`);
    assert.match(site.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(site.mapsUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(/\d/.test(site.mapsQuery), false);
    assert.deepEqual(guardProblems(`${site.name}\n${site.area}\n${site.summary}\n${site.mapsQuery}`, true), []);
  }

  for (const house of HOUSES) {
    const corpus = guestCorpus(house);
    assert.deepEqual(guardProblems(corpus, true), [], house);
    const html = renderHouse(house, 7);
    assert.deepEqual(guardProblems(html), [], house);
    assert.doesNotMatch(html, BOOKING);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? '');
    assert.ok(hrefs.length >= 2, house);
    for (const href of hrefs) {
      const plain = href.replaceAll('&amp;', '&');
      assert.match(plain, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=|^https:\/\/www\.recreation\.gov$/);
    }
  }
  assert.doesNotMatch(LIB_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(UI_SOURCE, /book now|instantly book|pay now|we will charge/i);
});

test('category, family, and season shortlist caves without a winter Timpanogos tour', () => {
  assert.deepEqual(
    orderedGeologySites('river', 'all', 'cave_season_open', false).map((site) => site.id),
    [
      'provo-canyon-cliffs',
      'timpanogos-cave',
      'byu-paleontology',
      'bonneville-terraces',
      'udig-wheeler',
      'topaz-mountain',
    ],
  );
  assert.deepEqual(
    orderedGeologySites('ranch', 'all', 'cave_season_open', false).map((site) => site.id),
    [
      'timpanogos-cave',
      'bonneville-terraces',
      'byu-paleontology',
      'provo-canyon-cliffs',
      'udig-wheeler',
      'topaz-mountain',
    ],
  );
  assert.deepEqual(orderedGeologySites('ranch', 'limestone_cave', 'cave_season_open', false).map((site) => site.id), [
    'timpanogos-cave',
  ]);
  assert.deepEqual(
    orderedGeologySites('together', 'canyon_strata', 'cave_season_open', false).map((site) => site.id),
    ['provo-canyon-cliffs', 'bonneville-terraces'],
  );
  assert.deepEqual(
    orderedGeologySites('lindon', 'fossil_paleontology', 'winter_indoor_fossils_and_canyon_strata', true).map(
      (site) => site.id,
    ),
    ['byu-paleontology', 'udig-wheeler'],
  );
  assert.deepEqual(
    orderedGeologySites('river', 'all', 'winter_indoor_fossils_and_canyon_strata', false).map((site) => site.id),
    ['byu-paleontology', 'provo-canyon-cliffs', 'bonneville-terraces', 'udig-wheeler', 'topaz-mountain'],
  );
  assert.deepEqual(
    orderedGeologySites('river', 'all', 'winter_indoor_fossils_and_canyon_strata', true).map((site) => site.id),
    ['byu-paleontology', 'provo-canyon-cliffs', 'bonneville-terraces', 'udig-wheeler'],
  );
  assert.deepEqual(orderedGeologySites('ranch', 'limestone_cave', 'winter_indoor_fossils_and_canyon_strata', false), []);
  assert.deepEqual(orderedGeologySites('together', 'west_desert_rockhounding', 'cave_season_open', false).map((site) => site.id), [
    'topaz-mountain',
  ]);
  assert.deepEqual(orderedGeologySites('together', 'west_desert_rockhounding', 'cave_season_open', true), []);
  assert.match(geologyEmptySiteNote('limestone_cave', 'winter_indoor_fossils_and_canyon_strata'), /winter closure/);
  assert.match(geologyEmptySiteNote('limestone_cave', 'winter_indoor_fossils_and_canyon_strata'), /BYU Museum of Paleontology/);
  assert.match(geologyEmptySiteNote('west_desert_rockhounding', 'cave_season_open', true), /Topaz Mountain/);
  assert.match(geologyEmptySiteNote('west_desert_rockhounding', 'cave_season_open', true), /family/);
  assert.equal(isNearGeologySite('river', 'provo-canyon-cliffs'), true);
  assert.equal(isNearGeologySite('river', 'topaz-mountain'), false);
  assert.equal(isNearGeologySite('ranch', 'timpanogos-cave'), true);
  assert.equal(isNearGeologySite('ranch', 'bonneville-terraces'), true);
  assert.equal(isNearGeologySite('lindon', 'byu-paleontology'), true);
  assert.equal(isNearGeologySite('together', 'bonneville-terraces'), true);
  assert.equal(isNearGeologySite('together', 'topaz-mountain'), false);
});

test('note scrubber removes secrets, phones, prices, booking pitches, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubGeologyNote(
      'river',
      'Unload rock bags in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. The fenced yard and the pool table and the arcade belong elsewhere.',
    ),
    'Unload rock bags in the heated game garage.',
  );
  assert.equal(
    scrubGeologyNote(
      'river',
      'Ease tired legs in the barrel sauna. The casita and the pergola are a different house. Instantly book a tour.',
    ),
    'Ease tired legs in the barrel sauna.',
  );
  assert.equal(
    scrubGeologyNote('river', 'Pack swimwear for the hot tub. The fenced yard is the other house.'),
    'Pack swimwear for the hot tub.',
  );
  assert.equal(
    scrubGeologyNote(
      'ranch',
      'Rinse gear near the fenced yard. Use the barrel sauna. The riverfront is a different house. Pay now.',
    ),
    'Rinse gear near the fenced yard.',
  );
  assert.equal(
    scrubGeologyNote(
      'lindon',
      'Unwind by the stone fireplace. Pack swimwear for the hot tub. The barrel sauna is the other house. A jar was 12 dollars.',
    ),
    'Unwind by the stone fireplace.',
  );
  assert.equal(
    scrubGeologyNote(
      'together',
      'Ease tired legs in the barrel sauna. The Lindon House covered porch is a different stay. The stone fireplace is a different house. Meet at 9:00 am. June 14 was only a guess.',
    ),
    'Ease tired legs in the barrel sauna.',
  );
  assert.equal(scrubGeologyNote('lindon', `Bring bags. The snack was ${dollar}4.`), 'Bring bags.');
  assert.equal(
    scrubGeologyNote('river', 'Bring bags. Skip the 5-star review. We will charge the group.'),
    'Bring bags.',
  );
  assert.equal(scrubGeologyNote('ranch', 'Bring bags. guest@example.com is not for the sheet.'), 'Bring bags.');
  assert.equal(scrubGeologyNote('lindon', 'Call (801) 555-0199 or 801-555-0100.'), '');
  assert.equal(scrubGeologyNote('river', 801), '');
  assert.equal(scrubGeologyNote('river', null), '');
  const long = scrubGeologyNote('river', 'Bags '.repeat(300));
  assert.ok(long.length <= 800);
  assert.match(long, /Bags/);
});

test('localStorage stays per house and corrupt JSON recovers to the month window', () => {
  const store = memoryStore();
  assert.equal(geologyStorageKey('river'), `${GEOLOGY_STORAGE_PREFIX}:river`);
  assert.equal(geologyStorageKey('ranch'), `${GEOLOGY_STORAGE_PREFIX}:ranch`);
  assert.equal(geologyStorageKey('lindon'), `${GEOLOGY_STORAGE_PREFIX}:lindon`);
  assert.equal(geologyStorageKey('together'), `${GEOLOGY_STORAGE_PREFIX}:together`);
  assert.notEqual(geologyStorageKey('river'), geologyStorageKey('lindon'));
  assert.notEqual(geologyStorageKey('together'), geologyStorageKey('ranch'));

  saveGeologyPlan(store, {
    house: 'river',
    siteIds: ['timpanogos-cave', 'not-a-site'],
    groupSize: 80,
    category: 'limestone_cave',
    familyOnly: true,
    window: 'winter_indoor_fossils_and_canyon_strata',
    checks: { white_nose: true, water_sun: true },
    note: 'Unload rock bags in the heated game garage. Call 801-555-0199.',
  });
  saveGeologyPlan(store, {
    house: 'ranch',
    siteIds: ['bonneville-terraces'],
    groupSize: 2,
    category: 'canyon_strata',
    window: 'shoulder_snow_check',
    note: 'Rinse gear near the fenced yard.',
  });

  const river = loadGeologyPlan(store, 'river', 8);
  assert.equal(river.saved, true);
  assert.equal(river.state.house, 'river');
  assert.deepEqual(river.state.siteIds, ['timpanogos-cave']);
  assert.equal(river.state.groupSize, SLEEPS.river);
  assert.equal(river.state.category, 'limestone_cave');
  assert.equal(river.state.familyOnly, true);
  assert.equal(river.state.window, 'winter_indoor_fossils_and_canyon_strata');
  assert.equal(river.state.checks.white_nose, true);
  assert.equal(river.state.checks.water_sun, true);
  assert.equal(river.state.checks.safety_glasses, false);
  assert.equal(river.state.note, 'Unload rock bags in the heated game garage.');
  assert.equal(store.data.get(`${GEOLOGY_STORAGE_PREFIX}:river`)?.includes('801'), false);
  assert.equal(store.data.get(`${GEOLOGY_STORAGE_PREFIX}:river`)?.includes('$'), false);
  assert.equal(store.data.get(`${GEOLOGY_STORAGE_PREFIX}:river`)?.includes('heated game garage'), true);

  const ranch = loadGeologyPlan(store, 'ranch', 8);
  assert.equal(ranch.saved, true);
  assert.equal(ranch.state.groupSize, 2);
  assert.deepEqual(ranch.state.siteIds, ['bonneville-terraces']);
  assert.equal(ranch.state.window, 'shoulder_snow_check');
  assert.equal(store.data.has(`${GEOLOGY_STORAGE_PREFIX}:lindon`), false);

  store.data.set(`${GEOLOGY_STORAGE_PREFIX}:lindon`, '{');
  assert.equal(loadGeologyPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadGeologyPlan(store, 'lindon', 11).state.window, 'shoulder_snow_check');
  assert.equal(loadGeologyPlan(store, 'lindon', 11).state.house, 'lindon');
  assert.equal(loadGeologyPlan(store, 'river', 8).saved, true);

  store.data.set(`${GEOLOGY_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadGeologyPlan(store, 'lindon', 1).saved, false);
  assert.equal(loadGeologyPlan(store, 'lindon', 1).state.window, 'winter_indoor_fossils_and_canyon_strata');
  store.data.set(`${GEOLOGY_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadGeologyPlan(store, 'lindon', 7).saved, false);
  store.data.set(
    `${GEOLOGY_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 2, house: 'lindon', window: 'cave_season_open' }),
  );
  assert.equal(loadGeologyPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadGeologyPlan(store, 'lindon', 7).state.window, 'cave_season_open');
  store.data.set(
    `${GEOLOGY_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: GEOLOGY_STORAGE_VERSION, house: 'river', window: 'cave_season_open', groupSize: 2 }),
  );
  assert.equal(loadGeologyPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadGeologyPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadGeologyPlan(store, 'lindon', 3).state.window, 'winter_indoor_fossils_and_canyon_strata');
  store.data.set(`${GEOLOGY_STORAGE_PREFIX}:lindon`, '   ');
  assert.equal(loadGeologyPlan(store, 'lindon', 6).saved, false);
  store.data.set(`${GEOLOGY_STORAGE_PREFIX}:lindon`, 'x'.repeat(GEOLOGY_STORAGE_LIMIT + 1));
  assert.equal(loadGeologyPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadGeologyPlan(store, 'lindon', 7).state.window, 'cave_season_open');
  assert.equal(loadGeologyPlan(store, 'river', 8).saved, true);
  assert.equal(loadGeologyPlan(store, 'ranch', 8).saved, true);

  const reset = resetGeologyPlan(store, 'river', 4);
  assert.equal(store.data.get(`${GEOLOGY_STORAGE_PREFIX}:river`), undefined);
  assert.equal(reset.house, 'river');
  assert.equal(reset.window, 'shoulder_snow_check');
  assert.equal(reset.category, 'all');
  assert.equal(reset.familyOnly, false);
  assert.deepEqual(reset.siteIds, []);
  assert.equal(store.data.get(`${GEOLOGY_STORAGE_PREFIX}:ranch`)?.includes('bonneville-terraces'), true);

  const blocked: GeologyStorage = {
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
  assert.equal(loadGeologyPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(loadGeologyPlan(blocked, 'ranch', 8).state.window, 'cave_season_open');
  assert.equal(saveGeologyPlan(blocked, { house: 'ranch', groupSize: 2 }).groupSize, 2);
  assert.equal(resetGeologyPlan(blocked, 'ranch', 1).window, 'winter_indoor_fossils_and_canyon_strata');
  assert.equal(saveGeologyPlan(null, { house: 'lindon', groupSize: 3 }).groupSize, 3);
  assert.equal(loadGeologyPlan(null, 'together', 10).state.window, 'shoulder_snow_check');
});

test('SSR render exposes the geology guide for every stay scope', () => {
  for (const house of HOUSES) {
    const html = renderHouse(house, 7);
    const count = clampGeologyGroup(house, DEFAULT_GEOLOGY_GROUP);
    assert.match(html, /data-bot="utah-geology-caves-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="cave_season_open"/);
    assert.match(html, /data-category="all"/);
    assert.match(html, /data-family="no"/);
    assert.match(html, /data-cave-closure="no"/);
    assert.match(html, new RegExp(`data-storage-key="${GEOLOGY_STORAGE_PREFIX}:${house}"`));
    assert.match(html, new RegExp(`data-max="${maxGeologyGroup(house)}"`));
    assert.match(html, new RegExp(`data-group="${count}"`));
    assert.match(html, new RegExp(`data-boots="${count}"`));
    assert.match(html, /data-bot="utah-geology-caves-copy"/);
    assert.match(html, /data-bot="utah-geology-caves-reset"/);
    assert.match(html, /data-bot="utah-geology-caves-sheet"/);
    assert.match(html, /data-bot="utah-geology-caves-rules"/);
    assert.match(html, /data-bot="utah-geology-caves-stay-rhythm"/);
    assert.match(html, /data-bot="utah-geology-caves-family"/);
    assert.match(html, /data-bot="utah-geology-caves-ethics"/);
    assert.match(html, /Copy Caves, Fossils &amp; Geology Day Sheet/);
    assert.match(html, /Reset this house/);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn));
    assert.ok(html.includes(quietHoursSentence(house === 'together' ? 'river' : house)));
    assert.ok(html.includes(GEOLOGY_ETHICS_NOTICE));
    for (const site of orderedGeologySites(house, 'all', 'cave_season_open', false)) {
      assert.match(html, new RegExp(`data-bot="utah-geology-caves-site-${site.id}"`));
      assert.match(html, new RegExp(`data-bot="utah-geology-caves-map-${site.id}"`));
      assert.ok(html.includes(site.mapsUrl.replaceAll('&', '&amp;')), site.id);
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
  assert.match(together, /data-gear="swimwear"/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/);

  const river = renderHouse('river', 7);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /Bridal Veil/);
  assert.match(river, /data-gear="swimwear"/);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/,
  );

  const ranch = renderHouse('ranch', 7);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /Lake Bonneville/);
  assert.match(ranch, /data-gear="swimwear"/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace|Lindon House/);

  const lindon = renderHouse('lindon', 7);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /data-gear="coffee"/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room|pergola|heated game garage|brick fireplace/);

  const fallback = renderToStaticMarkup(createElement(UtahGeologyCavesGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-window="cave_season_open"/);
  assert.match(fallback, /data-category="all"/);
  assert.match(fallback, /data-family="no"/);
  assert.match(fallback, /data-cave-closure="no"/);
  assert.match(fallback, /data-bot="utah-geology-caves-guide"/);
  assert.match(UI_SOURCE, /data-bot="utah-geology-caves-guide"/);
  assert.match(UI_SOURCE, /export type UtahGeologyCavesGuideProps = \{ house\?: GeologyHouseScope; month\?: number \}/);
  assert.match(
    UI_SOURCE,
    /export function UtahGeologyCavesGuide\(\{ house = 'together', month \}: UtahGeologyCavesGuideProps\)/,
  );
});

test('winter months flag the Timpanogos closure and summer does not', () => {
  const january = renderHouse('river', 1);
  assert.match(january, /data-window="winter_indoor_fossils_and_canyon_strata"/);
  assert.match(january, /data-cave-closure="yes"/);
  assert.match(january, /data-month="1"/);
  assert.match(january, /data-bot="utah-geology-cave-closure"/);
  assert.match(january, /Timpanogos Cave winter closure/);
  assert.match(january, /winter closure/);
  assert.match(january, /Do not plan a cave tour/);
  assert.match(january, /BYU Museum of Paleontology/);
  assert.match(january, /data-bot="utah-geology-caves-site-byu-paleontology"/);
  assert.doesNotMatch(january, /data-bot="utah-geology-caves-site-timpanogos-cave"/);
  assert.match(january, /White-Nose Syndrome/);
  assert.ok(january.includes(GEOLOGY_ETHICS_NOTICE));

  const july = renderHouse('ranch', 7);
  assert.match(july, /data-window="cave_season_open"/);
  assert.match(july, /data-cave-closure="no"/);
  assert.doesNotMatch(july, /data-bot="utah-geology-cave-closure"/);
  assert.doesNotMatch(july, /winter closure/);
  assert.match(july, /data-bot="utah-geology-caves-site-timpanogos-cave"/);
  assert.match(july, /Recreation\.gov/);
  assert.match(july, /cool even in midsummer/);
  assert.match(july, new RegExp(`data-max="${SLEEPS.ranch}"`));

  const may = renderHouse('lindon', 5);
  assert.match(may, /data-window="shoulder_snow_check"/);
  assert.match(may, /data-cave-closure="yes"/);
  assert.match(may, /Shoulder snow check/);
  assert.match(may, /snow/i);
  assert.match(may, /data-bot="utah-geology-caves-site-timpanogos-cave"/);
  assert.match(may, /data-bot="utah-geology-caves-site-byu-paleontology"/);
  assert.match(may, new RegExp(`data-max="${SLEEPS.lindon}"`));
  assert.doesNotMatch(may, /swimwear|hot tub|\bsauna\b/);
  assert.match(may, /covered porch/);
  assert.match(may, /stone fireplace/);

  const november = renderHouse('together', 11);
  assert.match(november, /data-window="shoulder_snow_check"/);
  assert.match(november, /data-cave-closure="yes"/);
  assert.match(november, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.match(november, /Lindon House is not part of this stay/);
  assert.doesNotMatch(november, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.doesNotMatch(november, /covered porch|stone fireplace/);

  const mixed = formatGeologySheet(
    { house: 'river', window: 'cave_season_open', groupSize: 4, category: 'all' },
    1,
  );
  assert.match(mixed, /Window: Cave season open/);
  assert.match(mixed, /winter closure/);
  assert.match(mixed, /Timpanogos Cave/);
  assert.match(mixed, /BYU Museum of Paleontology/);
  assert.ok(mixed.includes(GEOLOGY_ETHICS_NOTICE));
  assert.match(mixed, /White-Nose Syndrome/);
  assert.match(mixed, /BLM/);
});

test('geology day sheet scales gear, drops Lindon swimwear, and keeps the ethics notice', () => {
  const river = formatGeologySheet({
    house: 'river',
    siteIds: ['timpanogos-cave', 'provo-canyon-cliffs'],
    groupSize: 6,
    category: 'all',
    window: 'cave_season_open',
    checks: { white_nose: true },
    note: 'Unload rock bags in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine.',
  });
  assert.match(river, /Caves, Fossils & Geology Day Sheet/);
  assert.match(river, /House: Provo Canyon River House/);
  assert.match(river, /Window: Cave season open/);
  assert.match(river, /Group: 6/);
  assert.match(river, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(river, /Hiking boots: 6/);
  assert.match(river, /Rock and fossil bags: 6/);
  assert.match(river, /Water bottles: 6/);
  assert.match(river, /Sun protection: 6/);
  assert.match(river, /Layers for cool cave air: 6/);
  assert.match(river, /Safety glasses for rhyolite cavities: 6/);
  assert.match(river, /Swimwear for the hot tub and barrel sauna: 6/);
  assert.match(river, /Timpanogos Cave National Monument/);
  assert.match(river, /Provo Canyon Limestone Cliffs/);
  assert.match(river, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /Unload rock bags in the heated game garage/);
  assert.match(river, /Clean cave gear only: nothing worn in another cave: yes/);
  assert.ok(river.includes(houseStay('river').checkIn));
  assert.ok(river.includes(quietHoursSentence('river')));
  assert.ok(river.includes(GEOLOGY_ETHICS_NOTICE));
  assert.match(river, /White-Nose Syndrome/);
  assert.match(river, /BLM/);
  assert.match(river, /dirt-road clearance/);
  assert.doesNotMatch(river, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.doesNotMatch(river, /winter closure/);

  const ranch = formatGeologySheet(defaultGeologyState('ranch', 1));
  assert.match(ranch, /Winter indoor fossils/);
  assert.match(ranch, /winter closure/);
  assert.match(ranch, /BYU Museum of Paleontology/);
  assert.match(ranch, /Do not plan a cave tour/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /Swimwear for the pergola hot tub: 4/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace/);
  assert.ok(ranch.includes(GEOLOGY_ETHICS_NOTICE));

  const lindon = formatGeologySheet({
    house: 'lindon',
    groupSize: SLEEPS.lindon + 9,
    window: 'cave_season_open',
    category: 'all',
    note: 'Unwind by the stone fireplace.',
  });
  assert.match(lindon, new RegExp(`Group: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Overnight cap: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Coffee mugs at the kitchen and coffee station: ${SLEEPS.lindon}`));
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /Unwind by the stone fireplace/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room/);
  assert.ok(lindon.includes(GEOLOGY_ETHICS_NOTICE));
  assert.match(lindon, /White-Nose Syndrome/);
  assert.match(lindon, /private mining claims/);

  const plan = buildGeologyPlan('together', DEFAULT_GEOLOGY_GROUP, 'cave_season_open', 'all', false, 8);
  assert.equal(plan.maxGroup, SLEEPS_TOGETHER);
  assert.equal(plan.gear.some((line) => line.id === 'swimwear'), true);
  assert.equal(plan.gear.some((line) => line.id === 'coffee'), false);
  assert.equal(geologyGearLines('lindon', 2).some((line) => line.id === 'swimwear'), false);
  assert.equal(geologyGearLines('lindon', 2).some((line) => /coffee/i.test(line.label)), true);
});
