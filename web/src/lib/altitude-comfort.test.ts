import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AltitudeComfortGuide } from '../components/AltitudeComfortGuide.tsx';
import { CANYON_PINS } from './canyon-map.ts';
import { SLEEPS_TOGETHER } from './house-stay.ts';
import { SUNDANCE_PEAK_ELEVATION_FT, TIMPANOGOS_ELEVATION_FT } from './mountain-terrain.ts';
import {
  ALTITUDE_CHECKLIST,
  ALTITUDE_COMFORT_NOTICE,
  ALTITUDE_HOUSES,
  ALTITUDE_PLACE_FT,
  ALTITUDE_STORAGE_LIMIT,
  ALTITUDE_STORAGE_PREFIX,
  ALTITUDE_STORAGE_VERSION,
  CHART_DISCLAIMER,
  COMFORT_SHEET_TITLE,
  DAY_TITLES,
  HIGH_ALPINE_CHART_FT,
  INTENSITY_MODERATE_FT,
  INTENSITY_STEP_UP_FT,
  ORIGIN_CHART_FT,
  QUIET_HOURS_CLOCK,
  SUNDANCE_MID_CHART_FT,
  acclimationIntensity,
  altitudeStorageKey,
  buildAltitudeComfort,
  defaultAltitudeState,
  groupComfortSheet,
  loadAltitudeComfort,
  planningGainFt,
  resetAltitudeComfort,
  sanitizeGroupNote,
  saveAltitudeComfort,
  seasonForMonth,
  toggleAltitudeCheck,
  type AltitudeComfortState,
  type AltitudeHouse,
  type AltitudeStorage,
} from './altitude-comfort.ts';

