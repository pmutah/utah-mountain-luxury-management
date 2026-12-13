import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahCyclingGuide } from '../components/UtahCyclingGuide.tsx';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  CYCLING_HOUSES,
  CYCLING_SAFETY_NOTICE,
  CYCLING_SEASON_GUIDE,
  CYCLING_STORAGE_LIMIT,
  CYCLING_STORAGE_PREFIX,
  UTAH_CYCLING_CORRIDORS,
  buildCyclingKit,
  corridorsForSurface,
  createCyclingDraft,
  cyclingAmenityLeaks,
  cyclingCopyIssues,
  cyclingCorridorPosture,
  cyclingPublishedText,
  cyclingSleepCap,
  cyclingStagingText,
  cyclingStorageKey,
  formatCyclingRideSheet,
  loadCyclingPlan,
  monthToCyclingSeason,
  resetCyclingPlan,
  saveCyclingPlan,
  scrubCyclingNote,
  type CyclingHouseScope,
  type CyclingStorage,
} from './utah-cycling-guide.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const uiSource = readFileSync(join(dir, '../components/UtahCyclingGuide.tsx'), 'utf8');

const NOTICE_HTML = CYCLING_SAFETY_NOTICE.replaceAll('&', '&amp;');

function memoryStorage(): CyclingStorage & { getItem(key: string): string | null } {
  const bag = new Map<string, string>();
  return {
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

function render(house?: CyclingHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahCyclingGuide, { house, month }));
}

function corridor(id: string) {
  const found = UTAH_CYCLING_CORRIDORS.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

test('monthToCyclingSeason maps summer, shoulder, winter, and falls back', () => {
  for (const month of [6, 7, 8]) assert.equal(monthToCyclingSeason(month), 'summer', String(month));
  for (const month of [4, 5, 9, 10]) assert.equal(monthToCyclingSeason(month), 'shoulder', String(month));
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToCyclingSeason(month), 'winter', String(month));
  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToCyclingSeason(month), 'shoulder', String(month));
  }
  assert.equal(createCyclingDraft({ month: 8 }).season, 'summer');
  assert.equal(createCyclingDraft({}).season, 'shoulder');
  assert.match(CYCLING_SEASON_GUIDE.summer.summary, /early in the morning/i);
  assert.match(CYCLING_SEASON_GUIDE.summer.summary, /trailhead crowds/i);
  assert.match(CYCLING_SEASON_GUIDE.shoulder.summary, /muddy dirt singletrack/i);
  assert.match(CYCLING_SEASON_GUIDE.shoulder.summary, /paved parkways/i);
  assert.match(CYCLING_SEASON_GUIDE.winter.summary, /paved valley/i);
  assert.match(CYCLING_SEASON_GUIDE.winter.summary, /indoor trainer or gym day/i);
});

