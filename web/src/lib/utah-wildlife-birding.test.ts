import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahWildlifeBirdingGuide } from '../components/UtahWildlifeBirdingGuide.tsx';
import {
  BIRDING_ETHICS_NOTICE,
  BIRDING_ETHICS_TITLE,
  BIRDING_SCOPE_PARTY,
  BIRDING_SEASON_FALLBACK,
  BIRDING_SEASON_GUIDE,
  BIRDING_SHEET_TITLE,
  BIRDING_SITES,
  BIRDING_STORAGE_LIMIT,
  BIRDING_STORAGE_PREFIX,
  birdingChecks,
  birdingHousePrep,
  birdingMapSearchUrl,
  birdingOptics,
  birdingPublishedCorpus,
  birdingPublishIssues,
  birdingSleepCap,
  birdingStayClock,
  birdingStayClockLine,
  birdingStayHouses,
  birdingStorageKey,
  clampBirdingGroup,
  defaultBirdingPlan,
  formatBirdingDaySheet,
  loadBirdingPlan,
  monthToBirdingSeason,
  prepareBirdingPlan,
  resetBirdingPlan,
  resolveBirdingHouse,
  resolveBirdingSeason,
  saveBirdingPlan,
  scrubBirdingNote,
  toggleBirdingCheck,
  toggleBirdingSite,
  visibleBirdingSites,
  type BirdingHouseScope,
  type BirdingStorage,
} from './utah-wildlife-birding.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-wildlife-birding.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(
  fileURLToPath(new URL('../components/UtahWildlifeBirdingGuide.tsx', import.meta.url)),
  'utf8',
);

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;

function memoryStore(): BirdingStorage & { data: Map<string, string> } {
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

function render(house: BirdingHouseScope, month?: number): string {
  return renderToStaticMarkup(
    createElement(UtahWildlifeBirdingGuide, month === undefined ? { house } : { house, month }),
  );
}

function checkText(house: BirdingHouseScope, group = 3): string {
  return birdingChecks(house, group)
    .map((item) => `${item.label} ${item.detail}`)
    .join('\n');
}

test('month maps to migration windows and autumn carries WMA hunting-season awareness', () => {
  for (const month of [12, 1, 2]) assert.equal(monthToBirdingSeason(month), 'winter_eagles_and_waterfowl', `month ${month}`);
  for (const month of [3, 4, 5]) assert.equal(monthToBirdingSeason(month), 'spring_flyway_migration', `month ${month}`);
  for (const month of [6, 7, 8]) assert.equal(monthToBirdingSeason(month), 'summer_alpine_songbirds_and_moose', `month ${month}`);
  for (const month of [9, 10, 11]) {
    assert.equal(monthToBirdingSeason(month), 'autumn_migration_and_wma_awareness', `month ${month}`);
  }

  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToBirdingSeason(month), BIRDING_SEASON_FALLBACK, String(month));
  }
  assert.equal(BIRDING_SEASON_FALLBACK, 'summer_alpine_songbirds_and_moose');
  assert.equal(monthToBirdingSeason(), 'summer_alpine_songbirds_and_moose');
  assert.equal(resolveBirdingSeason('winter_eagles_and_waterfowl', 7), 'winter_eagles_and_waterfowl');
  assert.equal(resolveBirdingSeason('nope', 10), 'autumn_migration_and_wma_awareness');

  const winter = BIRDING_SEASON_GUIDE.winter_eagles_and_waterfowl;
  assert.match(winter.detail, /December through February/);
  assert.match(winter.detail, /bald eagles/);
  assert.match(winter.detail, /golden eagles/);
  assert.match(winter.detail, /Deer Creek/);
  assert.match(winter.detail, /open-water/);
  assert.match(winter.detail, /Utah DWR/);
  assert.match(winter.detail, /high-visibility/);

  const spring = BIRDING_SEASON_GUIDE.spring_flyway_migration;
  assert.match(spring.detail, /March through May/);
  assert.match(spring.detail, /flyway migration/);
  assert.match(spring.detail, /Provo River Delta/);
  assert.match(spring.detail, /Powell Slough/);

  const summer = BIRDING_SEASON_GUIDE.summer_alpine_songbirds_and_moose;
  assert.match(summer.detail, /June through August/);
  assert.match(summer.detail, /alpine songbird/);
  assert.match(summer.detail, /moose/);
  assert.match(summer.detail, /Cascade Springs/);
  assert.match(summer.detail, /can charge/);

  const autumn = BIRDING_SEASON_GUIDE.autumn_migration_and_wma_awareness;
  assert.match(autumn.span, /September through November/);
  assert.match(autumn.detail, /WMA awareness/);
  assert.match(autumn.detail, /Utah DWR/);
  assert.match(autumn.detail, /waterfowl hunting/);
  assert.match(autumn.detail, /high-visibility/);
  assert.match(autumn.detail, /Powell Slough/);
  assert.match(autumn.detail, /muddy/);
  assert.equal(autumn.id, 'autumn_migration_and_wma_awareness');
});