const lib = readFileSync(new URL('./altitude-comfort.ts', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../components/AltitudeComfortGuide.tsx', import.meta.url), 'utf8');

const DOLLAR = String.fromCharCode(36);

function memory() {
  const data: Record<string, string> = {};
  const store: AltitudeStorage & { data: Record<string, string> } = {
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

function spoken(house: AltitudeHouse): string {
  const profile = buildAltitudeComfort({
    house,
    originElevation: 'sea_level',
    activityPeak: 'high_alpine_10k',
    month: 1,
    groupFlags: { kidsOrToddlers: true, olderRelatives: true, lateNightFlight: true },
  });
  return [
    profile.place,
    profile.intensityExplanation,
    ...profile.days.map((day) => `${day.title} ${day.body}`),
    profile.evening.title,
    profile.evening.body,
    profile.quietHours,
    profile.sheet,
    profile.notice,
  ].join('\n');
}

test('elevation step intensity scales from sea level to a high ridge, and stays gentle at home', () => {
  assert.equal(ORIGIN_CHART_FT.sea_level, 750);
  assert.equal(ORIGIN_CHART_FT.mid_elevation, 3000);
  assert.equal(ORIGIN_CHART_FT.mountain_resident, 4500);
  assert.equal(HIGH_ALPINE_CHART_FT, 10000);
  assert.equal(SUNDANCE_MID_CHART_FT, 7175);
  assert.equal(INTENSITY_STEP_UP_FT, 5500);
  assert.equal(INTENSITY_MODERATE_FT, 1500);
  assert.equal(planningGainFt('sea_level', 'river', 'high_alpine_10k'), 9250);
  assert.equal(planningGainFt('mountain_resident', 'lindon', 'house_and_valley'), ALTITUDE_PLACE_FT.lindon - 4500);

  for (const house of ALTITUDE_HOUSES) {
    assert.equal(acclimationIntensity('sea_level', house, 'high_alpine_10k'), 'step_up', house);
    assert.equal(acclimationIntensity('mountain_resident', house, 'house_and_valley'), 'gentle', house);
  }
  assert.equal(acclimationIntensity('sea_level', 'river', 'house_and_valley'), 'moderate');
  assert.equal(acclimationIntensity('sea_level', 'river', 'sundance_mid_mountain'), 'step_up');
  assert.equal(acclimationIntensity('mid_elevation', 'ranch', 'high_alpine_10k'), 'step_up');
  assert.equal(acclimationIntensity('mountain_resident', 'together', 'sundance_mid_mountain'), 'moderate');

  const plain = acclimationIntensity('sea_level', 'lindon', 'high_alpine_10k');
  const flagged = buildAltitudeComfort({
    house: 'lindon',
    originElevation: 'sea_level',
    activityPeak: 'high_alpine_10k',
    month: 7,
    groupFlags: { kidsOrToddlers: true, olderRelatives: true, lateNightFlight: true },
  });
  assert.equal(flagged.intensity, plain);
  assert.equal(flagged.intensity, 'step_up');
  assert.match(flagged.intensityExplanation, /9,250 ft/);
  assert.match(flagged.intensityExplanation, new RegExp(CHART_DISCLAIMER));
  assert.match(flagged.days[0].body, /kids or toddlers/i);
  assert.match(flagged.days[0].body, /older relatives/i);
  assert.match(flagged.days[0].body, /late-night flight/i);
});

test('month maps to a default season, and an explicit season wins', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(seasonForMonth(month), 'winter_ski', String(month));
  for (const month of [6, 7, 8]) assert.equal(seasonForMonth(month), 'summer_alpine', String(month));
  for (const month of [4, 5, 9, 10, 11]) assert.equal(seasonForMonth(month), 'shoulder', String(month));
  assert.equal(seasonForMonth(0), 'shoulder');
  assert.equal(seasonForMonth(13), 'shoulder');
  assert.equal(seasonForMonth(1.5), 'shoulder');
  assert.equal(seasonForMonth(undefined), 'shoulder');
  assert.equal(seasonForMonth(null), 'shoulder');

  assert.equal(buildAltitudeComfort({ month: 1 }).season, 'winter_ski');
  assert.equal(buildAltitudeComfort({ month: 8 }).season, 'summer_alpine');
  assert.equal(buildAltitudeComfort({ month: 1, season: 'summer_alpine' }).season, 'summer_alpine');
  assert.equal(buildAltitudeComfort({ house: 'nope' }).house, 'together');
  assert.match(buildAltitudeComfort({ month: 1, house: 'river' }).days[0].body, /Winter sun is strong/);
  assert.match(buildAltitudeComfort({ month: 7, house: 'lindon' }).days[0].body, /Summer alpine sun/);
  assert.match(buildAltitudeComfort({ month: 10, house: 'ranch' }).days[0].body, /Shoulder months/);
});

test('house elevations stay on the published canyon pins', () => {
  assert.equal(ALTITUDE_PLACE_FT.lindon, CANYON_PINS.find((pin) => pin.id === 'lindon')?.elevationFt);
  assert.equal(ALTITUDE_PLACE_FT.ranch, CANYON_PINS.find((pin) => pin.id === 'ranch')?.elevationFt);
  assert.equal(ALTITUDE_PLACE_FT.river, CANYON_PINS.find((pin) => pin.id === 'vivian')?.elevationFt);
  assert.equal(ALTITUDE_PLACE_FT.bridal, CANYON_PINS.find((pin) => pin.id === 'bridal')?.elevationFt);
  assert.equal(ALTITUDE_PLACE_FT.sundanceBase, CANYON_PINS.find((pin) => pin.id === 'sundance')?.elevationFt);
  assert.equal(ALTITUDE_PLACE_FT.sundancePeak, SUNDANCE_PEAK_ELEVATION_FT);
  assert.equal(ALTITUDE_PLACE_FT.sundancePeak, 8250);
  assert.equal(ALTITUDE_PLACE_FT.timpanogos, TIMPANOGOS_ELEVATION_FT);
  assert.equal(ALTITUDE_PLACE_FT.timpanogos, 11752);
  assert.equal(ALTITUDE_PLACE_FT.lindon, 4640);
  assert.equal(ALTITUDE_PLACE_FT.ranch, 4720);
  assert.equal(ALTITUDE_PLACE_FT.river, 5260);
  assert.equal(ALTITUDE_PLACE_FT.sundanceBase, 6100);
});

test('house copy stays honest about sauna, hot tub, yard, and the Lindon House', () => {
  const river = spoken('river');
  assert.match(river, /Provo Canyon River House/);
  assert.match(river, /5,000/);
  assert.match(river, /5,200/);
  assert.match(river, /5,260 ft/);
  assert.match(river, /5,080 ft/);
  assert.match(river, /6,100 ft/);
  assert.match(river, /8,250 ft/);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /Keep long barrel sauna and hot tub sessions short on night one/i);
  assert.match(river, /Provo River/);
  assert.match(river, new RegExp(QUIET_HOURS_CLOCK));
  assert.doesNotMatch(river, /pergola|\bcasita\b|fenced yard|stone fireplace|\bLindon\b|Utah Mountain Ranch/i);

  const calmRiver = buildAltitudeComfort({
    house: 'river',
    originElevation: 'mountain_resident',
    activityPeak: 'house_and_valley',
  });
  assert.match(calmRiver.evening.body, /barrel sauna/i);
  assert.match(calmRiver.evening.body, /hot tub/i);
  assert.doesNotMatch(calmRiver.days[0].body, /acclimating from sea level/i);
  assert.equal(calmRiver.intensity, 'gentle');

  const ranch = spoken('ranch');
  assert.match(ranch, /Utah Mountain Ranch/);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /4,700/);
  assert.match(ranch, /4,900/);
  assert.match(ranch, /4,720 ft/);
  assert.match(ranch, /hot tub under the pergola/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, new RegExp(QUIET_HOURS_CLOCK));
  assert.doesNotMatch(ranch, /sauna|\bbarrel\b|provo river|riverfront|river frontage|ev charger|stone fireplace|\briver house\b/i);

  const lindon = spoken('lindon');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /4,650/);
  assert.match(lindon, /4,640 ft/);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /porch/i);
  assert.match(lindon, /balcony/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /Dry air/);
  assert.match(lindon, /dry-air/i);
  assert.match(lindon, new RegExp(QUIET_HOURS_CLOCK));
  assert.doesNotMatch(lindon, /sauna|hot tub|pergola|\bcasita\b|\bbarrel\b|provo river|riverfront|ev charger/i);

  const together = spoken('together');
  assert.match(together, /canyon-pair/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /hot tub under the pergola/i);
  assert.match(together, /detached casita/i);
  assert.match(together, /4,720 ft/);
  assert.match(together, /5,260 ft/);
  assert.match(together, new RegExp(`sleep ${SLEEPS_TOGETHER}`));
  assert.match(together, new RegExp(QUIET_HOURS_CLOCK));
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.doesNotMatch(together, /\bLindon\b|Harcliff|stone fireplace|Aquatics/i);
  assert.equal(buildAltitudeComfort({ house: 'river' }).sheet.includes(`sleep ${SLEEPS_TOGETHER}`), false);
});

