import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahRunningFitnessGuide } from '../components/UtahRunningFitnessGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  RUNNING_ELEVATION_NOTICE,
  RUNNING_HOUSES,
  RUNNING_NOTE_LIMIT,
  RUNNING_ROUTES,
  RUNNING_SAFETY_NOTICE,
  RUNNING_SEASON_GUIDE,
  RUNNING_STORAGE_LIMIT,
  RUNNING_STORAGE_PREFIX,
  RUNNING_SURFACE_NOTICE,
  buildRunnerKit,
  clampRunners,
  createRunningDraft,
  formatMorningRunSheet,
  loadRunningPlan,
  monthToRunningSeason,
  resetRunningPlan,
  routeSeasonNote,
  routesForSurface,
  runningAmenityLeaks,
  runningCopyIssues,
  runningLaunchText,
  runningMapSearchUrl,
  runningPublishedText,
  runningSleepCap,
  runningStayLine,
  runningStorageKey,
  saveRunningPlan,
  scrubRunNote,
  toggleRunningRoute,
  type FitnessHouseScope,
  type RunningStorage,
} from './utah-running-fitness.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const uiSource = readFileSync(join(dir, '../components/UtahRunningFitnessGuide.tsx'), 'utf8');

function memoryStorage(): RunningStorage & { dump(): Map<string, string> } {
  const bag = new Map<string, string>();
  return {
    dump() {
      return bag;
    },
    getItem(key) {
      return bag.has(key) ? (bag.get(key) ?? null) : null;
    },
    setItem(key, value) {
      bag.set(key, value);
    },
    removeItem(key) {
      bag.delete(key);
    },
  };
}

function render(house?: FitnessHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahRunningFitnessGuide, { house, month }));
}

function routeById(id: string) {
  const found = RUNNING_ROUTES.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

test('monthToRunningSeason maps winter, spring, summer, autumn, and falls back', () => {
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToRunningSeason(month), 'winter', String(month));
  for (const month of [4, 5]) assert.equal(monthToRunningSeason(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToRunningSeason(month), 'summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToRunningSeason(month), 'autumn', String(month));
  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToRunningSeason(month), 'summer', String(month));
  }
  assert.equal(createRunningDraft({ month: 1 }).season, 'winter');
  assert.equal(createRunningDraft({ month: 4 }).season, 'spring');
  assert.equal(createRunningDraft({ month: 8 }).season, 'summer');
  assert.equal(createRunningDraft({ month: 10 }).season, 'autumn');
  assert.equal(createRunningDraft({ month: 7, season: 'winter' }).season, 'winter');
  assert.equal(createRunningDraft({}).season, 'summer');
  assert.match(RUNNING_SEASON_GUIDE.winter.summary, /black ice/i);
  assert.match(RUNNING_SEASON_GUIDE.winter.summary, /footprints/i);
  assert.match(RUNNING_SEASON_GUIDE.spring.summary, /black ice/i);
  assert.match(RUNNING_SEASON_GUIDE.spring.summary, /muddy/i);
  assert.match(RUNNING_SEASON_GUIDE.summer.summary, /electrolytes/i);
  assert.match(RUNNING_SEASON_GUIDE.autumn.summary, /headlamp/i);
  assert.match(routeSeasonNote(routeById('provo-river-parkway-canyon'), 'winter'), /black ice/i);
  assert.match(routeSeasonNote(routeById('bonneville-shoreline-lindon'), 'spring'), /footprints/i);
  assert.match(routeSeasonNote(routeById('provo-recreation-center'), 'winter'), /Sunday hours/i);
  assert.match(routeSeasonNote(routeById('soldier-hollow-midway'), 'winter'), /snow/i);
});

