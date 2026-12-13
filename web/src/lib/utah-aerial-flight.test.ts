import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahAerialFlightGuide } from '../components/UtahAerialFlightGuide.tsx';
import {
  AERIAL_HOUSES,
  AERIAL_NOTE_LIMIT,
  AERIAL_SAFETY_NOTICE,
  AERIAL_SAFETY_TITLE,
  AERIAL_SEATS_PER_VEHICLE,
  AERIAL_SHEET_TITLE,
  AERIAL_STORAGE_LIMIT,
  AERIAL_STORAGE_PREFIX,
  AERIAL_WINDOW_FALLBACK,
  AERIAL_WINDOWS,
  DEFAULT_AERIAL_GROUP,
  HEBER_BALLOONS_ID,
  HEBER_GLIDERS_ID,
  POTM_SOUTH_ID,
  UTAH_AERIAL_SITES,
  WINDOW_COPY,
  aerialHouses,
  aerialMapsSearchUrl,
  aerialPackLines,
  aerialStayFacts,
  aerialStorageKey,
  buildAerialPlan,
  clampAerialGroup,
  defaultAerialState,
  formatAerialSheet,
  houseAerialRules,
  houseAerialStaging,
  loadAerialPlan,
  maxAerialGroup,
  monthToAerialWindow,
  orderedAerialSpots,
  publishedStayRhythm,
  resetAerialPlan,
  resolveAerialWindow,
  saveAerialPlan,
  scrubAerialNote,
  type AerialHouseScope,
  type AerialStorage,
  type AerialWindow,
} from './utah-aerial-flight.ts';

const libSource = readFileSync(new URL('./utah-aerial-flight.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahAerialFlightGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801\s*[-.]\d{3})/;
const PRICE = /(?:\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b)/i;
const RATING = /\b(?:rated|star rating|five stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
const WEIGHT = /\b\d+(?:\.\d+)?\s*(?:lbs?|pounds?|kg)\b|\bweight\s+(?:limit|cutoff|maximum|max)\b/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;
const STREET = /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,4}\s+(?:street|avenue|road|drive|lane|boulevard|court)\b/i;

const AMENITY_BAN: Record<AerialHouseScope, RegExp> = {
  river: /fenced yard|pool table|\barcade\b|detached casita|\bpergola\b|brick fireplace|covered porch|stone fireplace|coffee station|ranch house|lindon house/i,
  ranch: /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace|coffee station|river house|lindon house/i,
  lindon: /hot tub|\bsauna\b|swimwear|game room|heated game garage|\bpergola\b|brick fireplace|pool table|\barcade\b/i,
  together: /covered porch|stone fireplace|coffee station/i,
};

function memory(): AerialStorage & { data: Map<string, string> } {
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

function renderHouse(house: AerialHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahAerialFlightGuide, month === undefined ? { house } : { house, month }));
}

function normClock(value: string): string {
  return value.toLowerCase().replace(/\./g, '').replace(/\s+/g, '');
}

function assertOnlyPublishedTimes(text: string): void {
  const allowed = new Set<string>();
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(house);
    allowed.add(normClock(stay.checkIn));
    allowed.add(normClock(stay.checkOut));
    const quiet = quietHoursSentence(house);
    const found = quiet.match(/\b\d{1,2}(?::\d{2})?\s*(?:a\.m\.|p\.m\.|am|pm)\b/gi) ?? [];
    for (const token of found) allowed.add(normClock(token));
  }
  const tokens = text.match(/\b\d{1,2}(?::\d{2})?\s*(?:a\.m\.|p\.m\.|am|pm)\b/gi) ?? [];
  for (const token of tokens) {
    assert.equal(allowed.has(normClock(token)), true, token);
  }
}

function assertNoInventedCommerce(text: string): void {
  assert.doesNotMatch(text, PRICE);
  assert.doesNotMatch(text, PHONE);
  assert.doesNotMatch(text, BOOKING);
  assert.doesNotMatch(text, RATING);
  assert.doesNotMatch(text, WEIGHT);
  assert.doesNotMatch(text, SECRET);
  assert.doesNotMatch(text, STREET);
  assert.equal(text.includes('@'), false);
  assert.equal(text.includes('801-'), false);
  assertOnlyPublishedTimes(text);
}