test('the non-medical notice is on every plan and every sheet', () => {
  assert.match(ALTITUDE_COMFORT_NOTICE, /general travel comfort guidance, not medical advice/i);
  assert.match(ALTITUDE_COMFORT_NOTICE, /severe headache/i);
  assert.match(ALTITUDE_COMFORT_NOTICE, /persistent vomiting/i);
  assert.match(ALTITUDE_COMFORT_NOTICE, /confusion/i);
  assert.match(ALTITUDE_COMFORT_NOTICE, /trouble breathing/i);
  assert.match(ALTITUDE_COMFORT_NOTICE, /call 911/);
  for (const house of ALTITUDE_HOUSES) {
    const profile = buildAltitudeComfort({ house, month: 6 });
    assert.equal(profile.notice, ALTITUDE_COMFORT_NOTICE);
    assert.ok(profile.sheet.endsWith(ALTITUDE_COMFORT_NOTICE));
    assert.match(profile.sheet, /Day 1 — Arrival evening/);
    assert.match(profile.sheet, /Day 2 — First full mountain day/);
    assert.match(profile.sheet, /Day 3\+ — Settled rhythm/);
    assert.equal(profile.days[0].title, DAY_TITLES.day_1);
    assert.equal(profile.sheet.startsWith(COMFORT_SHEET_TITLE), true);
    assert.equal(groupComfortSheet({ house, month: 6 }), profile.sheet);
  }
  assert.doesNotMatch(lib, /altitude sickness|diagnos|prescription/i);
});