test('kit clamps riders to published sleep caps and matches helmets one to one', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(cyclingSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(cyclingSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(cyclingSleepCap('river'), SLEEPS.river);
  assert.equal(cyclingSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(cyclingSleepCap('lindon'), SLEEPS.lindon);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const cap = SLEEPS[house];
    const kit = buildCyclingKit(house, cap + 9, 'paved_family');
    assert.equal(kit.riders, cap, house);
    assert.equal(kit.helmets, kit.riders, house);
    assert.equal(kit.frontLights, kit.riders, house);
    assert.equal(kit.rearLights, kit.riders, house);
    assert.equal(kit.bottles, kit.riders * 2, house);
    assert.equal(kit.sleepCap, cap, house);
  }

  const together = buildCyclingKit('together', SLEEPS_TOGETHER + SLEEPS.lindon, 'scenic_road');
  assert.equal(together.riders, SLEEPS_TOGETHER);
  assert.equal(together.helmets, together.riders);
  assert.equal(together.bottles, SLEEPS_TOGETHER * 2);
  assert.equal(together.sleepCap, SLEEPS_TOGETHER);

  assert.equal(buildCyclingKit('ranch', 0, 'gravel_singletrack').riders, 1);
  assert.equal(buildCyclingKit('ranch', 0, 'gravel_singletrack').helmets, 1);
  assert.equal(buildCyclingKit('river', -8, 'paved_family').riders, 1);
  assert.equal(buildCyclingKit('lindon', Number.NaN, 'paved_family').riders, 1);
  assert.equal(buildCyclingKit('river', 1.9, 'paved_family').riders, 1);
  assert.equal(buildCyclingKit('river', 22.9, 'paved_family').riders, SLEEPS.river);
  assert.equal(buildCyclingKit('lindon', 99, 'paved_family').riders, SLEEPS.lindon);

  const five = buildCyclingKit('river', 5, 'paved_family');
  assert.equal(five.helmets, 5);
  assert.equal(five.bottles, 10);
  assert.equal(five.tubePumpKits, 2);
  assert.equal(five.frontLights, 5);
  assert.equal(five.rearLights, 5);
  assert.equal(five.bikeRacks, 2);
  assert.equal(five.shuttleCars, 2);
  assert.equal(buildCyclingKit('river', 5, 'gravel_singletrack').tubePumpKits, 5);
  assert.equal(buildCyclingKit('river', 5, 'scenic_road').tubePumpKits, 3);
  assert.equal(buildCyclingKit('river', 5, 'not-a-ride').rideType, 'paved_family');
  assert.equal(createCyclingDraft({ house: 'together' }).riders, 4);
});

test('staging and battery cues stay on the house that actually has them', () => {
  const river = cyclingStagingText('river');
  assert.match(river, /heated game garage/i);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /standard attended garage outlets/i);
  assert.match(river, /EV chargers are for electric vehicles/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|barbecue|casita|pergola|covered porch|game room/i);
  assert.deepEqual(cyclingAmenityLeaks('river', river), []);

  const ranch = cyclingStagingText('ranch');
  assert.match(ranch, /Murdock Canal Trail/);
  assert.match(ranch, /fenced yard lawn/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.doesNotMatch(ranch, /sauna|septic|EV charger|riverfront|river frontage|Main Lodge|Rec Wing|heated game garage|barbecue|covered porch/i);
  assert.deepEqual(cyclingAmenityLeaks('ranch', ranch), []);

  const lindon = cyclingStagingText('lindon');
  assert.match(lindon, /Murdock Canal Trail/);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /residential garage/i);
  assert.match(lindon, /barbecue grill/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|EV charger|game room|pool table|arcade|pergola|casita|riverfront|Main Lodge|Rec Wing|heated game garage/i);
  assert.deepEqual(cyclingAmenityLeaks('lindon', lindon), []);

  const together = cyclingStagingText('together');
  assert.match(together, /Provo Canyon River House/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /does not include the Lindon House/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /EV chargers/i);
  assert.match(together, /fenced yard/i);
  assert.match(together, /pool table/i);
  assert.match(together, /arcade/i);
  assert.doesNotMatch(together, /barbecue|covered porch/i);
  assert.deepEqual(cyclingAmenityLeaks('together', together), []);

  for (const house of CYCLING_HOUSES) {
    assert.deepEqual(cyclingAmenityLeaks(house, formatCyclingRideSheet({ house, month: 6 })), [], house);
  }

  const riverHtml = render('river', 7);
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.doesNotMatch(riverHtml, /pool table|arcade|fenced yard|barbecue|covered porch|pergola|\bcasita\b/i);

  const ranchHtml = render('ranch', 7);
  assert.match(ranchHtml, /fenced yard/i);
  assert.match(ranchHtml, /pool table/i);
  assert.doesNotMatch(ranchHtml, /sauna|septic|EV chargers|heated game garage|Main Lodge|barbecue|covered porch/i);

  const lindonHtml = render('lindon', 7);
  assert.match(lindonHtml, /barbecue grill/i);
  assert.match(lindonHtml, /covered porch/i);
  assert.doesNotMatch(lindonHtml, /hot tub|sauna|septic|EV chargers|game room|pool table|arcade|heated game garage/i);

  const togetherHtml = render('together', 7);
  assert.match(togetherHtml, /does not include the Lindon House/);
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /pool table/i);
  assert.doesNotMatch(togetherHtml, /barbecue|covered porch/i);
});