test('monthToAerialWindow maps the four flying seasons and falls back to summer', () => {
  const expected: Record<number, AerialWindow> = {
    1: 'winter_crisp_calm_windows',
    2: 'winter_crisp_calm_windows',
    3: 'spring_gusty_weather_flex',
    4: 'spring_gusty_weather_flex',
    5: 'spring_gusty_weather_flex',
    6: 'summer_dawn_thermals_and_soaring',
    7: 'summer_dawn_thermals_and_soaring',
    8: 'summer_dawn_thermals_and_soaring',
    9: 'autumn_golden_ridge_flying',
    10: 'autumn_golden_ridge_flying',
    11: 'autumn_golden_ridge_flying',
    12: 'winter_crisp_calm_windows',
  };
  for (const month of Object.keys(expected).map(Number)) {
    assert.equal(monthToAerialWindow(month), expected[month]);
  }
  assert.equal(monthToAerialWindow(), AERIAL_WINDOW_FALLBACK);
  assert.equal(monthToAerialWindow(undefined), AERIAL_WINDOW_FALLBACK);
  for (const month of [0, 13, 1.5, Number.NaN, -4]) {
    assert.equal(monthToAerialWindow(month), AERIAL_WINDOW_FALLBACK);
  }
  assert.equal(AERIAL_WINDOW_FALLBACK, 'summer_dawn_thermals_and_soaring');
  assert.deepEqual([...AERIAL_WINDOWS], [
    'winter_crisp_calm_windows',
    'spring_gusty_weather_flex',
    'summer_dawn_thermals_and_soaring',
    'autumn_golden_ridge_flying',
  ]);
  assert.match(WINDOW_COPY.winter_crisp_calm_windows.detail, /December through February/);
  assert.match(WINDOW_COPY.spring_gusty_weather_flex.detail, /March through May/);
  assert.match(WINDOW_COPY.summer_dawn_thermals_and_soaring.detail, /June through August/);
  assert.match(WINDOW_COPY.autumn_golden_ridge_flying.detail, /September through November/);
  assert.equal(resolveAerialWindow('winter_crisp_calm_windows', 7), 'winter_crisp_calm_windows');
  assert.equal(resolveAerialWindow('nope', 1), 'winter_crisp_calm_windows');
  assert.equal(resolveAerialWindow('nope', 99), AERIAL_WINDOW_FALLBACK);
  for (const copy of Object.values(WINDOW_COPY)) assertNoInventedCommerce(copy.detail);
});