test('group notes lose phones, prices, codes, booking language, and cross-house amenities', () => {
  const dirty = [
    'Call 801-555-0199.',
    'Also (435) 555-0199.',
    `It was ${DOLLAR}250.`,
    'Pay 40 dollars.',
    'Door code 4321.',
    'Wi-Fi password is alpine.',
    'Book now.',
    'Instantly book.',
    'Pay now.',
    'We will charge.',
    'Rated 5 stars.',
    'Please bring water.',
  ].join(' ');
  for (const house of ALTITUDE_HOUSES) {
    const clean = sanitizeGroupNote(dirty, house);
    assert.equal(clean, 'Please bring water.');
    assert.doesNotMatch(clean, /801|435|555|4321|password|book now|instantly book|pay now|we will charge|stars/i);
    assert.equal(clean.includes(DOLLAR), false);
  }

  assert.equal(sanitizeGroupNote('The barrel sauna is open. The pergola is ready.', 'ranch'), 'The pergola is ready.');
  assert.equal(sanitizeGroupNote('The pergola is open. The barrel sauna is ready.', 'river'), 'The barrel sauna is ready.');
  assert.equal(sanitizeGroupNote('The stone fireplace is lit. The hot tub is not here.', 'lindon'), 'The stone fireplace is lit.');
  assert.equal(sanitizeGroupNote('Skip the Lindon House. Use the barrel sauna.', 'together'), 'Use the barrel sauna.');
  assert.equal(sanitizeGroupNote('Stop for Lindon groceries. Skip the Lindon House.', 'together'), 'Stop for Lindon groceries.');
  assert.equal(sanitizeGroupNote('Use the EV charger tonight. The lawn is open.', 'ranch'), 'The lawn is open.');
  assert.equal(sanitizeGroupNote('Book now', 'river'), '');
  assert.equal(sanitizeGroupNote('   ', 'lindon'), '');
  assert.equal(sanitizeGroupNote(42, 'river'), '');

  const sheet = groupComfortSheet({
    house: 'lindon',
    note: 'Bring lotion. Book now at the hot tub. Call 801-555-0199.',
    originElevation: 'mountain_resident',
    activityPeak: 'house_and_valley',
  });
  assert.match(sheet, /Bring lotion/);
  assert.equal(sheet.includes(ALTITUDE_COMFORT_NOTICE), true);
  assert.doesNotMatch(sheet, /hot tub|sauna|book now|801-|pay now|instantly book/i);
  assert.equal(sheet.includes(DOLLAR), false);
});

