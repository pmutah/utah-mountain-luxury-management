import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahBloomsFallsGuide } from '../components/UtahBloomsFallsGuide.tsx';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  SPECTACLE_DEFAULT_HIKERS,
  SPECTACLE_EFFORTS,
  SPECTACLE_HIKERS_PER_CAR,
  SPECTACLE_HOUSE_LABEL,
  SPECTACLE_HOUSES,
  SPECTACLE_LAUNCH,
  SPECTACLE_LNT_NOTICE,
  SPECTACLE_NOTE_LIMIT,
  SPECTACLE_PHASE_FALLBACK,
  SPECTACLE_PHASES,
  SPECTACLE_STORAGE_LIMIT,
  SPECTACLE_STORAGE_PREFIX,
  UTAH_SPECTACLE_SPOTS,
  buildSpectaclePackPlan,
  clampSpectacleHikers,
  createSpectacleDraft,
  formatSpectacleSheet,
  loadSpectacleDraft,
  monthToSpectaclePhase,
  resetSpectacleDraft,
  saveSpectacleDraft,
  scrubSpectacleNote,
  spectacleCatalogText,
  spectacleSleepCap,
  spectacleStorageKey,
  spotsForEffort,
  toggleSpectacleSpot,
  type SpectacleDraft,
  type SpectacleHouseScope,
  type SpectaclePhase,
  type SpectacleStorage,
} from './utah-blooms-falls.ts';

const lib = readFileSync(new URL('./utah-blooms-falls.ts', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../components/UtahBloomsFallsGuide.tsx', import.meta.url), 'utf8');

const PHONE = /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}/;
const CLOCK = /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
const EXACT_DATE =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
const RATING = /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
const BOOKING = /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we['’]ll\s+charge)\b/i;
const WEEKDAY = /\b(?:monday|tuesday|wednesday|thursday|friday|saturday)\b/i;
const STREET = /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,3}\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|blvd|boulevard|way|court|ct)\b/i;
const DOLLAR = String.fromCharCode(36);

const LAUNCH_FORBIDDEN: Record<SpectacleHouseScope, RegExp> = {
  river: /fenced yard|pool table|arcade|casita|pergola|covered porch|stone fireplace|game room|septic|riverfront|\bEV\b|barbecue|lindon house|utah mountain ranch/i,
  ranch: /\bsauna\b|septic|riverfront|heated game garage|\bgame garage\b|covered porch|stone fireplace|\bEV\b|barbecue|lindon house|river house/i,
  lindon: /hot tub|\bsauna\b|septic|\bEV\b|game room|pool table|arcade|casita|pergola|game garage|barbecue|riverfront|river house|utah mountain ranch/i,
  together: /covered porch|stone fireplace|barbecue|septic|riverfront|\bEV\b/i,
};

function memory() {
  const data: Record<string, string> = {};
  const store: SpectacleStorage & { data: Record<string, string> } = {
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

function render(house?: SpectacleHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahBloomsFallsGuide, { house, month }));
}

function launchText(house: SpectacleHouseScope): string {
  const block = SPECTACLE_LAUNCH[house];
  return [block.title, block.intro, ...block.cues].join('\n');
}

