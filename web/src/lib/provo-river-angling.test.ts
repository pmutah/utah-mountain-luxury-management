import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProvoRiverAnglingGuide } from '../components/ProvoRiverAnglingGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  ANGLING_HOUSES,
  ANGLING_LICENSE_NOTICE,
  ANGLING_REACHES,
  ANGLING_SEASON_GUIDE,
  ANGLING_STEWARDSHIP_NOTICE,
  ANGLING_STORAGE_LIMIT,
  ANGLING_STORAGE_PREFIX,
  ANGLING_STYLES,
  ANGLING_WADING_NOTICE,
  anglingBaseCamp,
  anglingChecks,
  anglingPublishIssues,
  anglingPublishedCorpus,
  anglingSleepCap,
  anglingStayClock,
  anglingStayHouses,
  anglingStorageKey,
  clampAnglers,
  defaultAnglingPlan,
  formatAnglersDaySheet,
  loadAnglingPlan,
  monthToAnglingSeason,
  resetAnglingPlan,
  resolveAnglingHouse,
  saveAnglingPlan,
  scrubAnglingNote,
  type AnglingHouseScope,
  type AnglingStorage,
} from './provo-river-angling.ts';

const libSource = readFileSync(fileURLToPath(new URL('./provo-river-angling.ts', import.meta.url)), 'utf8');
const uiSource = readFileSync(fileURLToPath(new URL('../components/ProvoRiverAnglingGuide.tsx', import.meta.url)), 'utf8');

const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801-\d|\+\d{10,15}\b/;

function memoryStorage(): AnglingStorage & { getItem(key: string): string | null } {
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

function render(house?: AnglingHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(ProvoRiverAnglingGuide, { house, month }));
}

test('monthToAnglingSeason maps winter, spring, summer, autumn, and falls back', () => {
  for (const month of [12, 1, 2]) assert.equal(monthToAnglingSeason(month), 'winter', String(month));
  for (const month of [3, 4, 5]) assert.equal(monthToAnglingSeason(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToAnglingSeason(month), 'summer', String(month));
  for (const month of [9, 10, 11]) assert.equal(monthToAnglingSeason(month), 'autumn', String(month));
  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToAnglingSeason(month), 'summer', String(month));
  }
  assert.equal(defaultAnglingPlan('river', 1).season, 'winter');
  assert.equal(defaultAnglingPlan('ranch', 4).season, 'spring');
  assert.equal(defaultAnglingPlan('lindon', 8).season, 'summer');
  assert.equal(defaultAnglingPlan('together', 10).season, 'autumn');
  assert.equal(defaultAnglingPlan('together').season, 'summer');
  assert.match(ANGLING_SEASON_GUIDE.winter.detail, /midday tailwater/i);
  assert.match(ANGLING_SEASON_GUIDE.winter.detail, /ice/i);
  assert.match(ANGLING_SEASON_GUIDE.spring.detail, /runoff/i);
  assert.match(ANGLING_SEASON_GUIDE.spring.detail, /shoreline/i);
  assert.match(ANGLING_SEASON_GUIDE.summer.detail, /early-morning/i);
  assert.match(ANGLING_SEASON_GUIDE.summer.detail, /evening/i);
  assert.match(ANGLING_SEASON_GUIDE.summer.detail, /seasonal-access/i);
  assert.match(ANGLING_SEASON_GUIDE.autumn.detail, /cooler flows/i);
  assert.match(ANGLING_SEASON_GUIDE.autumn.detail, /spawning/i);
  assert.match(render('river', 1), /midday tailwater/i);
  assert.match(render('ranch', 4), /runoff/i);
  assert.match(render('lindon', 7), /early-morning/i);
  assert.match(render('together', 10), /cooler flows/i);
});

