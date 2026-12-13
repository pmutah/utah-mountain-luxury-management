import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahScenicLiftsGuide } from '../components/UtahScenicLiftsGuide.tsx';
import {
  DEFAULT_SCENIC_GROUP,
  DEER_VALLEY_CHAIR_ID,
  OLYMPIC_PARK_CHAIR_ID,
  PACE_DETAIL,
  PACE_LABEL,
  PARK_CITY_COASTER_ID,
  SCENIC_HOUSE_LABEL,
  SCENIC_HOUSE_TITLE,
  SCENIC_LIFTS_COPY_LABEL,
  SCENIC_LIFTS_GUIDE_DECK,
  SCENIC_LIFTS_GUIDE_HEADING,
  SCENIC_LIFTS_RESET_LABEL,
  SCENIC_LIFTS_STORAGE_PREFIX,
  SCENIC_PACES,
  SCENIC_SAFETY_NOTICE,
  SCENIC_SAFETY_TITLE,
  SCENIC_STYLE_FILTERS,
  SCENIC_UDOT_URL,
  SCENIC_WINDOWS,
  SNOWBIRD_TRAM_ID,
  STYLE_DETAIL,
  STYLE_LABEL,
  SUNDANCE_CHAIR_ID,
  UTAH_SCENIC_LIFTS,
  WINDOW_COPY,
  buildScenicPlan,
  defaultScenicState,
  formatScenicSheet,
  houseScenicRules,
  houseScenicStaging,
  isCloseScenicSpot,
  loadScenicPlan,
  maxScenicGroup,
  monthToScenicWindow,
  orderedScenicSpots,
  publishedStayRhythm,
  resetScenicPlan,
  saveScenicPlan,
  scenicHouses,
  scenicLayerLines,
  scenicMapsSearchUrl,
  scenicStayFacts,
  scenicStorageKey,
  scrubScenicNote,
  type ScenicLiftsHouseScope,
  type ScenicStorage,
} from './utah-scenic-lifts.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-scenic-lifts.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(fileURLToPath(new URL('../components/UtahScenicLiftsGuide.tsx', import.meta.url)), 'utf8');

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.\s]\d{3}\b|\+\d{10,15}\b/;
const PRICE = /\$|\b(?:dollars|usd)\b/i;
const RATING = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const VENUE_HOURS = /\bopen\s+(?:daily|from|until|at)\b|\bcloses?\s+at\b|\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i;
const ADDRESS = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;
const SECRET = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
const INCHES = /\b\d+\s*inches?\b/i;

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
const SUMMER_ORDER = [
  SUNDANCE_CHAIR_ID,
  SNOWBIRD_TRAM_ID,
  DEER_VALLEY_CHAIR_ID,
  OLYMPIC_PARK_CHAIR_ID,
  PARK_CITY_COASTER_ID,
];

function memoryStore(): ScenicStorage & { data: Map<string, string> } {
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

function htmlText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
}

function guestCorpus(house: ScenicLiftsHouseScope): string {
  return [
    SCENIC_HOUSE_LABEL[house],
    SCENIC_HOUSE_TITLE[house],
    houseScenicStaging(house),
    SCENIC_SAFETY_TITLE,
    SCENIC_SAFETY_NOTICE,
    SCENIC_LIFTS_GUIDE_DECK,
    SCENIC_LIFTS_GUIDE_HEADING,
    SCENIC_LIFTS_COPY_LABEL,
    SCENIC_LIFTS_RESET_LABEL,
    ...SCENIC_WINDOWS.flatMap((id) => [WINDOW_COPY[id].label, WINDOW_COPY[id].detail]),
    ...SCENIC_STYLE_FILTERS.flatMap((id) => [STYLE_LABEL[id], STYLE_DETAIL[id]]),
    ...SCENIC_PACES.flatMap((id) => [PACE_LABEL[id], PACE_DETAIL[id]]),
    ...UTAH_SCENIC_LIFTS.flatMap((spot) => [spot.name, spot.area, spot.tag, spot.cue, spot.mapsQuery, spot.mapsUrl]),
    ...scenicLayerLines(house, DEFAULT_SCENIC_GROUP).map((line) => line.label),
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
  if (INCHES.test(text)) problems.push('inches');
  if (hours && VENUE_HOURS.test(text)) problems.push('hours');
  return problems;
}

function renderHouse(house: ScenicLiftsHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahScenicLiftsGuide, { house, month }));
}