test('catalog, sheets, and renders stay free of phones, prices, hours, dates, ratings, and booking words', () => {
  assert.ok(cyclingCopyIssues('Call 801-555-0100').includes('phone'));
  assert.ok(cyclingCopyIssues('Rent for $40').includes('price'));
  assert.ok(cyclingCopyIssues('Book now').includes('booking'));
  assert.ok(cyclingCopyIssues('Instantly book').includes('booking'));
  assert.ok(cyclingCopyIssues('Pay now').includes('booking'));
  assert.ok(cyclingCopyIssues('We will charge the card').includes('booking'));
  assert.ok(cyclingCopyIssues('Door code 1234').includes('secret'));
  assert.ok(cyclingCopyIssues('wifi password').includes('secret'));
  assert.ok(cyclingCopyIssues('Open daily').includes('hours'));
  assert.ok(cyclingCopyIssues('June 12').includes('date'));
  assert.ok(cyclingCopyIssues('4 stars').includes('rating'));
  assert.ok(cyclingCopyIssues('270 East Center Street').includes('address'));

  assert.deepEqual(cyclingCopyIssues(cyclingPublishedText()), []);
  assert.deepEqual(cyclingCopyIssues(uiSource), []);
  const routeIds = UTAH_CYCLING_CORRIDORS.map((item) => item.id);
  for (const house of CYCLING_HOUSES) {
    const sheet = formatCyclingRideSheet({ house, month: 1, riders: 8, surface: 'all', routeIds });
    assert.deepEqual(cyclingCopyIssues(sheet), [], house);
    assert.deepEqual(cyclingCopyIssues(render(house, 1)), [], `${house} render`);
    assert.doesNotMatch(sheet, /book now|instantly book|pay now|we will charge/i);
    assert.doesNotMatch(render(house, 11), /\$\d|\b\d(?:\.\d)?\s*stars?\b|book now/i);
  }
});

test('trail etiquette, helmet, muddy-trail, and e-bike notice is in every render and every ride sheet', () => {
  for (const house of CYCLING_HOUSES) {
    for (const month of [1, 5, 7, 10, 11]) {
      const html = render(house, month);
      assert.ok(html.includes(NOTICE_HTML), `${house} ${month}`);
      assert.match(html, /data-bot="cycling-safety-notice"/);
      assert.match(html, /Wear helmets/);
      assert.match(html, /announce passes/);
      assert.match(html, /e-bike class and speed rules/);
      assert.match(html, /muddy dirt singletrack/);
      assert.match(html, /map link before riding/);
    }
    const sheet = formatCyclingRideSheet({ house, month: 2, riders: 3 });
    assert.ok(sheet.includes(CYCLING_SAFETY_NOTICE), house);
    assert.match(sheet, /Wear helmets/);
    assert.match(sheet, /announce passes/);
    assert.match(sheet, /e-bike class and speed rules/);
    assert.match(sheet, /stay off muddy dirt singletrack/i);
    assert.match(sheet, /map link before riding/);
  }
});