test('the checklist persists per house and ignores bad stored JSON', () => {
  const store = memory();
  const river = toggleAltitudeCheck(defaultAltitudeState('river', 1), 'electrolytes');
  saveAltitudeComfort(store, { ...river, note: 'Leave bottles out.' });
  const ranch = toggleAltitudeCheck(defaultAltitudeState('ranch', 7), 'spf');
  saveAltitudeComfort(store, ranch);

  assert.equal(altitudeStorageKey('river'), `${ALTITUDE_STORAGE_PREFIX}:river`);
  assert.equal(store.data['uml-altitude-comfort-v1:river']?.includes('electrolytes'), true);
  assert.equal(store.data['uml-altitude-comfort-v1:ranch']?.includes('electrolytes'), false);
  assert.deepEqual(loadAltitudeComfort(store, 'river').state.checkedIds, ['electrolytes']);
  assert.deepEqual(loadAltitudeComfort(store, 'ranch').state.checkedIds, ['spf']);
  assert.equal(loadAltitudeComfort(store, 'river').state.note, 'Leave bottles out.');
  assert.equal(loadAltitudeComfort(store, 'ranch').saved, true);
  assert.equal(loadAltitudeComfort(store, 'lindon').saved, false);

  const riverKey = altitudeStorageKey('river');
  store.data[riverKey] = '{';
  assert.equal(loadAltitudeComfort(store, 'river').saved, false);
  assert.deepEqual(loadAltitudeComfort(store, 'river').state.checkedIds, []);

  store.data[riverKey] = JSON.stringify({ v: 2, house: 'river', originElevation: 'sea_level', season: 'winter_ski', activityPeak: 'house_and_valley' });
  assert.equal(loadAltitudeComfort(store, 'river').saved, false);

  store.data[riverKey] = JSON.stringify({
    v: ALTITUDE_STORAGE_VERSION,
    house: 'ranch',
    originElevation: 'sea_level',
    season: 'winter_ski',
    activityPeak: 'house_and_valley',
    checkedIds: ['spf'],
    note: '',
  });
  assert.equal(loadAltitudeComfort(store, 'river').saved, false);

  store.data[riverKey] = 'x'.repeat(ALTITUDE_STORAGE_LIMIT + 1);
  assert.equal(loadAltitudeComfort(store, 'river').saved, false);

  store.data[riverKey] = JSON.stringify({
    v: 1,
    house: 'river',
    originElevation: 'mid_elevation',
    season: 'summer_alpine',
    activityPeak: 'sundance_mid_mountain',
    groupFlags: { kidsOrToddlers: true, olderRelatives: false, lateNightFlight: true },
    checkedIds: ['spf', 'nope', 'spf', 'electrolytes'],
    note: 'Call 801-555-0199. Please bring water.',
  });
  const loaded = loadAltitudeComfort(store, 'river');
  assert.equal(loaded.saved, true);
  assert.equal(loaded.state.originElevation, 'mid_elevation');
  assert.equal(loaded.state.season, 'summer_alpine');
  assert.equal(loaded.state.activityPeak, 'sundance_mid_mountain');
  assert.deepEqual(loaded.state.checkedIds, ['electrolytes', 'spf']);
  assert.equal(loaded.state.groupFlags.kidsOrToddlers, true);
  assert.equal(loaded.state.groupFlags.olderRelatives, false);
  assert.equal(loaded.state.groupFlags.lateNightFlight, true);
  assert.equal(loaded.state.note, 'Please bring water.');

  store.data[riverKey] = JSON.stringify({ v: 1, house: 'river', originElevation: 'nope', season: 'winter_ski', activityPeak: 'house_and_valley' });
  assert.equal(loadAltitudeComfort(store, 'river').saved, false);

  const thrown: AltitudeStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadAltitudeComfort(thrown, 'lindon').saved, false);
  assert.equal(loadAltitudeComfort(undefined, 'ranch').state.house, 'ranch');
  assert.doesNotThrow(() => saveAltitudeComfort(thrown, defaultAltitudeState('ranch')));
  assert.doesNotThrow(() => saveAltitudeComfort(undefined, defaultAltitudeState('ranch')));
  const reset = resetAltitudeComfort(thrown, 'ranch', 8);
  assert.equal(reset.house, 'ranch');
  assert.equal(reset.season, 'summer_alpine');
  assert.deepEqual(reset.checkedIds, []);

  saveAltitudeComfort(store, toggleAltitudeCheck(defaultAltitudeState('together', 3), 'bottles'));
  assert.equal(loadAltitudeComfort(store, 'together').state.checkedIds[0], 'bottles');
  const cleared = resetAltitudeComfort(store, 'together', 3);
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, altitudeStorageKey('together')), false);
  assert.equal(cleared.season, 'winter_ski');
  assert.equal(loadAltitudeComfort(store, 'ranch').state.checkedIds[0], 'spf');

  const unknown = toggleAltitudeCheck(defaultAltitudeState('lindon'), 'not-a-thing');
  assert.deepEqual(unknown.checkedIds, []);
  const roundTrip = toggleAltitudeCheck(toggleAltitudeCheck(defaultAltitudeState('lindon'), 'airflow'), 'airflow');
  assert.deepEqual(roundTrip.checkedIds, []);

  const savedNote = defaultAltitudeState('lindon');
  saveAltitudeComfort(store, { ...savedNote, note: 'Hot tub tonight. Bring lotion.' } as AltitudeComfortState);
  assert.equal(loadAltitudeComfort(store, 'lindon').state.note, 'Bring lotion.');
});