test('monthToSpectaclePhase maps all four phases and falls back', () => {
  for (const month of [4, 5, 6]) assert.equal(monthToSpectaclePhase(month), 'waterfalls_spring', String(month));
  for (const month of [7, 8]) assert.equal(monthToSpectaclePhase(month), 'wildflowers_summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToSpectaclePhase(month), 'foliage_autumn', String(month));
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToSpectaclePhase(month), 'icefalls_winter', String(month));

  assert.equal(monthToSpectaclePhase(undefined), monthToSpectaclePhase(new Date().getMonth() + 1));
  assert.equal(monthToSpectaclePhase(0), SPECTACLE_PHASE_FALLBACK);
  assert.equal(monthToSpectaclePhase(13), SPECTACLE_PHASE_FALLBACK);
  assert.equal(monthToSpectaclePhase(6.5), SPECTACLE_PHASE_FALLBACK);
  assert.equal(monthToSpectaclePhase(Number.NaN), SPECTACLE_PHASE_FALLBACK);
  assert.equal(SPECTACLE_PHASE_FALLBACK, 'waterfalls_spring');

  assert.equal(createSpectacleDraft({ month: 5 }).phase, 'waterfalls_spring');
  assert.equal(createSpectacleDraft({ month: 8 }).phase, 'wildflowers_summer');
  assert.equal(createSpectacleDraft({ month: 10 }).phase, 'foliage_autumn');
  assert.equal(createSpectacleDraft({ month: 1 }).phase, 'icefalls_winter');
  assert.equal(createSpectacleDraft({ month: 12 }).phase, 'icefalls_winter');
  assert.equal(createSpectacleDraft({ month: 1, phase: 'foliage_autumn' }).phase, 'foliage_autumn');
  assert.equal(createSpectacleDraft({ phase: 'monsoon', month: 10 }).phase, 'foliage_autumn');
  assert.equal(createSpectacleDraft({ phase: 'monsoon', month: 0 }).phase, SPECTACLE_PHASE_FALLBACK);
  assert.equal(createSpectacleDraft({ house: 'nope' }).house, 'together');
  assert.equal(buildSpectaclePackPlan('river', 2, 'nope').phase, SPECTACLE_PHASE_FALLBACK);

  assert.match(render('river', 5), /data-phase="waterfalls_spring"/);
  assert.match(render('ranch', 8), /data-phase="wildflowers_summer"/);
  assert.match(render('lindon', 10), /data-phase="foliage_autumn"/);
  assert.match(render('together', 1), /data-phase="icefalls_winter"/);
  assert.match(render('together', 11), /data-phase="icefalls_winter"/);
  assert.match(render('river', 0), /data-phase="waterfalls_spring"/);
  assert.match(render('together'), new RegExp(`data-phase="${monthToSpectaclePhase()}"`));

  const july = decode(render('river', 7));
  const january = decode(render('river', 1));
  assert.match(july, /Ride the boardwalk at Cascade Springs/);
  assert.doesNotMatch(july, /sit behind winter snow gates/);
  assert.match(january, /sit behind winter snow gates/);
  assert.match(render('river', 10), /data-bot="spectacle-spot-hobble-creek" data-peak="true"/);
  assert.match(render('river', 10), /data-bot="spectacle-spot-bridal-veil-falls" data-peak="false"/);
  assert.match(render('river', 4), /data-bot="spectacle-spot-bridal-veil-falls" data-peak="true"/);
  assert.match(render('river', 4), /data-bot="spectacle-spot-hobble-creek" data-peak="false"/);
});