test('Google Maps links are search URLs without phones, prices, or street addresses', () => {
  assert.equal(UTAH_CYCLING_CORRIDORS.length, 7);
  const names = UTAH_CYCLING_CORRIDORS.map((item) => item.name).join('\n');
  assert.match(names, /Provo River Parkway \(Vivian Park/);
  assert.match(names, /Bridal Veil Falls/);
  assert.match(names, /Murdock Canal Trail/);
  assert.match(names, /Bonneville Shoreline Trail/);
  assert.match(names, /Lambert Park \(Alpine\)/);
  assert.match(names, /Utah Lake/);
  assert.match(names, /Hobble Creek Canyon Road/);
  assert.match(names, /Alpine Loop \/ Sundance/);
  assert.match(corridor('provo-river-parkway-canyon').summary, /Class 1 e-bikes/);
  assert.match(corridor('murdock-canal').summary, /Utah Mountain Ranch/);
  assert.match(corridor('murdock-canal').summary, /Lindon House/);
  assert.equal(corridor('alpine-loop').seasonal, true);

  for (const item of UTAH_CYCLING_CORRIDORS) {
    assert.equal(item.mapUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.query)}`);
    assert.equal(item.mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.deepEqual(cyclingCopyIssues(item.mapUrl), [], item.id);
    assert.deepEqual(cyclingCopyIssues(decodeURIComponent(item.mapUrl)), [], item.id);
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.mapUrl, /\/maps\/dir|query_place_id|destination=/);
  }

  const html = render('together', 6);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('scrubCyclingNote strips phones, prices, codes, passwords, booking words, and wrong-house amenities', () => {
  const samples = [
    'Call 801-555-0148 tonight.',
    'Text (801) 555-0199.',
    'Rentals are $45.',
    'That is 40 dollars.',
    'Door code is 4488.',
    'The wifi password is secret.',
    'Book now.',
    'Instantly book a shuttle.',
    'Pay now for the tour.',
    'We will charge the card.',
  ];
  for (const sample of samples) {
    const clean = scrubCyclingNote(`Leave at a calm pace. ${sample}`, 'river');
    assert.match(clean, /Leave at a calm pace/, sample);
    assert.deepEqual(cyclingCopyIssues(clean), [], sample);
  }

  const ranch = scrubCyclingNote(
    'Rinse on the lawn. Use the barrel sauna after. The septic is full. The EV charger is outside. Meet at the riverfront.',
    'ranch',
  );
  assert.match(ranch, /Rinse on the lawn/);
  assert.doesNotMatch(ranch, /sauna|septic|EV charger|riverfront/i);

  const lindon = scrubCyclingNote(
    'Wash the tires in the yard. The hot tub is on. The game room has a pool table and an arcade.',
    'lindon',
  );
  assert.match(lindon, /Wash the tires in the yard/);
  assert.doesNotMatch(lindon, /hot tub|game room|pool table|arcade/i);

  const river = scrubCyclingNote('Soak in the hot tub. The arcade is downstairs. Use the fenced yard.', 'river');
  assert.match(river, /Soak in the hot tub/);
  assert.doesNotMatch(river, /arcade|fenced yard/i);

  const together = scrubCyclingNote(
    'Stage bikes in the heated game garage. Grill at the Lindon House. Use the covered porch.',
    'together',
  );
  assert.match(together, /heated game garage/i);
  assert.doesNotMatch(together, /Lindon House|covered porch/i);

  assert.equal(scrubCyclingNote(null, 'river'), '');
  assert.equal(scrubCyclingNote(12, 'lindon'), '');
  assert.match(scrubCyclingNote('Wear helmets and announce passes on the parkway.', 'ranch'), /announce passes/);
});

test('saved plans stay on one house, survive corrupt JSON, and reset one house only', () => {
  const storage = memoryStorage();
  assert.equal(cyclingStorageKey('river'), `${CYCLING_STORAGE_PREFIX}:river`);
  assert.notEqual(cyclingStorageKey('river'), cyclingStorageKey('ranch'));
  assert.notEqual(cyclingStorageKey('lindon'), cyclingStorageKey('together'));

  saveCyclingPlan(
    storage,
    createCyclingDraft({
      house: 'lindon',
      riders: 99,
      season: 'winter',
      surface: 'paved_family',
      routeIds: ['murdock-canal', 'fake-route'],
      note: 'Porch is clear. Call 801-555-0148.',
    }),
  );
  const lindon = loadCyclingPlan(storage, 'lindon', 7);
  assert.equal(lindon.saved, true);
  assert.equal(lindon.draft.house, 'lindon');
  assert.equal(lindon.draft.riders, SLEEPS.lindon);
  assert.equal(lindon.draft.season, 'winter');
  assert.equal(lindon.draft.surface, 'paved_family');
  assert.deepEqual(lindon.draft.routeIds, ['murdock-canal']);
  assert.match(lindon.draft.note, /Porch is clear/);
  assert.doesNotMatch(lindon.draft.note, /801/);

  saveCyclingPlan(
    storage,
    createCyclingDraft({
      house: 'river',
      riders: 2,
      season: 'summer',
      routeIds: ['provo-river-parkway-canyon'],
    }),
  );
  assert.deepEqual(loadCyclingPlan(storage, 'lindon', 7).draft.routeIds, ['murdock-canal']);
  assert.deepEqual(loadCyclingPlan(storage, 'river', 3).draft.routeIds, ['provo-river-parkway-canyon']);
  assert.equal(loadCyclingPlan(storage, 'river', 3).draft.season, 'summer');

  storage.setItem(cyclingStorageKey('ranch'), '{');
  const broken = loadCyclingPlan(storage, 'ranch', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.draft.season, 'summer');
  assert.equal(broken.draft.riders, 4);
  assert.deepEqual(broken.draft.routeIds, []);

  storage.setItem(cyclingStorageKey('ranch'), '[]');
  assert.equal(loadCyclingPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(cyclingStorageKey('ranch'), 'null');
  assert.equal(loadCyclingPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(cyclingStorageKey('ranch'), 'x'.repeat(CYCLING_STORAGE_LIMIT + 1));
  assert.equal(loadCyclingPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(
    cyclingStorageKey('river'),
    JSON.stringify({ v: 1, house: 'lindon', routeIds: ['lambert-park'], riders: 2, season: 'winter', surface: 'all', note: '' }),
  );
  assert.equal(loadCyclingPlan(storage, 'river', 6).saved, false);
  assert.deepEqual(loadCyclingPlan(storage, 'lindon', 1).draft.routeIds, ['murdock-canal']);

  const throwing: CyclingStorage = {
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
  assert.equal(loadCyclingPlan(throwing, 'river', 6).saved, false);
  assert.equal(resetCyclingPlan(throwing, 'river', 6).season, 'summer');
  saveCyclingPlan(throwing, createCyclingDraft({ house: 'river', month: 6 }));
  assert.equal(loadCyclingPlan(null, 'ranch', 5).draft.house, 'ranch');

  resetCyclingPlan(storage, 'river', 6);
  assert.equal(storage.getItem(cyclingStorageKey('river')), null);
  assert.deepEqual(loadCyclingPlan(storage, 'river', 6).draft.routeIds, []);
  assert.equal(loadCyclingPlan(storage, 'river', 6).draft.season, 'summer');
  assert.equal(loadCyclingPlan(storage, 'river', 6).saved, false);
  assert.ok(storage.getItem(cyclingStorageKey('lindon')));
  assert.deepEqual(loadCyclingPlan(storage, 'lindon', 1).draft.routeIds, ['murdock-canal']);
  assert.equal(loadCyclingPlan(storage, 'lindon', 1).draft.riders, SLEEPS.lindon);
});

test('plain-text ride sheet lists saved routes, rider count, kit totals, and season', () => {
  const sheet = formatCyclingRideSheet({
    house: 'ranch',
    month: 10,
    riders: 5,
    surface: 'gravel_singletrack',
    routeIds: ['not-a-route', 'lambert-park', 'bonneville-shoreline'],
    note: 'Rinse on the lawn. Book now for $20. Door code is 9999.',
  });
  assert.match(sheet, /Utah Mountain Cycling Ride Sheet/);
  assert.match(sheet, /Utah Mountain Ranch/);
  assert.match(sheet, /Season: Shoulder/);
  assert.match(sheet, /September through October/);
  assert.match(sheet, /Riders: 5/);
  assert.match(sheet, /Published beds: 20/);
  assert.match(sheet, /Helmets: 5/);
  assert.match(sheet, /Hydration bottles: 10/);
  assert.match(sheet, /Spare tube and mini-pump kits: 5/);
  assert.match(sheet, /Front lights: 5/);
  assert.match(sheet, /Rear lights: 5/);
  assert.match(sheet, /Bike racks: 2/);
  assert.match(sheet, /Shuttle cars: 2/);
  assert.match(sheet, /Lambert Park \(Alpine\)/);
  assert.match(sheet, /Bonneville Shoreline Trail/);
  assert.match(sheet, /Surface: Gravel and singletrack/);
  assert.match(sheet, /Rinse on the lawn/);
  assert.match(sheet, /fenced yard/i);
  assert.match(sheet, /pergola hot tub/i);
  assert.ok(sheet.includes(CYCLING_SAFETY_NOTICE));
  assert.doesNotMatch(sheet, /not-a-route|Book now|\$20|Door code|9999|sauna|EV charger/i);
  assert.deepEqual(cyclingAmenityLeaks('ranch', sheet), []);
  assert.deepEqual(cyclingCopyIssues(sheet), []);

  const winter = formatCyclingRideSheet({
    house: 'river',
    month: 1,
    riders: 2,
    routeIds: ['alpine-loop', 'provo-river-parkway-lower'],
  });
  assert.match(winter, /Season: Winter/);
  assert.match(winter, /Riders: 2/);
  assert.match(winter, /Helmets: 2/);
  assert.match(winter, /Closed for snow and winter road closures/);
  assert.match(winter, /dry and ice-free/);
  assert.match(winter, /heated game garage/i);
  assert.doesNotMatch(winter, /pool table|arcade/i);
});

test('static render exposes the cycling guide root for every stay', () => {
  for (const house of CYCLING_HOUSES) {
    const html = render(house, 8);
    assert.match(html, /data-bot="utah-cycling-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer"/);
    assert.match(html, /data-bot="cycling-house-badge"/);
    assert.match(html, /data-bot="cycling-kit"/);
    assert.match(html, /data-bot="cycling-copy"/);
    assert.match(html, /data-bot="cycling-reset"/);
    assert.match(html, /data-bot="cycling-staging"/);
    assert.match(html, /Helmets 4/);
    assert.match(html, /Hydration bottles 8/);
  }
  const winter = render('together', 12);
  assert.match(winter, /data-bot="utah-cycling-guide"/);
  assert.match(winter, /data-season="winter"/);
  assert.match(winter, /data-bot="cycling-season-winter"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-bot="cycling-season-winter"/);
  const bare = renderToStaticMarkup(createElement(UtahCyclingGuide, {}));
  assert.match(bare, /data-bot="utah-cycling-guide"/);
  assert.match(bare, /data-house="together"/);
  assert.match(bare, /data-season="shoulder"/);
  assert.match(bare, /River \+ Ranch Together/);
});

test('alpine loop is seasonal and winter dirt closes while valley pavement stays conditional', () => {
  const alpine = corridor('alpine-loop');
  assert.equal(alpine.seasonal, true);
  assert.match(alpine.seasonalNote, /summer through early autumn/i);
  assert.match(alpine.seasonalNote, /snow and winter road closures/i);
  assert.deepEqual(
    UTAH_CYCLING_CORRIDORS.filter((item) => item.seasonal).map((item) => item.id),
    ['alpine-loop'],
  );
  assert.equal(cyclingCorridorPosture(alpine, 'summer').id, 'open');
  assert.equal(cyclingCorridorPosture(alpine, 'shoulder').id, 'confirm');
  assert.equal(cyclingCorridorPosture(alpine, 'winter').id, 'closed');
  assert.match(cyclingCorridorPosture(alpine, 'winter').label, /winter road closures/i);

  assert.equal(cyclingCorridorPosture(corridor('lambert-park'), 'winter').id, 'closed');
  assert.equal(cyclingCorridorPosture(corridor('bonneville-shoreline'), 'winter').id, 'closed');
  assert.equal(cyclingCorridorPosture(corridor('murdock-canal'), 'winter').id, 'confirm');
  assert.equal(cyclingCorridorPosture(corridor('provo-river-parkway-lower'), 'winter').id, 'confirm');
  assert.match(cyclingCorridorPosture(corridor('murdock-canal'), 'winter').label, /dry and ice-free/i);
  assert.equal(cyclingCorridorPosture(corridor('provo-river-parkway-canyon'), 'winter').id, 'confirm');
  assert.equal(cyclingCorridorPosture(corridor('hobble-creek'), 'winter').id, 'confirm');
  assert.equal(cyclingCorridorPosture(corridor('hobble-creek'), 'summer').id, 'open');

  const winterHtml = render('lindon', 1);
  assert.match(winterHtml, /Seasonal summer through early autumn/);
  assert.match(winterHtml, /Closed for snow and winter road closures/);
});

test('surface filter keeps paved, gravel, and road corridors apart', () => {
  assert.deepEqual(corridorsForSurface('paved_family').map((item) => item.id), [
    'provo-river-parkway-canyon',
    'murdock-canal',
    'provo-river-parkway-lower',
  ]);
  assert.deepEqual(corridorsForSurface('gravel_singletrack').map((item) => item.id), [
    'bonneville-shoreline',
    'lambert-park',
    'alpine-loop',
  ]);
  assert.deepEqual(corridorsForSurface('scenic_road').map((item) => item.id), ['hobble-creek']);
  assert.equal(corridorsForSurface('all').length, UTAH_CYCLING_CORRIDORS.length);
  assert.equal(corridorsForSurface('nope').length, UTAH_CYCLING_CORRIDORS.length);

  const paved = render('river', 6).replace(/data-surface="all"/, '');
  assert.match(paved, /data-corridor="murdock-canal"/);
  assert.match(paved, /data-corridor="alpine-loop"/);
  assert.match(paved, /data-bot="cycling-surface-paved_family"/);
  assert.match(paved, /data-bot="cycling-surface-gravel_singletrack"/);
  assert.match(paved, /data-bot="cycling-surface-scenic_road"/);
});
