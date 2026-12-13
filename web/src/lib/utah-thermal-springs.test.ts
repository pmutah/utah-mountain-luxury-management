import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahThermalSpringsGuide } from '../components/UtahThermalSpringsGuide.tsx';
import {
  DEFAULT_THERMAL_GROUP,
  FIFTH_WATER_GATE_NOTICE,
  STYLE_COPY,
  THERMAL_COPY_LABEL,
  THERMAL_EASY_LABEL,
  THERMAL_GUIDE_DECK,
  THERMAL_GUIDE_HEADING,
  THERMAL_HOUSE_LABEL,
  THERMAL_HOUSE_TITLE,
  THERMAL_PACK_IDS,
  THERMAL_RESET_LABEL,
  THERMAL_SAFETY_NOTICE,
  THERMAL_SAFETY_TITLE,
  THERMAL_SHEET_TITLE,
  THERMAL_SPRINGS,
  THERMAL_STORAGE_LIMIT,
  THERMAL_STORAGE_PREFIX,
  THERMAL_STYLES,
  THERMAL_WINDOWS,
  WINDOW_COPY,
  buildThermalPlan,
  clampThermalGroup,
  defaultThermalState,
  fifthWaterGateHonesty,
  formatThermalSheet,
  houseThermalRules,
  houseThermalStaging,
  isNearThermalSpring,
  loadThermalPlan,
  maxThermalGroup,
  monthToThermalWindow,
  orderedThermalSprings,
  publishedThermalRhythm,
  resetThermalPlan,
  saveThermalPlan,
  scrubThermalNote,
  thermalEmptySpringNote,
  thermalGearLines,
  thermalHouses,
  thermalMapsSearchUrl,
  thermalPackLabel,
  thermalStayFacts,
  thermalStorageKey,
  type ThermalHouseScope,
  type ThermalStorage,
} from './utah-thermal-springs.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-thermal-springs.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(
  fileURLToPath(new URL('../components/UtahThermalSpringsGuide.tsx', import.meta.url)),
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
const TEMPERATURE = /\b\d+\s*°\s*f\b|\b\d+\s*degrees?\b/i;

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

function memoryStore(): ThermalStorage & { data: Map<string, string> } {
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

function guestCorpus(house: ThermalHouseScope): string {
  return [
    THERMAL_HOUSE_LABEL[house],
    THERMAL_HOUSE_TITLE[house],
    houseThermalStaging(house),
    THERMAL_SAFETY_TITLE,
    THERMAL_SAFETY_NOTICE,
    FIFTH_WATER_GATE_NOTICE,
    THERMAL_GUIDE_DECK,
    THERMAL_GUIDE_HEADING,
    THERMAL_COPY_LABEL,
    THERMAL_RESET_LABEL,
    THERMAL_EASY_LABEL,
    ...THERMAL_WINDOWS.flatMap((id) => [WINDOW_COPY[id].label, WINDOW_COPY[id].detail]),
    ...THERMAL_STYLES.flatMap((id) => [STYLE_COPY[id].label, STYLE_COPY[id].detail]),
    ...THERMAL_PACK_IDS.map((id) => thermalPackLabel(house, id)),
    ...THERMAL_SPRINGS.flatMap((spring) => [spring.name, spring.area, spring.summary, spring.mapsQuery, spring.mapsUrl]),
    thermalEmptySpringNote('hiked_natural_spring', true),
    thermalEmptySpringNote('geothermal_crater', true),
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
  if (hours && VENUE_HOURS.test(text)) problems.push('hours');
  return problems;
}

function renderHouse(house: ThermalHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahThermalSpringsGuide, { house, month }));
}