test('pack plan clamps hikers to published SLEEPS and adapts traction and layers', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(spectacleSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(spectacleSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(spectacleSleepCap('river'), SLEEPS.river);
  assert.equal(spectacleSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(spectacleSleepCap('lindon'), SLEEPS.lindon);
  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /\bSLEEPS\b/);
  assert.doesNotMatch(lib, /\bsleeps\s+\d+/i);
  assert.doesNotMatch(ui, /\bsleeps\s+\d+/i);

  const capped = buildSpectaclePackPlan('together', 999, 'wildflowers_summer');
  assert.equal(capped.hikers, SLEEPS_TOGETHER);
  assert.equal(capped.sleepCap, SLEEPS_TOGETHER);
  assert.equal(capped.waterBottles, SLEEPS_TOGETHER * 2);
  assert.equal(capped.cars, Math.ceil(SLEEPS_TOGETHER / SPECTACLE_HIKERS_PER_CAR));
  assert.equal(buildSpectaclePackPlan('river', 80, 'waterfalls_spring').hikers, SLEEPS.river);
  assert.equal(buildSpectaclePackPlan('ranch', SLEEPS.ranch + SLEEPS.lindon, 'foliage_autumn').hikers, SLEEPS.ranch);
  assert.equal(buildSpectaclePackPlan('lindon', 500, 'icefalls_winter').hikers, SLEEPS.lindon);
  assert.equal(clampSpectacleHikers('lindon', 0), 1);
  assert.equal(clampSpectacleHikers('river', -3), 1);
  assert.equal(clampSpectacleHikers('ranch', 'nope'), Math.min(SPECTACLE_DEFAULT_HIKERS, SLEEPS.ranch));
  assert.equal(buildSpectaclePackPlan('ranch', '3', 'waterfalls_spring').hikers, 3);
  assert.equal(buildSpectaclePackPlan('river', 1, 'icefalls_winter').cars, 1);

  const spring = buildSpectaclePackPlan('river', 5, 'waterfalls_spring');
  const summer = buildSpectaclePackPlan('ranch', 5, 'wildflowers_summer');
  const autumn = buildSpectaclePackPlan('lindon', 5, 'foliage_autumn');
  const winter = buildSpectaclePackPlan('together', 5, 'icefalls_winter');
  assert.match(spring.traction, /waterproof grippy shoes/i);
  assert.match(spring.traction, /spray/);
  assert.match(spring.traction, /mud/);
  assert.match(spring.layers, /rain shell/i);
  assert.equal(spring.waterBottles, 10);
  assert.equal(spring.cars, 2);
  assert.match(summer.layers, /thunderstorm/i);
  assert.match(summer.lightWindow, /morning light/i);
  assert.equal(summer.waterBottles, 10);
  assert.match(autumn.lightWindow, /golden-hour/i);
  assert.match(autumn.caution, /parking fills fast/i);
  assert.equal(autumn.waterBottles, 5);
  assert.match(winter.traction, /microspikes/i);
  assert.match(winter.layers, /insulated layer/i);
  assert.equal(winter.waterBottles, 5);
  assert.doesNotMatch(winter.traction, /waterproof grippy shoes for spring spray/i);
  assert.doesNotMatch(spring.traction, /microspikes/i);

  assert.match(render('together', 8), new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.match(render('river', 8), new RegExp(`data-sleep-cap="${SLEEPS.river}"`));
  assert.match(render('ranch', 8), new RegExp(`data-sleep-cap="${SLEEPS.ranch}"`));
  assert.match(render('lindon', 8), new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
  assert.doesNotMatch(render('together', 8), new RegExp(`data-sleep-cap="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
});

test('house launch and boot-dry copy stays on the right amenities', () => {
  const riverLaunch = launchText('river');
  assert.match(riverLaunch, /Provo Canyon River House/);
  assert.match(riverLaunch, /Bridal Veil Falls/);
  assert.match(riverLaunch, /North Fork/);
  assert.match(riverLaunch, /Stewart Falls/);
  assert.match(riverLaunch, /heated game garage/);
  assert.match(riverLaunch, /muddy trail boots/);
  assert.match(riverLaunch, /rain shells/);
  assert.match(riverLaunch, /hot tub/);
  assert.match(riverLaunch, /barrel sauna/);
  assert.doesNotMatch(riverLaunch, LAUNCH_FORBIDDEN.river);

  const ranchLaunch = launchText('ranch');
  assert.match(ranchLaunch, /Utah Mountain Ranch/);
  assert.match(ranchLaunch, /Lindon foothills/);
  assert.match(ranchLaunch, /Battle Creek Falls/);
  assert.match(ranchLaunch, /Timpooneke/);
  assert.match(ranchLaunch, /fenced yard/);
  assert.match(ranchLaunch, /casita/);
  assert.match(ranchLaunch, /pergola hot tub/);
  assert.match(ranchLaunch, /game room/);
  assert.match(ranchLaunch, /pool table/);
  assert.match(ranchLaunch, /arcade/);
  assert.match(ranchLaunch, /dusty trail boots/);
  assert.doesNotMatch(ranchLaunch, LAUNCH_FORBIDDEN.ranch);

  const lindonLaunch = launchText('lindon');
  assert.match(lindonLaunch, /Lindon House/);
  assert.match(lindonLaunch, /Battle Creek Falls/);
  assert.match(lindonLaunch, /Hobble Creek/);
  assert.match(lindonLaunch, /mouth of Provo Canyon/);
  assert.match(lindonLaunch, /covered porch/);
  assert.match(lindonLaunch, /fenced yard/);
  assert.match(lindonLaunch, /stone fireplace/);
  assert.match(lindonLaunch, /misty jackets/);
  assert.doesNotMatch(lindonLaunch, LAUNCH_FORBIDDEN.lindon);

  const togetherLaunch = launchText('together');
  assert.match(togetherLaunch, /Provo Canyon River House/);
  assert.match(togetherLaunch, /Utah Mountain Ranch/);
  assert.match(togetherLaunch, /The Lindon House is not part of this stay/);
  assert.match(togetherLaunch, /North Fork and Stewart Falls from the River House/);
  assert.match(togetherLaunch, /Battle Creek and American Fork Canyon spots from the Ranch/);
  assert.match(togetherLaunch, /heated game garage/);
  assert.match(togetherLaunch, /barrel sauna/);
  assert.match(togetherLaunch, /fenced yard/);
  assert.match(togetherLaunch, /pool table/);
  assert.doesNotMatch(togetherLaunch, LAUNCH_FORBIDDEN.together);

  const river = decode(render('river', 5));
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|covered porch|stone fireplace|game room|septic|riverfront|barbecue/i);
  assert.match(river, /minutes from Utah Mountain Ranch and the Lindon House/);

  const ranch = decode(render('ranch', 5));
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /Lindon foothills/);
  assert.doesNotMatch(ranch, /\bsauna\b|septic|riverfront|heated game garage|covered porch|stone fireplace|barbecue/i);

  const lindon = decode(render('lindon', 10));
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /fenced yard/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|septic|game room|pool table|arcade|casita|pergola|game garage|barbecue|riverfront/i);

  const together = decode(render('together', 10));
  assert.match(together, /The Lindon House is not part of this stay/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /pool table/);
  assert.match(together, /heated game garage/);
  assert.doesNotMatch(together, /covered porch|stone fireplace|barbecue|septic|riverfront/i);
});

test('catalog and rendered markup stay free of phones, prices, dates, hours, ratings, and booking words', () => {
  const catalog = spectacleCatalogText();
  const months = [1, 5, 8, 10];
  const markup = SPECTACLE_HOUSES.flatMap((house) => months.map((month) => decode(render(house, month)))).join('\n');
  const spoken = `${catalog}\n${markup}`;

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

  for (const house of SPECTACLE_HOUSES) {
    for (const phase of SPECTACLE_PHASES) {
      const sheet = formatSpectacleSheet({ house, phase, hikers: 4 });
      assert.equal(sheet.includes(DOLLAR), false, `${house} ${phase}`);
      assert.doesNotMatch(sheet, PHONE);
      assert.doesNotMatch(sheet, BOOKING);
      assert.doesNotMatch(sheet, CLOCK);
      assert.doesNotMatch(sheet, EXACT_DATE);
      assert.doesNotMatch(sheet, RATING);
      assert.doesNotMatch(sheet, STREET);
    }
  }
});

test('leave no trace, snowmelt, and seasonal gate notice is on every render and every sheet', () => {
  assert.match(SPECTACLE_LNT_NOTICE, /Leave No Trace, Runoff & Seasonal Gate Notice/);
  assert.match(SPECTACLE_LNT_NOTICE, /never trample alpine wildflowers/);
  assert.match(SPECTACLE_LNT_NOTICE, /slick waterfall rocks/);
  assert.match(SPECTACLE_LNT_NOTICE, /cold fast snowmelt/);
  assert.match(SPECTACLE_LNT_NOTICE, /every year/);
  assert.match(SPECTACLE_LNT_NOTICE, /UDOT/);
  assert.match(SPECTACLE_LNT_NOTICE, /USFS/);
  assert.match(SPECTACLE_LNT_NOTICE, /map link before driving/);
  assert.doesNotMatch(SPECTACLE_LNT_NOTICE, CLOCK);
  assert.doesNotMatch(SPECTACLE_LNT_NOTICE, EXACT_DATE);
  assert.equal(SPECTACLE_LNT_NOTICE.includes(DOLLAR), false);

  for (const house of SPECTACLE_HOUSES) {
    const html = decode(render(house, house === 'lindon' ? 1 : 8));
    assert.equal(html.includes(SPECTACLE_LNT_NOTICE), true, house);
    assert.match(html, /data-bot="spectacle-lnt-notice"/);
    for (const phase of SPECTACLE_PHASES) {
      const sheet = formatSpectacleSheet({ house, phase, hikers: 3 });
      assert.equal(sheet.includes(SPECTACLE_LNT_NOTICE), true, `${house} ${phase}`);
      assert.notEqual(sheet.indexOf(SPECTACLE_LNT_NOTICE), sheet.lastIndexOf(SPECTACLE_LNT_NOTICE));
      assert.ok(sheet.indexOf(SPECTACLE_LNT_NOTICE) < 80);
    }
  }
});

test('map links are Google Maps searches without phones, prices, or street addresses', () => {
  assert.equal(UTAH_SPECTACLE_SPOTS.length, 8);
  const names = UTAH_SPECTACLE_SPOTS.map((spot) => `${spot.name} ${spot.corridor}`).join('\n');
  assert.match(names, /Bridal Veil Falls/);
  assert.match(names, /Stewart Falls/);
  assert.match(names, /Battle Creek Falls/);
  assert.match(names, /Cascade Springs and Alpine Loop/);
  assert.match(names, /Timpooneke Basin and Scout Falls Corridor/);
  assert.match(names, /Hobble Creek Canyon and Right Fork/);
  assert.match(names, /Provo Canyon North Fork and Sundance Aspen Corridor/);
  assert.match(names, /Squaw Peak \/ Kyhv Peak Overlook/);

  for (const spot of UTAH_SPECTACLE_SPOTS) {
    const url = new URL(spot.mapUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), spot.query);
    assert.equal(spot.mapUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.query)}`);
    assert.doesNotMatch(spot.mapUrl, /@|\/place\/|\/dir\/|tel:/);
    assert.equal(spot.query.includes(DOLLAR), false);
    assert.doesNotMatch(spot.query, PHONE);
    assert.doesNotMatch(spot.query, /\d/);
    assert.doesNotMatch(spot.query, STREET);
    assert.equal(spot.summary.includes(DOLLAR), false);
    assert.doesNotMatch(spot.warmAccess, PHONE);
    assert.doesNotMatch(spot.winterAccess, CLOCK);
  }

  const html = render('together', 9);
  for (const spot of UTAH_SPECTACLE_SPOTS) {
    assert.ok(html.includes(spot.mapUrl.replaceAll('&', '&amp;')), spot.id);
    assert.match(html, new RegExp(`data-bot="spectacle-map-${spot.id}"`));
    assert.match(html, new RegExp(`data-bot="spectacle-save-${spot.id}"`));
  }
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.equal(html.match(/target="_blank"/g)?.length, UTAH_SPECTACLE_SPOTS.length);
});

test('scrubSpectacleNote strips phones, prices, codes, booking words, and wrong-house amenities', () => {
  assert.equal(
    scrubSpectacleNote(
      'Set the boots in the heated game garage. Call 801-555-0199. The flat was $18. Book now. Door code 4412. The pool table is at the other house.',
      'river',
    ),
    'Set the boots in the heated game garage.',
  );
  assert.equal(
    scrubSpectacleNote('Stage the shells. Wi-Fi password is canyon-guest. We will charge the group. Instantly book a table.', 'river'),
    'Stage the shells.',
  );
  assert.equal(
    scrubSpectacleNote(
      'Warm up in the barrel sauna. The casita and the fenced yard and the arcade are elsewhere. Utah Mountain Ranch is a different stay.',
      'river',
    ),
    'Warm up in the barrel sauna.',
  );
  assert.equal(
    scrubSpectacleNote(
      'Rinse boots by the fenced yard. Use the barrel sauna. The EV charger is by the riverfront. Septic talk stays off the sheet. Pay now.',
      'ranch',
    ),
    'Rinse boots by the fenced yard.',
  );
  assert.equal(
    scrubSpectacleNote('Relax in the pergola hot tub. The heated game garage is the other house.', 'ranch'),
    'Relax in the pergola hot tub.',
  );
  assert.equal(
    scrubSpectacleNote(
      'Dry jackets on the covered porch. The hot tub is not here. Skip the sauna and the game room. A jar was 12 dollars.',
      'lindon',
    ),
    'Dry jackets on the covered porch.',
  );
  assert.equal(
    scrubSpectacleNote('Warm up by the stone fireplace. The casita is a different house.', 'lindon'),
    'Warm up by the stone fireplace.',
  );
  assert.equal(
    scrubSpectacleNote(
      'Use the barbecue grill on the covered porch. The kitchenette is a different house.',
      'lindon',
    ),
    'Use the barbecue grill on the covered porch.',
  );
  assert.equal(
    scrubSpectacleNote(
      'Warm the barrel sauna at the River House. The Lindon House porch is a different stay. Meet at 9:00 am. June 14 was only a guess.',
      'together',
    ),
    'Warm the barrel sauna at the River House.',
  );
  assert.equal(
    scrubSpectacleNote('Use the heated game garage and the fenced yard.', 'together'),
    'Use the heated game garage and the fenced yard.',
  );
  assert.equal(scrubSpectacleNote('Call (385) 555-0199 or 435.555.0100.', 'lindon'), '');
  assert.equal(scrubSpectacleNote(801, 'river'), '');
  assert.equal(scrubSpectacleNote('   Canyon day   ', 'ranch'), 'Canyon day');
  const dirty = 'Bring layers. Call 801-555-0100. Book now.';
  const clean = scrubSpectacleNote(dirty, 'river');
  assert.equal(scrubSpectacleNote(clean, 'river'), clean);
  assert.equal(clean, 'Bring layers.');
  const long = scrubSpectacleNote(`${'Aspens '.repeat(400)}`, 'lindon');
  assert.ok(long.length <= SPECTACLE_NOTE_LIMIT);
  assert.match(long, /^Aspens/);

  const poisoned = formatSpectacleSheet({
    house: 'river',
    month: 5,
    hikers: 3,
    note: 'Bring the shell. Call 801-555-0199. Book now.',
    spotIds: ['bridal-veil-falls'],
  });
  assert.match(poisoned, /Bring the shell/);
  assert.doesNotMatch(poisoned, /801-555-0199|Book now/);
});

test('localStorage keys stay per house, corrupt JSON falls back, and reset touches one house', () => {
  const store = memory();
  const river = createSpectacleDraft({
    house: 'river',
    month: 6,
    hikers: 6,
    effort: 'short_hike',
    spotIds: ['bridal-veil-falls', 'nope', 'bridal-veil-falls'],
    note: 'Boots in the garage. Book now.',
  });
  saveSpectacleDraft(store, river);
  assert.equal(spectacleStorageKey('river'), `${SPECTACLE_STORAGE_PREFIX}:river`);
  assert.equal(Object.keys(store.data).join(','), spectacleStorageKey('river'));

  const loadedRiver = loadSpectacleDraft(store, 'river', 1);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.draft.phase, 'waterfalls_spring');
  assert.equal(loadedRiver.draft.hikers, 6);
  assert.equal(loadedRiver.draft.effort, 'short_hike');
  assert.deepEqual(loadedRiver.draft.spotIds, ['bridal-veil-falls']);
  assert.equal(loadedRiver.draft.note, 'Boots in the garage.');
  assert.equal(loadSpectacleDraft(store, 'ranch', 10).saved, false);
  assert.equal(loadSpectacleDraft(store, 'ranch', 10).draft.phase, 'foliage_autumn');

  const ranch = createSpectacleDraft({
    house: 'ranch',
    phase: 'foliage_autumn',
    hikers: 4,
    spotIds: ['battle-creek-falls'],
    note: 'Rinse by the yard.',
  });
  saveSpectacleDraft(store, ranch);
  assert.equal(loadSpectacleDraft(store, 'ranch').draft.note, 'Rinse by the yard.');

  store.setItem(spectacleStorageKey('lindon'), '{not json');
  const corrupt = loadSpectacleDraft(store, 'lindon', 8);
  assert.equal(corrupt.saved, false);
  assert.equal(corrupt.draft.phase, 'wildflowers_summer');
  assert.equal(corrupt.draft.hikers, SPECTACLE_DEFAULT_HIKERS);

  store.setItem(spectacleStorageKey('lindon'), 'null');
  assert.equal(loadSpectacleDraft(store, 'lindon', 8).saved, false);
  store.setItem(spectacleStorageKey('lindon'), '[]');
  assert.equal(loadSpectacleDraft(store, 'lindon', 8).saved, false);
  store.setItem(
    spectacleStorageKey('lindon'),
    JSON.stringify({ v: 1, house: 'river', phase: 'foliage_autumn', hikers: 2, effort: 'all', spotIds: [], note: '' }),
  );
  assert.equal(loadSpectacleDraft(store, 'lindon', 8).saved, false);
  store.setItem(
    spectacleStorageKey('lindon'),
    JSON.stringify({ v: 2, house: 'lindon', phase: 'foliage_autumn', hikers: 2, effort: 'all', spotIds: [], note: '' }),
  );
  assert.equal(loadSpectacleDraft(store, 'lindon', 8).saved, false);
  store.setItem(spectacleStorageKey('lindon'), 'x'.repeat(SPECTACLE_STORAGE_LIMIT + 1));
  assert.equal(loadSpectacleDraft(store, 'lindon', 4).saved, false);
  assert.equal(loadSpectacleDraft(store, 'lindon', 4).draft.phase, 'waterfalls_spring');

  const thrown: SpectacleStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('nope');
    },
  };
  assert.equal(loadSpectacleDraft(thrown, 'river', 5).saved, false);
  assert.equal(loadSpectacleDraft(thrown, 'river', 5).draft.phase, 'waterfalls_spring');
  assert.doesNotThrow(() => saveSpectacleDraft(thrown, river));
  assert.equal(resetSpectacleDraft(thrown, 'river', 9).phase, 'foliage_autumn');

  const reset = resetSpectacleDraft(store, 'river', 2);
  assert.equal(reset.house, 'river');
  assert.equal(reset.phase, 'icefalls_winter');
  assert.equal(reset.hikers, SPECTACLE_DEFAULT_HIKERS);
  assert.deepEqual(reset.spotIds, []);
  assert.equal(store.data[spectacleStorageKey('river')], undefined);
  assert.equal(loadSpectacleDraft(store, 'ranch').saved, true);
  assert.equal(loadSpectacleDraft(store, 'ranch').draft.phase, 'foliage_autumn');
  assert.equal(loadSpectacleDraft(null, 'together', 7).saved, false);

  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\s*\.\s*\w|\bdocument\s*\.\s*\w/);
  assert.match(ui, /window\.localStorage/);
});

