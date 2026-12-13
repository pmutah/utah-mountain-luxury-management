import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GatheringLayoutPlanner } from '../components/GatheringLayoutPlanner.tsx';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  CAPTAIN_LIMIT,
  CARPOOL_LINE,
  DAY_VISITOR_LINE,
  GATHERING_ASK_NORA,
  GATHERING_HOUSES,
  GATHERING_STORAGE_PREFIX,
  GATHERING_STYLES,
  NOTE_LIMIT,
  SHEET_CLOSING,
  SHEET_HEADING,
  SHEET_SHARE,
  WEATHER_MODES,
  assignZone,
  capacityLine,
  createGatheringPlan,
  formatQuietClock,
  gatheringGuard,
  gatheringHousesIn,
  gatheringParking,
  gatheringQuietClock,
  gatheringQuietSentence,
  gatheringSetting,
  gatheringSheet,
  gatheringSleeps,
  gatheringStorageKey,
  gatheringTextViolations,
  gatheringZones,
  layoutRecommendation,
  listingLines,
  loadGatheringPlan,
  publicGatheringText,
  quietHoursClock,
  resetGatheringPlan,
  saveGatheringPlan,
  setStyle,
  setWeather,
  weatherSummary,
  zoneStatus,
  zoneStatusLine,
  type GatheringHouse,
  type GatheringStorage,
  type GatheringStyle,
  type WeatherMode,
} from './gathering-layout.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'gathering-layout.ts');
const ui = read('src', 'components', 'GatheringLayoutPlanner.tsx');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const scopes: GatheringHouse[] = ['river', 'ranch', 'lindon', 'together'];
const CLOCK = '10:00 PM \u2013 6:00 AM';