test('monthToThermalWindow maps the four soaking seasons and keeps the Diamond Fork winter and spring road gate honest', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(monthToThermalWindow(month), 'winter_steam_and_gates', `month ${month}`);
  for (const month of [4, 5]) assert.equal(monthToThermalWindow(month), 'spring_runoff_mud_watch', `month ${month}`);
  for (const month of [6, 7, 8]) assert.equal(monthToThermalWindow(month), 'summer_early_morning_soak', `month ${month}`);
  for (const month of [9, 10, 11]) assert.equal(monthToThermalWindow(month), 'autumn_crisp_canyon_soak', `month ${month}`);
  assert.equal(monthToThermalWindow(), 'summer_early_morning_soak');
  assert.equal(monthToThermalWindow(undefined), 'summer_early_morning_soak');
  assert.equal(monthToThermalWindow(0), 'summer_early_morning_soak');
  assert.equal(monthToThermalWindow(13), 'summer_early_morning_soak');
  assert.equal(monthToThermalWindow(6.5), 'summer_early_morning_soak');
  assert.equal(monthToThermalWindow(Number.NaN), 'summer_early_morning_soak');
  assert.equal(monthToThermalWindow(Number.POSITIVE_INFINITY), 'summer_early_morning_soak');

  assert.match(WINDOW_COPY.winter_steam_and_gates.detail, /Diamond Fork/);
  assert.match(WINDOW_COPY.winter_steam_and_gates.detail, /road gate/);
  assert.match(WINDOW_COPY.winter_steam_and_gates.detail, /mileage/);
  assert.match(WINDOW_COPY.winter_steam_and_gates.detail, /icy/);
  assert.match(WINDOW_COPY.winter_steam_and_gates.detail, /USFS/);
  assert.match(WINDOW_COPY.spring_runoff_mud_watch.detail, /mud/);
  assert.match(WINDOW_COPY.spring_runoff_mud_watch.detail, /road gate/);
  assert.match(WINDOW_COPY.spring_runoff_mud_watch.detail, /mileage/);
  assert.match(WINDOW_COPY.spring_runoff_mud_watch.detail, /USFS/);
  assert.ok(WINDOW_COPY.winter_steam_and_gates.detail.includes(FIFTH_WATER_GATE_NOTICE));
  assert.ok(WINDOW_COPY.spring_runoff_mud_watch.detail.includes(FIFTH_WATER_GATE_NOTICE));
  assert.doesNotMatch(WINDOW_COPY.summer_early_morning_soak.detail, /adds hiking mileage/);
  assert.doesNotMatch(WINDOW_COPY.autumn_crisp_canyon_soak.detail, /adds hiking mileage/);
  assert.match(WINDOW_COPY.summer_early_morning_soak.detail, /winter and spring concern/);

  assert.match(fifthWaterGateHonesty('summer_early_morning_soak', 1), /road gate/);
  assert.match(fifthWaterGateHonesty('summer_early_morning_soak', 1), /mileage/);
  assert.match(fifthWaterGateHonesty('summer_early_morning_soak', 4), /muddy/);
  assert.match(fifthWaterGateHonesty('winter_steam_and_gates', 7), /road gate/);
  assert.match(fifthWaterGateHonesty('spring_runoff_mud_watch', 10), /road gate/);
  assert.equal(fifthWaterGateHonesty('summer_early_morning_soak', 7), '');
  assert.equal(fifthWaterGateHonesty('autumn_crisp_canyon_soak', 10), '');
  assert.equal(fifthWaterGateHonesty('summer_early_morning_soak'), '');
  assert.match(fifthWaterGateHonesty('winter_steam_and_gates'), /Diamond Fork Road/);
});