test('scenic sheet lists saved spots, hikers, phase, and pack notes', () => {
  const sheet = formatSpectacleSheet({
    house: 'ranch',
    phase: 'waterfalls_spring',
    hikers: 7,
    effort: 'short_hike',
    spotIds: ['battle-creek-falls', 'not-real'],
    note: 'Wide angle for the falls.',
  });
  assert.match(sheet, /Utah Mountain Ranch/);
  assert.match(sheet, /Spring waterfalls/);
  assert.match(sheet, /April through June/);
  assert.match(sheet, /Hikers: 7/);
  assert.match(sheet, /Water bottles: 14/);
  assert.match(sheet, /Carpool cars: 2/);
  assert.match(sheet, /Waterproof grippy shoes for spring spray and mud/);
  assert.match(sheet, /Battle Creek Falls/);
  assert.match(sheet, /Pleasant Grove foothills/);
  assert.match(sheet, /Wide angle for the falls/);
  assert.match(sheet, /Effort filter: Short hike/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.doesNotMatch(sheet, /not-real/);
  assert.doesNotMatch(sheet, /Hobble Creek/);
  assert.equal(sheet.includes(SPECTACLE_LNT_NOTICE), true);

  const together = formatSpectacleSheet({
    house: 'together',
    phase: 'foliage_autumn',
    hikers: 999,
    spotIds: ['north-fork-aspens', 'battle-creek-falls'],
    note: 'Golden aspens above the canyon.',
  });
  assert.match(together, new RegExp(`Hikers: ${SLEEPS_TOGETHER}`));
  assert.match(together, /Autumn foliage/);
  assert.match(together, /September through October/);
  assert.match(together, /Golden-hour light/);
  assert.match(together, /North Fork/);
  assert.match(together, /Battle Creek Falls/);
  assert.match(together, /Golden aspens above the canyon/);
  assert.match(together, /The Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /fenced yard/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/);

  const empty = formatSpectacleSheet({ house: 'lindon', month: 1, hikers: 2 });
  assert.match(empty, /Lindon House/);
  assert.match(empty, /Winter icefalls/);
  assert.match(empty, /Hikers: 2/);
  assert.match(empty, /Microspikes for winter ice/);
  assert.match(empty, /No spectacle spots saved yet/);
  assert.match(empty, /None yet/);
  assert.match(empty, /covered porch/);
  assert.match(empty, /stone fireplace/);
  assert.doesNotMatch(empty, /hot tub|\bsauna\b|pool table/);
});

test('SSR smoke render exposes the guide root for every house', () => {
  for (const house of SPECTACLE_HOUSES) {
    const html = render(house, 7);
    assert.match(html, /data-bot="utah-blooms-falls-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-phase="wildflowers_summer"/);
    assert.match(html, new RegExp(`data-sleep-cap="${spectacleSleepCap(house)}"`));
    assert.match(html, /data-hikers="4"/);
    assert.match(html, /data-effort="all"/);
    assert.match(html, /data-bot="spectacle-copy"/);
    assert.match(html, /Copy Scenic Sheet/);
    assert.match(html, /data-bot="spectacle-reset"/);
    assert.match(html, />Reset</);
    assert.match(html, /data-bot="spectacle-lnt-notice"/);
    assert.match(html, /data-bot="spectacle-launch"/);
    assert.match(html, /data-bot="spectacle-pack"/);
    assert.equal(html.includes(SPECTACLE_HOUSE_LABEL[house]), true, house);
  }

  const omitted = renderToStaticMarkup(createElement(UtahBloomsFallsGuide, { month: 6 }));
  assert.match(omitted, /data-house="together"/);
  assert.match(omitted, /data-phase="waterfalls_spring"/);
  assert.match(omitted, /data-bot="utah-blooms-falls-guide"/);

  const river = render('river', 10);
  assert.match(river, /data-bot="spectacle-near-bridal-veil-falls"/);
  assert.doesNotMatch(river, /data-bot="spectacle-near-hobble-creek"/);
  const lindon = render('lindon', 10);
  assert.match(lindon, /data-bot="spectacle-near-hobble-creek"/);
  assert.match(lindon, /data-bot="spectacle-near-battle-creek-falls"/);
});

test('effort filter narrows spots and persists on the draft', () => {
  assert.equal(spotsForEffort('all').length, UTAH_SPECTACLE_SPOTS.length);
  assert.equal(spotsForEffort('easy_viewpoint').length, 1);
  assert.equal(spotsForEffort('easy_viewpoint')[0]?.id, 'bridal-veil-falls');
  assert.ok(spotsForEffort('short_hike').length >= 2);
  assert.ok(spotsForEffort('short_hike').every((spot) => spot.effort === 'short_hike'));
  assert.ok(spotsForEffort('scenic_drive').length >= 3);
  assert.ok(spotsForEffort('scenic_drive').every((spot) => spot.effort === 'scenic_drive'));
  assert.equal(spotsForEffort('hard').length, UTAH_SPECTACLE_SPOTS.length);

  const draft = createSpectacleDraft({
    house: 'river',
    month: 10,
    effort: 'scenic_drive',
    spotIds: ['hobble-creek', 'bridal-veil-falls'],
  });
  assert.equal(draft.effort, 'scenic_drive');
  assert.deepEqual(draft.spotIds, ['bridal-veil-falls', 'hobble-creek']);
  const hidden = toggleSpectacleSpot(draft, 'stewart-falls');
  assert.ok(hidden.spotIds.includes('stewart-falls'));
  const cleared = toggleSpectacleSpot(hidden, 'stewart-falls');
  assert.equal(cleared.spotIds.includes('stewart-falls'), false);
  assert.equal(toggleSpectacleSpot(draft, 'not-a-spot'), draft);

  const html = render('ranch', 9);
  for (const effort of SPECTACLE_EFFORTS) {
    assert.match(html, new RegExp(`data-bot="spectacle-effort-${effort}"`));
  }
  for (const phase of SPECTACLE_PHASES) {
    assert.match(html, new RegExp(`data-bot="spectacle-phase-${phase}"`));
  }
  assert.equal(html.match(/target="_blank"/g)?.length, UTAH_SPECTACLE_SPOTS.length);
});

test('saved draft round-trip keeps one house isolated from another', () => {
  const store = memory();
  const first: SpectacleDraft = createSpectacleDraft({
    house: 'together',
    phase: 'icefalls_winter',
    hikers: SLEEPS_TOGETHER,
    effort: 'easy_viewpoint',
    spotIds: ['bridal-veil-falls'],
    note: 'Ice curtains only. Skip the covered porch.',
  });
  assert.equal(first.hikers, SLEEPS_TOGETHER);
  assert.equal(first.note, 'Ice curtains only.');
  saveSpectacleDraft(store, first);
  saveSpectacleDraft(
    store,
    createSpectacleDraft({ house: 'lindon', month: 9, hikers: 2, spotIds: ['hobble-creek'], note: 'Maple drive.' }),
  );
  const again = loadSpectacleDraft(store, 'together', 7);
  assert.equal(again.saved, true);
  assert.equal(again.draft.phase, 'icefalls_winter');
  assert.equal(again.draft.hikers, SLEEPS_TOGETHER);
  assert.equal(again.draft.effort, 'easy_viewpoint');
  assert.deepEqual(again.draft.spotIds, ['bridal-veil-falls']);
  assert.equal(again.draft.note, 'Ice curtains only.');
  assert.equal(loadSpectacleDraft(store, 'lindon', 1).draft.phase, 'foliage_autumn');
  assert.deepEqual(loadSpectacleDraft(store, 'lindon', 1).draft.spotIds, ['hobble-creek']);
  resetSpectacleDraft(store, 'lindon', 3);
  assert.equal(loadSpectacleDraft(store, 'lindon', 3).saved, false);
  assert.equal(loadSpectacleDraft(store, 'together', 3).saved, true);
});
