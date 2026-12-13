import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahTrailRidesGuide } from '../components/UtahTrailRidesGuide.tsx';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  RIDE_DEFAULT_RIDERS,
  RIDE_HOUSES,
  RIDE_KID_NOTE,
  RIDE_NOTE_LIMIT,
  RIDE_OUTFITTER_NOTICE,
  RIDE_SEASON_FALLBACK,
  RIDE_SEASONS,
  RIDE_STAGING,
  RIDE_STORAGE_LIMIT,
  RIDE_STORAGE_PREFIX,
  RIDERS_PER_VEHICLE,
  UTAH_RIDE_CORRIDORS,
  buildRideReadinessPlan,
  clampRideRiders,
  corridorsForOuting,
  createRideDraft,
  formatTrailRideSheet,
  loadRideDraft,
  monthToRideSeason,
  resetRideDraft,
  rideCatalogText,
  rideSleepCap,
  rideStorageKey,
  saveRideDraft,
  scrubRideNote,
  toggleRideCorridor,
  type RideDraft,
  type RideHouseScope,
  type RideSeason,
  type RideStorage,
} from './utah-trail-rides.ts';

const lib = readFileSync(new URL('./utah-trail-rides.ts', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../components/UtahTrailRidesGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}/;
const CLOCK = /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
const EXACT_DATE =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
const RATING = /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we['’]ll\s+charge)\b/i;
const WEEKDAY = /\b(?:monday|tuesday|wednesday|thursday|friday|saturday)\b/i;
const DOLLAR = String.fromCharCode(36);
const STREET = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way)\b/;

function memory() {
  const data: Record<string, string> = {};
  const store: RideStorage & { data: Record<string, string> } = {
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

function render(house: RideHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahTrailRidesGuide, { house, month }));
}

function rootHtml(house: RideHouseScope, month?: number): string {
  return render(house, month).replace(/<style[\s\S]*?<\/style>/gi, '');
}

test('monthToRideSeason maps winter, summer, shoulder, and falls back', () => {
  for (const month of [12, 1, 2, 3]) assert.equal(monthToRideSeason(month), 'winter', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToRideSeason(month), 'summer', String(month));
  for (const month of [4, 5, 9, 10]) assert.equal(monthToRideSeason(month), 'shoulder', String(month));

  assert.equal(monthToRideSeason(11), RIDE_SEASON_FALLBACK);
  assert.notEqual(monthToRideSeason(11), 'winter');
  assert.notEqual(monthToRideSeason(11), 'summer');
  assert.equal(RIDE_SEASON_FALLBACK, 'shoulder');
  assert.equal(monthToRideSeason(undefined), monthToRideSeason(new Date().getMonth() + 1));
  assert.equal(monthToRideSeason(null), RIDE_SEASON_FALLBACK);
  assert.equal(monthToRideSeason(0), RIDE_SEASON_FALLBACK);
  assert.equal(monthToRideSeason(13), RIDE_SEASON_FALLBACK);
  assert.equal(monthToRideSeason(-1), RIDE_SEASON_FALLBACK);
  assert.equal(monthToRideSeason(6.5), RIDE_SEASON_FALLBACK);
  assert.equal(monthToRideSeason(Number.NaN), RIDE_SEASON_FALLBACK);

  assert.equal(createRideDraft({ month: 1 }).season, 'winter');
  assert.equal(createRideDraft({ month: 8 }).season, 'summer');
  assert.equal(createRideDraft({ month: 10 }).season, 'shoulder');
  assert.equal(createRideDraft({ month: 11 }).season, RIDE_SEASON_FALLBACK);
  assert.equal(createRideDraft({ month: 1, season: 'summer' }).season, 'summer');
  assert.equal(createRideDraft({ season: 'monsoon', month: 1 }).season, RIDE_SEASON_FALLBACK);
  assert.equal(createRideDraft({ house: 'nope' }).house, 'together');

  const winter = decode(render('river', 1));
  const summer = decode(render('ranch', 8));
  const shoulder = decode(render('lindon', 10));
  assert.match(render('river', 1), /data-season="winter"/);
  assert.match(render('ranch', 7), /data-season="summer"/);
  assert.match(render('lindon', 4), /data-season="shoulder"/);
  assert.match(render('together', 11), /data-season="shoulder"/);
  assert.match(winter, /Winter wool layers/);
  assert.match(winter, /Lap blankets/);
  assert.match(winter, /close under winter snow/i);
  assert.match(winter, /strictly a summer season/i);
  assert.doesNotMatch(winter, /Sun-brim hats/);
  assert.match(summer, /Sun-brim hats/);
  assert.match(summer, /Long pants/);
  assert.match(summer, /midday heat/i);
  assert.match(summer, /strictly a summer season/i);
  assert.doesNotMatch(summer, /Winter wool layers/);
  assert.match(shoulder, /aspen|snowmelt/i);
  assert.match(render('together'), new RegExp(`data-season="${monthToRideSeason()}"`));
});

test('readiness clamps riders to published sleep caps, scales closed-toe boots, and flags young riders', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(rideSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(rideSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(rideSleepCap('river'), SLEEPS.river);
  assert.equal(rideSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(rideSleepCap('lindon'), SLEEPS.lindon);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /\bSLEEPS\b/);
  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /house === 'together'\) return SLEEPS_TOGETHER/);
  assert.doesNotMatch(lib, /\bsleeps\s+\d+/i);
  assert.doesNotMatch(ui, /\bsleeps\s+\d+/i);

  const capped = buildRideReadinessPlan('together', 999, 'summer', false);
  assert.equal(capped.riders, SLEEPS_TOGETHER);
  assert.equal(capped.sleepCap, SLEEPS_TOGETHER);
  assert.equal(capped.closedToeBoots, SLEEPS_TOGETHER);
  assert.equal(capped.longPants, SLEEPS_TOGETHER);
  assert.equal(capped.sunBrimHats, SLEEPS_TOGETHER);
  assert.equal(capped.waterBottles, SLEEPS_TOGETHER);
  assert.equal(capped.woolLayers, 0);
  assert.equal(capped.lapBlankets, 0);
  assert.equal(capped.vehicles, Math.ceil(SLEEPS_TOGETHER / RIDERS_PER_VEHICLE));
  assert.equal(capped.kidNote, null);
  assert.equal(capped.hasYoungKids, false);

  assert.equal(buildRideReadinessPlan('river', 80, 'summer', false).riders, SLEEPS.river);
  assert.equal(buildRideReadinessPlan('ranch', SLEEPS.ranch + SLEEPS.lindon, 'shoulder', false).riders, SLEEPS.ranch);
  assert.equal(buildRideReadinessPlan('lindon', 500, 'winter', false).riders, SLEEPS.lindon);
  assert.equal(buildRideReadinessPlan('lindon', 0, 'shoulder', false).riders, 1);
  assert.equal(buildRideReadinessPlan('lindon', 0, 'shoulder', false).closedToeBoots, 1);
  assert.equal(buildRideReadinessPlan('river', -8, 'summer', false).riders, 1);
  assert.equal(clampRideRiders('ranch', 'nope'), Math.min(RIDE_DEFAULT_RIDERS, SLEEPS.ranch));

  for (const house of RIDE_HOUSES) {
    for (const season of RIDE_SEASONS) {
      for (const riders of [1, 4, SLEEPS.lindon]) {
        const plan = buildRideReadinessPlan(house, riders, season, false);
        const expected = Math.min(riders, rideSleepCap(house));
        assert.equal(plan.riders, expected, `${house} ${season} ${riders}`);
        assert.equal(plan.closedToeBoots, expected);
        assert.equal(plan.waterBottles, expected);
        assert.equal(plan.vehicles, Math.max(1, Math.ceil(expected / RIDERS_PER_VEHICLE)));
        if (season === 'winter') {
          assert.equal(plan.woolLayers, expected);
          assert.equal(plan.lapBlankets, expected);
          assert.equal(plan.longPants, 0);
          assert.equal(plan.sunBrimHats, 0);
          assert.match(plan.layeringNote, /insulated|sleigh|winter snow/i);
        } else {
          assert.equal(plan.longPants, expected);
          assert.equal(plan.sunBrimHats, expected);
          assert.equal(plan.woolLayers, 0);
          assert.equal(plan.lapBlankets, 0);
        }
      }
    }
  }

  const kids = buildRideReadinessPlan('ranch', 3, 'winter', true);
  assert.equal(kids.riders, 3);
  assert.equal(kids.closedToeBoots, 3);
  assert.equal(kids.woolLayers, 3);
  assert.equal(kids.lapBlankets, 3);
  assert.equal(kids.hasYoungKids, true);
  assert.equal(kids.kidNote, RIDE_KID_NOTE);
  assert.match(kids.kidNote ?? '', /age/i);
  assert.match(kids.kidNote ?? '', /height/i);
  assert.match(kids.kidNote ?? '', /weight/i);
  assert.match(kids.kidNote ?? '', /sleigh/i);
  assert.match(kids.kidNote ?? '', /wagon/i);
  assert.equal(kids.checklist.includes(RIDE_KID_NOTE), true);
  assert.equal(buildRideReadinessPlan('ranch', 3, 'winter', false).checklist.includes(RIDE_KID_NOTE), false);

  const shoulder = buildRideReadinessPlan('river', 2, 'shoulder', false);
  assert.equal(shoulder.sunBrimHats, 2);
  assert.equal(shoulder.longPants, 2);
  assert.match(shoulder.layeringNote, /aspen|snowmelt/i);

  const together = render('together', 8);
  assert.match(together, new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.match(together, /data-riders="4"/);
  assert.match(together, /data-boots="4"/);
  assert.match(together, /data-young-kids="false"/);
  assert.doesNotMatch(together, new RegExp(`data-sleep-cap="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(render('river', 8), new RegExp(`data-sleep-cap="${SLEEPS.river}"`));
  assert.match(render('ranch', 8), new RegExp(`data-sleep-cap="${SLEEPS.ranch}"`));
  assert.match(render('lindon', 8), new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
});

test('boot staging stays house-true with no cross-house amenity leakage', () => {
  const river = decode(render('river', 8));
  assert.match(river, /Provo Canyon River House/);
  assert.match(river, /heated game garage/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /hot tub/);
  assert.match(river, /Sundance/);
  assert.match(river, /closest launch pad/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|stone fireplace|barbecue|covered porch|game room|residential kitchen|utah mountain ranch|lindon house/i);
  assert.equal(RIDE_STAGING.river.intro.includes('Utah Mountain Ranch'), false);
  assert.equal(RIDE_STAGING.river.intro.includes('Lindon House'), false);

  const ranch = decode(render('ranch', 8));
  assert.match(ranch, /Utah Mountain Ranch/);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /casita/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /game room/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /arcade/);
  assert.match(ranch, /Hobble Creek/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|septic|\bEV\b|riverfront|heated game garage|Main Lodge|Rec Wing|stone fireplace|barbecue|covered porch|residential kitchen|River House|Lindon House/i);

  const lindon = decode(render('lindon', 8));
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /residential kitchen/);
  assert.match(lindon, /barbecue grill/);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|\bEV\b|game room|pool table|arcade|casita|pergola|heated game garage|Main Lodge|Rec Wing|barrel|River House|Utah Mountain Ranch/i);

  const together = decode(render('together', 7));
  assert.match(together, /Provo Canyon River House/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /The Lindon House is not part of this stay/);
  assert.match(together, /straight up the canyon from the River House/i);
  assert.match(together, /Hobble Creek/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /fenced yard/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /pool table/);
  assert.match(together, /arcade/);
  assert.doesNotMatch(together, /stone fireplace|barbecue|covered porch|residential kitchen|septic|\bEV\b/i);
  assert.equal(RIDE_STAGING.together.intro.includes('Lindon House'), true);
  assert.equal(RIDE_STAGING.ranch.cues.join(' ').includes('Main Lodge'), false);
  assert.equal(RIDE_STAGING.ranch.cues.join(' ').includes('barrel sauna'), false);
});

test('catalog copy and rendered markup stay free of phones, prices, hours, ratings, and booking words', () => {
  const catalog = rideCatalogText();
  const markup = RIDE_HOUSES.map((house) => decode(render(house, house === 'river' ? 1 : 8))).join('\n');
  const sheets = RIDE_HOUSES.flatMap((house) =>
    RIDE_SEASONS.map((season) => formatTrailRideSheet({ house, season, riders: 4, hasYoungKids: true })),
  ).join('\n');
  const spoken = `${catalog}\n${markup}\n${sheets}`;

  assert.doesNotMatch(spoken, PHONE);
  assert.doesNotMatch(spoken, /801-|385-|435-/);
  assert.equal(spoken.includes(DOLLAR), false);
  assert.doesNotMatch(spoken, /\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b/i);
  assert.doesNotMatch(spoken, CLOCK);
  assert.doesNotMatch(spoken, EXACT_DATE);
  assert.doesNotMatch(spoken, WEEKDAY);
  assert.doesNotMatch(spoken, RATING);
  assert.doesNotMatch(spoken, BOOKING);
  assert.doesNotMatch(spoken, /\b(?:door\s*codes?|wi-?fi|passwords?)\b/i);
  assert.doesNotMatch(spoken, STREET);
  assert.doesNotMatch(lib + ui, /801-|385-|435-/);
  assert.doesNotMatch(lib + ui, /book now|instantly book|pay now|we will charge/i);

  for (const house of RIDE_HOUSES) {
    for (const season of RIDE_SEASONS) {
      const sheet = formatTrailRideSheet({ house, season, riders: 4, hasYoungKids: true });
      assert.equal(sheet.includes(DOLLAR), false);
      assert.doesNotMatch(sheet, PHONE);
      assert.doesNotMatch(sheet, BOOKING);
      assert.doesNotMatch(sheet, CLOCK);
      assert.doesNotMatch(sheet, RATING);
    }
  }
});

test('outfitter rules, closed-toe boots, age and weight, and Sunday notice are on every render and every ride plan', () => {
  for (const house of RIDE_HOUSES) {
    const html = decode(render(house, house === 'lindon' ? 1 : 8));
    assert.equal(html.includes(RIDE_OUTFITTER_NOTICE), true, house);
    assert.match(html, /data-bot="trail-ride-outfitter-notice"/);
    assert.match(html, /closed-toe boot/i);
    assert.match(html, /Sunday/);
    assert.match(html, /weight limit/i);
    assert.match(html, /minimum rider age/i);
    assert.match(html, /helmet policy/i);
    assert.match(html, /map link before driving/i);
    for (const season of RIDE_SEASONS) {
      const sheet = formatTrailRideSheet({ house, season, riders: 3, hasYoungKids: season === 'winter' });
      assert.equal(sheet.includes(RIDE_OUTFITTER_NOTICE), true, `${house} ${season}`);
      assert.ok(sheet.indexOf(RIDE_OUTFITTER_NOTICE) < 80, `${house} ${season}`);
      assert.ok(sheet.lastIndexOf(RIDE_OUTFITTER_NOTICE) > sheet.indexOf(RIDE_OUTFITTER_NOTICE));
      assert.match(sheet, /closed-toe boot/i);
      assert.match(sheet, /Sunday/);
      assert.match(sheet, /weight/i);
      assert.match(sheet, /age/i);
      assert.match(sheet, /Closed-toe boots or shoes: 3/);
    }
  }
  assert.match(RIDE_OUTFITTER_NOTICE, /Outfitter Rules/);
  assert.match(RIDE_OUTFITTER_NOTICE, /Sunday schedule/);
  assert.doesNotMatch(RIDE_OUTFITTER_NOTICE, CLOCK);
  assert.doesNotMatch(RIDE_OUTFITTER_NOTICE, BOOKING);
});

test('corridor links are Google Maps searches without phones, addresses, or prices', () => {
  assert.equal(UTAH_RIDE_CORRIDORS.length, 5);
  const names = UTAH_RIDE_CORRIDORS.map((corridor) => corridor.name).join('\n');
  assert.match(names, /Sundance/);
  assert.match(names, /North Fork/);
  assert.match(names, /Soldier Hollow/);
  assert.match(names, /Wasatch Mountain State Park/);
  assert.match(names, /Hobble Creek/);
  assert.match(names, /Mapleton/);
  assert.match(names, /Chuckwagon/);
  assert.match(names, /Rodeo/);

  const byId = new Map(UTAH_RIDE_CORRIDORS.map((corridor) => [corridor.id, corridor]));
  assert.deepEqual(byId.get('heber-chuckwagon')?.seasons, ['summer']);
  assert.equal(byId.get('heber-chuckwagon')?.kind, 'western_evening');
  assert.equal(byId.get('midway-soldier-hollow')?.kind, 'sleigh_wagon');
  assert.equal(byId.get('midway-soldier-hollow')?.seasons.includes('winter'), true);
  assert.equal(byId.get('sundance-north-fork')?.seasons.includes('winter'), false);
  assert.equal(byId.get('sundance-north-fork')?.kind, 'horseback');
  assert.equal(byId.get('heber-wasatch')?.kind, 'horseback');
  assert.equal(byId.get('hobble-creek-mapleton')?.kind, 'horseback');

  for (const corridor of UTAH_RIDE_CORRIDORS) {
    const url = new URL(corridor.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), corridor.query);
    assert.equal(corridor.mapUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(corridor.query)}`);
    assert.doesNotMatch(corridor.mapUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(corridor.query.includes(DOLLAR), false);
    assert.doesNotMatch(corridor.query, PHONE);
    assert.doesNotMatch(corridor.query, /\d/);
    assert.doesNotMatch(corridor.query, STREET);
    assert.equal(corridor.drive.includes(DOLLAR), false);
    assert.doesNotMatch(corridor.drive, PHONE);
  }

  const html = render('together', 9);
  for (const corridor of UTAH_RIDE_CORRIDORS) {
    assert.ok(html.includes(corridor.mapUrl.replaceAll('&', '&amp;')), corridor.id);
    assert.match(html, new RegExp(`data-bot="trail-ride-map-${corridor.id}"`));
    assert.match(html, new RegExp(`data-bot="trail-ride-save-${corridor.id}"`));
  }
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.equal(html.match(/target="_blank"/g)?.length, UTAH_RIDE_CORRIDORS.length);
});

test('scrubRideNote strips phones, prices, codes, booking words, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  assert.equal(
    scrubRideNote(
      'Leave boots in the heated game garage. Call 801-555-0199 tonight. The flat was $18. Book now. Door code 4412. The fenced yard and the pool table and the arcade belong elsewhere.',
      'river',
    ),
    'Leave boots in the heated game garage.',
  );
  assert.equal(
    scrubRideNote('Stage the boots. Wi-Fi password is canyon-guest. We will charge the group. Instantly book a table.', 'river'),
    'Stage the boots.',
  );
  assert.equal(
    scrubRideNote(
      'Warm up in the barrel sauna. The casita and the pergola are a different house. Utah Mountain Ranch is a different stay.',
      'river',
    ),
    'Warm up in the barrel sauna.',
  );
  assert.equal(
    scrubRideNote(
      'Brush boots by the fenced yard. Use the barrel sauna. The EV charger is by the riverfront. Septic talk stays off the plan. Pay now.',
      'ranch',
    ),
    'Brush boots by the fenced yard.',
  );
  assert.equal(
    scrubRideNote('A game of pool table after the ride. The Main Lodge is the other house.', 'ranch'),
    'A game of pool table after the ride.',
  );
  assert.equal(
    scrubRideNote(
      'Gather by the stone fireplace. The hot tub is not part of this house. Skip the sauna and the game room. A jar was 12 dollars. Wi-Fi password is canyon-guest.',
      'lindon',
    ),
    'Gather by the stone fireplace.',
  );
  assert.equal(
    scrubRideNote('Use the barbecue grill on the covered porch. The heated game garage is a different house.', 'lindon'),
    'Use the barbecue grill on the covered porch.',
  );
  assert.equal(
    scrubRideNote(
      'Launch from the River House. The Lindon House barbecue is a different stay. Meet at 9:00 am. June 14 was only a guess.',
      'together',
    ),
    'Launch from the River House.',
  );
  assert.equal(
    scrubRideNote('Relax in the pergola hot tub. The stone fireplace is a different house.', 'together'),
    'Relax in the pergola hot tub.',
  );
  assert.equal(scrubRideNote('Bring water. Skip the 5-star review.', 'lindon'), 'Bring water.');
  assert.equal(scrubRideNote(`Bring water. The snack was ${dollar}4.`, 'river'), 'Bring water.');
  assert.equal(scrubRideNote('Call (385) 555-0199 or 435.555.0100.', 'lindon'), '');
  assert.equal(scrubRideNote(801, 'river'), '');
  const long = scrubRideNote(`${'Blankets '.repeat(300)}`, 'river');
  assert.ok(long.length <= RIDE_NOTE_LIMIT);
  assert.match(long, /^Blankets/);
});