test('group size clamps to published sleeps and together leaves Lindon out', () => {
  assert.match(LIB_SOURCE, /import \{ houseStay, SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.equal(maxThermalGroup('river'), SLEEPS.river);
  assert.equal(maxThermalGroup('ranch'), SLEEPS.ranch);
  assert.equal(maxThermalGroup('lindon'), SLEEPS.lindon);
  assert.equal(maxThermalGroup('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(thermalHouses('together'), ['river', 'ranch']);
  assert.deepEqual(thermalHouses('lindon'), ['lindon']);
  assert.equal(thermalHouses('together').includes('lindon'), false);

  for (const house of HOUSES) {
    const cap = maxThermalGroup(house);
    assert.equal(buildThermalPlan(house, 0, 'summer_early_morning_soak', 'geothermal_crater', false).group, 1);
    assert.equal(buildThermalPlan(house, -4, 'summer_early_morning_soak', 'geothermal_crater', false).group, 1);
    assert.equal(buildThermalPlan(house, Number.NaN, 'summer_early_morning_soak', 'hiked_natural_spring', false).group, 1);
    assert.equal(
      buildThermalPlan(house, Number.POSITIVE_INFINITY, 'summer_early_morning_soak', 'mineral_resort_pool', false).group,
      1,
    );
    const topped = buildThermalPlan(house, cap + SLEEPS.lindon, 'winter_steam_and_gates', 'geothermal_crater', false);
    assert.equal(topped.group, cap);
    assert.equal(topped.maxGroup, cap);
    assert.equal(topped.gear.find((line) => line.id === 'water')?.count, cap);
  }

  assert.equal(clampThermalGroup('river', 4.9), 4);
  assert.equal(clampThermalGroup('river', '80'), SLEEPS.river);
  assert.equal(clampThermalGroup('river', 'nope'), 1);
  assert.equal(defaultThermalState('lindon', 7).group, DEFAULT_THERMAL_GROUP);
  assert.equal(
    thermalGearLines('together', SLEEPS_TOGETHER + 1).find((line) => line.id === 'swimwear')?.count,
    SLEEPS_TOGETHER,
  );
  assert.equal(thermalGearLines('lindon', 3).find((line) => line.id === 'water')?.count, 3);
});

test('house rules keep River garage and private soak, Ranch pergola and casita, and Lindon porch without an on-site tub', () => {
  const river = houseThermalStaging('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /US-189/);
  assert.match(river, /Homestead Crater/);
  assert.match(river, /heated game garage/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/,
  );

  const ranch = houseThermalStaging('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Spanish Fork/);
  assert.match(ranch, /Diamond Fork/);
  assert.match(ranch, /Provo Canyon/);
  assert.match(ranch, /Midway/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /casita/);
  assert.doesNotMatch(
    ranch,
    /barrel sauna|\bsauna\b|riverfront|riverbank|heated game garage|covered porch|stone fireplace|Lindon House/,
  );

  const lindon = houseThermalStaging('lindon');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /Midway/);
  assert.match(lindon, /Diamond Fork/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /hot drinks/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|swimwear|towel|heated game garage|pergola|casita/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const facts = thermalStayFacts(house);
    assert.equal(facts.length, 1);
    assert.equal(facts[0]?.checkIn, houseStay(house).checkIn);
    assert.equal(facts[0]?.checkOut, houseStay(house).checkOut);
    assert.equal(facts[0]?.quietHours, quietHoursSentence(house));
    assert.match(publishedThermalRhythm(house), new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(houseThermalRules(house), new RegExp(quietHoursSentence(house).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('together pairs River and Ranch only', () => {
  const staging = houseThermalStaging('together');
  const facts = thermalStayFacts('together');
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
  assert.match(publishedThermalRhythm('together'), /River House/);
  assert.match(publishedThermalRhythm('together'), /Ranch House/);
  assert.doesNotMatch(publishedThermalRhythm('together'), /Lindon House/);
  assert.equal(maxThermalGroup('together'), SLEEPS.river + SLEEPS.ranch);
});

test('geothermal safety, no head submersion, no glass, and reservation notice are on every sheet and every stay', () => {
  for (const house of HOUSES) {
    for (const month of [1, 4, 7, 10]) {
      const sheet = formatThermalSheet(defaultThermalState(house, month), month);
      const html = renderHouse(house, month);
      assert.ok(sheet.includes(THERMAL_SAFETY_TITLE), `${house} ${month} title`);
      assert.ok(sheet.includes(THERMAL_SAFETY_NOTICE), `${house} ${month} notice`);
      assert.ok(html.includes(THERMAL_SAFETY_NOTICE), `${house} ${month} html`);
      assert.match(html, /data-bot="utah-thermal-safety-notice"/);
      assert.match(sheet, /Never submerge your head/);
      assert.match(sheet, /thermophilic/);
      assert.match(sheet, /Test water temperature carefully/);
      assert.match(sheet, /Hydrate frequently/);
      assert.match(sheet, /Pack out all trash/);
      assert.match(sheet, /Never bring glass/);
      assert.match(sheet, /road-gate/);
      assert.match(sheet, /Fifth Water/);
      assert.match(sheet, /advance reservation policies/);
      assert.match(sheet, /Homestead Crater/);
      assert.match(html, /Never submerge your head/);
      assert.match(html, /Never bring glass/);
      assert.match(html, /road-gate/);
    }
  }
});

test('map links are Google searches and guest copy invents no prices, phones, hours, ratings, or booking pitches', () => {
  assert.equal(THERMAL_SPRINGS.length, 5);
  const names = THERMAL_SPRINGS.map((spring) => `${spring.name} ${spring.summary}`).join('\n');
  assert.match(names, /Homestead Crater/);
  assert.match(names, /10,000-year-old/);
  assert.match(names, /beehive/);
  assert.match(names, /Fifth Water/);
  assert.match(names, /Diamond Fork/);
  assert.match(names, /Saratoga/);
  assert.match(names, /Utah Lake/);
  assert.match(names, /Crystal Hot Springs/);
  assert.match(names, /Honeyville/);
  assert.match(names, /I-15/);
  assert.match(names, /Mystic Hot Springs/);
  assert.match(names, /Monroe/);
  assert.match(names, /advance operator reservation is strongly recommended/i);
  assert.match(names, /Advance reservations are required/);
  for (const spring of THERMAL_SPRINGS) {
    assert.equal(spring.mapsUrl, thermalMapsSearchUrl(spring.mapsQuery));
    assert.equal(spring.mapsUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spring.mapsQuery)}`);
    assert.match(spring.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.doesNotMatch(spring.mapsUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(/\d/.test(spring.mapsQuery), false);
    assert.equal(guardProblems(`${spring.name}\n${spring.area}\n${spring.summary}\n${spring.mapsQuery}`, true).length, 0);
  }

  for (const house of HOUSES) {
    const corpus = guestCorpus(house);
    assert.deepEqual(guardProblems(corpus, true), [], house);
    const html = renderHouse(house, 7);
    assert.deepEqual(guardProblems(html), [], house);
    assert.doesNotMatch(html, BOOKING);
    assert.doesNotMatch(html, TEMPERATURE);
  }
  assert.doesNotMatch(LIB_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(UI_SOURCE, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(`${LIB_SOURCE}\n${UI_SOURCE}`, /\$\d/);
});

test('style and easy-access filters shortlist the five springs without hiding the winter gate warning', () => {
  assert.deepEqual(
    orderedThermalSprings('river', 'geothermal_crater', false).map((spring) => spring.id),
    ['homestead-crater'],
  );
  assert.deepEqual(
    orderedThermalSprings('ranch', 'hiked_natural_spring', false).map((spring) => spring.id),
    ['fifth-water', 'saratoga-seep'],
  );
  assert.deepEqual(
    orderedThermalSprings('lindon', 'mineral_resort_pool', true).map((spring) => spring.id),
    ['crystal-hot-springs', 'mystic-hot-springs'],
  );
  assert.deepEqual(
    orderedThermalSprings('together', 'mineral_resort_pool', false).map((spring) => spring.id),
    ['crystal-hot-springs', 'mystic-hot-springs'],
  );
  assert.deepEqual(orderedThermalSprings('river', 'hiked_natural_spring', true), []);
  assert.match(thermalEmptySpringNote('hiked_natural_spring', true), /Fifth Water/);
  assert.match(thermalEmptySpringNote('hiked_natural_spring', true), /Saratoga/);
  assert.match(thermalEmptySpringNote('hiked_natural_spring', true), /muddy/);
  assert.equal(isNearThermalSpring('river', 'homestead-crater'), true);
  assert.equal(isNearThermalSpring('river', 'fifth-water'), false);
  assert.equal(isNearThermalSpring('ranch', 'fifth-water'), true);
  assert.equal(isNearThermalSpring('ranch', 'homestead-crater'), true);
  assert.equal(isNearThermalSpring('lindon', 'homestead-crater'), true);
  assert.equal(isNearThermalSpring('lindon', 'fifth-water'), true);
  assert.equal(isNearThermalSpring('together', 'mystic-hot-springs'), false);
  assert.equal(isNearThermalSpring('together', 'fifth-water'), true);

  const winterSheet = formatThermalSheet(defaultThermalState('river', 1), 1);
  assert.match(winterSheet, /adds hiking mileage/);
  assert.match(winterSheet, /road gate/);
  const summerSheet = formatThermalSheet(defaultThermalState('river', 7), 7);
  assert.match(summerSheet, /road-gate/);
  assert.doesNotMatch(summerSheet, /adds hiking mileage/);
});

test('packing checklist stays factual for each house, with Lindon swimwear labeled off-site only', () => {
  const riverGear = thermalGearLines('river', 4).map((line) => line.label).join('\n');
  assert.match(riverGear, /private hot tub/);
  assert.match(riverGear, /barrel sauna/);
  assert.match(riverGear, /heated game garage/);
  assert.doesNotMatch(riverGear, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|covered porch|game room/);

  const ranchGear = thermalGearLines('ranch', 4).map((line) => line.label).join('\n');
  assert.match(ranchGear, /pergola hot tub/);
  assert.match(ranchGear, /brick fireplace/);
  assert.doesNotMatch(ranchGear, /barrel sauna|\bsauna\b|heated game garage|riverfront|riverbank|covered porch|stone fireplace/);

  const lindonGear = thermalGearLines('lindon', 2).map((line) => line.label).join('\n');
  assert.match(lindonGear, /Swimwear for off-site geothermal excursions only/);
  assert.match(lindonGear, /Towels for off-site geothermal excursions only/);
  assert.match(lindonGear, /covered porch/);
  assert.doesNotMatch(lindonGear, /hot tub|\bsauna\b|game room|heated game garage|pergola/);
  assert.equal(thermalPackLabel('lindon', 'swimwear').includes('hot tub'), false);
  assert.match(houseThermalStaging('lindon'), /covered porch/);
  assert.doesNotMatch(houseThermalStaging('lindon'), /swimwear|towel|hot tub|\bsauna\b|game room/);

  const togetherGear = thermalGearLines('together', 6).map((line) => line.label).join('\n');
  assert.match(togetherGear, /barrel sauna/);
  assert.match(togetherGear, /pergola hot tub/);
  assert.match(togetherGear, /heated game garage/);
  assert.match(togetherGear, /brick fireplace/);
  assert.doesNotMatch(togetherGear, /covered porch|stone fireplace|Lindon House/);
});

test('note scrubber removes secrets, phones, prices, booking pitches, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubThermalNote(
      'river',
      'Hang wet towels in the heated game garage. Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. The fenced yard and the pool table and the arcade belong elsewhere.',
    ),
    'Hang wet towels in the heated game garage.',
  );
  assert.equal(
    scrubThermalNote(
      'river',
      'Use the private hot tub and barrel sauna. The casita and the pergola are a different house. Instantly book a soak.',
    ),
    'Use the private hot tub and barrel sauna.',
  );
  assert.equal(
    scrubThermalNote(
      'ranch',
      'Unwind by the brick fireplace in the fenced yard. Use the barrel sauna. The riverfront is a different house. Pay now.',
    ),
    'Unwind by the brick fireplace in the fenced yard.',
  );
  assert.equal(
    scrubThermalNote(
      'lindon',
      'Warm up by the stone fireplace. Soak in the hot tub. The barrel sauna is the other house. A jar was 12 dollars.',
    ),
    'Warm up by the stone fireplace.',
  );
  assert.equal(
    scrubThermalNote('lindon', 'Pack swimwear for off-site geothermal excursions only. The game room is downstairs.'),
    'Pack swimwear for off-site geothermal excursions only.',
  );
  assert.equal(
    scrubThermalNote(
      'together',
      'Use the barrel sauna and the pergola hot tub. The Lindon House covered porch is a different stay. The stone fireplace is a different house.',
    ),
    'Use the barrel sauna and the pergola hot tub.',
  );
  assert.equal(scrubThermalNote('lindon', `Bring water shoes. The snack was ${dollar}4.`), 'Bring water shoes.');
  assert.equal(
    scrubThermalNote('river', 'Homestead Crater is a 10,000-year-old dome. Call 801-555-0199.'),
    'Homestead Crater is a 10,000-year-old dome.',
  );
  assert.equal(scrubThermalNote('river', 'Bring layers. Skip the 5-star review. We will charge the group.'), 'Bring layers.');
  assert.equal(scrubThermalNote('ranch', 'Bring layers. guest@example.com is not for the sheet.'), 'Bring layers.');
  assert.equal(scrubThermalNote('lindon', 'Call (801) 555-0199 or 801-555-0100.'), '');
  assert.equal(scrubThermalNote('river', 801), '');
  assert.equal(scrubThermalNote('river', null), '');
  assert.equal(
    scrubThermalNote('together', 'Dry boots in the heated game garage. Meet at 9:00 am. June 14 was only a guess.'),
    'Dry boots in the heated game garage.',
  );
  const long = scrubThermalNote('river', 'Layers '.repeat(300));
  assert.ok(long.length <= 800);
  assert.match(long, /Layers/);
});

test('localStorage stays per house and corrupt JSON recovers to the month window', () => {
  const store = memoryStore();
  assert.equal(thermalStorageKey('river'), `${THERMAL_STORAGE_PREFIX}:river`);
  assert.equal(thermalStorageKey('ranch'), `${THERMAL_STORAGE_PREFIX}:ranch`);
  assert.equal(thermalStorageKey('together'), `${THERMAL_STORAGE_PREFIX}:together`);
  assert.notEqual(thermalStorageKey('river'), thermalStorageKey('lindon'));
  assert.notEqual(thermalStorageKey('together'), thermalStorageKey('ranch'));

  saveThermalPlan(store, {
    house: 'river',
    springIds: ['homestead-crater', 'not-a-spring'],
    group: 80,
    style: 'geothermal_crater',
    window: 'winter_steam_and_gates',
    easyAccess: true,
    packs: { water: true, towels: true },
    note: 'Hang towels in the heated game garage. Call 801-555-0199.',
  });
  saveThermalPlan(store, {
    house: 'ranch',
    springIds: ['fifth-water'],
    group: 2,
    style: 'hiked_natural_spring',
    window: 'spring_runoff_mud_watch',
    easyAccess: false,
    note: 'Unwind in the fenced yard.',
  });

  const rawRiver = store.getItem(`${THERMAL_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('homestead-crater'), true);
  assert.equal(rawRiver?.includes('not-a-spring'), false);
  assert.equal(rawRiver?.includes('801'), false);
  assert.equal(store.getItem(`${THERMAL_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${THERMAL_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadThermalPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.window, 'winter_steam_and_gates');
  assert.equal(loadedRiver.state.style, 'geothermal_crater');
  assert.equal(loadedRiver.state.easyAccess, true);
  assert.equal(loadedRiver.state.group, SLEEPS.river);
  assert.deepEqual(loadedRiver.state.springIds, ['homestead-crater']);
  assert.equal(loadedRiver.state.packs.water, true);
  assert.equal(loadedRiver.state.packs.towels, true);
  assert.equal(loadedRiver.state.packs.layers, false);
  assert.equal(loadedRiver.state.note, 'Hang towels in the heated game garage.');
  assert.equal(loadedRiver.state.house, 'river');

  const loadedRanch = loadThermalPlan(store, 'ranch', 1);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.springIds, ['fifth-water']);
  assert.equal(loadedRanch.state.note, 'Unwind in the fenced yard.');
  assert.equal(loadedRanch.state.window, 'spring_runoff_mud_watch');
  assert.equal(loadedRanch.state.style, 'hiked_natural_spring');
  assert.equal(loadedRanch.state.group, 2);
  assert.equal(loadedRanch.state.easyAccess, false);

  store.setItem(`${THERMAL_STORAGE_PREFIX}:lindon`, '{');
  const corrupt = loadThermalPlan(store, 'lindon', 6);
  assert.equal(corrupt.saved, false);
  assert.equal(corrupt.state.house, 'lindon');
  assert.equal(corrupt.state.window, 'summer_early_morning_soak');
  assert.equal(corrupt.state.style, 'geothermal_crater');
  assert.deepEqual(corrupt.state.springIds, []);
  assert.equal(corrupt.state.group, DEFAULT_THERMAL_GROUP);
  assert.equal(corrupt.state.easyAccess, false);
  assert.equal(loadThermalPlan(store, 'lindon', 1).state.window, 'winter_steam_and_gates');
  assert.equal(loadThermalPlan(store, 'lindon', 1).state.style, 'geothermal_crater');
  assert.equal(loadThermalPlan(store, 'lindon', 5).state.window, 'spring_runoff_mud_watch');
  assert.equal(loadThermalPlan(store, 'lindon', 5).state.style, 'hiked_natural_spring');
  store.setItem(`${THERMAL_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadThermalPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${THERMAL_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadThermalPlan(store, 'lindon', 9).saved, false);
  store.setItem(
    `${THERMAL_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', springIds: ['fifth-water'], note: 'wrong house' }),
  );
  assert.equal(loadThermalPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadThermalPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadThermalPlan(store, 'lindon', 3).state.window, 'winter_steam_and_gates');
  store.setItem(
    `${THERMAL_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 2, house: 'lindon', springIds: ['fifth-water'] }),
  );
  assert.equal(loadThermalPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadThermalPlan(store, 'lindon', 11).state.window, 'autumn_crisp_canyon_soak');
  store.setItem(`${THERMAL_STORAGE_PREFIX}:lindon`, 'x'.repeat(THERMAL_STORAGE_LIMIT + 1));
  assert.equal(loadThermalPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadThermalPlan(store, 'lindon', 7).state.window, 'summer_early_morning_soak');
  assert.equal(loadThermalPlan(store, 'river', 8).saved, true);

  const reset = resetThermalPlan(store, 'river', 4);
  assert.equal(store.getItem(`${THERMAL_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.window, 'spring_runoff_mud_watch');
  assert.equal(reset.style, 'hiked_natural_spring');
  assert.deepEqual(reset.springIds, []);
  assert.equal(store.getItem(`${THERMAL_STORAGE_PREFIX}:ranch`)?.includes('fifth-water'), true);

  const blocked: ThermalStorage = {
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
  assert.equal(loadThermalPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(loadThermalPlan(blocked, 'ranch', 8).state.window, 'summer_early_morning_soak');
  assert.equal(saveThermalPlan(blocked, { house: 'ranch', group: 2 }).group, 2);
  assert.equal(resetThermalPlan(blocked, 'ranch', 1).window, 'winter_steam_and_gates');
  assert.equal(saveThermalPlan(null, { house: 'lindon', group: 3 }).group, 3);
  assert.equal(loadThermalPlan(null, 'together', 10).state.window, 'autumn_crisp_canyon_soak');
});

test('SSR render exposes the thermal springs guide for every stay scope', () => {
  for (const house of HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-thermal-springs-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-window="summer_early_morning_soak"/);
    assert.match(html, /data-style="geothermal_crater"/);
    assert.match(html, /data-easy="no"/);
    assert.match(html, /data-gate="no"/);
    assert.match(html, new RegExp(`data-storage-key="${THERMAL_STORAGE_PREFIX}:${house}"`));
    assert.match(html, new RegExp(`data-max="${maxThermalGroup(house)}"`));
    assert.match(html, new RegExp(`data-group="${DEFAULT_THERMAL_GROUP}"`));
    assert.match(html, /data-bot="utah-thermal-copy"/);
    assert.match(html, /data-bot="utah-thermal-reset"/);
    assert.match(html, /data-bot="utah-thermal-sheet"/);
    assert.match(html, /data-bot="utah-thermal-rules"/);
    assert.match(html, /data-bot="utah-thermal-stay-rhythm"/);
    assert.match(html, /data-bot="utah-thermal-safety-notice"/);
    assert.match(html, /data-bot="utah-thermal-pack-swimwear"/);
    assert.match(html, /Copy Thermal Springs &amp; Geothermal Day Sheet/);
    assert.match(html, /Reset this house/);
    assert.ok(html.includes(houseStay(house === 'together' ? 'river' : house).checkIn));
    assert.ok(html.includes(quietHoursSentence(house === 'together' ? 'river' : house)));
    assert.ok(html.includes(THERMAL_SAFETY_NOTICE));
    assert.match(html, /data-bot="utah-thermal-spring-homestead-crater"/);
    assert.match(html, /data-bot="utah-thermal-map-homestead-crater"/);
    assert.doesNotMatch(html, /data-bot="utah-thermal-spring-fifth-water"/);
    const homestead = THERMAL_SPRINGS.find((spring) => spring.id === 'homestead-crater');
    assert.ok(homestead);
    assert.ok(html.includes(homestead.mapsUrl.replaceAll('&', '&amp;')));
    assert.doesNotMatch(html, /data-bot="utah-thermal-gate-notice"/);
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
  assert.match(river, /private hot tub/);
  assert.match(river, /US-189/);
  assert.doesNotMatch(
    river,
    /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|game room|covered porch/,
  );

  const ranch = renderHouse('ranch', 7);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /casita/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace|riverfront|riverbank/);

  const lindon = renderHouse('lindon', 7);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /Swimwear for off-site geothermal excursions only/);
  assert.match(lindon, /Towels for off-site geothermal excursions only/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room/);

  const winter = renderHouse('river', 1);
  assert.match(winter, /data-window="winter_steam_and_gates"/);
  assert.match(winter, /data-gate="yes"/);
  assert.match(winter, /data-bot="utah-thermal-gate-notice"/);
  assert.match(winter, /adds hiking mileage/);
  assert.match(winter, /icy/);

  const spring = renderHouse('ranch', 4);
  assert.match(spring, /data-window="spring_runoff_mud_watch"/);
  assert.match(spring, /data-style="hiked_natural_spring"/);
  assert.match(spring, /data-gate="yes"/);
  assert.match(spring, /data-bot="utah-thermal-spring-fifth-water"/);
  assert.match(spring, /muddy/);

  const fallback = renderToStaticMarkup(createElement(UtahThermalSpringsGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-window="summer_early_morning_soak"/);
  assert.match(fallback, /data-style="geothermal_crater"/);
  assert.match(fallback, /data-bot="utah-thermal-springs-guide"/);
  assert.match(UI_SOURCE, /export type ThermalHouseScope = HouseId \| 'together'/);
  assert.match(UI_SOURCE, /export type UtahThermalSpringsGuideProps = \{ house\?: ThermalHouseScope; month\?: number \}/);
  assert.match(
    UI_SOURCE,
    /export function UtahThermalSpringsGuide\(\{ house = 'together', month \}: UtahThermalSpringsGuideProps\)/,
  );
});