test('angler counts clamp to published sleep caps and together leaves Lindon out', () => {
  assert.match(libSource, /import \{ SLEEPS, SLEEPS_TOGETHER, houseStay \} from '\.\/house-stay'/);
  assert.match(libSource, /quietHoursSentence/);
  assert.equal(libSource.includes(houseStay('river').checkIn), false);
  assert.equal(libSource.includes(quietHoursSentence('river')), false);
  assert.equal(uiSource.includes(houseStay('river').checkIn), false);
  assert.doesNotMatch(libSource, /sleeps 22|sleeps 20|sleeps 12|sleeps 42/i);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(anglingSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(anglingSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(anglingStayHouses('together'), ['river', 'ranch']);
  assert.deepEqual(anglingStayHouses('river'), ['river']);
  assert.equal(anglingSleepCap('river'), SLEEPS.river);
  assert.equal(anglingSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(anglingSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(anglingSleepCap('nope'), SLEEPS_TOGETHER);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const cap = SLEEPS[house];
    assert.equal(clampAnglers(house, cap + 9), cap, house);
    assert.equal(clampAnglers(house, cap + 0.9), cap, house);
    assert.equal(defaultAnglingPlan(house).anglers <= cap, true, house);
  }
  assert.equal(clampAnglers('together', SLEEPS_TOGETHER + SLEEPS.lindon), SLEEPS_TOGETHER);
  assert.equal(clampAnglers('ranch', 0), 1);
  assert.equal(clampAnglers('river', -8), 1);
  assert.equal(clampAnglers('lindon', Number.NaN), 1);
  assert.equal(clampAnglers('river', Number.POSITIVE_INFINITY), 1);
  assert.equal(clampAnglers('lindon', 1.9), 1);
  assert.equal(clampAnglers('lindon', '4'), 1);
  assert.equal(clampAnglers('together', SLEEPS_TOGETHER), SLEEPS_TOGETHER);
});

test('base camps stay on the house that actually has those rooms', () => {
  const river = anglingBaseCamp('river');
  assert.match(river, /Vivian Park/);
  assert.match(river, /Provo River corridor/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /quiet hours/i);
  assert.match(river, /public access/i);
  assert.match(river, /private lots/i);
  assert.doesNotMatch(river, /fenced yard|fenced lawn|pool table|arcade|casita|pergola|covered porch|stone fireplace|brick fireplace|game room/i);

  const ranch = anglingBaseCamp('ranch');
  assert.match(ranch, /Lindon foothills/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /brick fireplace hearth/i);
  assert.match(ranch, /fenced lawn/i);
  assert.doesNotMatch(ranch, /sauna|riverbank|riverfront|septic|\bev\b|heated game garage|covered porch|stone fireplace|Vivian Park/i);

  const lindon = anglingBaseCamp('lindon');
  assert.match(lindon, /Lindon valley/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /stone fireplace/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|swimwear|riverbank|riverfront|game room|pergola|casita|brick fireplace|heated game garage/i);

  const together = anglingBaseCamp('together');
  assert.match(together, /River House and the Ranch House only/);
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /pergola hot tub/i);
  assert.match(together, /detached casita/i);
  assert.match(together, /brick fireplace hearth/i);
  assert.match(together, /fenced lawn/i);
  assert.doesNotMatch(together, /covered porch|stone fireplace|game room/i);

  const riverHtml = render('river', 7);
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.doesNotMatch(riverHtml, /fenced yard|fenced lawn|pool table|arcade|covered porch|stone fireplace/i);

  const ranchHtml = render('ranch', 7);
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /fenced lawn/i);
  assert.match(ranchHtml, /detached casita/i);
  assert.doesNotMatch(ranchHtml, /sauna|riverbank|riverfront|septic|\bev\b|heated game garage|covered porch|stone fireplace/i);

  const lindonHtml = render('lindon', 7);
  assert.match(lindonHtml, /covered porch/i);
  assert.match(lindonHtml, /fenced yard/i);
  assert.match(lindonHtml, /stone fireplace/i);
  assert.doesNotMatch(lindonHtml, /hot tub|sauna|swimwear|riverbank|riverfront|game room/i);

  const togetherHtml = render('together', 7);
  assert.match(togetherHtml, /Lindon House is not part of this stay/);
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /fenced lawn/i);
  assert.doesNotMatch(togetherHtml, /covered porch|stone fireplace/i);
});

test('Lindon packing list omits swimwear and soak gear the other houses keep', () => {
  assert.equal(anglingChecks('lindon').some((item) => item.id === 'soak'), false);
  for (const house of ['river', 'ranch', 'together'] as const) {
    const soak = anglingChecks(house).find((item) => item.id === 'soak');
    assert.ok(soak, house);
    assert.match(`${soak?.label} ${soak?.detail}`, /swimwear/i);
  }
  assert.match(anglingChecks('river').map((item) => item.detail).join(' '), /barrel sauna/i);
  assert.match(anglingChecks('ranch').map((item) => item.detail).join(' '), /pergola hot tub/i);
  assert.doesNotMatch(anglingChecks('ranch').map((item) => item.detail).join(' '), /sauna/i);
  const lindonLines = anglingChecks('lindon').map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.doesNotMatch(lindonLines, /swimwear|hot tub|sauna/i);
  assert.match(lindonLines, /Clean, Drain, Dry/);
  assert.match(lindonLines, /wildlife\.utah\.gov/);

  const forced = formatAnglersDaySheet({
    house: 'lindon',
    checklist: { soak: true, license: true },
    note: 'Pack swimwear for the hot tub and the barrel sauna.',
  });
  assert.doesNotMatch(forced, /swimwear|hot tub|sauna/i);
  assert.match(forced, /Utah DWR license plan: packed/);
  assert.doesNotMatch(render('lindon', 6), /swimwear|hot tub|sauna/i);
  assert.match(render('river', 6), /swimwear/i);
  assert.match(render('ranch', 6), /swimwear/i);
});