test('group size clamps to SLEEPS and SLEEPS_TOGETHER, and together is River plus Ranch', () => {
  assert.match(LIB_SOURCE, /import \{ SLEEPS, SLEEPS_TOGETHER, houseStay \} from '\.\/house-stay'/);
  assert.match(LIB_SOURCE, /import \{ quietHoursSentence \} from '\.\/house-rules'/);
  assert.match(LIB_SOURCE, /import type \{ HouseId \} from '\.\/market\/types'/);
  assert.match(LIB_SOURCE, /houseStay\(/);
  assert.match(LIB_SOURCE, /quietHoursSentence\(/);
  assert.match(LIB_SOURCE, /SLEEPS_TOGETHER/);
  assert.doesNotMatch(LIB_SOURCE, /sleeps\s+\d+/i);
  assert.doesNotMatch(UI_SOURCE, /sleeps\s+\d+/i);
  assert.equal(LIB_SOURCE.includes('4:00'), false);
  assert.equal(UI_SOURCE.includes('4:00'), false);
  assert.equal(LIB_SOURCE.includes('10 PM'), false);
  assert.equal(UI_SOURCE.includes('10 PM'), false);

  assert.equal(birdingSleepCap('river'), SLEEPS.river);
  assert.equal(birdingSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(birdingSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(birdingSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(birdingSleepCap('together') < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(resolveBirdingHouse('nope'), 'together');
  assert.equal(birdingSleepCap('nope'), SLEEPS_TOGETHER);
  assert.deepEqual([...birdingStayHouses('together')], ['river', 'ranch']);
  assert.equal(birdingStayHouses('together').includes('lindon'), false);
  assert.deepEqual([...birdingStayHouses('lindon')], ['lindon']);
  assert.deepEqual([...birdingStayHouses('river')], ['river']);
  assert.deepEqual([...birdingStayHouses('ranch')], ['ranch']);

  for (const house of HOUSES) {
    const cap = birdingSleepCap(house);
    assert.equal(clampBirdingGroup(house, 0), 1);
    assert.equal(clampBirdingGroup(house, -3), 1);
    assert.equal(clampBirdingGroup(house, 1.9), 1);
    assert.equal(clampBirdingGroup(house, Number.NaN), 1);
    assert.equal(clampBirdingGroup(house, Number.POSITIVE_INFINITY), 1);
    assert.equal(clampBirdingGroup(house, 'nope'), 1);
    assert.equal(clampBirdingGroup(house, ''), 1);
    assert.equal(clampBirdingGroup(house, cap + 5), cap);
    assert.equal(clampBirdingGroup(house, String(cap + 5)), cap);
    const plan = prepareBirdingPlan({ house, groupSize: cap + SLEEPS.lindon, note: 'Dawn dippers' }, 7);
    assert.equal(plan.groupSize, cap);
    assert.equal(plan.house, house);
    assert.equal(birdingOptics(cap).binoculars, cap);
    assert.equal(birdingOptics(cap).layers, cap);
    assert.equal(birdingOptics(cap).scopes, Math.max(1, Math.ceil(cap / BIRDING_SCOPE_PARTY)));
    const sheet = formatBirdingDaySheet(plan, 7);
    assert.equal(sheet.includes(`Group: ${cap}`), true);
    assert.equal(sheet.includes(`Overnight cap: ${cap}`), true);
    assert.equal(sheet.includes(`Binoculars: ${cap}`), true);

    const anchor = house === 'together' ? 'river' : house;
    const clock = birdingStayClock(house);
    assert.equal(clock.checkIn, houseStay(anchor).checkIn);
    assert.equal(clock.checkOut, houseStay(anchor).checkOut);
    assert.equal(clock.quietHours, quietHoursSentence(anchor));
    if (house === 'together') {
      assert.equal(clock.checkIn, houseStay('ranch').checkIn);
      assert.equal(clock.quietHours, quietHoursSentence('ranch'));
    }
    const line = birdingStayClockLine(house);
    assert.equal(line.includes(houseStay(anchor).checkIn), true);
    assert.equal(line.includes(houseStay(anchor).checkOut), true);
    assert.equal(line.includes(quietHoursSentence(anchor)), true);
    assert.equal(birdingHousePrep(house).includes(quietHoursSentence(anchor)), true);
  }

  assert.equal(clampBirdingGroup('river', 4.9), 4);
});

test('River staging uses the heated game garage, hot tub, and barrel sauna, and omits the fenced yard', () => {
  const prep = birdingHousePrep('river');
  assert.match(prep, /Provo Canyon/);
  assert.match(prep, /Provo River/);
  assert.match(prep, /Vivian Park/);
  assert.match(prep, /American dippers/);
  assert.match(prep, /belted kingfishers/);
  assert.match(prep, /ospreys/);
  assert.match(prep, /mule deer/);
  assert.match(prep, /heated game garage/);
  assert.match(prep, /binoculars/);
  assert.match(prep, /spotting scopes/);
  assert.match(prep, /hot tub/);
  assert.match(prep, /barrel sauna/);
  assert.match(prep, /quiet hours/i);
  assert.equal(prep.includes(quietHoursSentence('river')), true);
  assert.doesNotMatch(prep, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|coffee station|covered porch|game room|Lindon House/);

  const checks = checkText('river');
  assert.match(checks, /heated game garage/);
  assert.match(checks, /barrel sauna/);
  assert.match(checks, /hot tub/);
  assert.match(checks, /swimwear/);
  assert.doesNotMatch(checks, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|coffee station|covered porch|game room/);
  assert.equal(birdingChecks('river').some((item) => item.id === 'warm_return'), true);
  assert.equal(birdingChecks('river').some((item) => item.id === 'hearth'), false);

  const kept = prepareBirdingPlan({ house: 'river', checklist: { hearth: true, warm_return: true } }, 1);
  assert.equal(kept.checklist.hearth, false);
  assert.equal(kept.checklist.warm_return, true);

  const sheet = formatBirdingDaySheet({ house: 'river', note: 'fenced yard pool table arcade', groupSize: 3 }, 1);
  assert.match(sheet, /hot tub/);
  assert.match(sheet, /barrel sauna/);
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /American dippers/);
  assert.equal(sheet.startsWith(BIRDING_SHEET_TITLE), true);
  assert.doesNotMatch(sheet, /fenced yard|pool table|arcade/);
});

test('Ranch staging uses the fenced yard, pergola hot tub, brick fireplace, and detached casita, and omits the sauna', () => {
  const prep = birdingHousePrep('ranch');
  assert.match(prep, /Lindon foothills/);
  assert.match(prep, /Powell Slough/);
  assert.match(prep, /Provo River Delta/);
  assert.match(prep, /Utah Lake/);
  assert.match(prep, /foothill songbirds/);
  assert.match(prep, /fenced yard/);
  assert.match(prep, /brick fireplace/);
  assert.match(prep, /pergola hot tub/);
  assert.match(prep, /detached casita/);
  assert.equal(prep.includes(quietHoursSentence('ranch')), true);
  assert.doesNotMatch(prep, /barrel sauna|\bsauna\b|riverfront|riverbank|river bank|river frontage|heated game garage|covered porch|stone fireplace|coffee station|game room|Lindon House|swimwear/);

  const checks = checkText('ranch');
  assert.match(checks, /fenced yard/);
  assert.match(checks, /pergola hot tub/);
  assert.match(checks, /brick fireplace/);
  assert.match(checks, /detached casita/);
  assert.match(checks, /swimwear/);
  assert.doesNotMatch(checks, /sauna|riverbank|riverfront|heated game garage|covered porch|stone fireplace|coffee station/);

  const soaked = scrubBirdingNote('ranch', 'barrel sauna and pergola hot tub');
  assert.match(soaked, /pergola hot tub/);
  assert.doesNotMatch(soaked, /sauna/);

  const sheet = formatBirdingDaySheet({ house: 'ranch', note: 'barrel sauna on the riverbank', groupSize: 3 }, 5);
  assert.match(sheet, /pergola hot tub/);
  assert.match(sheet, /brick fireplace/);
  assert.match(sheet, /detached casita/);
  assert.match(sheet, /fenced yard/);
  assert.match(sheet, /foothill songbirds/);
  assert.doesNotMatch(sheet, /sauna|riverbank|riverfront|river bank/);
});

test('Lindon staging uses the covered porch and stone fireplace, and omits hot tub, sauna, and swimwear', () => {
  const prep = birdingHousePrep('lindon');
  assert.match(prep, /The Lindon House is in Lindon/);
  assert.match(prep, /Powell Slough/);
  assert.match(prep, /Provo River Delta/);
  assert.match(prep, /Utah Lake shore/);
  assert.match(prep, /kitchen/);
  assert.match(prep, /coffee station/);
  assert.match(prep, /covered porch/);
  assert.match(prep, /fenced yard/);
  assert.match(prep, /stone fireplace/);
  assert.match(prep, /thermos/);
  assert.equal(prep.includes(quietHoursSentence('lindon')), true);
  assert.doesNotMatch(prep, /hot tub|sauna|swimwear|game room|heated game garage|pergola|casita|brick fireplace/);

  const checks = checkText('lindon');
  assert.match(checks, /covered porch/);
  assert.match(checks, /stone fireplace/);
  assert.match(checks, /coffee station/);
  assert.match(checks, /fenced yard/);
  assert.match(checks, /kitchen/);
  assert.doesNotMatch(checks, /swimwear|hot tub|sauna|game room|heated game garage|pergola|casita/);
  assert.equal(birdingChecks('lindon').some((item) => item.id === 'warm_return'), false);
  assert.equal(birdingChecks('lindon').some((item) => item.id === 'hearth'), true);

  const kept = prepareBirdingPlan({ house: 'lindon', checklist: { warm_return: true, binoculars: true, hearth: true } }, 8);
  assert.equal(kept.checklist.warm_return, false);
  assert.equal(kept.checklist.binoculars, true);
  assert.equal(kept.checklist.hearth, true);
  assert.equal(toggleBirdingCheck(kept, 'warm_return').checklist.warm_return, false);

  const sheet = formatBirdingDaySheet(
    { house: 'lindon', note: 'Pack swimwear for the hot tub and barrel sauna in the game room', groupSize: 3 },
    8,
  );
  assert.match(sheet, /covered porch/);
  assert.match(sheet, /stone fireplace/);
  assert.match(sheet, /coffee station/);
  assert.match(sheet, /fenced yard/);
  assert.match(sheet, /kitchen/);
  assert.doesNotMatch(sheet, /swimwear|hot tub|sauna|game room/);
});

test('together pairs River and Ranch and leaves the Lindon House out', () => {
  assert.deepEqual([...birdingStayHouses('together')], ['river', 'ranch']);
  assert.equal(birdingStayHouses('together').includes('lindon'), false);
  const prep = birdingHousePrep('together');
  assert.match(prep, /River House/);
  assert.match(prep, /Ranch House/);
  assert.match(prep, /not part of this stay/);
  assert.match(prep, /heated game garage/);
  assert.match(prep, /barrel sauna/);
  assert.match(prep, /hot tub/);
  assert.match(prep, /fenced yard/);
  assert.match(prep, /pergola hot tub/);
  assert.match(prep, /brick fireplace/);
  assert.match(prep, /detached casita/);
  assert.match(prep, /American dippers/);
  assert.match(prep, /foothill songbirds/);
  assert.match(prep, /quiet hours/i);
  assert.doesNotMatch(prep, /coffee station|covered porch|stone fireplace|game room|swimwear/);
  assert.doesNotMatch(prep, /The Lindon House is in Lindon/);

  const checks = checkText('together');
  assert.match(checks, /heated game garage/);
  assert.match(checks, /barrel sauna/);
  assert.match(checks, /pergola hot tub/);
  assert.match(checks, /brick fireplace/);
  assert.match(checks, /detached casita/);
  assert.match(checks, /swimwear/);
  assert.doesNotMatch(checks, /coffee station|covered porch|stone fireplace|game room/);
  assert.equal(birdingChecks('together').some((item) => item.id === 'hearth'), false);

  const sheet = formatBirdingDaySheet(
    {
      house: 'together',
      note: 'Meet at the Lindon House coffee station on the covered porch by the stone fireplace',
      groupSize: 5,
    },
    6,
  );
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /pergola hot tub/);
  assert.match(sheet, /not part of this stay/);
  assert.doesNotMatch(sheet, /coffee station|covered porch|stone fireplace/);
  assert.equal(sheet.includes('Lindon House is not part of this stay'), true);
});

test('wildlife ethics, moose distance, and Utah DWR hunting notice are in every sheet and every view', () => {
  assert.equal(BIRDING_ETHICS_TITLE, 'Ethical Wildlife & Wetlands Safety');
  assert.match(BIRDING_ETHICS_NOTICE, /Stay well back from moose, mule deer, and nesting birds/);
  assert.match(BIRDING_ETHICS_NOTICE, /willow creeks/);
  assert.match(BIRDING_ETHICS_NOTICE, /calves/);
  assert.match(BIRDING_ETHICS_NOTICE, /can charge if crowded/);
  assert.match(BIRDING_ETHICS_NOTICE, /Never feed or bait wildlife/);
  assert.match(BIRDING_ETHICS_NOTICE, /pets leashed/);
  assert.match(BIRDING_ETHICS_NOTICE, /nesting marshes/);
  assert.match(BIRDING_ETHICS_NOTICE, /Utah DWR/);
  assert.match(BIRDING_ETHICS_NOTICE, /seasonal waterfowl hunting dates/);
  assert.match(BIRDING_ETHICS_NOTICE, /high-visibility colors/);
  assert.match(BIRDING_ETHICS_NOTICE, /WMAs in autumn\/winter/);
  assert.match(BIRDING_ETHICS_NOTICE, /private property boundaries/);

  for (const house of HOUSES) {
    for (const month of [1, 4, 7, 10, undefined] as const) {
      const sheet = formatBirdingDaySheet(defaultBirdingPlan(house, month), month);
      assert.equal(sheet.includes(BIRDING_ETHICS_TITLE), true, `${house} ${String(month)} sheet title`);
      assert.equal(sheet.includes(BIRDING_ETHICS_NOTICE), true, `${house} ${String(month)} sheet`);
      assert.equal(sheet.startsWith(BIRDING_SHEET_TITLE), true, `${house} sheet title`);
      const html = render(house, month);
      assert.equal(html.includes('Ethical Wildlife'), true, `${house} ${String(month)} ui title`);
      assert.equal(html.includes('Wetlands Safety'), true, `${house} ${String(month)} ui title tail`);
      assert.equal(html.includes(BIRDING_ETHICS_NOTICE), true, `${house} ${String(month)} ui notice`);
      assert.equal(html.includes('data-bot="utah-wildlife-birding-ethics"'), true, house);
    }
  }
});

test('habitat links are Google Maps searches and nothing else', () => {
  assert.equal(BIRDING_SITES.length, 6);
  const names = BIRDING_SITES.map((site) => site.name);
  assert.equal(names.includes('Provo River Delta Restoration Area'), true);
  assert.equal(names.includes('Powell Slough Waterfowl Management Area'), true);
  assert.equal(names.includes('Vivian Park and Provo River Parkway Riparian Corridor'), true);
  assert.equal(names.includes('Deer Creek Reservoir Shoreline and Provo Canyon Winter Eagle Corridor'), true);
  assert.equal(names.includes('Cascade Springs and Wasatch Mountain State Park Meadows'), true);
  assert.equal(names.includes('Bear River Migratory Bird Refuge'), true);

  const delta = BIRDING_SITES.find((site) => site.id === 'provo-river-delta');
  assert.match(delta?.summary ?? '', /boardwalks/);
  assert.match(delta?.summary ?? '', /viewing towers/);
  assert.match(delta?.summary ?? '', /American white pelicans/);
  assert.match(delta?.summary ?? '', /herons/);
  assert.match(delta?.summary ?? '', /bald eagles/);
  assert.equal(delta?.boardwalk, true);
  assert.equal(delta?.habitat, 'wetlands_boardwalk');

  const slough = BIRDING_SITES.find((site) => site.id === 'powell-slough');
  assert.match(slough?.summary ?? '', /marsh wrens/);
  assert.match(slough?.summary ?? '', /ospreys/);
  assert.match(slough?.seasonNote ?? '', /seasonal mud/);
  assert.match(slough?.seasonNote ?? '', /mosquitoes/);
  assert.match(slough?.seasonNote ?? '', /waterfowl-hunting visibility/);
  assert.equal(slough?.boardwalk, false);

  const vivian = BIRDING_SITES.find((site) => site.id === 'vivian-parkway');
  assert.match(vivian?.summary ?? '', /American dippers/);
  assert.match(vivian?.summary ?? '', /belted kingfishers/);
  assert.match(vivian?.summary ?? '', /mule deer/);
  assert.match(vivian?.summary ?? '', /Year-round/);
  assert.equal(vivian?.boardwalk, true);

  const eagles = BIRDING_SITES.find((site) => site.id === 'deer-creek-eagles');
  assert.match(eagles?.summary ?? '', /bald eagles/);
  assert.match(eagles?.summary ?? '', /golden eagles/);
  assert.match(eagles?.summary ?? '', /open-water/);
  assert.equal(eagles?.habitat, 'canyon_riparian');

  const meadows = BIRDING_SITES.find((site) => site.id === 'cascade-wasatch');
  assert.match(meadows?.summary ?? '', /alpine songbirds/i);
  assert.match(meadows?.summary ?? '', /wild turkeys/);
  assert.match(meadows?.summary ?? '', /hummingbirds/);
  assert.match(meadows?.summary ?? '', /moose/);
  assert.match(meadows?.summary ?? '', /willow/);
  assert.match(meadows?.seasonNote ?? '', /wide distance from moose/);
  assert.equal(meadows?.habitat, 'mountain_meadow');

  const refuge = BIRDING_SITES.find((site) => site.id === 'bear-river-refuge');
  assert.match(refuge?.summary ?? '', /Pacific Flyway/);
  assert.match(refuge?.summary ?? '', /Central Flyway/);
  assert.match(refuge?.summary ?? '', /auto-tour/);
  assert.match(refuge?.seasonNote ?? '', /USFWS/);
  assert.match(refuge?.seasonNote ?? '', /seasonal road and visitor-center conditions/);
  assert.equal(refuge?.habitat, 'flyway_day_trip');

  for (const site of BIRDING_SITES) {
    assert.equal(site.mapUrl, birdingMapSearchUrl(site.mapQuery));
    const url = new URL(site.mapUrl);
    assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), site.mapQuery);
    assert.equal(site.mapUrl.includes('/maps/place'), false);
    assert.equal(site.mapUrl.includes('/maps/dir'), false);
  }

  assert.deepEqual(
    visibleBirdingSites('all', true).map((site) => site.id),
    ['provo-river-delta', 'vivian-parkway'],
  );
  assert.deepEqual(
    visibleBirdingSites('wetlands_boardwalk', true).map((site) => site.id),
    ['provo-river-delta'],
  );
  assert.deepEqual(
    visibleBirdingSites('wetlands_boardwalk', false).map((site) => site.id),
    ['provo-river-delta', 'powell-slough'],
  );
  assert.deepEqual(visibleBirdingSites('canyon_riparian', true).map((site) => site.id), ['vivian-parkway']);
  assert.deepEqual(visibleBirdingSites('mountain_meadow', true).map((site) => site.id), []);
  assert.deepEqual(visibleBirdingSites('flyway_day_trip', false).map((site) => site.id), ['bear-river-refuge']);
  assert.deepEqual(visibleBirdingSites('mountain_meadow', false).map((site) => site.id), ['cascade-wasatch']);

  let plan = defaultBirdingPlan('river', 1);
  plan = toggleBirdingSite(plan, 'vivian-parkway');
  plan = toggleBirdingSite(plan, 'not-a-site');
  plan = toggleBirdingSite(plan, 'bear-river-refuge');
  assert.deepEqual(plan.siteIds, ['vivian-parkway', 'bear-river-refuge']);
  plan = toggleBirdingSite(plan, 'vivian-parkway');
  assert.deepEqual(plan.siteIds, ['bear-river-refuge']);
  const sheet = formatBirdingDaySheet(plan, 1);
  assert.match(sheet, /Bear River Migratory Bird Refuge/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.equal(sheet.includes('Vivian Park and Provo River Parkway'), false);

  const html = render('together', 6);
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? '');
  assert.equal(hrefs.length, BIRDING_SITES.length);
  for (const href of hrefs) {
    const decoded = href.replace(/&amp;/g, '&');
    assert.match(decoded, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  }
  const urls = (html.match(/https?:\/\/[^\s"'<>]+/g) ?? []).filter((url) => !url.startsWith('http://www.w3.org/'));
  assert.ok(urls.length >= BIRDING_SITES.length);
  for (const url of urls) {
    const decoded = url.replace(/&amp;/g, '&');
    assert.match(decoded, /^https:\/\/www\.google\.com\/maps\/search\/\?/);
  }
});

test('published copy invents no fees, phones, hours, ratings, or booking push', () => {
  assert.match(UI_SOURCE, /data-bot="utah-wildlife-birding-guide"/);
  assert.doesNotMatch(UI_SOURCE, BOOKING);
  assert.equal(UI_SOURCE.replace(/\$\{/g, '').includes('$'), false);

  for (const house of HOUSES) {
    const corpus = birdingPublishedCorpus(house);
    assert.deepEqual(birdingPublishIssues(corpus), [], `${house} corpus`);
    assert.doesNotMatch(corpus, BOOKING);
    assert.equal(corpus.includes('801-'), false, house);
    assert.doesNotMatch(corpus, /pool table|arcade/i);
    for (const month of [1, 4, 7, 10, undefined] as const) {
      const html = render(house, month);
      assert.deepEqual(birdingPublishIssues(html), [], `${house} ${String(month)} html`);
      assert.doesNotMatch(html, BOOKING);
      assert.equal(html.includes('801-'), false);
      assert.doesNotMatch(html, /pool table|arcade/i);
    }
  }
});

test('note scrubber strips secrets, prices, booking push, and wrong-house amenities', () => {
  const dirty = [
    'Door code 4488.',
    'Wi-Fi password falcon.',
    'guest@example.com',
    '801-555-0100',
    '(801) 555-0199',
    '+18015550198',
    'Book now.',
    'Instantly book.',
    'Pay now.',
    'We will charge.',
    '$40',
    '40 dollars',
    'USD 15',
    'Rated 4.8 stars.',
  ].join(' ');

  for (const house of HOUSES) {
    const clean = scrubBirdingNote(house, dirty);
    assert.doesNotMatch(clean, /4488|falcon|guest@|801|book now|instantly book|pay now|we will charge|stars|rated/i);
    assert.equal(clean.includes('$'), false, house);
    assert.doesNotMatch(clean, /\b40\b/);
    assert.doesNotMatch(clean, /\b15\b/);
  }

  assert.equal(scrubBirdingNote('river', 'Look for dippers at dawn.'), 'Look for dippers at dawn.');
  assert.equal(scrubBirdingNote('river', 12), '');
  assert.equal(scrubBirdingNote('river', 'door code', 0), '');

  const river = scrubBirdingNote('river', 'Dry boots in the fenced yard near the pool table and arcade and the detached casita. Keep the hot tub.');
  assert.match(river, /hot tub/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita/);

  const ranch = scrubBirdingNote('ranch', 'Skip the barrel sauna and the heated game garage. Use the pergola hot tub.');
  assert.match(ranch, /pergola hot tub/);
  assert.doesNotMatch(ranch, /sauna|game garage/);

  const lindon = scrubBirdingNote('lindon', 'Pack swimwear for the hot tub and sauna in the game room. Keep the stone fireplace.');
  assert.match(lindon, /stone fireplace/);
  assert.doesNotMatch(lindon, /swimwear|hot tub|sauna|game room/);

  const together = scrubBirdingNote(
    'together',
    'The Lindon House coffee station on the covered porch by the stone fireplace, then the pool table. Keep the barrel sauna.',
  );
  assert.match(together, /barrel sauna/);
  assert.doesNotMatch(together, /Lindon House|coffee station|covered porch|stone fireplace|pool table/);

  const sheet = formatBirdingDaySheet(
    { house: 'river', note: 'wifi password: secret. Book now for $40. Door code AB12.' },
    2,
  );
  assert.doesNotMatch(sheet, /wifi|password|secret|book now|door code|AB12/i);
  assert.equal(sheet.includes('$'), false);
});

test('localStorage is isolated per house and recovers from corrupt JSON', () => {
  assert.equal(BIRDING_STORAGE_PREFIX, 'uml-utah-wildlife-birding-v1');
  for (const house of HOUSES) {
    assert.equal(birdingStorageKey(house), `uml-utah-wildlife-birding-v1:${house}`);
  }

  const store = memoryStore();
  const riverSaved = saveBirdingPlan(
    store,
    { house: 'river', note: 'River dipper dawn', season: 'winter_eagles_and_waterfowl', siteIds: ['vivian-parkway'], groupSize: 3 },
    8,
  );
  const ranchSaved = saveBirdingPlan(store, { house: 'ranch', note: 'Ranch meadow turkey', groupSize: 2 }, 4);
  assert.equal(riverSaved.note, 'River dipper dawn');
  assert.equal(ranchSaved.note, 'Ranch meadow turkey');
  assert.equal(store.data.has('uml-utah-wildlife-birding-v1:river'), true);
  assert.equal(store.data.has('uml-utah-wildlife-birding-v1:ranch'), true);
  assert.equal(store.data.has('uml-utah-wildlife-birding-v1:lindon'), false);
  assert.equal(store.data.has('uml-utah-wildlife-birding-v1:together'), false);
  assert.match(store.data.get('uml-utah-wildlife-birding-v1:river') ?? '', /River dipper dawn/);
  assert.doesNotMatch(store.data.get('uml-utah-wildlife-birding-v1:river') ?? '', /Ranch meadow turkey/);
  assert.match(store.data.get('uml-utah-wildlife-birding-v1:ranch') ?? '', /Ranch meadow turkey/);
  assert.doesNotMatch(store.data.get('uml-utah-wildlife-birding-v1:ranch') ?? '', /River dipper dawn/);

  const riverLoaded = loadBirdingPlan(store, 'river', 8);
  assert.equal(riverLoaded.saved, true);
  assert.equal(riverLoaded.plan.note, 'River dipper dawn');
  assert.equal(riverLoaded.plan.season, 'winter_eagles_and_waterfowl');
  assert.deepEqual(riverLoaded.plan.siteIds, ['vivian-parkway']);
  assert.equal(loadBirdingPlan(store, 'ranch', 4).plan.note, 'Ranch meadow turkey');
  assert.equal(loadBirdingPlan(store, 'lindon', 6).saved, false);
  assert.equal(loadBirdingPlan(store, 'lindon', 6).plan.note, '');
  assert.equal(loadBirdingPlan(store, 'lindon', 6).plan.house, 'lindon');

  const lindonKey = birdingStorageKey('lindon');
  store.data.set(
    lindonKey,
    JSON.stringify({ v: 1, house: 'river', note: 'River dipper dawn', groupSize: 4, season: 'winter_eagles_and_waterfowl' }),
  );
  const wrongHouse = loadBirdingPlan(store, 'lindon', 6);
  assert.equal(wrongHouse.saved, false);
  assert.equal(wrongHouse.plan.house, 'lindon');
  assert.equal(wrongHouse.plan.note, '');
  assert.equal(loadBirdingPlan(store, 'river', 8).plan.note, 'River dipper dawn');

  const riverKey = birdingStorageKey('river');
  store.data.set(
    riverKey,
    JSON.stringify({
      v: 1,
      house: 'river',
      season: 'winter_eagles_and_waterfowl',
      habitat: 'canyon_riparian',
      boardwalk: true,
      siteIds: ['vivian-parkway', 'vivian-parkway', 'nope'],
      groupSize: 500,
      checklist: { binoculars: true, warm_return: true, hearth: true },
      note: 'Door code 4488 and a clean dipper note',
    }),
  );
  const normalized = loadBirdingPlan(store, 'river', 8);
  assert.equal(normalized.saved, true);
  assert.equal(normalized.plan.season, 'winter_eagles_and_waterfowl');
  assert.equal(normalized.plan.habitat, 'canyon_riparian');
  assert.equal(normalized.plan.boardwalk, true);
  assert.deepEqual(normalized.plan.siteIds, ['vivian-parkway']);
  assert.equal(normalized.plan.groupSize, SLEEPS.river);
  assert.equal(normalized.plan.checklist.binoculars, true);
  assert.equal(normalized.plan.checklist.warm_return, true);
  assert.equal(normalized.plan.checklist.hearth, false);
  assert.match(normalized.plan.note, /clean dipper note/);
  assert.doesNotMatch(normalized.plan.note, /door code|4488/i);

  for (const corrupt of ['{', '[]', 'null', '"river"', '   ', 'not json', 'x'.repeat(BIRDING_STORAGE_LIMIT + 1)]) {
    store.data.set(riverKey, corrupt);
    const recovered = loadBirdingPlan(store, 'river', 6);
    assert.equal(recovered.saved, false, corrupt.slice(0, 12));
    assert.equal(recovered.plan.house, 'river');
    assert.equal(recovered.plan.season, 'summer_alpine_songbirds_and_moose');
    assert.equal(recovered.plan.note, '');
  }

  store.data.set(riverKey, JSON.stringify({ v: 2, house: 'river', note: 'stale', season: 'winter_eagles_and_waterfowl' }));
  assert.equal(loadBirdingPlan(store, 'river', 1).saved, false);
  assert.equal(loadBirdingPlan(store, 'river', 1).plan.note, '');

  store.data.set(riverKey, JSON.stringify({ v: 1, house: 'river', note: 'River dipper dawn' }));
  const reset = resetBirdingPlan(store, 'river', 2);
  assert.equal(reset.note, '');
  assert.equal(reset.season, 'winter_eagles_and_waterfowl');
  assert.equal(store.data.has(riverKey), false);
  assert.match(store.data.get(birdingStorageKey('ranch')) ?? '', /Ranch meadow turkey/);

  assert.equal(loadBirdingPlan(null, 'ranch', 3).saved, false);
  assert.equal(saveBirdingPlan(null, defaultBirdingPlan('ranch', 3), 3).house, 'ranch');
  assert.equal(resetBirdingPlan(undefined, 'together', 9).house, 'together');

  const blocked: BirdingStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('no');
    },
  };
  assert.equal(loadBirdingPlan(blocked, 'river', 6).saved, false);
  assert.equal(saveBirdingPlan(blocked, defaultBirdingPlan('river', 6), 6).house, 'river');
  assert.equal(resetBirdingPlan(blocked, 'river', 6).house, 'river');
});

test('SSR renders all four house scopes', () => {
  assert.match(UI_SOURCE, /export function UtahWildlifeBirdingGuide\(\{ house = 'together', month \}/);
  assert.match(UI_SOURCE, /UtahWildlifeBirdingGuideProps/);
  assert.match(UI_SOURCE, /data-bot="utah-wildlife-birding-guide"/);

  const river = render('river', 1);
  assert.match(river, /<section[^>]*data-bot="utah-wildlife-birding-guide"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-season="winter_eagles_and_waterfowl"/);
  assert.match(river, new RegExp(`data-sleep-cap="${SLEEPS.river}"`));
  assert.match(river, /data-storage-key="uml-utah-wildlife-birding-v1:river"/);
  assert.match(river, /data-month="1"/);
  assert.match(river, /Wetlands Sanctuary Guide/);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /hot tub/);
  assert.match(river, /American dippers/);
  assert.equal(river.includes(quietHoursSentence('river')), true);
  assert.equal(river.includes(houseStay('river').checkIn), true);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|pergola|casita|brick fireplace|stone fireplace|coffee station|covered porch|game room|Lindon House/);
  assert.match(river, /utah-wildlife-birding-check-warm_return/);
  assert.equal(river.includes('utah-wildlife-birding-check-hearth'), false);

  const ranch = render('ranch', 4);
  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /data-season="spring_flyway_migration"/);
  assert.match(ranch, new RegExp(`data-sleep-cap="${SLEEPS.ranch}"`));
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /detached casita/);
  assert.match(ranch, /foothill songbirds/);
  assert.match(ranch, /Powell Slough/);
  assert.equal(ranch.includes(quietHoursSentence('ranch')), true);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|heated game garage|covered porch|stone fireplace|coffee station|Lindon House/);

  const lindon = render('lindon', 7);
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-season="summer_alpine_songbirds_and_moose"/);
  assert.match(lindon, new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
  assert.match(lindon, /The Lindon House is in Lindon/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /kitchen/);
  assert.match(lindon, /Utah Lake shore/);
  assert.equal(lindon.includes(quietHoursSentence('lindon')), true);
  assert.doesNotMatch(lindon, /swimwear|hot tub|sauna|game room|heated game garage|pergola|casita|brick fireplace/);
  assert.equal(lindon.includes('utah-wildlife-birding-check-warm_return'), false);
  assert.match(lindon, /utah-wildlife-birding-check-hearth/);

  const together = render('together', 10);
  assert.match(together, /data-house="together"/);
  assert.match(together, /data-season="autumn_migration_and_wma_awareness"/);
  assert.match(together, new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.match(together, /data-storage-key="uml-utah-wildlife-birding-v1:together"/);
  assert.match(together, /not part of this stay/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /brick fireplace/);
  assert.match(together, /detached casita/);
  assert.match(together, /fenced yard/);
  assert.equal(together.includes(quietHoursSentence('river')), true);
  assert.equal(together.includes(quietHoursSentence('ranch')), true);
  assert.doesNotMatch(together, /coffee station|covered porch|stone fireplace|game room/);
  assert.doesNotMatch(together, /The Lindon House is in Lindon/);
  assert.match(together, /Wildlife Watching Day Sheet/);
  assert.equal(together.includes(BIRDING_ETHICS_NOTICE), true);

  const fallback = render('together');
  assert.match(fallback, /data-season="summer_alpine_songbirds_and_moose"/);
  assert.match(fallback, /data-habitat="all"/);
  assert.match(fallback, /data-boardwalk="no"/);
  assert.match(fallback, /data-group="4"/);
  for (const site of BIRDING_SITES) {
    assert.equal(fallback.includes(`utah-wildlife-birding-site-${site.id}`), true, site.id);
    assert.equal(fallback.includes(`utah-wildlife-birding-map-${site.id}`), true, site.id);
  }
});