test('runner counts clamp to SLEEPS and SLEEPS_TOGETHER, and together leaves Lindon out', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(runningSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(runningSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(runningSleepCap('river'), SLEEPS.river);
  assert.equal(runningSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(runningSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(runningSleepCap('nope'), SLEEPS_TOGETHER);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const cap = SLEEPS[house];
    const kit = buildRunnerKit(house, cap + 9, 'easy_shakeout');
    assert.equal(kit.runners, cap, house);
    assert.equal(kit.sleepCap, cap, house);
    assert.match(kit.items.join('\n'), new RegExp(`${cap} headlamps`), house);
    assert.match(kit.items.join('\n'), new RegExp(`${cap} reflective layers`), house);
  }

  const together = buildRunnerKit('together', SLEEPS_TOGETHER + SLEEPS.lindon, 'steady_miles');
  assert.equal(together.runners, SLEEPS_TOGETHER);
  assert.equal(together.sleepCap, SLEEPS_TOGETHER);
  assert.match(together.items.join('\n'), new RegExp(`${SLEEPS_TOGETHER} headlamps`));

  assert.equal(clampRunners('ranch', 0), 1);
  assert.equal(clampRunners('river', -8), 1);
  assert.equal(clampRunners('lindon', Number.NaN), 1);
  assert.equal(clampRunners('river', 1.9), 1);
  assert.equal(clampRunners('river', 22.9), SLEEPS.river);
  assert.equal(buildRunnerKit('lindon', 99, 'easy_shakeout').runners, SLEEPS.lindon);
  assert.equal(buildRunnerKit('lindon', Number.NaN, 'easy_shakeout').runners, 1);
  assert.equal(createRunningDraft({ house: 'together' }).runners, 2);
  assert.equal(buildRunnerKit('ranch', null, 'easy_shakeout').runners, 2);
});

test('launch and recovery stay on the house that actually has them', () => {
  const river = runningLaunchText('river');
  assert.match(river, /Provo River Parkway/);
  assert.match(river, /Provo Canyon/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /Slip out quietly during published quiet hours/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|covered porch|stone fireplace|coffee station|Lindon House/i);
  assert.deepEqual(runningAmenityLeaks('river', river), []);

  const ranch = runningLaunchText('ranch');
  assert.match(ranch, /Murdock Canal Trail/);
  assert.match(ranch, /Bonneville Shoreline Trail/);
  assert.match(ranch, /fenced yard lawn/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /detached casita/i);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace|Lindon House/i);
  assert.deepEqual(runningAmenityLeaks('ranch', ranch), []);

  const lindon = runningLaunchText('lindon');
  assert.match(lindon, /Murdock Canal Trail/);
  assert.match(lindon, /local Lindon paths/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /coffee station/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|swimwear|game room|riverbank|riverfront|pool table|arcade|heated game garage|pergola|casita/i);
  assert.deepEqual(runningAmenityLeaks('lindon', lindon), []);

  const together = runningLaunchText('together');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /leaves the Lindon House out/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /fenced yard lawn/i);
  assert.match(together, /pergola hot tub/i);
  assert.match(together, /detached casita/i);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station/i);
  assert.deepEqual(runningAmenityLeaks('together', together), []);

  const riverHtml = render('river', 7);
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.match(riverHtml, /data-bot="utah-running-fitness-guide"/);
  assert.doesNotMatch(riverHtml, /pool table|arcade|fenced yard|covered porch|pergola|\bcasita\b|swimwear/i);

  const ranchHtml = render('ranch', 7);
  assert.match(ranchHtml, /fenced yard/i);
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /detached casita/i);
  assert.doesNotMatch(ranchHtml, /\bsauna\b|riverbank|riverfront|heated game garage|covered porch|swimwear/i);

  const lindonHtml = render('lindon', 7);
  assert.match(lindonHtml, /covered porch/i);
  assert.match(lindonHtml, /stone fireplace/i);
  assert.match(lindonHtml, /coffee station/i);
  assert.doesNotMatch(lindonHtml, /hot tub|sauna|swimwear|game room|riverbank|heated game garage|pergola|\bcasita\b/i);

  const togetherHtml = render('together', 7);
  assert.match(togetherHtml, /leaves the Lindon House out/);
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /pergola hot tub/i);
  assert.doesNotMatch(togetherHtml, /covered porch|stone fireplace|coffee station|swimwear/i);
});