test('license, wading, and stewardship notices are on every screen and every sheet', () => {
  for (const house of ANGLING_HOUSES) {
    for (const month of [1, 4, 8, 10, 12]) {
      const html = render(house, month);
      assert.equal(html.includes(ANGLING_LICENSE_NOTICE), true, `${house} ${month} license`);
      assert.equal(html.includes(ANGLING_WADING_NOTICE), true, `${house} ${month} wading`);
      assert.equal(html.includes(ANGLING_STEWARDSHIP_NOTICE), true, `${house} ${month} stewardship`);
      const sheet = formatAnglersDaySheet(defaultAnglingPlan(house, month));
      assert.equal(sheet.includes(ANGLING_LICENSE_NOTICE), true, `${house} ${month} sheet license`);
      assert.equal(sheet.includes(ANGLING_WADING_NOTICE), true, `${house} ${month} sheet wading`);
      assert.equal(sheet.includes(ANGLING_STEWARDSHIP_NOTICE), true, `${house} ${month} sheet stewardship`);
      assert.match(sheet, /wildlife\.utah\.gov/);
      assert.match(sheet, /12\+/);
      assert.match(sheet, /Clean, Drain, Dry/);
      assert.match(sheet, /redds/i);
      assert.match(sheet, /never wade alone/i);
      assert.match(sheet, /cold-water shock/i);
    }
  }
  const bare = formatAnglersDaySheet();
  assert.equal(bare.includes(ANGLING_LICENSE_NOTICE), true);
  assert.equal(bare.includes(ANGLING_WADING_NOTICE), true);
  assert.equal(bare.includes(ANGLING_STEWARDSHIP_NOTICE), true);
});

test('published copy invents no prices, phones, ratings, booking pushes, or street addresses', () => {
  for (const house of ANGLING_HOUSES) {
    const problems = anglingPublishIssues(anglingPublishedCorpus(house));
    assert.deepEqual(problems, [], `${house} corpus: ${problems.join(',')}`);
    const htmlProblems = anglingPublishIssues(render(house, 8));
    assert.deepEqual(htmlProblems, [], `${house} html: ${htmlProblems.join(',')}`);
  }
  assert.doesNotMatch(uiSource, BOOKING);
  assert.doesNotMatch(uiSource, PHONE);
  assert.doesNotMatch(uiSource, /\$\d/);
  assert.doesNotMatch(render('together', 6), /book now|instantly book|pay now|we will charge|star rating|rated \d/i);
  assert.match(ANGLING_LICENSE_NOTICE, /wildlife\.utah\.gov/);
  assert.match(ANGLING_WADING_NOTICE, /live river-flow/i);
  assert.match(ANGLING_STEWARDSHIP_NOTICE, /aquatic invasive/i);
});

test('map links are Google search queries without a street address or a phone', () => {
  assert.equal(ANGLING_REACHES.length, 4);
  assert.deepEqual(
    ANGLING_REACHES.map((reach) => reach.name),
    [
      'Lower Provo Canyon public access',
      'Middle Provo tailwater',
      'Deer Creek / Jordanelle shoreline',
      'High-canyon summer streams',
    ],
  );
  for (const reach of ANGLING_REACHES) {
    const url = new URL(reach.mapUrl);
    assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), reach.mapQuery);
    assert.equal(reach.mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.equal(anglingPublishIssues(`${reach.mapQuery}\n${reach.mapUrl}`).join(','), '');
    assert.doesNotMatch(reach.mapQuery, /\d{1,5}\s+\w+\s+(?:street|st|avenue|ave|road|rd|drive|dr)\b/i);
  }
  const high = ANGLING_REACHES.find((reach) => reach.id === 'high-canyon');
  assert.match(high?.summary ?? '', /seasonal access/i);
  assert.match(high?.summary ?? '', /Mirror Lake Highway/);
  assert.match(high?.seasonNote ?? '', /seasonal-access caveat/i);
  const html = render('together', 7);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\//);
});