test('month maps summer, foliage, spring maintenance, and winter pass rules', () => {
  for (const month of [6, 7, 8]) assert.equal(monthToScenicWindow(month), 'summer_scenic_lifts_and_slides', `month ${month}`);
  for (const month of [9, 10]) assert.equal(monthToScenicWindow(month), 'autumn_foliage_lift_rides', `month ${month}`);
  for (const month of [3, 4, 5]) assert.equal(monthToScenicWindow(month), 'spring_mud_maintenance_check', `month ${month}`);
  for (const month of [11, 12, 1, 2]) assert.equal(monthToScenicWindow(month), 'winter_tram_and_coaster_weather', `month ${month}`);
  for (const month of [undefined, 0, 13, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToScenicWindow(month), 'summer_scenic_lifts_and_slides');
  }

  assert.match(WINDOW_COPY.summer_scenic_lifts_and_slides.detail, /June through August/);
  assert.match(WINDOW_COPY.summer_scenic_lifts_and_slides.detail, /scenic chairlifts/);
  assert.match(WINDOW_COPY.summer_scenic_lifts_and_slides.detail, /wind or lightning/i);
  assert.doesNotMatch(WINDOW_COPY.summer_scenic_lifts_and_slides.detail, /lift pass|mud|maintenance closures/);

  assert.match(WINDOW_COPY.autumn_foliage_lift_rides.detail, /September and October/);
  assert.match(WINDOW_COPY.autumn_foliage_lift_rides.detail, /foliage/);
  assert.match(WINDOW_COPY.autumn_foliage_lift_rides.detail, /Full Moon/);
  assert.match(WINDOW_COPY.autumn_foliage_lift_rides.detail, /close as the season ends/);

  assert.match(WINDOW_COPY.spring_mud_maintenance_check.detail, /March through May/);
  assert.match(WINDOW_COPY.spring_mud_maintenance_check.detail, /shoulder/);
  assert.match(WINDOW_COPY.spring_mud_maintenance_check.detail, /maintenance/);
  assert.match(WINDOW_COPY.spring_mud_maintenance_check.detail, /mud/);
  assert.match(WINDOW_COPY.spring_mud_maintenance_check.detail, /foot passenger/);
  assert.match(WINDOW_COPY.spring_mud_maintenance_check.detail, /often closed/);

  assert.match(WINDOW_COPY.winter_tram_and_coaster_weather.detail, /November through February/);
  assert.match(WINDOW_COPY.winter_tram_and_coaster_weather.detail, /lift pass/);
  assert.match(WINDOW_COPY.winter_tram_and_coaster_weather.detail, /foot passenger may not ride/);
  assert.match(WINDOW_COPY.winter_tram_and_coaster_weather.detail, /sightseeing without skis/);
  assert.match(WINDOW_COPY.winter_tram_and_coaster_weather.detail, /typically closed/);
  assert.doesNotMatch(WINDOW_COPY.winter_tram_and_coaster_weather.detail, /ticket|\$|inches/i);
});