function markup(house?: GatheringHouse) {
  return renderToStaticMarkup(createElement(GatheringLayoutPlanner, house ? { house } : {}));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: GatheringStorage & { data: Record<string, string> } = {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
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

function zone(house: GatheringHouse, id: string) {
  const found = gatheringZones(house).find((item) => item.id === id);
  assert.ok(found, `${house} missing ${id}`);
  return found;
}

function profileBlob(house: HouseId): string {
  const profile = houseProfile(house);
  const units = house === 'river' ? RIVER_UNIT_DETAIL.map((unit) => unit.name).join('\n') : '';
  return `${JSON.stringify(profile)}\n${units}`;
}

function bundle(house: GatheringHouse): string {
  const chunks = [JSON.stringify(gatheringZones(house)), gatheringGuard(house), gatheringQuietClock(house)];
  for (const style of GATHERING_STYLES) {
    for (const weather of WEATHER_MODES) {
      const plan = createGatheringPlan({ house, style, weather });
      chunks.push(gatheringSheet(plan), weatherSummary(plan), layoutRecommendation(plan)?.sentence ?? '');
    }
  }
  return chunks.join('\n');
}

test('sleep counts are the published SLEEPS figures and are not copied as literals', () => {
  assert.equal(gatheringSleeps('river'), SLEEPS.river);
  assert.equal(gatheringSleeps('ranch'), SLEEPS.ranch);
  assert.equal(gatheringSleeps('lindon'), SLEEPS.lindon);
  assert.equal(gatheringSleeps('together'), SLEEPS_TOGETHER);
  assert.equal(gatheringSleeps('together'), SLEEPS.river + SLEEPS.ranch);
  assert.match(capacityLine('river'), new RegExp(String(SLEEPS.river)));
  assert.match(capacityLine('together'), new RegExp(String(SLEEPS_TOGETHER)));
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.doesNotMatch(lib, /sleeps\s*[:=]\s*\d+/i);
  assert.equal(lib.replace(/\$\{/g, '').includes('$'), false);
  assert.equal(lib.includes('801-'), false);
  assert.equal(lib.includes('435-'), false);
  assert.equal(lib.includes('10:00 PM'), false);
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.match(lib, /quietHoursSentence/);
  assert.match(lib, /houseProfile/);
  assert.match(lib, /houseStay/);
  assert.match(lib, /uml-gathering-layout-v1/);
});

test('quiet hours clock is parsed from the published sentence', () => {
  for (const house of houses) {
    const sentence = quietHoursSentence(house);
    assert.match(sentence, /Quiet hours 10 PM to 6 AM/);
    assert.equal(formatQuietClock(sentence), CLOCK);
    assert.equal(quietHoursClock(house), CLOCK);
    assert.equal(gatheringQuietClock(house), CLOCK);
    assert.equal(gatheringQuietSentence(house), sentence);
  }
  assert.equal(gatheringQuietClock('together'), CLOCK);
  assert.equal(gatheringQuietSentence('together'), quietHoursSentence('river'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('ranch'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('lindon'));
});

test('together scope is the canyon pair and leaves the Lindon House out', () => {
  assert.deepEqual(gatheringHousesIn('together'), ['river', 'ranch']);
  assert.deepEqual(gatheringHousesIn('lindon'), ['lindon']);
  assert.equal(gatheringSetting('together'), '');
  assert.equal(gatheringSetting('ranch'), houseProfile('ranch').setting);
  const togetherZones = gatheringZones('together');
  assert.equal(togetherZones.some((item) => item.house === 'lindon'), false);
  assert.deepEqual(
    togetherZones.map((item) => item.id),
    [...gatheringZones('river'), ...gatheringZones('ranch')].map((item) => item.id),
  );
  assert.doesNotMatch(bundle('together'), /lindon/i);
  assert.doesNotMatch(bundle('together'), /stone fireplace|barbecue grill|coffee and tea station/i);
  assert.match(bundle('together'), /pergola/i);
  assert.match(bundle('together'), /Barrel sauna/);
});

test('zones cite published listing lines and do not invent rooms', () => {
  assert.deepEqual(
    gatheringZones('river').map((item) => item.id),
    ['river-main-lodge', 'river-recreation-wing', 'river-game-garage', 'river-grounds'],
  );
  assert.deepEqual(
    gatheringZones('ranch').map((item) => item.id),
    ['ranch-main-floor', 'ranch-game-room', 'ranch-casita', 'ranch-pergola-lawn'],
  );
  assert.deepEqual(
    gatheringZones('lindon').map((item) => item.id),
    ['lindon-living-room', 'lindon-kitchen', 'lindon-yard'],
  );
  assert.equal(gatheringZones('river').some((item) => /garage suite/i.test(item.title)), false);
  for (const house of scopes) {
    for (const item of gatheringZones(house)) {
      assert.ok(item.published.length > 0, item.id);
      for (const line of item.published) {
        assert.equal(listingLines(item.house).includes(line), true, line);
        assert.equal(profileBlob(item.house).includes(line), true, `${item.id} invented: ${line}`);
        assert.equal(gatheringTextViolations(line).length, 0, line);
      }
      if (item.pivotTo) {
        const target = gatheringZones(house).find((candidate) => candidate.id === item.pivotTo);
        assert.ok(target, item.pivotTo);
        assert.equal(target.placement, 'indoor');
        assert.equal(target.house, item.house);
      }
      if (item.placement === 'indoor') assert.equal(item.quietBoundary, null);
    }
  }
  const grounds = zone('river', 'river-grounds');
  assert.equal(grounds.published.includes('Provo River frontage'), true);
  assert.equal(grounds.published.includes('Hot tub'), true);
  assert.equal(grounds.published.includes('Barrel sauna'), true);
  assert.equal(grounds.published.includes('Fire pit'), true);
  assert.match(grounds.published.join('\n'), /River frontage at Vivian Park/);
  assert.equal(grounds.published.some((line) => /garage suite|ev charger|driveway/i.test(line)), false);
  assert.match(zone('river', 'river-game-garage').published.join('\n'), /Heated game garage/);
  assert.match(zone('river', 'river-game-garage').published.join('\n'), /games and river gear/);
  assert.match(zone('river', 'river-main-lodge').published.join('\n'), /great room with a fireplace/i);
  assert.match(zone('river', 'river-recreation-wing').published.join('\n'), /Recreation room and den/);
  assert.match(zone('ranch', 'ranch-main-floor').published.join('\n'), /brick fireplace/i);
  assert.match(zone('ranch', 'ranch-game-room').published.join('\n'), /Pool table/);
  assert.match(zone('ranch', 'ranch-casita').published.join('\n'), /kitchenette/i);
  assert.match(zone('ranch', 'ranch-pergola-lawn').published.join('\n'), /Hot tub under a pergola/);
  assert.match(zone('ranch', 'ranch-pergola-lawn').published.join('\n'), /Fenced yard and lawn/);
  assert.equal(zone('lindon', 'lindon-living-room').published.includes('Stone fireplace'), true);
  assert.equal(zone('lindon', 'lindon-kitchen').published.includes('Coffee and tea station'), true);
  assert.equal(zone('lindon', 'lindon-yard').published.includes('Fenced yard'), true);
  assert.equal(zone('lindon', 'lindon-yard').published.includes('Barbecue grill'), true);
  assert.equal(zone('lindon', 'lindon-yard').published.includes('Covered front porch'), true);
});

test('hot tub and sauna stay on the houses that publish them', () => {
  const riverQuiet = zone('river', 'river-grounds').quietBoundary ?? '';
  assert.match(riverQuiet, /hot tub/i);
  assert.match(riverQuiet, /barrel sauna/i);
  assert.match(riverQuiet, /quiet hours/i);
  const ranchQuiet = zone('ranch', 'ranch-pergola-lawn').quietBoundary ?? '';
  assert.match(ranchQuiet, /hot tub under the pergola/i);
  assert.match(ranchQuiet, /quiet hours/i);
  assert.doesNotMatch(ranchQuiet, /sauna/i);
  assert.equal(zone('lindon', 'lindon-yard').quietBoundary, null);
  assert.doesNotMatch(bundle('ranch'), /sauna|barrel|stone fireplace|barbecue grill|heated game garage|provo river/i);
  assert.match(bundle('ranch'), /pergola/i);
  assert.match(bundle('ranch'), /hot tub/i);
  assert.match(bundle('ranch'), /\bcasita\b/i);
  assert.doesNotMatch(bundle('lindon'), /hot tub|sauna|pergola|\bcasita\b|heated game garage|game room|provo river/i);
  assert.match(bundle('lindon'), /stone fireplace/i);
  assert.match(bundle('lindon'), /Fenced yard/);
  assert.match(bundle('lindon'), /Barbecue grill/);
  assert.doesNotMatch(bundle('river'), /pergola|\bcasita\b|stone fireplace|barbecue grill|fenced yard/i);
  assert.match(bundle('river'), /Barrel sauna/);
  assert.match(bundle('river'), /Heated game garage/);
  assert.equal(listingLines('ranch').some((line) => /sauna/i.test(line)), false);
  assert.equal(listingLines('lindon').some((line) => /hot tub|sauna/i.test(line)), false);
  assert.equal(listingLines('river').some((line) => /wi-?fi/i.test(line)), false);
});

test('rain pivots outdoor zones indoors and clear sky keeps them active', () => {
  assert.equal(zone('river', 'river-grounds').pivotTo, 'river-main-lodge');
  assert.equal(zone('ranch', 'ranch-pergola-lawn').pivotTo, 'ranch-game-room');
  assert.equal(zone('lindon', 'lindon-yard').pivotTo, 'lindon-living-room');
  const riverGrounds = zone('river', 'river-grounds');
  const riverZones = gatheringZones('river');
  assert.equal(zoneStatus(riverGrounds, 'clear_sky'), 'outdoor_open');
  assert.equal(zoneStatus(riverGrounds, 'rain_or_snow'), 'pivoted');
  assert.match(zoneStatusLine(riverGrounds, 'clear_sky', riverZones), /Clear sky keeps this outdoor zone active/);
  assert.match(zoneStatusLine(riverGrounds, 'rain_or_snow', riverZones), /Main Lodge kitchen and great room/);
  assert.match(weatherSummary(createGatheringPlan({ house: 'river', weather: 'clear_sky' })), /Riverside grounds/);
  const riverRain = weatherSummary(createGatheringPlan({ house: 'river', weather: 'rain_or_snow' }));
  assert.match(riverRain, /Riverside grounds pivots indoors to Main Lodge kitchen and great room/);
  assert.match(riverRain, /Heated game garage/);
  const ranchRain = weatherSummary(createGatheringPlan({ house: 'ranch', weather: 'rain_or_snow' }));
  assert.match(ranchRain, /Lawn and pergola pivots indoors to Game room/);
  assert.match(ranchRain, /Main floor kitchen and living room/);
  const lindonRain = weatherSummary(createGatheringPlan({ house: 'lindon', weather: 'rain_or_snow' }));
  assert.match(lindonRain, /Fenced yard and porch pivots indoors to Living room with stone fireplace/);
  assert.match(lindonRain, /stone fireplace/i);
});

test('gathering style picks an anchor and a different overflow zone', () => {
  const riverWelcomeClear = layoutRecommendation(createGatheringPlan({ house: 'river', style: 'welcome_reception', weather: 'clear_sky' }));
  assert.equal(riverWelcomeClear?.anchor.id, 'river-grounds');
  assert.equal(riverWelcomeClear?.support.id, 'river-main-lodge');
  const riverWelcomeRain = layoutRecommendation(createGatheringPlan({ house: 'river', style: 'welcome_reception', weather: 'rain_or_snow' }));
  assert.equal(riverWelcomeRain?.anchor.id, 'river-main-lodge');
  assert.equal(riverWelcomeRain?.anchor.placement, 'indoor');
  const riverApres = layoutRecommendation(createGatheringPlan({ house: 'river', style: 'apres_mixer', weather: 'rain_or_snow' }));
  assert.equal(riverApres?.anchor.id, 'river-game-garage');
  const ranchApres = layoutRecommendation(createGatheringPlan({ house: 'ranch', style: 'apres_mixer' }));
  assert.equal(ranchApres?.anchor.id, 'ranch-game-room');
  assert.equal(ranchApres?.support.id, 'ranch-casita');
  const lindonDinner = layoutRecommendation(createGatheringPlan({ house: 'lindon', style: 'reunion_dinner' }));
  assert.equal(lindonDinner?.anchor.id, 'lindon-kitchen');
  assert.equal(lindonDinner?.support.id, 'lindon-living-room');
  const togetherDinner = layoutRecommendation(createGatheringPlan({ house: 'together', style: 'reunion_dinner', weather: 'rain_or_snow' }));
  assert.equal(togetherDinner?.anchor.house, 'river');
  assert.equal(togetherDinner?.support.house, 'ranch');
  assert.match(togetherDinner?.sentence ?? '', /overflow/i);
  for (const style of GATHERING_STYLES) {
    for (const weather of WEATHER_MODES) {
      for (const house of scopes) {
        const plan = createGatheringPlan({ house, style, weather });
        const recommendation = layoutRecommendation(plan);
        assert.ok(recommendation, `${house} ${style} ${weather}`);
        assert.notEqual(recommendation.anchor.id, recommendation.support.id);
        if (house === 'together') {
          assert.notEqual(recommendation.anchor.house, recommendation.support.house);
          assert.notEqual(recommendation.anchor.house, 'lindon');
          assert.notEqual(recommendation.support.house, 'lindon');
        } else {
          assert.equal(recommendation.anchor.house, house);
          assert.equal(recommendation.support.house, house);
        }
        if (weather === 'rain_or_snow') assert.equal(recommendation.anchor.placement, 'indoor');
      }
    }
  }
});

test('guards name overnight capacity, quiet hours, parking, and Nora', () => {
  assert.match(gatheringGuard('river'), /No parties or events without written approval/);
  assert.match(gatheringGuard('river'), new RegExp(GATHERING_ASK_NORA.replace(/[.]/g, '\\.')));
  assert.match(gatheringGuard('ranch'), /No parties/);
  assert.match(gatheringGuard('lindon'), /No parties/);
  assert.match(gatheringGuard('together'), /written approval/);
  assert.match(gatheringGuard('together'), /Ask Nora before planning day-visitors or organized events/);
  assert.match(gatheringGuard('lindon'), new RegExp(DAY_VISITOR_LINE.replace(/[.]/g, '\\.')));
  assert.equal(gatheringParking('river')[0], houseStay('river').parking);
  assert.equal(gatheringParking('ranch').at(-1), CARPOOL_LINE);
  assert.equal(gatheringParking('lindon').includes(houseStay('river').parking), false);
  assert.match(gatheringParking('together').join('\n'), new RegExp(houseStay('ranch').parking.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(gatheringParking('together').join('\n'), /The River House/);
  assert.doesNotMatch(gatheringParking('river').join('\n'), /\b\d+\s+stalls\b/i);
  assert.match(CARPOOL_LINE, /does not count parking stalls/);
});

test('captain notes are scrubbed of secrets, prices, phones, and cross-house amenities', () => {
  assert.deepEqual(gatheringTextViolations('Meet by the island'), []);
  assert.ok(gatheringTextViolations('Budget $40 for flowers').includes('price'));
  assert.ok(gatheringTextViolations('Call 801-555-0199').includes('phone'));
  assert.ok(gatheringTextViolations('Text 435-555-0100 tonight').includes('phone'));
  assert.ok(gatheringTextViolations('The door code is 2291').includes('door-code'));
  assert.ok(gatheringTextViolations('Wi-Fi password is trout').length >= 2);
  assert.ok(gatheringTextViolations('Book now for Saturday').includes('booking'));
  assert.ok(gatheringTextViolations('Instantly book the lawn').includes('booking'));
  assert.ok(gatheringTextViolations('Pay now and we will set the table').includes('booking'));
  assert.ok(gatheringTextViolations('Set 12 banquet tables').includes('banquet'));
  assert.ok(gatheringTextViolations('We need 40 chairs').includes('count'));
  assert.equal(publicGatheringText('  Aunt Mae   hosts  ', 48), 'Aunt Mae hosts');
  assert.equal(publicGatheringText('Book now', 48, 'river'), '');
  assert.equal(publicGatheringText('Use the pergola', 180, 'river'), '');
  assert.equal(publicGatheringText('Stone fireplace photos', 180, 'lindon'), 'Stone fireplace photos');
  const river = createGatheringPlan({ house: 'river' });
  const scrubbed = assignZone(river, 'river-grounds', {
    captain: 'Nora',
    note: 'Barrel sauna before quiet hours',
  });
  assert.equal(scrubbed.assignments['river-grounds']?.note, 'Barrel sauna before quiet hours');
  assert.equal(assignZone(river, 'river-main-lodge', { note: 'door code 1111' }).assignments['river-main-lodge']?.note, '');
  const ranch = createGatheringPlan({
    house: 'ranch',
    assignments: {
      'ranch-pergola-lawn': { captain: 'Ada', note: 'sauna after dark' },
      'invented-ballroom': { captain: 'Nope', note: '14 chairs' },
    },
  });
  assert.equal(ranch.assignments['ranch-pergola-lawn']?.captain, 'Ada');
  assert.equal(ranch.assignments['ranch-pergola-lawn']?.note, '');
  assert.equal(ranch.assignments['invented-ballroom'], undefined);
  assert.equal(Object.keys(ranch.assignments).length, gatheringZones('ranch').length);
  const together = createGatheringPlan({ house: 'together' });
  assert.equal(assignZone(together, 'ranch-game-room', { note: 'Start the sauna' }).assignments['ranch-game-room']?.note, '');
  assert.match(
    assignZone(together, 'river-game-garage', { note: 'Kids in the heated game garage' }).assignments['river-game-garage']?.note ?? '',
    /heated game garage/,
  );
  assert.equal(assignZone(createGatheringPlan({ house: 'lindon' }), 'lindon-yard', { note: 'Hot tub at dusk' }).assignments['lindon-yard']?.note, '');
  const long = 'A'.repeat(80);
  assert.equal(assignZone(river, 'river-main-lodge', { captain: long }).assignments['river-main-lodge']?.captain.length, CAPTAIN_LIMIT);
  assert.equal(assignZone(river, 'river-main-lodge', { note: 'B'.repeat(400) }).assignments['river-main-lodge']?.note.length, NOTE_LIMIT);
  assert.equal(assignZone(river, 'missing-zone', { captain: 'Ada' }), river);
  assert.equal(setWeather(river, 'clear_sky'), river);
  assert.equal(setStyle(river, 'not-a-style'), river);
  assert.equal(setWeather(river, 'rain_or_snow').weather, 'rain_or_snow');
  assert.equal(setStyle(river, 'morning_brunch').style, 'morning_brunch');
  assert.equal(createGatheringPlan({ house: 'atlantis', weather: 'hail', style: 'gala' }).house, 'river');
  assert.equal(createGatheringPlan({ house: 'atlantis' }).weather, 'clear_sky');
  assert.equal(createGatheringPlan({}).style, 'reunion_dinner');
});

test('the coordination sheet is shareable and stays inside the published facts', () => {
  for (const house of scopes) {
    for (const style of GATHERING_STYLES) {
      for (const weather of WEATHER_MODES) {
        const sheet = gatheringSheet(createGatheringPlan({ house, style, weather }));
        assert.equal(gatheringTextViolations(sheet).length, 0, `${house} ${style} ${weather}`);
        assert.equal(sheet.includes('$'), false);
        assert.doesNotMatch(sheet, /801-|435-|book now|instantly book|pay now|door code|wi-?fi|password|banquet/i);
        assert.match(sheet, new RegExp(SHEET_HEADING));
        assert.match(sheet, new RegExp(SHEET_CLOSING));
        assert.match(sheet, new RegExp(SHEET_SHARE));
        assert.match(sheet, /Ask Nora before planning day-visitors or organized events/);
        assert.match(sheet, new RegExp(String(gatheringSleeps(house))));
        assert.match(sheet, /Quiet hours: 10:00 PM/);
        assert.match(sheet, /does not count parking stalls/);
        assert.doesNotMatch(sheet, /\b\d+\s+(chairs|tables|stalls|seats)\b/i);
        assert.doesNotMatch(sheet, /ev charger/i);
      }
    }
  }
  const noted = assignZone(createGatheringPlan({ house: 'ranch', style: 'team_workshop' }), 'ranch-casita', {
    captain: 'June',
    note: 'Quiet reading after dinner',
  });
  const sheet = gatheringSheet(noted);
  assert.match(sheet, /Captain: June/);
  assert.match(sheet, /Quiet reading after dinner/);
  assert.match(sheet, /Detached casita/);
  assert.doesNotMatch(sheet, /sauna/i);
  assert.match(sheet, new RegExp(houseStay('ranch').parking.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const riverSheet = gatheringSheet(createGatheringPlan({ house: 'river' }));
  assert.match(riverSheet, /850/);
  assert.equal(riverSheet.includes(houseStay('river').parking), true);
  assert.equal(gatheringSheet(createGatheringPlan({ house: 'lindon' })).includes(houseStay('river').parking), false);
  assert.equal(gatheringSheet(createGatheringPlan({ house: 'lindon' })).includes('Keep the canyon road clear'), false);
  const open = gatheringSheet(createGatheringPlan({ house: 'river' }));
  assert.match(open, /Captain: Unassigned/);
});

test('plans persist per house and ignore bad storage', () => {
  const store = memory();
  const plan = setStyle(setWeather(createGatheringPlan({ house: 'river' }), 'rain_or_snow'), 'apres_mixer');
  const named = assignZone(plan, 'river-main-lodge', { captain: 'Eli', note: 'Island grazing' });
  saveGatheringPlan(store, named);
  assert.equal(store.data[gatheringStorageKey('river')]?.includes('"house":"river"'), true);
  assert.equal(gatheringStorageKey('ranch'), `${GATHERING_STORAGE_PREFIX}:ranch`);
  const loaded = loadGatheringPlan(store, 'river');
  assert.equal(loaded.weather, 'rain_or_snow');
  assert.equal(loaded.style, 'apres_mixer');
  assert.equal(loaded.assignments['river-main-lodge']?.captain, 'Eli');
  assert.equal(loaded.assignments['river-main-lodge']?.note, 'Island grazing');
  assert.equal(loadGatheringPlan(store, 'ranch').style, 'reunion_dinner');
  store.data[gatheringStorageKey('ranch')] = JSON.stringify({
    v: 1,
    house: 'river',
    weather: 'rain_or_snow',
    style: 'team_workshop',
    assignments: { 'ranch-casita': { captain: 'Wrong house', note: 'sauna' } },
  });
  assert.equal(loadGatheringPlan(store, 'ranch').weather, 'clear_sky');
  store.data[gatheringStorageKey('lindon')] = '{';
  assert.equal(loadGatheringPlan(store, 'lindon').house, 'lindon');
  store.data[gatheringStorageKey('lindon')] = JSON.stringify({ v: 2, house: 'lindon', weather: 'rain_or_snow' });
  assert.equal(loadGatheringPlan(store, 'lindon').weather, 'clear_sky');
  store.data[gatheringStorageKey('lindon')] = 'x'.repeat(20001);
  assert.equal(loadGatheringPlan(store, 'lindon').style, 'reunion_dinner');
  const dirty = createGatheringPlan({
    house: 'ranch',
    weather: 'rain_or_snow',
    assignments: { 'ranch-game-room': { captain: 'Pay now', note: 'Book now' } },
  });
  saveGatheringPlan(store, dirty);
  const clean = loadGatheringPlan(store, 'ranch');
  assert.equal(clean.weather, 'rain_or_snow');
  assert.equal(clean.assignments['ranch-game-room']?.captain, '');
  assert.equal(clean.assignments['ranch-game-room']?.note, '');
  assert.equal(resetGatheringPlan(store, 'ranch').weather, 'clear_sky');
  assert.equal(store.data[gatheringStorageKey('ranch')], undefined);
  const exploding: GatheringStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('quota');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadGatheringPlan(exploding, 'lindon').house, 'lindon');
  assert.doesNotThrow(() => saveGatheringPlan(exploding, createGatheringPlan({ house: 'lindon', style: 'morning_brunch' })));
  assert.equal(resetGatheringPlan(exploding, 'lindon').style, 'reunion_dinner');
  assert.equal(loadGatheringPlan(null, 'river').house, 'river');
});

test('the planner renders tokens, weather, quiet hours, and house-true zones', () => {
  assert.match(ui, /data-bot="gathering-layout-planner"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /--uml-ink/);
  assert.match(ui, /--uml-gold/);
  assert.match(ui, /--uml-card/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /alpine-pine fresh-snow/);
  assert.match(ui, /select\(\)/);
  assert.equal(ui.includes('10:00 PM'), false);
  assert.equal(ui.replace(/\$\{/g, '').includes('$'), false);
  assert.doesNotMatch(ui, /sauna|hot tub|pergola|barbecue|801-|435-|book now|pay now|banquet/i);
  const open = markup();
  assert.match(open, /data-bot="gathering-layout-planner"/);
  assert.match(open, /data-controlled="no"/);
  assert.match(open, /data-house="river"/);
  assert.match(open, /data-bot="gathering-house-together"/);
  assert.match(open, /data-bot="gathering-weather-clear_sky"/);
  assert.match(open, /data-bot="gathering-weather-rain_or_snow"/);
  assert.match(open, /data-bot="gathering-style-reunion_dinner"/);
  assert.match(open, /data-bot="gathering-style-apres_mixer"/);
  assert.match(open, /data-bot="gathering-layout-copy"/);
  assert.match(open, /data-bot="gathering-layout-reset"/);
  assert.match(open, /data-bot="gathering-layout-sheet"/);
  assert.match(open, /<textarea/);
  for (const house of scopes) {
    const html = markup(house);
    assert.match(html, /data-controlled="yes"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, new RegExp(`data-sleeps="${gatheringSleeps(house)}"`));
    assert.match(html, /Ask Nora before planning day-visitors or organized events/);
    assert.match(html, /Quiet hours: 10:00 PM/);
    assert.match(html, /does not count parking stalls/);
    assert.equal(html.includes('$'), false);
    assert.doesNotMatch(html, /801-|435-|book now|instantly book|pay now|wi-?fi|door code|banquet/i);
    if (house !== 'river') assert.doesNotMatch(html, /data-bot="gathering-house-ranch"/);
  }
  const river = markup('river');
  assert.match(river, /data-plan-role="anchor"/);
  assert.match(river, /data-bot="gathering-zone-river-main-lodge"/);
  assert.match(river, /data-status="outdoor_open"/);
  assert.match(river, /Barrel sauna/);
  assert.match(river, /Heated game garage/);
  assert.doesNotMatch(river, /pergola|casita|fenced yard|barbecue grill|stone fireplace/i);
  const ranch = markup('ranch');
  assert.match(ranch, /data-sleeps="20"|data-sleeps="\d+"/);
  assert.match(ranch, new RegExp(`data-sleeps="${SLEEPS.ranch}"`));
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /Game room/);
  assert.match(ranch, /Detached casita/);
  assert.doesNotMatch(ranch, /sauna|heated game garage|stone fireplace|barbecue/i);
  const lindon = markup('lindon');
  assert.match(lindon, new RegExp(`data-sleeps="${SLEEPS.lindon}"`));
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /Fenced yard/);
  assert.match(lindon, /Coffee and tea station/);
  assert.doesNotMatch(lindon, /hot tub|sauna|pergola|casita|game room|provo river/i);
  const together = markup('together');
  assert.match(together, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));
  assert.match(together, /data-bot="gathering-layout-compound"/);
  assert.match(together, /data-bot="gathering-house-zones-river"/);
  assert.match(together, /data-bot="gathering-house-zones-ranch"/);
  assert.doesNotMatch(together, /data-bot="gathering-house-zones-lindon"/);
  assert.match(together, /Barrel sauna/);
  assert.match(together, /pergola/i);
  assert.doesNotMatch(together, /lindon/i);
  assert.match(together, /The River House sleeps|The Ranch House and the River House sleep/);
});