test('the guide source stays token-based and the card renders without a browser', () => {
  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\b|\bdocument\b|\bnavigator\b/);
  assert.match(lib, /uml-altitude-comfort-v1/);
  assert.match(ui, /data-bot="altitude-comfort-guide"/);
  assert.match(ui, /export function AltitudeComfortGuide/);
  assert.match(ui, /house\?: HouseId \| 'together'/);
  assert.match(ui, /month\?: number/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /alpine-pine fresh-snow/);
  assert.match(ui, /html\[data-theme="snow"\]/);
  assert.match(ui, /loadAltitudeComfort\(window\.localStorage/);
  assert.match(ui, /saveAltitudeComfort\(window\.localStorage/);
  assert.match(ui, /resetAltitudeComfort\(window\.localStorage/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /role="img"/);
  assert.match(ui, /<title>/);
  for (const token of [
    '--uml-ink',
    '--uml-muted',
    '--uml-card',
    '--uml-surface-2',
    '--uml-line',
    '--uml-shadow',
    '--uml-gold',
    '--uml-glacier',
    '--uml-bg-glow',
  ]) {
    assert.match(ui, new RegExp(token));
  }
  const withoutPrices = (source: string) => source.replace(/\$\{/g, '').replace(/\\\$/g, '');
  assert.equal(withoutPrices(ui).includes(DOLLAR), false);
  assert.equal(withoutPrices(lib).includes(DOLLAR), false);
  assert.equal(ui.includes('801-'), false);
  assert.equal(lib.includes('801-'), false);
  assert.doesNotMatch(ui, /book now|instantly book|pay now|we will charge|sauna|hot tub|pergola/i);

  const river = renderToStaticMarkup(createElement(AltitudeComfortGuide, { house: 'river', month: 12 }));
  assert.match(river, /data-bot="altitude-comfort-guide"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-season="winter_ski"/);
  assert.match(river, /data-month="12"/);
  assert.match(river, /data-origin="sea_level"/);
  assert.match(river, /data-intensity="moderate"/);
  assert.match(river, /role="img"/);
  assert.match(river, /<title>/);
  assert.match(river, /Elevation step profile/);
  assert.match(river, /var\(--uml-gold\)/);
  assert.match(river, /var\(--uml-glacier\)/);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /10:00 PM/);
  assert.match(river, /6:00 AM/);
  assert.equal(river.includes(ALTITUDE_COMFORT_NOTICE), true);
  assert.match(river, /0 of 6 ready/);
  assert.doesNotMatch(river, /pergola|\bcasita\b|fenced yard|\bLindon\b/i);
  for (const item of ALTITUDE_CHECKLIST) assert.match(river, new RegExp(item.label));

  const ranch = renderToStaticMarkup(createElement(AltitudeComfortGuide, { house: 'ranch', month: 8 }));
  assert.match(ranch, /data-season="summer_alpine"/);
  assert.match(ranch, /hot tub under the pergola/i);
  assert.match(ranch, /detached casita/i);
  assert.doesNotMatch(ranch, /sauna|\bbarrel\b|provo river|ev charger/i);

  const lindon = renderToStaticMarkup(createElement(AltitudeComfortGuide, { house: 'lindon', month: 5 }));
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-season="shoulder"/);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /Dry air/);
  assert.doesNotMatch(lindon, /sauna|hot tub|pergola|\bcasita\b|\bbarrel\b/i);

  const together = renderToStaticMarkup(createElement(AltitudeComfortGuide, { house: 'together', month: 1 }));
  assert.match(together, /data-house="together"/);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /hot tub under the pergola/i);
  assert.match(together, new RegExp(String(SLEEPS_TOGETHER)));
  assert.doesNotMatch(together, /\bLindon\b|Harcliff|stone fireplace|Aquatics/i);

  const open = renderToStaticMarkup(createElement(AltitudeComfortGuide, {}));
  assert.match(open, /data-house="together"/);
  assert.match(open, /data-season="shoulder"/);
  assert.match(open, /data-activity="house_and_valley"/);
  assert.match(open, /data-themes="alpine-pine fresh-snow"/);
  assert.doesNotMatch(open, /\$|801-|Book now|Instantly book|pay now|we will charge/i);
});