test('group size clamps to published sleeps and together leaves Lindon out', () => {
  assert.match(LIB_SOURCE, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(LIB_SOURCE, /export type ScenicLiftsHouseScope = HouseId \| 'together'/);
  assert.equal(LIB_SOURCE.includes(quietHoursSentence('river')), false);
  assert.equal(LIB_SOURCE.includes(houseStay('river').checkIn), false);
  assert.doesNotMatch(LIB_SOURCE, /sleeps 2[0-9]|river:\s*22|ranch:\s*20|lindon:\s*12/);
  assert.equal(maxScenicGroup('river'), SLEEPS.river);
  assert.equal(maxScenicGroup('ranch'), SLEEPS.ranch);
  assert.equal(maxScenicGroup('lindon'), SLEEPS.lindon);
  assert.equal(maxScenicGroup('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(scenicHouses('together'), ['river', 'ranch']);
  assert.equal(scenicHouses('together').includes('lindon'), false);

  for (const house of HOUSES) {
    const cap = maxScenicGroup(house);
    assert.equal(buildScenicPlan(house, 0, 'summer_scenic_lifts_and_slides').groupSize, 1);
    assert.equal(buildScenicPlan(house, -4, 'summer_scenic_lifts_and_slides').groupSize, 1);
    assert.equal(buildScenicPlan(house, Number.NaN, 'summer_scenic_lifts_and_slides').groupSize, 1);
    assert.equal(buildScenicPlan(house, Number.POSITIVE_INFINITY, 'summer_scenic_lifts_and_slides').groupSize, 1);
    const topped = buildScenicPlan(house, cap + SLEEPS.lindon, 'summer_scenic_lifts_and_slides');
    assert.equal(topped.groupSize, cap);
    assert.equal(topped.maxGroup, cap);
    assert.equal(topped.gear.find((line) => line.id === 'layers')?.count, cap);
    assert.equal(topped.vehicles, Math.max(1, Math.ceil(cap / 4)));
  }

  assert.equal(buildScenicPlan('river', 4.9, 'summer_scenic_lifts_and_slides').groupSize, 4);
  assert.equal(buildScenicPlan('river', 1, 'summer_scenic_lifts_and_slides').vehicles, 1);
  assert.equal(buildScenicPlan('river', 5, 'autumn_foliage_lift_rides').vehicles, 2);
  assert.equal(defaultScenicState('lindon', 7).groupSize, DEFAULT_SCENIC_GROUP);
  assert.equal(scenicLayerLines('lindon', 3).some((line) => line.id === 'swimwear'), false);
  assert.equal(scenicLayerLines('lindon', 3).find((line) => line.id === 'drinks')?.count, 3);
  assert.match(scenicLayerLines('lindon', 3).map((line) => line.label).join(' '), /kitchen and coffee station/);
  assert.doesNotMatch(scenicLayerLines('lindon', 3).map((line) => line.label).join(' '), /swimwear|hot tub|sauna/);
  assert.match(scenicLayerLines('river', 3).map((line) => line.label).join(' '), /barrel sauna/);
  assert.match(scenicLayerLines('ranch', 3).map((line) => line.label).join(' '), /pergola hot tub/);
  assert.doesNotMatch(scenicLayerLines('ranch', 3).map((line) => line.label).join(' '), /sauna/);
  assert.match(scenicLayerLines('together', 3).map((line) => line.label).join(' '), /hot tub warm-up/);
  assert.equal(scenicLayerLines('together', SLEEPS_TOGETHER + 1).find((line) => line.id === 'daypacks')?.count, SLEEPS_TOGETHER);
});

test('house staging keeps River garage and soak, Ranch fireplace and yard, Lindon porch and stone fireplace', () => {
  const river = houseScenicStaging('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /just minutes up the canyon/);
  assert.match(river, /Sundance Mountain Resort/);
  assert.match(river, /heated game garage/);
  assert.match(river, /daypacks/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/);

  const ranch = houseScenicStaging('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Provo Canyon/);
  assert.match(ranch, /Sundance/);
  assert.match(ranch, /Snowbird/);
  assert.match(ranch, /Park City/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|riverfront|riverbank|heated game garage|covered porch|stone fireplace|Lindon House/);

  const lindon = houseScenicStaging('lindon');
  assert.match(lindon, /valley-corridor/);
  assert.match(lindon, /Sundance/);
  assert.match(lindon, /Snowbird/);
  assert.match(lindon, /Park City/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /hot drinks/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|swimwear|pergola|casita|heated game garage/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const facts = scenicStayFacts(house);
    assert.equal(facts.length, 1);
    assert.equal(facts[0]?.checkIn, houseStay(house).checkIn);
    assert.equal(facts[0]?.checkOut, houseStay(house).checkOut);
    assert.equal(facts[0]?.quietHours, quietHoursSentence(house));
    assert.match(publishedStayRhythm(house), new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(houseScenicRules(house), new RegExp(quietHoursSentence(house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('together pairs River and Ranch only', () => {
  const staging = houseScenicStaging('together');
  const facts = scenicStayFacts('together');
  assert.match(staging, /River House/);
  assert.match(staging, /Ranch House/);
  assert.match(staging, /Lindon House is not part of this stay/);
  assert.match(staging, /heated game garage/);
  assert.match(staging, /barrel sauna/);
  assert.match(staging, /brick fireplace/);
  assert.match(staging, /pergola hot tub/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /detached casita/);
  assert.match(staging, /Snowbird Aerial Tram/);
  assert.doesNotMatch(staging, /covered porch|stone fireplace|game room|swimwear/);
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
  assert.equal(maxScenicGroup('together'), SLEEPS.river + SLEEPS.ranch);
});

test('summit weather, wind-hold, and operator rules stay on every sheet and every stay', () => {
  for (const house of HOUSES) {
    const sheet = formatScenicSheet(defaultScenicState(house, 7));
    const html = renderHouse(house, 7);
    assert.ok(sheet.includes(SCENIC_SAFETY_TITLE), house);
    assert.ok(sheet.includes(SCENIC_SAFETY_NOTICE), house);
    assert.match(sheet, /wind or lightning holds/);
    assert.match(sheet, /cooler than Utah Valley/);
    assert.match(sheet, /midsummer/);
    assert.match(sheet, /warm layers, closed-toe shoes, and sun protection/i);
    assert.match(sheet, /seasonal maintenance closures/);
    assert.match(sheet, /rider height and age rules/);
    assert.match(sheet, /udottraffic\.utah\.gov/);
    assert.match(sheet, /before driving/);
    assert.ok(html.includes(SCENIC_SAFETY_NOTICE), house);
    assert.ok(html.includes(htmlText(SCENIC_SAFETY_TITLE)), house);
    assert.match(html, /data-bot="utah-scenic-lifts-safety-notice"/);
    assert.match(html, new RegExp(`href="${SCENIC_UDOT_URL}"`));
    assert.match(html, /data-bot="utah-scenic-lifts-udot"/);
  }
});

test('map links are Google searches and guest copy invents no prices, phones, hours, ratings, or booking pitches', () => {
  assert.equal(UTAH_SCENIC_LIFTS.length, 5);
  const names = UTAH_SCENIC_LIFTS.map((spot) => spot.name).join('\n');
  assert.match(names, /Sundance Mountain Resort — Scenic Chairlift Rides/);
  assert.match(names, /Snowbird Aerial Tram/);
  assert.match(names, /Park City Mountain — Mountain Coaster & Alpine Slide/);
  assert.match(names, /Deer Valley Resort — Scenic Chairlift Sightseeing/);
  assert.match(names, /Utah Olympic Park — Scenic Chairlift & Summer Alpine Discovery/);
  const cues = UTAH_SCENIC_LIFTS.map((spot) => spot.cue).join('\n');
  assert.match(cues, /Mt\. Timpanogos/);
  assert.match(cues, /Full Moon/);
  assert.match(cues, /Hidden Peak/);
  assert.match(cues, /enclosed cabin/);
  assert.match(cues, /SR-210/);
  assert.match(cues, /Silver Lake/);
  assert.match(cues, /Bald Mountain/);
  assert.match(cues, /ski-jump/);
  assert.match(cues, /museum grounds/);
  assert.match(cues, /alpine rail coaster/);
  assert.match(cues, /operator rider rules/);
  for (const spot of UTAH_SCENIC_LIFTS) {
    assert.equal(spot.mapsUrl, scenicMapsSearchUrl(spot.mapsQuery));
    assert.equal(spot.mapsUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.mapsQuery)}`);
    assert.match(spot.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(spot.mapsUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(/\d/.test(spot.mapsQuery), false);
  }

  for (const house of HOUSES) {
    const corpus = guestCorpus(house);
    assert.deepEqual(guardProblems(corpus, true), [], house);
    const html = renderHouse(house, 8);
    assert.deepEqual(guardProblems(html), [], house);
    assert.doesNotMatch(html, BOOKING);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!.replaceAll('&amp;', '&'));
    assert.ok(hrefs.length >= UTAH_SCENIC_LIFTS.length, house);
    for (const href of hrefs) {
      const maps = href.startsWith('https://www.google.com/maps/search/?api=1&query=');
      const udot = href === SCENIC_UDOT_URL;
      assert.equal(maps || udot, true, href);
    }
  }
  assert.doesNotMatch(LIB_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(UI_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(LIB_SOURCE, /\b\d+\s*inches?\b/i);
  assert.doesNotMatch(UI_SOURCE, /\b\d+\s*inches?\b/i);
});

test('ride style and non-skier filters shortlist rides and winter puts the tram first', () => {
  assert.deepEqual(
    orderedScenicSpots('river', 'all', 'all_rides', 'summer_scenic_lifts_and_slides').map((spot) => spot.id),
    SUMMER_ORDER,
  );
  assert.deepEqual(
    orderedScenicSpots('ranch', 'all', 'all_rides', 'winter_tram_and_coaster_weather').map((spot) => spot.id),
    [SNOWBIRD_TRAM_ID, SUNDANCE_CHAIR_ID, DEER_VALLEY_CHAIR_ID, OLYMPIC_PARK_CHAIR_ID, PARK_CITY_COASTER_ID],
  );
  assert.deepEqual(
    orderedScenicSpots('lindon', 'scenic_chairlift', 'all_rides', 'autumn_foliage_lift_rides').map((spot) => spot.id),
    [SUNDANCE_CHAIR_ID, DEER_VALLEY_CHAIR_ID, OLYMPIC_PARK_CHAIR_ID],
  );
  assert.deepEqual(orderedScenicSpots('together', 'enclosed_aerial_tram', 'all_rides', 'summer_scenic_lifts_and_slides').map((spot) => spot.id), [
    SNOWBIRD_TRAM_ID,
  ]);
  assert.deepEqual(
    orderedScenicSpots('river', 'mountain_coaster_slide', 'all_rides', 'summer_scenic_lifts_and_slides').map((spot) => spot.id),
    [PARK_CITY_COASTER_ID],
  );
  assert.deepEqual(orderedScenicSpots('river', 'mountain_coaster_slide', 'enclosed_or_easy', 'summer_scenic_lifts_and_slides'), []);

  const easy = orderedScenicSpots('ranch', 'all', 'enclosed_or_easy', 'summer_scenic_lifts_and_slides').map((spot) => spot.id);
  assert.equal(easy.includes(PARK_CITY_COASTER_ID), false);
  assert.equal(easy.includes(SNOWBIRD_TRAM_ID), true);
  assert.equal(easy.includes(SUNDANCE_CHAIR_ID), true);
  assert.equal(easy.includes(DEER_VALLEY_CHAIR_ID), true);
  assert.equal(easy.includes(OLYMPIC_PARK_CHAIR_ID), true);
  assert.equal(UTAH_SCENIC_LIFTS.find((spot) => spot.id === SNOWBIRD_TRAM_ID)?.easy, true);
  assert.equal(UTAH_SCENIC_LIFTS.find((spot) => spot.id === PARK_CITY_COASTER_ID)?.easy, false);
  assert.equal(isCloseScenicSpot('river', SUNDANCE_CHAIR_ID), true);
  assert.equal(isCloseScenicSpot('together', SUNDANCE_CHAIR_ID), true);
  assert.equal(isCloseScenicSpot('ranch', SUNDANCE_CHAIR_ID), false);
  assert.equal(isCloseScenicSpot('lindon', SNOWBIRD_TRAM_ID), false);
});

test('note scrubber removes secrets, phones, prices, booking pitches, height cutoffs, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubScenicNote(
      'river',
      'Stage daypacks in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. The fenced yard and the pool table and the arcade belong elsewhere.',
    ),
    'Stage daypacks in the heated game garage.',
  );
  assert.equal(
    scrubScenicNote('river', 'Warm up in the barrel sauna. The casita and the pergola are a different house. Instantly book a lane.'),
    'Warm up in the barrel sauna.',
  );
  assert.equal(
    scrubScenicNote('ranch', 'Gather by the brick fireplace. Use the barrel sauna. The riverfront is a different house. Pay now.'),
    'Gather by the brick fireplace.',
  );
  assert.equal(
    scrubScenicNote(
      'lindon',
      'Hot drinks from the coffee station. Pack swimwear for the hot tub. The barrel sauna is the other house. A jar was 12 dollars.',
    ),
    'Hot drinks from the coffee station.',
  );
  assert.equal(
    scrubScenicNote(
      'together',
      'Warm up in the barrel sauna. The Lindon House covered porch is a different stay. The stone fireplace is a different house. Meet at 9:00 am. June 14 was only a guess.',
    ),
    'Warm up in the barrel sauna.',
  );
  assert.equal(scrubScenicNote('lindon', `Bring layers. The snack was ${dollar}4.`), 'Bring layers.');
  assert.equal(scrubScenicNote('river', 'Bring layers. Skip the 5-star review. We will charge the group.'), 'Bring layers.');
  assert.equal(scrubScenicNote('ranch', 'Bring layers. guest@example.com is not for the sheet.'), 'Bring layers.');
  assert.equal(scrubScenicNote('lindon', 'Call (801) 555-0199 or 801-555-0100.'), '');
  assert.equal(scrubScenicNote('river', 'Pack layers. The cutoff is 48 inches.'), 'Pack layers.');
  assert.equal(scrubScenicNote('river', 801), '');
  assert.equal(scrubScenicNote('river', null), '');
  const long = scrubScenicNote('river', 'Layers '.repeat(300));
  assert.ok(long.length <= 800);
  assert.match(long, /Layers/);
});

test('localStorage stays per house and corrupt JSON recovers to the month window', () => {
  const store = memoryStore();
  assert.equal(scenicStorageKey('river'), `${SCENIC_LIFTS_STORAGE_PREFIX}:river`);
  assert.equal(scenicStorageKey('ranch'), `${SCENIC_LIFTS_STORAGE_PREFIX}:ranch`);
  assert.equal(scenicStorageKey('together'), `${SCENIC_LIFTS_STORAGE_PREFIX}:together`);
  assert.notEqual(scenicStorageKey('river'), scenicStorageKey('lindon'));
  assert.notEqual(scenicStorageKey('together'), scenicStorageKey('ranch'));

  saveScenicPlan(store, {
    house: 'river',
    spotIds: [SNOWBIRD_TRAM_ID, 'not-a-spot'],
    groupSize: 80,
    style: 'scenic_chairlift',
    pace: 'enclosed_or_easy',
    window: 'summer_scenic_lifts_and_slides',
    note: 'Stage daypacks in the heated game garage. Call 801-555-0199.',
  });
  saveScenicPlan(store, {
    house: 'ranch',
    spotIds: [SUNDANCE_CHAIR_ID],
    groupSize: 2,
    window: 'spring_mud_maintenance_check',
    note: 'Gather by the fenced yard.',
  });

  const rawRiver = store.getItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes(SNOWBIRD_TRAM_ID), true);
  assert.equal(rawRiver?.includes('not-a-spot'), false);
  assert.equal(rawRiver?.includes('801'), false);
  assert.equal(store.getItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadScenicPlan(store, 'river', 1);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.window, 'summer_scenic_lifts_and_slides');
  assert.equal(loadedRiver.state.groupSize, SLEEPS.river);
  assert.deepEqual(loadedRiver.state.spotIds, [SNOWBIRD_TRAM_ID]);
  assert.equal(loadedRiver.state.style, 'scenic_chairlift');
  assert.equal(loadedRiver.state.pace, 'enclosed_or_easy');
  assert.equal(loadedRiver.state.note, 'Stage daypacks in the heated game garage.');
  assert.equal(loadedRiver.state.house, 'river');

  const loadedRanch = loadScenicPlan(store, 'ranch', 8);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.spotIds, [SUNDANCE_CHAIR_ID]);
  assert.equal(loadedRanch.state.note, 'Gather by the fenced yard.');
  assert.equal(loadedRanch.state.window, 'spring_mud_maintenance_check');
  assert.equal(loadedRanch.state.groupSize, 2);

  store.setItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`, '{');
  const corrupt = loadScenicPlan(store, 'lindon', 4);
  assert.equal(corrupt.saved, false);
  assert.equal(corrupt.state.house, 'lindon');
  assert.equal(corrupt.state.window, 'spring_mud_maintenance_check');
  assert.deepEqual(corrupt.state.spotIds, []);
  assert.equal(corrupt.state.groupSize, DEFAULT_SCENIC_GROUP);
  store.setItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadScenicPlan(store, 'lindon', 9).saved, false);
  assert.equal(loadScenicPlan(store, 'lindon', 9).state.window, 'autumn_foliage_lift_rides');
  store.setItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadScenicPlan(store, 'lindon', 7).saved, false);
  store.setItem(
    `${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', spotIds: [SUNDANCE_CHAIR_ID], note: 'wrong house' }),
  );
  assert.equal(loadScenicPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadScenicPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadScenicPlan(store, 'lindon', 3).state.window, 'spring_mud_maintenance_check');
  store.setItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 2, house: 'lindon', spotIds: [SNOWBIRD_TRAM_ID] }));
  assert.equal(loadScenicPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadScenicPlan(store, 'lindon', 11).state.window, 'winter_tram_and_coaster_weather');
  store.setItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:lindon`, 'x'.repeat(20001));
  assert.equal(loadScenicPlan(store, 'lindon', 6).saved, false);
  assert.equal(loadScenicPlan(store, 'lindon', 6).state.window, 'summer_scenic_lifts_and_slides');
  assert.equal(loadScenicPlan(store, 'river', 1).saved, true);

  const reset = resetScenicPlan(store, 'river', 10);
  assert.equal(store.getItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.window, 'autumn_foliage_lift_rides');
  assert.deepEqual(reset.spotIds, []);
  assert.equal(store.getItem(`${SCENIC_LIFTS_STORAGE_PREFIX}:ranch`)?.includes(SUNDANCE_CHAIR_ID), true);

  const blocked: ScenicStorage = {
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
  assert.equal(loadScenicPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(loadScenicPlan(blocked, 'ranch', 8).state.window, 'summer_scenic_lifts_and_slides');
  assert.equal(saveScenicPlan(blocked, { house: 'ranch', groupSize: 2 }).groupSize, 2);
  assert.equal(resetScenicPlan(blocked, 'ranch', 1).window, 'winter_tram_and_coaster_weather');
  assert.equal(saveScenicPlan(null, { house: 'lindon', groupSize: 3 }).groupSize, 3);
  assert.equal(loadScenicPlan(null, 'together', 5).state.window, 'spring_mud_maintenance_check');
});

test('SSR render exposes the scenic lifts guide for every stay scope', () => {
  for (const house of HOUSES) {
    const html = renderHouse(house, 7);
    const plan = buildScenicPlan(house, DEFAULT_SCENIC_GROUP, 'summer_scenic_lifts_and_slides', 7);
    assert.match(html, /data-bot="utah-scenic-lifts-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="summer_scenic_lifts_and_slides"/);
    assert.match(html, /data-style="all"/);
    assert.match(html, /data-pace="all_rides"/);
    assert.match(html, /data-shoulder="no"/);
    assert.match(html, /data-pass-rules="no"/);
    assert.match(html, new RegExp(`data-storage-key="${SCENIC_LIFTS_STORAGE_PREFIX}:${house}"`));
    assert.match(html, new RegExp(`data-max="${maxScenicGroup(house)}"`));
    assert.match(html, new RegExp(`data-group="${DEFAULT_SCENIC_GROUP}"`));
    assert.match(html, new RegExp(`data-layers="${plan.gear.find((line) => line.id === 'layers')?.count}"`));
    assert.match(html, /data-bot="utah-scenic-lifts-copy"/);
    assert.match(html, /data-bot="utah-scenic-lifts-reset"/);
    assert.match(html, /data-bot="utah-scenic-lifts-sheet"/);
    assert.match(html, /data-bot="utah-scenic-lifts-rules"/);
    assert.match(html, /data-bot="utah-scenic-lifts-stay-rhythm"/);
    assert.match(html, /Copy Scenic Lifts/);
    assert.match(html, /Coasters Day Sheet/);
    assert.match(html, />Reset</);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn));
    assert.ok(html.includes(quietHoursSentence(house === 'together' ? 'river' : house)));
    assert.ok(html.includes(SCENIC_SAFETY_NOTICE));
    for (const spot of UTAH_SCENIC_LIFTS) {
      assert.match(html, new RegExp(`data-bot="utah-scenic-lifts-spot-${spot.id}"`));
      assert.match(html, new RegExp(`data-bot="utah-scenic-lifts-map-${spot.id}"`));
      assert.ok(html.includes(htmlText(spot.mapsUrl)), spot.id);
      assert.ok(html.includes(htmlText(spot.name)), spot.id);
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
  assert.match(together, /detached casita/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/);

  const river = renderHouse('river', 7);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /just minutes up the canyon/);
  assert.match(river, /data-gear="swimwear"/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/);

  const ranch = renderHouse('ranch', 7);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /data-gear="swimwear"/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace|riverfront|riverbank/);

  const lindon = renderHouse('lindon', 7);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /hot drinks/);
  assert.match(lindon, /data-gear="drinks"/);
  assert.doesNotMatch(lindon, /data-gear="swimwear"/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room|pergola|heated game garage/);

  const fallback = renderToStaticMarkup(createElement(UtahScenicLiftsGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-window="summer_scenic_lifts_and_slides"/);
  assert.match(fallback, /data-bot="utah-scenic-lifts-guide"/);
  assert.match(UI_SOURCE, /export type UtahScenicLiftsGuideProps = \{ house\?: ScenicLiftsHouseScope; month\?: number \}/);
  assert.match(UI_SOURCE, /export function UtahScenicLiftsGuide\(\{ house = 'together', month \}: UtahScenicLiftsGuideProps\)/);
});

test('spring flags maintenance, winter flags lift-pass rules, and summer stays on scenic rides', () => {
  const july = renderHouse('river', 7);
  assert.match(july, /data-window="summer_scenic_lifts_and_slides"/);
  assert.match(july, /data-shoulder="no"/);
  assert.match(july, /data-pass-rules="no"/);
  assert.match(july, /data-month="7"/);
  assert.match(july, /June through August/);
  assert.doesNotMatch(july, /data-bot="utah-scenic-lifts-shoulder"/);
  assert.doesNotMatch(july, /data-bot="utah-scenic-lifts-pass-rules"/);
  assert.doesNotMatch(july, /data-bot="utah-scenic-lifts-tram-highlight"/);
  assert.doesNotMatch(july, /lift pass/);
  const sundanceAt = july.indexOf(`data-bot="utah-scenic-lifts-spot-${SUNDANCE_CHAIR_ID}"`);
  const tramAt = july.indexOf(`data-bot="utah-scenic-lifts-spot-${SNOWBIRD_TRAM_ID}"`);
  assert.ok(sundanceAt > 0 && sundanceAt < tramAt);

  const january = renderHouse('ranch', 1);
  assert.match(january, /data-window="winter_tram_and_coaster_weather"/);
  assert.match(january, /data-pass-rules="yes"/);
  assert.match(january, /data-shoulder="no"/);
  assert.match(january, /data-bot="utah-scenic-lifts-pass-rules"/);
  assert.match(january, /data-bot="utah-scenic-lifts-tram-highlight"/);
  assert.match(january, /lift pass/);
  assert.match(january, /foot passenger may not ride/);
  const winterTram = january.indexOf(`data-bot="utah-scenic-lifts-spot-${SNOWBIRD_TRAM_ID}"`);
  const winterSundance = january.indexOf(`data-bot="utah-scenic-lifts-spot-${SUNDANCE_CHAIR_ID}"`);
  assert.ok(winterTram > 0 && winterTram < winterSundance);

  const april = renderHouse('lindon', 4);
  assert.match(april, /data-window="spring_mud_maintenance_check"/);
  assert.match(april, /data-shoulder="yes"/);
  assert.match(april, /data-pass-rules="no"/);
  assert.match(april, /data-bot="utah-scenic-lifts-shoulder"/);
  assert.match(april, /maintenance/);
  assert.match(april, /mud/);
  assert.match(april, /foot passenger/);
  assert.doesNotMatch(april, /data-bot="utah-scenic-lifts-pass-rules"/);
  assert.doesNotMatch(april, /lift pass/);

  const october = renderHouse('together', 10);
  assert.match(october, /data-window="autumn_foliage_lift_rides"/);
  assert.match(october, /foliage/);
  assert.match(october, /Full Moon/);
  assert.match(october, /data-shoulder="no"/);
  assert.match(october, /data-pass-rules="no"/);
  assert.match(october, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));

  for (const month of [3, 5]) {
    const html = renderHouse('ranch', month);
    assert.match(html, /data-window="spring_mud_maintenance_check"/, `month ${month}`);
    assert.match(html, /data-shoulder="yes"/);
    assert.match(html, /maintenance closures/);
  }
  for (const month of [11, 12, 2]) {
    const html = renderHouse('river', month);
    assert.match(html, /data-window="winter_tram_and_coaster_weather"/, `month ${month}`);
    assert.match(html, /lift pass/);
    assert.match(html, /foot passenger/);
  }

  const crossed = formatScenicSheet({ house: 'river', window: 'summer_scenic_lifts_and_slides', groupSize: 4 }, 4);
  assert.match(crossed, /Window: Summer scenic lifts and slides/);
  assert.match(crossed, /March through May is the shoulder/);
  assert.match(crossed, /maintenance/);
  assert.ok(crossed.includes(SCENIC_SAFETY_NOTICE));
});

test('scenic day sheet scales layers, drops Lindon swimwear, and keeps the operator notice', () => {
  const river = formatScenicSheet({
    house: 'river',
    spotIds: [SUNDANCE_CHAIR_ID, SNOWBIRD_TRAM_ID],
    groupSize: 6,
    style: 'scenic_chairlift',
    pace: 'enclosed_or_easy',
    window: 'summer_scenic_lifts_and_slides',
    note: 'Stage daypacks in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine.',
  }, 7);
  assert.match(river, /Scenic Lifts & Coasters Day Sheet/);
  assert.match(river, /House: Provo Canyon River House/);
  assert.match(river, /Window: Summer scenic lifts and slides/);
  assert.match(river, /Group size: 6/);
  assert.match(river, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(river, /Warm summit layers: 6/);
  assert.match(river, /Closed-toe shoes: 6/);
  assert.match(river, /Sun protection: 6/);
  assert.match(river, /Daypacks: 6/);
  assert.match(river, /Swimwear for the hot tub and barrel sauna: 6/);
  assert.match(river, /Cars for the canyon: 2/);
  assert.match(river, /Sundance Mountain Resort/);
  assert.match(river, /Snowbird Aerial Tram/);
  assert.match(river, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /just minutes up the canyon/);
  assert.match(river, /Stage daypacks in the heated game garage/);
  assert.ok(river.includes(houseStay('river').checkIn));
  assert.ok(river.includes(quietHoursSentence('river')));
  assert.ok(river.includes(SCENIC_SAFETY_NOTICE));
  assert.match(river, /wind or lightning holds/);
  assert.match(river, /udottraffic\.utah\.gov/);
  assert.doesNotMatch(river, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.doesNotMatch(river, /lift pass/);

  const ranch = formatScenicSheet(defaultScenicState('ranch', 4));
  assert.match(ranch, /Spring mud and maintenance/);
  assert.match(ranch, /maintenance/);
  assert.match(ranch, /mud/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /Swimwear for the pergola hot tub: 4/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace/);
  assert.ok(ranch.includes(SCENIC_SAFETY_NOTICE));

  const lindon = formatScenicSheet({
    house: 'lindon',
    groupSize: SLEEPS.lindon + 9,
    window: 'summer_scenic_lifts_and_slides',
    note: 'Hot drinks beside the stone fireplace.',
  });
  assert.match(lindon, new RegExp(`Group size: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Hot drinks from the kitchen and coffee station: ${SLEEPS.lindon}`));
  assert.match(lindon, new RegExp(`Warm summit layers: ${SLEEPS.lindon}`));
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /Hot drinks beside the stone fireplace/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|\bsauna\b|game room/);
  assert.ok(lindon.includes(SCENIC_SAFETY_NOTICE));
  assert.ok(lindon.includes(houseStay('lindon').checkOut));

  const together = formatScenicSheet(defaultScenicState('together', 11));
  assert.match(together, /Winter tram and coaster weather/);
  assert.match(together, /lift pass/);
  assert.match(together, /foot passenger may not ride/);
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /brick fireplace/);
  assert.match(together, new RegExp(`Overnight cap: ${SLEEPS_TOGETHER}`));
  assert.doesNotMatch(together, /covered porch|stone fireplace/);
  assert.doesNotMatch(together, new RegExp(`Overnight cap: ${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}`));
  assert.match(together, /None saved yet/);
  assert.match(together, /None yet/);
  assert.ok(together.includes(SCENIC_SAFETY_NOTICE));
  assert.ok(together.includes(quietHoursSentence('river')));
  assert.ok(together.includes(houseStay('ranch').checkIn));
});