test('scrubAnglingNote strips secrets, prices, phones, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  const dirty = `Meet Ada at ada@example.com or 801-555-0199 or (801) 555-0100 or 801.555.0110 or +18015550120. Fee is ${dollar}48 and 25 dollars and USD 15. Door code 4455. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating and rated 4.8.`;
  for (const house of ANGLING_HOUSES) {
    const clean = scrubAnglingNote(house, dirty);
    assert.deepEqual(anglingPublishIssues(clean), [], house);
    assert.doesNotMatch(clean, /ada@example|alpine|4455|star|rated|book now|instantly book|pay now|we will charge/i);
    assert.equal(clean.includes(dollar), false, house);
    assert.equal(scrubAnglingNote(house, clean), clean, house);
  }
  assert.equal(scrubAnglingNote('river', 'Bring the blue dry bag after breakfast.'), 'Bring the blue dry bag after breakfast.');
  assert.match(scrubAnglingNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /barrel sauna/i);
  assert.match(scrubAnglingNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /heated game garage/i);
  assert.doesNotMatch(scrubAnglingNote('river', 'Dry gear on the fenced yard by the pool table and arcade.'), /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(scrubAnglingNote('ranch', 'Warm up in the barrel sauna on the riverbank. The EV charger and the septic are not here.'), /sauna|riverbank|ev charger|septic/i);
  assert.match(scrubAnglingNote('ranch', 'Air gear on the fenced lawn, then the pergola hot tub.'), /fenced lawn/i);
  assert.match(scrubAnglingNote('ranch', 'Rest in the detached casita.'), /casita/i);
  assert.doesNotMatch(
    scrubAnglingNote('lindon', 'Then the hot tub and the barrel sauna and swimwear and the game room on the riverfront.'),
    /hot tub|sauna|swimwear|game room|riverfront/i,
  );
  assert.match(scrubAnglingNote('lindon', 'Dry boots on the covered porch by the stone fireplace.'), /covered porch/i);
  assert.match(scrubAnglingNote('lindon', 'Dry boots on the covered porch by the stone fireplace.'), /stone fireplace/i);
  assert.match(scrubAnglingNote('together', 'Use the heated game garage, the barrel sauna, and the fenced lawn.'), /heated game garage/i);
  assert.match(scrubAnglingNote('together', 'Use the heated game garage, the barrel sauna, and the fenced lawn.'), /barrel sauna/i);
  assert.match(scrubAnglingNote('together', 'Use the heated game garage, the barrel sauna, and the fenced lawn.'), /fenced lawn/i);
  assert.doesNotMatch(
    scrubAnglingNote('together', 'Wait on the covered porch at the Lindon House by the stone fireplace.'),
    /covered porch|lindon house|stone fireplace/i,
  );
  assert.equal(scrubAnglingNote('river', 12), '');
  assert.equal(scrubAnglingNote('river', 'Book now.', 0), '');
  assert.equal(scrubAnglingNote('river', '   '), '');
});