test('Lindon packing omits hot tub, sauna, and swimwear until a lap-pool backup is chosen', () => {
  const quiet = buildRunnerKit('lindon', 2, 'easy_shakeout', [], 'paved_path');
  assert.equal(quiet.includesSwimwear, false);
  assert.equal(quiet.includesHotTub, false);
  assert.equal(quiet.includesSauna, false);
  const quietText = quiet.items.join('\n');
  assert.match(quietText, /covered porch/i);
  assert.match(quietText, /stone fireplace/i);
  assert.match(quietText, /coffee station/i);
  assert.doesNotMatch(quietText, /swimwear|hot tub|sauna/i);

  const oremOnly = buildRunnerKit('lindon', 2, 'steady_miles', ['orem-family-fitness']);
  assert.equal(oremOnly.includesSwimwear, false);
  assert.doesNotMatch(oremOnly.items.join('\n'), /swimwear|hot tub|sauna/i);

  const byEffort = buildRunnerKit('lindon', 2, 'indoor_backup', []);
  assert.equal(byEffort.includesSwimwear, true);
  assert.equal(byEffort.includesHotTub, false);
  assert.equal(byEffort.includesSauna, false);
  assert.match(byEffort.items.join('\n'), /swimwear/i);
  assert.match(byEffort.items.join('\n'), /lap pool/i);
  assert.doesNotMatch(byEffort.items.join('\n'), /hot tub|sauna/i);

  const byRoute = buildRunnerKit('lindon', 3, 'easy_shakeout', ['provo-recreation-center']);
  assert.equal(byRoute.includesSwimwear, true);
  assert.doesNotMatch(byRoute.items.join('\n'), /hot tub|sauna/i);

  const sheet = formatMorningRunSheet({ house: 'lindon', month: 6, effort: 'indoor_backup', runners: 2 });
  assert.match(sheet, /swimwear/i);
  assert.match(sheet, /lap pool/i);
  assert.match(sheet, /covered porch/i);
  assert.doesNotMatch(sheet, /hot tub|\bsauna\b/i);
  assert.deepEqual(runningAmenityLeaks('lindon', sheet, { effort: 'indoor_backup' }), []);

  const plain = formatMorningRunSheet({ house: 'lindon', month: 6, runners: 2 });
  assert.doesNotMatch(plain, /swimwear|hot tub|\bsauna\b/i);

  for (const house of RUNNING_HOUSES) {
    assert.doesNotMatch(render(house, 6), /swimwear/i, house);
  }
});

test('altitude, ice, muddy-trail, and Sunday-hours notice is in every render and every sheet', () => {
  assert.match(RUNNING_ELEVATION_NOTICE, /well above sea level/i);
  assert.match(RUNNING_ELEVATION_NOTICE, /24.48 hours/);
  assert.match(RUNNING_ELEVATION_NOTICE, /electrolytes/i);
  assert.match(RUNNING_ELEVATION_NOTICE, /thin, dry mountain air/i);
  assert.match(RUNNING_SURFACE_NOTICE, /black ice/i);
  assert.match(RUNNING_SURFACE_NOTICE, /shaded canyon/i);
  assert.match(RUNNING_SURFACE_NOTICE, /winter/i);
  assert.match(RUNNING_SURFACE_NOTICE, /spring/i);
  assert.match(RUNNING_SURFACE_NOTICE, /muddy-trail/i);
  assert.match(RUNNING_SURFACE_NOTICE, /footprints/i);
  assert.match(RUNNING_SURFACE_NOTICE, /reflective/i);
  assert.match(RUNNING_SURFACE_NOTICE, /headlamp/i);
  assert.match(RUNNING_SURFACE_NOTICE, /yield/i);
  assert.match(RUNNING_SURFACE_NOTICE, /Sunday hours/i);
  assert.match(RUNNING_SURFACE_NOTICE, /drop-in/i);
  assert.ok(RUNNING_SAFETY_NOTICE.includes(RUNNING_ELEVATION_NOTICE));
  assert.ok(RUNNING_SAFETY_NOTICE.includes(RUNNING_SURFACE_NOTICE));

  for (const house of RUNNING_HOUSES) {
    for (const month of [1, 4, 7, 10, 11]) {
      const html = render(house, month);
      assert.ok(html.includes(RUNNING_ELEVATION_NOTICE), `${house} ${month} elevation`);
      assert.ok(html.includes(RUNNING_SURFACE_NOTICE), `${house} ${month} surface`);
      assert.match(html, /data-bot="running-safety-notice"/);
    }
    const sheet = formatMorningRunSheet({ house, month: 2, runners: 3 });
    assert.ok(sheet.includes(RUNNING_ELEVATION_NOTICE), house);
    assert.ok(sheet.includes(RUNNING_SURFACE_NOTICE), house);
    assert.match(sheet, /Morning Run Sheet/);
    assert.match(sheet, /black ice/i);
    assert.match(sheet, /muddy-trail/i);
    assert.match(sheet, /Sunday hours/i);
  }
});