test('group size clamps to SLEEPS or SLEEPS_TOGETHER and together is River plus Ranch', () => {
  assert.deepEqual(aerialHouses('together'), ['river', 'ranch']);
  assert.deepEqual(aerialHouses('lindon'), ['lindon']);
  assert.equal(aerialHouses('together').includes('lindon'), false);
  assert.equal(aerialHouses('nope').includes('lindon'), false);
  assert.equal(maxAerialGroup('river'), SLEEPS.river);
  assert.equal(maxAerialGroup('ranch'), SLEEPS.ranch);
  assert.equal(maxAerialGroup('lindon'), SLEEPS.lindon);
  assert.equal(maxAerialGroup('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(maxAerialGroup('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(maxAerialGroup('nope'), SLEEPS_TOGETHER);
  assert.equal(clampAerialGroup('river', SLEEPS.river + 9), SLEEPS.river);
  assert.equal(clampAerialGroup('ranch', SLEEPS.ranch + 1), SLEEPS.ranch);
  assert.equal(clampAerialGroup('lindon', SLEEPS.lindon + 5), SLEEPS.lindon);
  assert.equal(clampAerialGroup('together', SLEEPS_TOGETHER + SLEEPS.lindon), SLEEPS_TOGETHER);
  assert.equal(clampAerialGroup('ranch', 0), 1);
  assert.equal(clampAerialGroup('ranch', -3), 1);
  assert.equal(clampAerialGroup('ranch', 0.9), 1);
  assert.equal(clampAerialGroup('river', 'nope'), 1);
  assert.equal(clampAerialGroup('river', '8'), 8);
  assert.equal(clampAerialGroup('lindon', '8.5'), 1);
  const full = buildAerialPlan('river', SLEEPS.river, 'summer_dawn_thermals_and_soaring', 7);
  assert.equal(full.groupSize, SLEEPS.river);
  assert.equal(full.maxGroup, SLEEPS.river);
  assert.equal(full.vehicles, Math.max(1, Math.ceil(SLEEPS.river / AERIAL_SEATS_PER_VEHICLE)));
  assert.equal(full.gear.every((line) => line.count === SLEEPS.river), true);
  assert.doesNotMatch(libSource, /sleeps\s+\d/i);
  assert.doesNotMatch(uiSource, /sleeps\s+\d/i);
  assert.doesNotMatch(libSource, /river:\s*22|ranch:\s*20|lindon:\s*12/);
  assert.doesNotMatch(libSource, /4:00|11:00|10 PM/);
  assert.doesNotMatch(uiSource, /4:00|11:00|10 PM/);
});

test('River House stages the heated game garage, hot tub, and barrel sauna', () => {
  const staging = houseAerialStaging('river');
  const rules = houseAerialRules('river');
  const pack = aerialPackLines('river', 5).map((line) => line.label).join(' ');
  const facts = aerialStayFacts('river');
  assert.match(staging, /US-189/);
  assert.match(staging, /Heber Valley/);
  assert.match(staging, /heated game garage/);
  assert.match(staging, /folding chairs/);
  assert.match(staging, /windbreakers/);
  assert.match(staging, /binoculars/);
  assert.match(staging, /hot tub/);
  assert.match(staging, /barrel sauna/);
  assert.match(staging, /quiet hours/i);
  assert.match(rules, new RegExp(quietHoursSentence('river').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(rules, new RegExp(houseStay('river').checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(rules, new RegExp(houseStay('river').checkOut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(publishedStayRhythm('river'), /River House check-in/);
  assert.doesNotMatch(rules, AMENITY_BAN.river);
  assert.match(pack, /Windbreakers/);
  assert.match(pack, /Folding chairs/);
  assert.match(pack, /Binoculars/);
  assert.match(pack, /Swimwear for the hot tub and barrel sauna/);
  assert.equal(facts.length, 1);
  assert.equal(facts[0]?.house, 'river');
  assert.equal(facts[0]?.checkIn, houseStay('river').checkIn);
  assert.equal(facts[0]?.checkOut, houseStay('river').checkOut);
  assert.equal(facts[0]?.quietHours, quietHoursSentence('river'));
  assert.doesNotMatch(staging + pack, /fenced yard|pool table|\barcade\b/i);
});

test('Ranch House stages the pergola hot tub, brick fireplace, casita, and fenced yard', () => {
  const staging = houseAerialStaging('ranch');
  const rules = houseAerialRules('ranch');
  const pack = aerialPackLines('ranch', 3).map((line) => line.label).join(' ');
  assert.match(staging, /I-15/);
  assert.match(staging, /Point of the Mountain/);
  assert.match(staging, /brick fireplace/);
  assert.match(staging, /pergola hot tub/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /game room/);
  assert.match(staging, /pool table/);
  assert.match(staging, /arcade/);
  assert.match(staging, /detached casita/);
  assert.match(rules, new RegExp(quietHoursSentence('ranch').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(aerialStayFacts('ranch')[0]?.checkIn, houseStay('ranch').checkIn);
  assert.doesNotMatch(rules, AMENITY_BAN.ranch);
  assert.match(pack, /Swimwear for the pergola hot tub/);
  assert.doesNotMatch(staging + pack, /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage/i);
});

test('Lindon House stages the covered porch and stone fireplace without soak or game-room gear', () => {
  const staging = houseAerialStaging('lindon');
  const rules = houseAerialRules('lindon');
  const pack = aerialPackLines('lindon', 3);
  const labels = pack.map((line) => line.label).join(' ');
  assert.match(staging, /Point of the Mountain/);
  assert.match(staging, /kitchen and coffee station/);
  assert.match(staging, /covered porch/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /stone fireplace/);
  assert.match(rules, new RegExp(quietHoursSentence('lindon').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(aerialStayFacts('lindon')[0]?.quietHours, quietHoursSentence('lindon'));
  assert.match(labels, /Thermos from the kitchen and coffee station/);
  assert.match(labels, /Windbreakers/);
  assert.match(labels, /Folding chairs/);
  assert.match(labels, /Binoculars/);
  assert.equal(pack.every((line) => line.count === 3), true);
  assert.doesNotMatch(rules, AMENITY_BAN.lindon);
  assert.doesNotMatch(labels, /hot tub|\bsauna\b|swimwear|game room/i);
  assert.equal(pack.some((line) => line.id === 'swimwear'), false);
});

test('together pairs the River House with the Ranch House and leaves Lindon out', () => {
  const staging = houseAerialStaging('together');
  const rhythm = publishedStayRhythm('together');
  const rules = houseAerialRules('together');
  const pack = aerialPackLines('together', 4).map((line) => line.label).join(' ');
  assert.match(staging, /River House/);
  assert.match(staging, /Ranch House/);
  assert.match(staging, /Lindon House is not part of this stay/);
  assert.match(staging, /heated game garage/);
  assert.match(staging, /barrel sauna/);
  assert.match(staging, /pergola hot tub/);
  assert.match(staging, /brick fireplace/);
  assert.match(staging, /fenced yard/);
  assert.match(staging, /pool table/);
  assert.match(staging, /detached casita/);
  assert.match(rhythm, /River House check-in/);
  assert.match(rhythm, /Ranch House check-in/);
  assert.doesNotMatch(rhythm, /Lindon House check-in/);
  assert.match(rhythm, new RegExp(quietHoursSentence('river').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(rhythm, new RegExp(houseStay('river').checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(rhythm, new RegExp(houseStay('ranch').checkOut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(rules, AMENITY_BAN.together);
  assert.match(pack, /Swimwear for the hot tub warm-up/);
  assert.doesNotMatch(pack, /coffee station|covered porch|stone fireplace|swimwear for the pergola/i);
  assert.equal(aerialStayFacts('together').map((fact) => fact.house).join(','), 'river,ranch');
});

test('FAA, USHPA, weather-standby, and spectator clearance stay on every plan and sheet', () => {
  assert.match(AERIAL_SAFETY_TITLE, /Aviation Safety, Weather Holds & Spectator Rules/);
  assert.match(AERIAL_SAFETY_NOTICE, /FAA-certificated pilots/);
  assert.match(AERIAL_SAFETY_NOTICE, /USHPA-certified tandem instructors/);
  assert.match(AERIAL_SAFETY_NOTICE, /weather- and wind-dependent/);
  assert.match(AERIAL_SAFETY_NOTICE, /early-morning timing/);
  assert.match(AERIAL_SAFETY_NOTICE, /last-minute weather reschedule/);
  assert.match(AERIAL_SAFETY_NOTICE, /launch ramps/);
  assert.match(AERIAL_SAFETY_NOTICE, /landing zones/);
  assert.match(AERIAL_SAFETY_NOTICE, /children and pets/);
  assert.match(AERIAL_SAFETY_NOTICE, /wings and lines/);
  assertNoInventedCommerce(AERIAL_SAFETY_NOTICE);
  for (const house of AERIAL_HOUSES) {
    const plan = buildAerialPlan(house, 4, 'autumn_golden_ridge_flying', 10);
    const sheet = formatAerialSheet({ house, groupSize: 4, window: 'autumn_golden_ridge_flying' }, 10);
    assert.equal(plan.safetyNotice, AERIAL_SAFETY_NOTICE);
    assert.ok(sheet.startsWith(AERIAL_SHEET_TITLE));
    assert.ok(sheet.includes(AERIAL_SAFETY_TITLE));
    assert.ok(sheet.includes(AERIAL_SAFETY_NOTICE));
    assert.match(sheet, /Overnight cap: \d+/);
    assert.match(sheet, new RegExp('Overnight cap: ' + String(plan.maxGroup)));
    assert.equal(plan.maxGroup, house === 'together' ? SLEEPS_TOGETHER : SLEEPS[house]);
    assertNoInventedCommerce(sheet);
    assert.doesNotMatch(sheet, AMENITY_BAN[house]);
  }
});

test('flight parks use Google Maps searches only and invent no prices, clocks, phones, or ratings', () => {
  assert.equal(UTAH_AERIAL_SITES.length, 5);
  const urls = (libSource + '\n' + uiSource).match(/https?:\/\/[^\s`'"]+/g) ?? [];
  assert.ok(urls.length >= 1);
  for (const url of urls) {
    assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
  }
  for (const site of UTAH_AERIAL_SITES) {
    const url = new URL(site.mapsUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), site.mapsQuery);
    assert.equal(/\d/.test(site.mapsQuery), false);
    assert.doesNotMatch(site.mapsQuery, STREET);
    assert.doesNotMatch(site.cue, PRICE);
    assert.doesNotMatch(site.cue, PHONE);
    assert.doesNotMatch(site.cue, BOOKING);
    assert.doesNotMatch(site.cue, RATING);
    assert.doesNotMatch(site.cue, WEIGHT);
    assert.equal(site.mapsUrl.includes('%24'), false);
    assertNoInventedCommerce(site.cue);
    assertNoInventedCommerce(site.name);
  }
  assert.equal(
    aerialMapsSearchUrl('Heber Valley hot air balloon Heber City Midway Utah'),
    UTAH_AERIAL_SITES.find((site) => site.id === HEBER_BALLOONS_ID)?.mapsUrl,
  );
  const names = UTAH_AERIAL_SITES.map((site) => site.name).join('\n');
  assert.match(names, /Point of the Mountain Flight Park — South Side/);
  assert.match(names, /Point of the Mountain Flight Park — North Side/);
  assert.match(names, /Heber Valley Dawn Hot-Air Balloon Corridor/);
  assert.match(names, /Heber Valley Airport — Mountain Glider and Sailplane Soaring/);
  assert.match(names, /Provo Municipal Airport and Utah Lake Scenic Flight Corridor/);

  const river = orderedAerialSpots('river', 'all', false, 'summer_dawn_thermals_and_soaring');
  assert.ok(river.findIndex((site) => site.id === HEBER_BALLOONS_ID) < river.findIndex((site) => site.id === POTM_SOUTH_ID));
  const lindon = orderedAerialSpots('lindon', 'all', false, 'summer_dawn_thermals_and_soaring');
  assert.ok(lindon.findIndex((site) => site.id === POTM_SOUTH_ID) < lindon.findIndex((site) => site.id === HEBER_BALLOONS_ID));
  const spectator = orderedAerialSpots('lindon', 'all', true, 'summer_dawn_thermals_and_soaring');
  assert.ok(spectator.length > 0);
  assert.equal(spectator.every((site) => site.spectator), true);
  assert.equal(spectator.some((site) => site.id === HEBER_GLIDERS_ID), false);
  assert.equal(spectator.some((site) => site.id === POTM_SOUTH_ID), true);
  assert.deepEqual(
    orderedAerialSpots('ranch', 'tandem_paragliding', false, 'summer_dawn_thermals_and_soaring').map((site) => site.id),
    [POTM_SOUTH_ID],
  );
  assert.deepEqual(
    orderedAerialSpots('river', 'hot_air_balloon', false, 'summer_dawn_thermals_and_soaring').map((site) => site.id),
    [HEBER_BALLOONS_ID],
  );
  assert.deepEqual(orderedAerialSpots('together', 'glider_scenic_flight', true, 'summer_dawn_thermals_and_soaring'), []);
  const winterRiver = orderedAerialSpots('river', 'all', false, 'winter_crisp_calm_windows');
  assert.ok(winterRiver.findIndex((site) => site.id === POTM_SOUTH_ID) < winterRiver.findIndex((site) => site.id === HEBER_GLIDERS_ID));

  const dirty = formatAerialSheet(
    {
      house: 'river',
      groupSize: 4,
      window: 'summer_dawn_thermals_and_soaring',
      spotIds: [HEBER_BALLOONS_ID, 'missing'],
      note: 'The balloon launches at 6:30 AM. Tickets are $18. Bring binoculars.',
    },
    8,
  );
  assert.match(dirty, /Bring binoculars/);
  assert.match(dirty, /google\.com\/maps\/search/);
  assert.match(dirty, /FAA-certificated/);
  assert.doesNotMatch(dirty, /6:30/);
  assert.doesNotMatch(dirty, /\$18/);
  assertNoInventedCommerce(dirty);
  assert.doesNotMatch(libSource, /\bbook now\b/i);
  assert.doesNotMatch(libSource, /\binstantly book\b/i);
  assert.doesNotMatch(libSource, /\bpay now\b/i);
  assert.doesNotMatch(libSource, /\bwe will charge\b/i);
  assert.doesNotMatch(uiSource, /\bbook now\b/i);
  assert.doesNotMatch(uiSource, /\binstantly book\b/i);
  assert.doesNotMatch(uiSource, /\bpay now\b/i);
  assert.doesNotMatch(uiSource, /\bwe will charge\b/i);
  assert.doesNotMatch(libSource, /\$\s*\d/);
  assert.doesNotMatch(uiSource, /\$\s*\d/);
  assert.doesNotMatch(libSource, /\b\d{3}-\d{3}-\d{4}\b/);
  assert.doesNotMatch(uiSource, /\b\d{3}-\d{3}-\d{4}\b/);
});

test('scrubAerialNote strips secrets, phones, emails, prices, pitches, clocks, and wrong-house amenities', () => {
  assert.equal(
    scrubAerialNote('lindon', 'Bring folding chairs and windbreakers for a spectator morning.'),
    'Bring folding chairs and windbreakers for a spectator morning.',
  );
  assert.equal(
    scrubAerialNote('river', 'US-189 is the canyon route. Bring binoculars.'),
    'US-189 is the canyon route. Bring binoculars.',
  );
  assert.equal(scrubAerialNote('river', 'Text 801-555-0199 when you arrive. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('ranch', 'Call (801) 555-0144 tonight. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('together', 'Email ada@example.com before lunch. Bring water.'), 'Bring water.');
  assert.equal(scrubAerialNote('lindon', 'Tickets are $18. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('ranch', 'Seats were 40 dollars. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('river', 'Door code is 4488. Bring a jacket.'), 'Bring a jacket.');
  assert.equal(scrubAerialNote('lindon', 'Wi-Fi password is alpine. Bring a jacket.'), 'Bring a jacket.');
  assert.equal(scrubAerialNote('ranch', 'Please book now. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('river', 'Instantly book the tandem. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('together', 'Pay now to hold a spot. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('lindon', 'We will charge a fee later. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('ranch', "We'll charge the card. Bring layers."), 'Bring layers.');
  assert.equal(scrubAerialNote('river', 'This outfit is rated five stars. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('ranch', 'The weight limit is 230 pounds. Bring layers.'), 'Bring layers.');
  assert.equal(scrubAerialNote('river', 'The balloon launches at 6:30 AM. Bring binoculars.'), 'Bring binoculars.');
  assert.equal(scrubAerialNote('lindon', 'Meet at 6 AM for the balloon. Bring chairs.'), 'Bring chairs.');
  assert.match(scrubAerialNote('lindon', 'Be back at 4:00 PM. Bring binoculars.'), /4:00 PM/);
  assert.equal(scrubAerialNote('river', 'Meet at 100 East Main Street. Bring binoculars.'), 'Bring binoculars.');
  assert.equal(
    scrubAerialNote('river', 'Stage chairs in the heated game garage. The fenced yard is elsewhere.'),
    'Stage chairs in the heated game garage.',
  );
  assert.match(scrubAerialNote('river', 'Warm up in the barrel sauna. Bring binoculars.'), /barrel sauna/);
  assert.equal(scrubAerialNote('river', 'Use the pool table after the flight. Keep voices low.'), 'Keep voices low.');
  assert.equal(
    scrubAerialNote('ranch', 'Warm up in the barrel sauna. Sit beside the brick fireplace.'),
    'Sit beside the brick fireplace.',
  );
  assert.equal(
    scrubAerialNote('ranch', 'Soak in the pergola hot tub. The riverfront is not here.'),
    'Soak in the pergola hot tub.',
  );
  assert.equal(
    scrubAerialNote('lindon', 'Pack swimwear for the hot tub. Relax on the covered porch.'),
    'Relax on the covered porch.',
  );
  assert.equal(
    scrubAerialNote('together', 'Head to the Lindon House for tea. Gather by the brick fireplace.'),
    'Gather by the brick fireplace.',
  );
  assert.equal(
    scrubAerialNote('together', 'Brew at the coffee station. Sit by the brick fireplace.'),
    'Sit by the brick fireplace.',
  );
  assert.equal(scrubAerialNote('river', 7), '');
  assert.equal(scrubAerialNote('ranch', null), '');
  assert.equal(scrubAerialNote('lindon', 'Bring layers.', 0), '');
  assert.equal(scrubAerialNote('river', 'x'.repeat(AERIAL_NOTE_LIMIT + 50)).length <= AERIAL_NOTE_LIMIT, true);
});

test('storage keys stay per house and corrupt JSON falls back', () => {
  const store = memory();
  saveAerialPlan(store, {
    house: 'river',
    window: 'winter_crisp_calm_windows',
    style: 'hot_air_balloon',
    spectatorOnly: true,
    groupSize: 8,
    spotIds: [HEBER_BALLOONS_ID, 'fake', HEBER_BALLOONS_ID],
    note: 'Canyon dawn. Door code is 4488.',
  });
  saveAerialPlan(store, {
    house: 'ranch',
    window: 'spring_gusty_weather_flex',
    style: 'tandem_paragliding',
    spectatorOnly: false,
    groupSize: 3,
    spotIds: [POTM_SOUTH_ID],
    note: 'Ridge afternoon. Tickets are $12.',
  });
  assert.equal(AERIAL_STORAGE_PREFIX, 'uml-utah-aerial-flight-v1');
  assert.equal(aerialStorageKey('river'), 'uml-utah-aerial-flight-v1:river');
  assert.equal(aerialStorageKey('together'), 'uml-utah-aerial-flight-v1:together');
  assert.equal(aerialStorageKey('nope'), 'uml-utah-aerial-flight-v1:together');
  assert.equal(store.data.size, 2);
  assert.equal(store.data.has('uml-utah-aerial-flight-v1:river'), true);
  assert.equal(store.data.has('uml-utah-aerial-flight-v1:ranch'), true);
  assert.equal(store.data.has('uml-utah-aerial-flight-v1:lindon'), false);
  assert.equal(store.data.get('uml-utah-aerial-flight-v1:river')?.includes('4488'), false);
  assert.equal(store.data.get('uml-utah-aerial-flight-v1:river')?.includes('Canyon dawn.'), true);
  assert.equal(store.data.get('uml-utah-aerial-flight-v1:ranch')?.includes('$'), false);
  assert.equal(store.data.get('uml-utah-aerial-flight-v1:ranch')?.includes('Ridge afternoon.'), true);

  const loaded = loadAerialPlan(store, 'river', 7);
  assert.equal(loaded.saved, true);
  assert.equal(loaded.state.house, 'river');
  assert.equal(loaded.state.window, 'winter_crisp_calm_windows');
  assert.equal(loaded.state.style, 'hot_air_balloon');
  assert.equal(loaded.state.spectatorOnly, true);
  assert.equal(loaded.state.groupSize, 8);
  assert.deepEqual(loaded.state.spotIds, [HEBER_BALLOONS_ID]);
  assert.equal(loaded.state.note, 'Canyon dawn.');
  assert.equal(loadAerialPlan(store, 'ranch', 7).state.groupSize, 3);
  assert.equal(loadAerialPlan(store, 'ranch', 7).state.window, 'spring_gusty_weather_flex');

  store.data.set('uml-utah-aerial-flight-v1:lindon', '{');
  const broken = loadAerialPlan(store, 'lindon', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.state.house, 'lindon');
  assert.equal(broken.state.window, 'summer_dawn_thermals_and_soaring');
  assert.equal(broken.state.groupSize, DEFAULT_AERIAL_GROUP);
  assert.deepEqual(broken.state.spotIds, []);
  assert.equal(broken.state.note, '');
  assert.equal(store.data.has('uml-utah-aerial-flight-v1:river'), true);

  store.data.set(
    'uml-utah-aerial-flight-v1:lindon',
    JSON.stringify({ v: 1, house: 'ranch', window: 'winter_crisp_calm_windows', groupSize: 9 }),
  );
  const wrongHouse = loadAerialPlan(store, 'lindon', 4);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.state.house, 'lindon');
  assert.equal(wrongHouse.state.window, 'spring_gusty_weather_flex');

  store.data.set('uml-utah-aerial-flight-v1:lindon', '[]');
  assert.equal(loadAerialPlan(store, 'lindon', 11).saved, false);
  store.data.set('uml-utah-aerial-flight-v1:lindon', 'null');
  assert.equal(loadAerialPlan(store, 'lindon', 11).saved, false);
  store.data.set(
    'uml-utah-aerial-flight-v1:lindon',
    JSON.stringify({ v: 2, house: 'lindon', window: 'summer_dawn_thermals_and_soaring' }),
  );
  assert.equal(loadAerialPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadAerialPlan(store, 'lindon', 11).state.window, 'autumn_golden_ridge_flying');
  store.data.set('uml-utah-aerial-flight-v1:lindon', 'x'.repeat(AERIAL_STORAGE_LIMIT + 1));
  assert.equal(loadAerialPlan(store, 'lindon', 6).saved, false);

  store.data.set(
    'uml-utah-aerial-flight-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      window: 'nope',
      style: 'nope',
      spectatorOnly: 'yes',
      groupSize: 3,
      spotIds: [POTM_SOUTH_ID, 'missing', POTM_SOUTH_ID],
      note: 'Porch afternoon. Pack swimwear.',
    }),
  );
  const healed = loadAerialPlan(store, 'lindon', 8);
  assert.equal(healed.saved, true);
  assert.equal(healed.state.window, 'summer_dawn_thermals_and_soaring');
  assert.equal(healed.state.style, 'all');
  assert.equal(healed.state.spectatorOnly, false);
  assert.equal(healed.state.groupSize, 3);
  assert.deepEqual(healed.state.spotIds, [POTM_SOUTH_ID]);
  assert.equal(healed.state.note, 'Porch afternoon.');

  const repair = memory();
  repair.data.set(
    aerialStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      window: 'spring_gusty_weather_flex',
      style: 'ground_spectator_friendly',
      spectatorOnly: false,
      groupSize: SLEEPS.river + SLEEPS.ranch,
      spotIds: [HEBER_BALLOONS_ID, 'fake'],
      note: 'Call 801-555-0199 tonight. Sit with the group.',
    }),
  );
  const repaired = loadAerialPlan(repair, 'river', 1);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.state.groupSize, SLEEPS.river);
  assert.equal(repaired.state.window, 'spring_gusty_weather_flex');
  assert.deepEqual(repaired.state.spotIds, [HEBER_BALLOONS_ID]);
  assert.equal(repaired.state.note, 'Sit with the group.');

  const minimalStore = memory();
  minimalStore.data.set(aerialStorageKey('ranch'), JSON.stringify({ v: 1, house: 'ranch' }));
  const minimal = loadAerialPlan(minimalStore, 'ranch', 3);
  assert.equal(minimal.saved, true);
  assert.equal(minimal.state.window, 'spring_gusty_weather_flex');
  assert.equal(minimal.state.groupSize, DEFAULT_AERIAL_GROUP);
  assert.equal(minimal.state.style, 'all');
  assert.equal(minimal.state.spectatorOnly, false);
  assert.deepEqual(minimal.state.spotIds, []);
  assert.equal(minimal.state.note, '');

  const fresh = resetAerialPlan(store, 'river', 1);
  assert.equal(store.data.has('uml-utah-aerial-flight-v1:river'), false);
  assert.equal(store.data.has('uml-utah-aerial-flight-v1:ranch'), true);
  assert.equal(fresh.house, 'river');
  assert.equal(fresh.window, 'winter_crisp_calm_windows');
  assert.equal(loadAerialPlan(store, 'ranch').state.window, 'spring_gusty_weather_flex');
  assert.equal(loadAerialPlan(store, 'ranch').state.groupSize, 3);

  const exploding: AerialStorage = {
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
  assert.equal(loadAerialPlan(exploding, 'river', 6).state.window, 'summer_dawn_thermals_and_soaring');
  assert.doesNotThrow(() => saveAerialPlan(exploding, { house: 'river', month: 6 }));
  assert.doesNotThrow(() => resetAerialPlan(exploding, 'river', 6));
  assert.equal(loadAerialPlan(null, 'ranch', 6).saved, false);
  assert.equal(loadAerialPlan(null, 'ranch', 6).state.window, 'summer_dawn_thermals_and_soaring');
  assert.equal(defaultAerialState('together').house, 'together');
  assert.equal(defaultAerialState('together').groupSize, DEFAULT_AERIAL_GROUP);
});

test('SSR render exposes the guide for all four scopes', () => {
  for (const house of AERIAL_HOUSES) {
    const html = renderHouse(house, 7);
    const cap = house === 'together' ? SLEEPS_TOGETHER : SLEEPS[house];
    assert.match(html, /data-bot="utah-aerial-flight-guide"/);
    assert.match(html, new RegExp('data-house="' + house + '"'));
    assert.match(html, /data-window="summer_dawn_thermals_and_soaring"/);
    assert.match(html, /data-style="all"/);
    assert.match(html, /data-spectator="no"/);
    assert.match(html, new RegExp('data-group="' + String(DEFAULT_AERIAL_GROUP) + '"'));
    assert.match(html, new RegExp('data-max="' + String(cap) + '"'));
    assert.match(html, new RegExp('data-storage-key="' + AERIAL_STORAGE_PREFIX + ':' + house + '"'));
    assert.match(html, /data-visible="5"/);
    assert.ok(html.includes(AERIAL_SAFETY_NOTICE));
    assert.match(html, /Aviation Safety, Weather Holds (?:&|&amp;) Spectator Rules/);
    assert.match(html, /FAA-certificated pilots/);
    assert.match(html, /USHPA-certified tandem instructors/);
    assert.match(html, /launch ramps/);
    assert.match(html, /landing zones/);
    assert.match(html, /Zero-fear spectator only/);
    assert.match(html, /grandparents and toddlers/);
    assert.match(html, /Point of the Mountain Flight Park — South Side/);
    assert.match(html, /Point of the Mountain Flight Park — North Side/);
    assert.match(html, /Heber Valley Dawn Hot-Air Balloon Corridor/);
    assert.match(html, /Heber Valley Airport/);
    assert.match(html, /Provo Municipal Airport/);
    assert.match(html, /Utah Lake/);
    assert.match(html, /google\.com\/maps\/search\/\?api=1(?:&|&amp;)query=/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /Copy Aerial Flight/);
    assert.match(html, />\s*Reset\s*</);
    assert.match(html, new RegExp(quietHoursSentence(house === 'together' ? 'river' : house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.doesNotMatch(html, AMENITY_BAN[house]);
    assertNoInventedCommerce(html.replace(/&amp;/g, '&'));
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]?.replace(/&amp;/g, '&') ?? '');
    assert.equal(hrefs.length, 5);
    for (const href of hrefs) {
      assert.match(href, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    }
  }

  const winter = renderHouse('river', 1);
  assert.match(winter, /data-window="winter_crisp_calm_windows"/);
  assert.match(winter, /heated game garage/);
  assert.match(winter, /barrel sauna/);
  assert.match(winter, /hot tub/);
  assert.match(winter, /US-189/);
  assert.doesNotMatch(winter, /fenced yard|pool table|\barcade\b/);
  assert.match(winter, new RegExp(houseStay('river').checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const spring = renderHouse('ranch', 4);
  assert.match(spring, /data-window="spring_gusty_weather_flex"/);
  assert.match(spring, /pergola hot tub/);
  assert.match(spring, /brick fireplace/);
  assert.match(spring, /detached casita/);
  assert.match(spring, /fenced yard/);
  assert.match(spring, /pool table/);
  assert.match(spring, /arcade/);
  assert.doesNotMatch(spring, /barrel sauna|\bsauna\b|riverfront|riverbank/);

  const lindon = renderHouse('lindon', 12);
  assert.match(lindon, /data-window="winter_crisp_calm_windows"/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /fenced yard/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|swimwear|game room/);

  const autumn = renderHouse('together', 10);
  assert.match(autumn, /data-window="autumn_golden_ridge_flying"/);
  assert.match(autumn, /River House/);
  assert.match(autumn, /Ranch House/);
  assert.match(autumn, /Lindon House is not part of this stay/);
  assert.match(autumn, /heated game garage/);
  assert.match(autumn, /pergola hot tub/);
  assert.doesNotMatch(autumn, /covered porch|stone fireplace|coffee station/);
  assert.doesNotMatch(autumn, /Lindon House check-in/);

  const auto = renderToStaticMarkup(createElement(UtahAerialFlightGuide, {}));
  assert.match(auto, /data-bot="utah-aerial-flight-guide"/);
  assert.match(auto, /data-house="together"/);
  assert.match(auto, /data-window="summer_dawn_thermals_and_soaring"/);
  assert.match(auto, /River House \+ Ranch House/);
  assert.match(auto, /Lindon House is not part of this stay/);

  assert.match(libSource, /export type AerialHouseScope = HouseId \| 'together'/);
  assert.match(libSource, /export type UtahAerialFlightGuideProps = \{ house\?: AerialHouseScope; month\?: number \}/);
  assert.match(uiSource, /export type \{ AerialHouseScope \}/);
  assert.match(uiSource, /export type UtahAerialFlightGuideProps = \{ house\?: AerialHouseScope; month\?: number \}/);
  assert.match(
    uiSource,
    /export function UtahAerialFlightGuide\(\{ house = 'together', month \}: UtahAerialFlightGuideProps\)/,
  );
  assert.match(uiSource, /data-bot="utah-aerial-flight-guide"/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(libSource, /uml-utah-aerial-flight-v1/);
  assert.match(libSource, /Copy Aerial Flight & Spectator Day Sheet/);
  assert.match(uiSource, /\{AERIAL_COPY_LABEL\}/);
});