test('plans persist per house and recover from corrupt JSON', () => {
  for (const house of ANGLING_HOUSES) {
    assert.equal(anglingStorageKey(house), `${ANGLING_STORAGE_PREFIX}:${house}`);
  }
  assert.equal(anglingStorageKey('nope'), `${ANGLING_STORAGE_PREFIX}:together`);

  const store = memoryStorage();
  const river = saveAnglingPlan(store, {
    house: 'river',
    reachIds: ['lower-provo', 'not-a-reach', 'lower-provo', 'high-canyon'],
    anglers: SLEEPS.river + SLEEPS.lindon,
    style: 'dawn_patrol',
    season: 'winter',
    checklist: { license: true, redds: true, soak: true },
    note: 'Fee $48. Call 801-555-0199. Book now. Fenced yard.',
  });
  assert.equal(river.anglers, SLEEPS.river);
  assert.deepEqual(river.reachIds, ['lower-provo', 'high-canyon']);
  assert.equal(river.style, 'dawn_patrol');
  assert.equal(river.season, 'winter');
  assert.equal(river.checklist.license, true);
  assert.equal(river.checklist.redds, true);
  assert.equal(river.checklist.soak, true);
  assert.equal(river.checklist.flow, false);
  assert.doesNotMatch(river.note, /fenced yard|book now|801/i);
  assert.equal(river.note.includes('$'), false);

  saveAnglingPlan(store, {
    house: 'ranch',
    reachIds: ['reservoir-shore'],
    anglers: 3,
    season: 'spring',
    style: 'shore_family',
    note: 'Shore backup if the canyon is high.',
  });
  const rawRiver = store.getItem(`${ANGLING_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('lower-provo'), true);
  assert.equal(rawRiver?.includes('$'), false);
  assert.doesNotMatch(rawRiver ?? '', PHONE);
  assert.equal(store.getItem(`${ANGLING_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${ANGLING_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadAnglingPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.plan.season, 'winter');
  assert.equal(loadedRiver.plan.checklist.license, true);
  const loadedRanch = loadAnglingPlan(store, 'ranch', 8);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.plan.reachIds, ['reservoir-shore']);
  assert.equal(loadedRanch.plan.note, 'Shore backup if the canyon is high.');
  assert.equal(loadedRanch.plan.season, 'spring');

  store.setItem(`${ANGLING_STORAGE_PREFIX}:lindon`, '{');
  assert.equal(loadAnglingPlan(store, 'lindon', 4).saved, false);
  assert.equal(loadAnglingPlan(store, 'lindon', 4).plan.season, 'spring');
  assert.equal(loadAnglingPlan(store, 'lindon', 4).plan.house, 'lindon');
  store.setItem(`${ANGLING_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadAnglingPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${ANGLING_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadAnglingPlan(store, 'lindon', 9).saved, false);
  store.setItem(
    `${ANGLING_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', reachIds: ['reservoir-shore'], note: 'wrong house' }),
  );
  assert.equal(loadAnglingPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadAnglingPlan(store, 'lindon', 3).plan.house, 'lindon');
  store.setItem(`${ANGLING_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 2, house: 'lindon', reachIds: ['lower-provo'] }));
  assert.equal(loadAnglingPlan(store, 'lindon', 3).saved, false);
  store.setItem(`${ANGLING_STORAGE_PREFIX}:lindon`, 'x'.repeat(ANGLING_STORAGE_LIMIT + 1));
  assert.equal(loadAnglingPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadAnglingPlan(store, 'river', 8).saved, true);

  const throwing: AnglingStorage = {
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
  assert.equal(loadAnglingPlan(throwing, 'ranch', 1).saved, false);
  assert.equal(saveAnglingPlan(throwing, { house: 'ranch', anglers: 2 }).house, 'ranch');
  assert.equal(resetAnglingPlan(throwing, 'ranch', 1).season, 'winter');

  const reset = resetAnglingPlan(store, 'river', 8);
  assert.equal(store.getItem(`${ANGLING_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.season, 'summer');
  assert.deepEqual(reset.reachIds, []);
  assert.equal(store.getItem(`${ANGLING_STORAGE_PREFIX}:ranch`)?.includes('reservoir-shore'), true);
  assert.equal(loadAnglingPlan(store, 'ranch', 1).plan.season, 'spring');
});

test("the day sheet carries the plan, the published stay clock, and the notices", () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const clock = anglingStayClock(house);
    assert.equal(clock.checkIn, houseStay(house).checkIn);
    assert.equal(clock.checkOut, houseStay(house).checkOut);
    assert.equal(clock.quietHours, quietHoursSentence(house));
    assert.ok(clock.quietHours.length > 0);
    const html = render(house, 6);
    assert.equal(html.includes(clock.checkIn), true, house);
    assert.equal(html.includes(clock.checkOut), true, house);
    assert.equal(html.includes(clock.quietHours), true, house);
    const sheet = formatAnglersDaySheet(defaultAnglingPlan(house, 6));
    assert.equal(sheet.includes(clock.checkIn), true, `${house} sheet in`);
    assert.equal(sheet.includes(clock.checkOut), true, `${house} sheet out`);
    assert.equal(sheet.includes(clock.quietHours), true, `${house} sheet quiet`);
    assert.equal(sheet.includes(anglingBaseCamp(house)), true, house);
  }
  const together = anglingStayClock('together');
  assert.equal(together.checkIn, houseStay('river').checkIn);
  assert.equal(together.checkOut, houseStay('ranch').checkOut);
  assert.equal(together.quietHours, quietHoursSentence('river'));
  assert.equal(together.quietHours, quietHoursSentence('ranch'));

  const sheet = formatAnglersDaySheet({
    house: 'river',
    reachIds: ['middle-provo', 'reservoir-shore'],
    anglers: 6,
    style: 'self_guided_wade',
    season: 'summer',
    checklist: { flow: true, wading_belt: true, clean_drain_dry: false },
    note: 'Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. Fenced yard after.',
  });
  assert.match(sheet, /Angler's Day Sheet/);
  assert.match(sheet, /House: River House/);
  assert.match(sheet, /Season: Summer/);
  assert.match(sheet, /Style: Self-guided wade/);
  assert.match(sheet, /Anglers: 6/);
  assert.match(sheet, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(sheet, /Middle Provo tailwater/);
  assert.match(sheet, /Deer Creek \/ Jordanelle shoreline/);
  assert.match(sheet, /Live flow checked: packed/);
  assert.match(sheet, /Wading belt: packed/);
  assert.match(sheet, /Clean, Drain, Dry: still to pack/);
  assert.match(sheet, /heated game garage/);
  assert.equal(sheet.includes(ANGLING_LICENSE_NOTICE), true);
  assert.doesNotMatch(sheet, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.match(formatAnglersDaySheet(defaultAnglingPlan('lindon', 6)), /None chosen yet/);
  assert.match(formatAnglersDaySheet(defaultAnglingPlan('lindon', 6)), /None yet/);
});

test('SSR renders all four stay scopes from the angling guide root', () => {
  for (const house of ANGLING_HOUSES) {
    const html = render(house, 7);
    const cap = anglingSleepCap(house);
    assert.match(html, /data-bot="provo-river-angling-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="summer"/);
    assert.match(html, /data-style="shore_family"/);
    assert.match(html, new RegExp(`data-sleep-cap="${cap}"`));
    assert.match(html, new RegExp(`data-storage-key="${ANGLING_STORAGE_PREFIX}:${house}"`));
    assert.match(html, /data-bot="provo-river-angling-notice"/);
    assert.match(html, /data-bot="provo-river-angling-license"/);
    assert.match(html, /data-bot="provo-river-angling-wading"/);
    assert.match(html, /data-bot="provo-river-angling-stewardship"/);
    assert.match(html, /data-bot="provo-river-angling-copy"/);
    assert.match(html, /data-bot="provo-river-angling-reset"/);
    assert.match(html, /data-bot="provo-river-angling-sheet"/);
    assert.match(html, /Copy Angler(?:'|&#x27;)s Day Sheet/);
    assert.match(html, /Utah DWR license plan/);
    assert.match(html, /Clean, Drain, Dry/);
    for (const reach of ANGLING_REACHES) {
      assert.match(html, new RegExp(`data-bot="provo-river-reach-${reach.id}"`));
      assert.match(html, new RegExp(`data-bot="provo-river-map-${reach.id}"`));
    }
    for (const style of ANGLING_STYLES) {
      assert.match(html, new RegExp(`data-bot="provo-river-style-${style}"`));
    }
  }
  const fallback = renderToStaticMarkup(createElement(ProvoRiverAnglingGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-season="summer"/);
  assert.match(fallback, /Lindon House is not part of this stay/);
  const invalid = renderToStaticMarkup(
    createElement(ProvoRiverAnglingGuide, { house: 'nope' as AnglingHouseScope, month: 2 }),
  );
  assert.match(invalid, /data-house="together"/);
  assert.match(invalid, /data-season="winter"/);
  assert.equal(resolveAnglingHouse('nope'), 'together');
  assert.match(render('ranch', 1), /data-season="winter"/);
  assert.match(render('lindon', 5), /data-season="spring"/);
  assert.match(render('river', 11), /data-season="autumn"/);
});

test('experience styles and water reaches match the guest planner', () => {
  assert.deepEqual([...ANGLING_STYLES], ['beginner_guided', 'self_guided_wade', 'shore_family', 'dawn_patrol']);
  assert.equal(ANGLING_HOUSES.length, 4);
  const beginner = formatAnglersDaySheet({ house: 'together', style: 'beginner_guided', month: 7 });
  assert.match(beginner, /Utah-licensed guide/);
  assert.doesNotMatch(beginner, BOOKING);
  const shore = formatAnglersDaySheet({ house: 'lindon', style: 'shore_family', season: 'spring' });
  assert.match(shore, /Bank and shoreline/);
  assert.match(shore, /runoff/i);
  const dawn = formatAnglersDaySheet({ house: 'river', style: 'dawn_patrol', season: 'winter' });
  assert.match(dawn, /midday tailwater/i);
  assert.match(dawn, /Quiet hours/);
  assert.equal(formatAnglersDaySheet({ house: 'ranch', style: 'not-a-style' }).includes('Shore and family'), true);
});