test('routes are Google Maps searches without addresses, phones, or prices', () => {
  assert.equal(RUNNING_ROUTES.length, 7);
  assert.equal(new Set(RUNNING_ROUTES.map((item) => item.id)).size, RUNNING_ROUTES.length);
  const names = RUNNING_ROUTES.map((item) => item.name).join('\n');
  assert.match(names, /Provo River Parkway \(Canyon Segment/);
  assert.match(names, /Vivian Park/);
  assert.match(names, /Bridal Veil/);
  assert.match(names, /Murdock Canal Trail \(Lindon \/ Orem \/ Pleasant Grove\)/);
  assert.match(names, /Bonneville Shoreline Trail/);
  assert.match(names, /Grove Creek/);
  assert.match(names, /Utah Lake Shoreline Paved Trail \(Provo \/ Vineyard\)/);
  assert.match(names, /Soldier Hollow \/ Midway/);
  assert.match(names, /Provo Recreation Center/);
  assert.match(names, /Orem Family Fitness Center/);

  const parkway = routeById('provo-river-parkway-canyon');
  assert.equal(parkway.surface, 'paved_path');
  assert.match(parkway.summary, /icy|ice/i);
  const murdock = routeById('murdock-canal');
  assert.match(murdock.summary, /gentle rolling miles/i);
  const shore = routeById('bonneville-shoreline-lindon');
  assert.equal(shore.surface, 'dirt_singletrack');
  assert.match(shore.summary, /trail shoes/i);
  assert.match(shore.summary, /muddy-trail/i);
  const lake = routeById('utah-lake-shoreline');
  assert.match(lake.summary, /sun and wind/i);
  const hollow = routeById('soldier-hollow-midway');
  assert.equal(hollow.surface, 'high_valley');
  assert.match(hollow.summary, /higher-elevation/i);
  const provoRec = routeById('provo-recreation-center');
  assert.match(provoRec.summary, /lap pool/i);
  assert.match(provoRec.summary, /Sunday hours/i);
  assert.match(provoRec.summary, /drop-in/i);
  const orem = routeById('orem-family-fitness');
  assert.match(orem.summary, /Sunday hours/i);
  assert.doesNotMatch(orem.summary, /lap pool/i);

  for (const item of RUNNING_ROUTES) {
    assert.equal(item.mapUrl, runningMapSearchUrl(item.query));
    assert.equal(item.mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.deepEqual(runningCopyIssues(item.mapUrl), [], item.id);
    assert.deepEqual(runningCopyIssues(decodeURIComponent(item.mapUrl)), [], item.id);
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.name, /\$|\b\d{3}[-.\s]\d{3}|\b\d+\s+[A-Za-z]+\s+(?:Street|St|Avenue|Ave|Road|Rd)\b/);
    assert.doesNotMatch(item.mapUrl, /\/maps\/dir|query_place_id|destination=/);
  }

  const html = render('together', 6);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  const sheet = formatMorningRunSheet({
    house: 'river',
    month: 1,
    routeIds: ['provo-river-parkway-canyon'],
  });
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.doesNotMatch(sheet, /801-|\$\d|book now/i);
});

test('published copy, sheets, and UI source invent no prices, phones, hours, ratings, or booking push', () => {
  assert.ok(runningCopyIssues('Call 801-555-0100').includes('phone'));
  assert.ok(runningCopyIssues('Email guest@example.com').includes('email'));
  assert.ok(runningCopyIssues('Day pass is $12').includes('price'));
  assert.ok(runningCopyIssues('That is 15 dollars').includes('price'));
  assert.ok(runningCopyIssues('Book now').includes('booking'));
  assert.ok(runningCopyIssues('Instantly book').includes('booking'));
  assert.ok(runningCopyIssues('Pay now').includes('booking'));
  assert.ok(runningCopyIssues('We will charge the card').includes('booking'));
  assert.ok(runningCopyIssues('Door code 4488').includes('secret'));
  assert.ok(runningCopyIssues('The wifi password is alpine').includes('secret'));
  assert.ok(runningCopyIssues('Open daily at 5:00 AM').includes('hours'));
  assert.ok(runningCopyIssues('4 stars').includes('rating'));
  assert.ok(runningCopyIssues('270 East Center Street').includes('address'));
  assert.ok(runningCopyIssues('Hold an 8 minute mile').includes('pace'));

  assert.deepEqual(runningCopyIssues(runningPublishedText()), []);
  assert.deepEqual(runningCopyIssues(uiSource), []);
  assert.doesNotMatch(uiSource, /book now|instantly book|pay now|we will charge|\$\d|801-/i);

  const routeIds = RUNNING_ROUTES.map((item) => item.id);
  for (const house of RUNNING_HOUSES) {
    const sheet = formatMorningRunSheet({
      house,
      month: 1,
      runners: 8,
      surface: 'paved_path',
      effort: 'easy_shakeout',
      routeIds,
    });
    assert.deepEqual(runningCopyIssues(sheet), [], house);
    assert.deepEqual(runningCopyIssues(render(house, 1)), [], `${house} render`);
    assert.doesNotMatch(sheet, /book now|instantly book|pay now|we will charge/i);
    assert.doesNotMatch(render(house, 11), /\$\d|\b\d(?:\.\d)?\s*stars?\b|book now|instantly book|pay now|we will charge/i);
  }
});

test('scrubRunNote removes codes, wifi, 801 phones, emails, prices, booking words, and wrong-house amenities', () => {
  const samples = [
    'Call 801-555-0148 tonight.',
    'Text (801) 555-0199.',
    'Email guest@example.com tonight.',
    'Day pass is $12.',
    'That is 15 dollars.',
    'Door code is 4488.',
    'The Wi-Fi password is alpine.',
    'Book now.',
    'Instantly book a lane.',
    'Pay now for the day.',
    'We will charge the card.',
    'Rated 5 stars.',
    'Hold an 8 minute mile.',
  ];
  for (const sample of samples) {
    const clean = scrubRunNote(`Leave at an easy effort. ${sample}`, 'river');
    assert.match(clean, /Leave at an easy effort/, sample);
    assert.deepEqual(runningCopyIssues(clean), [], sample);
  }

  const river = scrubRunNote(
    'Soak in the hot tub. The pool table and arcade are downstairs. Stretch on the fenced yard. Refuel at the coffee station.',
    'river',
  );
  assert.match(river, /hot tub/i);
  assert.doesNotMatch(river, /pool table|arcade|fenced yard|coffee station/i);

  const ranch = scrubRunNote(
    'Stretch on the fenced yard lawn. Use the barrel sauna. Meet at the riverbank. Stage shoes in the heated game garage.',
    'ranch',
  );
  assert.match(ranch, /fenced yard/i);
  assert.doesNotMatch(ranch, /sauna|riverbank|heated game garage/i);

  const lindon = scrubRunNote(
    'Stretch in the fenced yard. The hot tub and barrel sauna are on. The game room is open. Meet at the riverbank.',
    'lindon',
  );
  assert.match(lindon, /fenced yard/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|riverbank/i);

  const droppedSuit = scrubRunNote('Pack swimwear for the indoor lap pool.', 'lindon');
  assert.equal(droppedSuit, '');
  const keptSuit = scrubRunNote('Pack swimwear for the indoor lap pool. The hot tub is warm.', 'lindon', {
    effort: 'indoor_backup',
  });
  assert.match(keptSuit, /swimwear for the indoor lap pool/i);
  assert.doesNotMatch(keptSuit, /hot tub/i);
  const byRoute = scrubRunNote('Pack swimwear for the Provo Recreation Center lap pool.', 'lindon', {
    routeIds: ['provo-recreation-center'],
  });
  assert.match(byRoute, /Provo Recreation Center/i);

  const together = scrubRunNote(
    'Stage shoes in the heated game garage. Kick them off on the covered porch by the stone fireplace. This stay leaves the Lindon House out.',
    'together',
  );
  assert.match(together, /heated game garage/i);
  assert.match(together, /leaves the Lindon House out/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/i);

  assert.equal(scrubRunNote('Book now.', 'river'), '');
  assert.equal(scrubRunNote(null, 'river'), '');
  assert.equal(scrubRunNote(12, 'lindon'), '');
  assert.equal(scrubRunNote('A'.repeat(900), 'ranch').length, RUNNING_NOTE_LIMIT);
  assert.match(scrubRunNote('Wear a headlamp and yield on the parkway.', 'ranch'), /headlamp/);
});

test('saved plans stay on one house, survive corrupt JSON, and reset one house only', () => {
  const storage = memoryStorage();
  assert.equal(runningStorageKey('river'), `${RUNNING_STORAGE_PREFIX}:river`);
  assert.equal(runningStorageKey('together'), `${RUNNING_STORAGE_PREFIX}:together`);
  assert.equal(runningStorageKey('nope'), `${RUNNING_STORAGE_PREFIX}:together`);
  assert.notEqual(runningStorageKey('river'), runningStorageKey('ranch'));
  assert.notEqual(runningStorageKey('lindon'), runningStorageKey('together'));

  saveRunningPlan(
    storage,
    createRunningDraft({
      house: 'lindon',
      runners: 99,
      season: 'winter',
      surface: 'paved_path',
      effort: 'steady_miles',
      routeIds: ['murdock-canal', 'fake-route'],
      note: 'Porch is clear. Call 801-555-0148.',
    }),
  );
  const lindon = loadRunningPlan(storage, 'lindon', 7);
  assert.equal(lindon.saved, true);
  assert.equal(lindon.draft.house, 'lindon');
  assert.equal(lindon.draft.runners, SLEEPS.lindon);
  assert.equal(lindon.draft.season, 'winter');
  assert.equal(lindon.draft.surface, 'paved_path');
  assert.equal(lindon.draft.effort, 'steady_miles');
  assert.deepEqual(lindon.draft.routeIds, ['murdock-canal']);
  assert.match(lindon.draft.note, /Porch is clear/);
  assert.doesNotMatch(lindon.draft.note, /801/);

  saveRunningPlan(
    storage,
    createRunningDraft({
      house: 'river',
      runners: 2,
      season: 'summer',
      routeIds: ['provo-river-parkway-canyon'],
      note: 'Garage is clear.',
    }),
  );
  assert.deepEqual(loadRunningPlan(storage, 'lindon', 7).draft.routeIds, ['murdock-canal']);
  assert.deepEqual(loadRunningPlan(storage, 'river', 3).draft.routeIds, ['provo-river-parkway-canyon']);
  assert.equal(loadRunningPlan(storage, 'river', 3).draft.season, 'summer');
  assert.match(loadRunningPlan(storage, 'river', 3).draft.note, /Garage is clear/);

  storage.setItem(runningStorageKey('ranch'), '{');
  const broken = loadRunningPlan(storage, 'ranch', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.draft.season, 'summer');
  assert.equal(broken.draft.runners, 2);
  assert.equal(broken.draft.effort, 'easy_shakeout');
  assert.deepEqual(broken.draft.routeIds, []);
  assert.deepEqual(loadRunningPlan(storage, 'lindon', 1).draft.routeIds, ['murdock-canal']);

  storage.setItem(runningStorageKey('ranch'), '[]');
  assert.equal(loadRunningPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(runningStorageKey('ranch'), 'null');
  assert.equal(loadRunningPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(runningStorageKey('ranch'), '   ');
  assert.equal(loadRunningPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(runningStorageKey('ranch'), 'x'.repeat(RUNNING_STORAGE_LIMIT + 1));
  assert.equal(loadRunningPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(
    runningStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'lindon',
      routeIds: ['murdock-canal'],
      runners: 2,
      season: 'winter',
      surface: 'paved_path',
      effort: 'easy_shakeout',
      note: '',
    }),
  );
  assert.equal(loadRunningPlan(storage, 'river', 6).saved, false);
  assert.equal(loadRunningPlan(storage, 'river', 6).draft.season, 'summer');
  assert.deepEqual(loadRunningPlan(storage, 'lindon', 1).draft.routeIds, ['murdock-canal']);

  const throwing: RunningStorage = {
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
  assert.equal(loadRunningPlan(throwing, 'ranch', 5).saved, false);
  assert.equal(loadRunningPlan(throwing, 'ranch', 5).draft.season, 'spring');
  saveRunningPlan(throwing, createRunningDraft({ house: 'ranch', runners: 3 }));
  assert.equal(resetRunningPlan(throwing, 'ranch', 5).runners, 2);
  assert.equal(loadRunningPlan(null, 'lindon', 1).saved, false);

  const resetStorage = memoryStorage();
  saveRunningPlan(resetStorage, createRunningDraft({ house: 'river', note: 'Keep the river note.', routeIds: ['murdock-canal'] }));
  saveRunningPlan(resetStorage, createRunningDraft({ house: 'ranch', note: 'Keep the ranch note.', season: 'autumn' }));
  const cleared = resetRunningPlan(resetStorage, 'river', 7);
  assert.equal(cleared.note, '');
  assert.equal(cleared.season, 'summer');
  assert.equal(resetStorage.dump().has(runningStorageKey('river')), false);
  assert.equal(loadRunningPlan(resetStorage, 'ranch', 7).draft.season, 'autumn');
  assert.match(loadRunningPlan(resetStorage, 'ranch', 7).draft.note, /ranch note/);
});

test('SSR renders all four scopes with the root hook, season, and sleep cap', () => {
  const months = [
    [1, 'winter'],
    [4, 'spring'],
    [7, 'summer'],
    [10, 'autumn'],
  ] as const;
  for (const house of RUNNING_HOUSES) {
    for (const [month, season] of months) {
      const html = render(house, month);
      assert.match(html, /data-bot="utah-running-fitness-guide"/, house);
      assert.match(html, new RegExp(`data-house="${house}"`), `${house} ${season}`);
      assert.match(html, new RegExp(`data-season="${season}"`), `${house} ${month}`);
      assert.match(html, /data-bot="running-safety-notice"/);
      assert.match(html, /data-bot="running-sheet"/);
      assert.match(html, /Morning Run Sheet/);
      assert.ok(html.includes(RUNNING_ELEVATION_NOTICE), house);
      assert.ok(html.includes(RUNNING_SURFACE_NOTICE), house);
    }
  }
  assert.match(render('river'), new RegExp(`data-sleep-cap="${SLEEPS.river}"`));
  assert.match(render('ranch'), new RegExp(`data-sleep-cap="${SLEEPS.ranch}"`));
  assert.match(render('lindon'), new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
  assert.match(render('together'), new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(render('together'), new RegExp(`data-sleep-cap="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(render(), /data-house="together"/);
  assert.match(render(), /data-season="summer"/);
  assert.match(render('lindon', 1), /data-effort="easy_shakeout"/);
  assert.match(render('lindon', 1), /data-surface="paved_path"/);
});

test('surface filter, effort, and route toggle shape the shortlist and the kit', () => {
  assert.equal(routesForSurface('paved_path').length, 3);
  assert.equal(routesForSurface('dirt_singletrack').length, 1);
  assert.equal(routesForSurface('high_valley').length, 1);
  assert.equal(routesForSurface('indoor_backup').length, 2);
  assert.equal(routesForSurface('nope').length, 3);
  assert.match(routesForSurface('high_valley')[0]?.name ?? '', /Soldier Hollow/);
  const indoorNames = routesForSurface('indoor_backup')
    .map((item) => item.name)
    .join('\n');
  assert.match(indoorNames, /Provo Recreation Center/);
  assert.match(indoorNames, /Orem Family Fitness Center/);
  assert.match(routesForSurface('dirt_singletrack')[0]?.name ?? '', /Bonneville Shoreline/);

  const trail = buildRunnerKit('ranch', 4, 'trail_hills', []);
  assert.match(trail.items.join('\n'), /trail shoes/i);
  assert.match(trail.items.join('\n'), /pergola hot tub/i);
  assert.doesNotMatch(trail.items.join('\n'), /\bsauna\b/i);
  const easy = buildRunnerKit('ranch', 4, 'easy_shakeout', []);
  assert.doesNotMatch(easy.items.join('\n'), /trail shoes/i);
  const dirtSurface = buildRunnerKit('lindon', 2, 'easy_shakeout', [], 'dirt_singletrack');
  assert.match(dirtSurface.items.join('\n'), /trail shoes/i);
  assert.doesNotMatch(dirtSurface.items.join('\n'), /swimwear/i);

  const base = createRunningDraft({ house: 'river', month: 7 });
  const saved = toggleRunningRoute(toggleRunningRoute(base, 'utah-lake-shoreline'), 'provo-river-parkway-canyon');
  assert.deepEqual(saved.routeIds, ['provo-river-parkway-canyon', 'utah-lake-shoreline']);
  assert.deepEqual(toggleRunningRoute(saved, 'not-a-route').routeIds, saved.routeIds);
  assert.deepEqual(toggleRunningRoute(saved, 'utah-lake-shoreline').routeIds, ['provo-river-parkway-canyon']);

  const sheet = formatMorningRunSheet({
    house: 'ranch',
    month: 5,
    effort: 'trail_hills',
    surface: 'dirt_singletrack',
    routeIds: ['bonneville-shoreline-lindon'],
    runners: 3,
  });
  assert.match(sheet, /Trail hills/);
  assert.match(sheet, /trail shoes/i);
  assert.match(sheet, /Bonneville Shoreline/);
  assert.match(sheet, /footprints/i);
  assert.match(sheet, /Spring/);
  assert.equal(sheet.includes('No routes saved yet.'), false);
  assert.match(formatMorningRunSheet({ house: 'river', month: 7 }).trim(), /No routes saved yet/);
});

test('stay clocks are the published check-in, check-out, and quiet hours', () => {
  assert.equal(quietHoursSentence('river'), quietHoursSentence('ranch'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('lindon'));
  assert.match(quietHoursSentence('river'), /Quiet hours/);
  assert.match(quietHoursSentence('river'), /\b10 PM\b/);
  assert.match(quietHoursSentence('river'), /\b6 AM\b/);
  assert.equal(houseStay('river').checkIn, houseStay('ranch').checkIn);
  assert.equal(houseStay('river').checkIn, houseStay('lindon').checkIn);
  assert.equal(houseStay('river').checkOut, houseStay('ranch').checkOut);
  assert.equal(houseStay('river').checkOut, houseStay('lindon').checkOut);

  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    const line = runningStayLine(id);
    assert.ok(line.includes(stay.checkIn), id);
    assert.ok(line.includes(stay.checkOut), id);
    assert.ok(line.includes(quietHoursSentence(id)), id);
    assert.match(line, /Slip out quietly during published quiet hours/);
    assert.match(line, /published check-out/);
    assert.deepEqual(runningCopyIssues(line), [], id);
    assert.ok(render(id, 6).includes(stay.checkIn), id);
    assert.ok(render(id, 6).includes(quietHoursSentence(id)), id);
    assert.ok(formatMorningRunSheet({ house: id, month: 6 }).includes(stay.checkOut), id);
  }

  const together = runningStayLine('together');
  assert.ok(together.includes(houseStay('river').checkIn));
  assert.ok(together.includes(houseStay('ranch').checkOut));
  assert.ok(together.includes(quietHoursSentence('river')));
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.doesNotMatch(together, /Lindon House/);
  assert.deepEqual(runningCopyIssues(together), []);
  assert.ok(render('together', 8).includes(houseStay('river').checkIn));
  assert.ok(formatMorningRunSheet({ house: 'together', month: 8 }).includes(quietHoursSentence('ranch')));
});