test('localStorage keys stay per house, corrupt JSON falls back, and reset touches one house', () => {
  const store = memory();
  const river = createRideDraft({
    house: 'river',
    season: 'winter',
    riders: 6,
    hasYoungKids: true,
    outing: 'sleigh_wagon',
    corridorIds: ['midway-soldier-hollow', 'not-real'],
    note: 'Lap blankets for the sleigh.',
  });
  const lindon = createRideDraft({
    house: 'lindon',
    season: 'shoulder',
    riders: 3,
    hasYoungKids: false,
    outing: 'horseback',
    corridorIds: ['hobble-creek-mapleton'],
    note: 'Stone fireplace after the sleigh.',
  });
  const ranch = createRideDraft({
    house: 'ranch',
    season: 'summer',
    riders: 900,
    outing: 'horseback',
    corridorIds: ['hobble-creek-mapleton', 'not-real'],
    note: 'Call 801-555-0100. Brush boots by the fenced yard.',
  });
  saveRideDraft(store, river);
  saveRideDraft(store, lindon);
  saveRideDraft(store, ranch);

  assert.equal(rideStorageKey('river'), `${RIDE_STORAGE_PREFIX}:river`);
  assert.equal(RIDE_STORAGE_PREFIX, 'uml-utah-trail-rides-v1');
  assert.match(store.data[rideStorageKey('river')] ?? '', /Lap blankets for the sleigh/);
  assert.doesNotMatch(store.data[rideStorageKey('lindon')] ?? '', /Lap blankets for the sleigh/);
  assert.equal(loadRideDraft(store, 'river').saved, true);
  assert.equal(loadRideDraft(store, 'river').draft.riders, 6);
  assert.equal(loadRideDraft(store, 'river').draft.hasYoungKids, true);
  assert.equal(loadRideDraft(store, 'river').draft.outing, 'sleigh_wagon');
  assert.equal(loadRideDraft(store, 'river').draft.season, 'winter');
  assert.deepEqual(loadRideDraft(store, 'river').draft.corridorIds, ['midway-soldier-hollow']);
  assert.equal(loadRideDraft(store, 'lindon').draft.hasYoungKids, false);
  assert.equal(loadRideDraft(store, 'lindon').draft.note, 'Stone fireplace after the sleigh.');
  assert.equal(loadRideDraft(store, 'ranch').draft.riders, SLEEPS.ranch);
  assert.deepEqual(loadRideDraft(store, 'ranch').draft.corridorIds, ['hobble-creek-mapleton']);
  assert.equal(loadRideDraft(store, 'ranch').draft.note, 'Brush boots by the fenced yard.');
  assert.doesNotMatch(store.data[rideStorageKey('ranch')] ?? '', /801-/);

  store.data[rideStorageKey('together')] = '{not json';
  const broken = loadRideDraft(store, 'together', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.draft.house, 'together');
  assert.equal(broken.draft.season, 'summer');
  assert.equal(broken.draft.note, '');
  assert.equal(broken.draft.riders, RIDE_DEFAULT_RIDERS);
  assert.equal(loadRideDraft(store, 'river').saved, true);

  store.data[rideStorageKey('together')] = 'null';
  assert.equal(loadRideDraft(store, 'together', 1).saved, false);
  assert.equal(loadRideDraft(store, 'together', 1).draft.season, 'winter');
  store.data[rideStorageKey('together')] = '[]';
  assert.equal(loadRideDraft(store, 'together', 10).draft.season, 'shoulder');
  store.data[rideStorageKey('together')] = JSON.stringify({ v: 2, house: 'together', season: 'winter', riders: 2, note: 'Old' });
  assert.equal(loadRideDraft(store, 'together', 8).saved, false);
  store.data[rideStorageKey('together')] = 'x'.repeat(RIDE_STORAGE_LIMIT + 1);
  assert.equal(loadRideDraft(store, 'together', 6).saved, false);
  assert.equal(loadRideDraft(store, 'together', 6).draft.season, 'summer');

  store.data[rideStorageKey('ranch')] = JSON.stringify({
    v: 1,
    house: 'lindon',
    season: 'winter',
    riders: 2,
    hasYoungKids: true,
    outing: 'all',
    corridorIds: [],
    note: 'Wrong key',
  });
  assert.equal(loadRideDraft(store, 'ranch', 8).saved, false);
  assert.equal(loadRideDraft(store, 'ranch', 8).draft.season, 'summer');
  assert.equal(loadRideDraft(store, 'lindon').draft.note, 'Stone fireplace after the sleigh.');

  const reset = resetRideDraft(store, 'river', 4);
  assert.equal(store.data[rideStorageKey('river')], undefined);
  assert.equal(reset.house, 'river');
  assert.equal(reset.season, 'shoulder');
  assert.equal(reset.note, '');
  assert.equal(reset.hasYoungKids, false);
  assert.match(store.data[rideStorageKey('lindon')] ?? '', /Stone fireplace after the sleigh/);
  assert.equal(loadRideDraft(store, 'lindon').saved, true);

  const blocked: RideStorage = {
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
  assert.equal(loadRideDraft(blocked, 'ranch', 8).saved, false);
  assert.doesNotThrow(() => saveRideDraft(blocked, river));
  assert.equal(resetRideDraft(blocked, 'lindon', 8).season, 'summer');
  assert.equal(loadRideDraft(null, 'river', 12).draft.season, 'winter');
  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\b|\bdocument\b/);
  assert.match(ui, /localStorage/);
  assert.match(ui, /loadRideDraft\(/);
  assert.match(ui, /saveRideDraft\(/);
  assert.match(ui, /resetRideDraft\(/);
});

test('the plain-text ride plan reflects saved corridors, rider count, young riders, and season', () => {
  const sheet = formatTrailRideSheet({
    house: 'lindon',
    season: 'winter',
    riders: 5,
    hasYoungKids: true,
    outing: 'sleigh_wagon',
    corridorIds: ['sundance-north-fork', 'midway-soldier-hollow'],
    note: 'Blankets in the car. Sauna later. Book now.',
  });
  assert.match(sheet, /Utah Mountain Trail Ride Plan/);
  assert.match(sheet, /Lindon House/);
  assert.match(sheet, /Season: Winter \(December through March\)/);
  assert.match(sheet, /Riders: 5/);
  assert.match(sheet, /Young riders in the group: yes/);
  assert.match(sheet, /Young riders: confirm age, height, and weight/);
  assert.match(sheet, /sleigh/i);
  assert.match(sheet, /Closed-toe boots or shoes: 5/);
  assert.match(sheet, /Winter wool layers: 5/);
  assert.match(sheet, /Lap blankets: 5/);
  assert.match(sheet, /Drinking water bottles: 5/);
  assert.match(sheet, /Carpool vehicles: 2/);
  assert.match(sheet, /Mount Timpanogos/);
  assert.match(sheet, /Soldier Hollow/);
  assert.match(sheet, /close under winter snow/i);
  assert.match(sheet, /covered porch/i);
  assert.match(sheet, /stone fireplace/i);
  assert.match(sheet, /residential kitchen/i);
  assert.match(sheet, /Blankets in the car/);
  assert.equal(sheet.includes(RIDE_OUTFITTER_NOTICE), true);
  assert.doesNotMatch(sheet, /Sun-brim hats/);
  assert.doesNotMatch(sheet, /Wasatch Mountain State Park/);
  assert.doesNotMatch(sheet, /chuckwagon/i);
  assert.doesNotMatch(sheet, /sauna|hot tub|\$|801-|book now/i);
  assert.doesNotMatch(sheet, /Main Lodge|heated game garage|pergola/i);

  const summer = formatTrailRideSheet({
    house: 'ranch',
    season: 'summer',
    riders: 9,
    hasYoungKids: false,
    outing: 'horseback',
    corridorIds: ['heber-wasatch', 'hobble-creek-mapleton'],
    note: 'Hats in the mudroom.',
  });
  assert.match(summer, /Utah Mountain Ranch/);
  assert.match(summer, /Season: Summer \(June through August\)/);
  assert.match(summer, /Riders: 9/);
  assert.match(summer, /Young riders in the group: no/);
  assert.match(summer, /Long pants: 9/);
  assert.match(summer, /Sun-brim hats: 9/);
  assert.match(summer, /Drinking water bottles: 9/);
  assert.match(summer, /Carpool vehicles: 3/);
  assert.match(summer, /Wasatch Mountain State Park/);
  assert.match(summer, /beginner-friendly/i);
  assert.match(summer, /Mapleton/);
  assert.match(summer, /fenced yard/i);
  assert.match(summer, /pergola hot tub/i);
  assert.match(summer, /pool table/i);
  assert.match(summer, /Hats in the mudroom/);
  assert.doesNotMatch(summer, /Young riders: confirm age/);
  assert.doesNotMatch(summer, /Winter wool layers/);
  assert.doesNotMatch(summer, /Soldier Hollow/);
  assert.doesNotMatch(summer, /Mount Timpanogos/);
  assert.doesNotMatch(summer, /barrel sauna|Main Lodge|covered porch|stone fireplace/i);

  const capped = formatTrailRideSheet({
    house: 'together',
    season: 'summer',
    riders: 1000,
    corridorIds: ['sundance-north-fork'],
  });
  assert.match(capped, new RegExp(`Riders: ${SLEEPS_TOGETHER}`));
  assert.match(capped, new RegExp(`Published beds: ${SLEEPS_TOGETHER}`));
  assert.match(capped, new RegExp(`Closed-toe boots or shoes: ${SLEEPS_TOGETHER}`));
  assert.match(capped, /Mount Timpanogos/);
  assert.match(capped, /heated game garage/);
  assert.match(capped, /The Lindon House is not part of this stay/);
  assert.doesNotMatch(capped, /Riders: 1000/);
  assert.doesNotMatch(capped, /barbecue|covered porch|stone fireplace|residential kitchen/i);

  const empty = formatTrailRideSheet({ house: 'river', season: 'shoulder', riders: 2, note: `Book now. ${DOLLAR}5.` });
  assert.match(empty, /No corridors saved yet/);
  assert.match(empty, /None yet/);
  assert.match(empty, /Season: Shoulder \(April, May, September, and October\)/);
  assert.match(empty, /Young riders in the group: no/);
  assert.doesNotMatch(empty, /Book now/);
  assert.equal(empty.includes(DOLLAR), false);
  assert.match(empty, /heated game garage/);
  assert.doesNotMatch(empty, /fenced yard|pool table|arcade/i);

  const draft: RideDraft = createRideDraft({ house: 'river', corridorIds: [] });
  const toggled = toggleRideCorridor(toggleRideCorridor(draft, 'heber-chuckwagon'), 'sundance-north-fork');
  assert.deepEqual(toggled.corridorIds, ['sundance-north-fork', 'heber-chuckwagon']);
  assert.deepEqual(toggleRideCorridor(toggled, 'sundance-north-fork').corridorIds, ['heber-chuckwagon']);
});

test('outing filters keep horseback, sleigh, and western evenings apart', () => {
  assert.equal(corridorsForOuting('all').length, UTAH_RIDE_CORRIDORS.length);
  assert.equal(corridorsForOuting('nope').length, UTAH_RIDE_CORRIDORS.length);
  const horseback = corridorsForOuting('horseback');
  assert.equal(horseback.length, 3);
  assert.equal(horseback.every((corridor) => corridor.kind === 'horseback'), true);
  assert.deepEqual(
    horseback.map((corridor) => corridor.id),
    ['sundance-north-fork', 'heber-wasatch', 'hobble-creek-mapleton'],
  );
  assert.deepEqual(
    corridorsForOuting('sleigh_wagon').map((corridor) => corridor.id),
    ['midway-soldier-hollow'],
  );
  assert.equal(corridorsForOuting('western_evening')[0]?.id, 'heber-chuckwagon');
  assert.match(render('together', 8), /data-outing="all"/);
  assert.match(render('together', 8), /data-bot="trail-ride-outing-all"/);
  assert.match(render('together', 8), /data-bot="trail-ride-outing-horseback"/);
  assert.match(render('together', 8), /data-bot="trail-ride-outing-sleigh_wagon"/);
  assert.match(render('together', 8), /data-bot="trail-ride-outing-western_evening"/);
  const filtered = formatTrailRideSheet({
    house: 'river',
    season: 'winter',
    riders: 4,
    outing: 'sleigh_wagon',
    corridorIds: ['midway-soldier-hollow', 'heber-chuckwagon'],
  });
  assert.match(filtered, /Outing filter: Sleigh and wagon/);
  assert.match(filtered, /Soldier Hollow/);
  assert.match(filtered, /chuckwagon/i);
});

test('UtahTrailRidesGuide SSR smoke renders all four scopes with the trail ride root', () => {
  for (const house of RIDE_HOUSES) {
    const html = rootHtml(house, 8);
    assert.equal(html.match(/data-bot="utah-trail-rides-guide"/g)?.length, 1, house);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-bot="trail-ride-copy"/);
    assert.match(html, /data-bot="trail-ride-reset"/);
    assert.match(html, /data-bot="trail-ride-note"/);
    assert.match(html, /data-bot="trail-ride-staging"/);
    assert.match(html, /data-bot="trail-ride-outfitter-notice"/);
    assert.match(html, /data-bot="trail-ride-young-kids"/);
    assert.match(html, /data-bot="trail-ride-riders-less"/);
    assert.match(html, /data-bot="trail-ride-riders-more"/);
    assert.match(html, /data-bot="trail-ride-readiness"/);
    assert.match(html, /data-bot="trail-ride-sheet"/);
    assert.match(html, /data-bot="trail-ride-house-badge"/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(decode(html), /Horseback rides, sleigh rides, and western outings/);
    assert.match(decode(html), /Copy ride plan/);
    assert.match(decode(html), /Reset this house/);
  }
  assert.match(ui, /export function UtahTrailRidesGuide\(\{ house = 'together', month \}: UtahTrailRidesGuideProps\)/);
  assert.match(ui, /data-bot="utah-trail-rides-guide"/);
  assert.match(ui, /export type UtahTrailRidesGuideProps = \{ house\?: RideHouseScope; month\?: number \}/);
});
