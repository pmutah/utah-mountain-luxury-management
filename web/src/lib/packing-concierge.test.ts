import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  buildPackingChecklist,
  defaultPackActivities,
  exportPackingList,
  houseAlreadyWaiting,
  normalizeActivities,
  normalizeParty,
  packingConditionsFromPublic,
  packingItemIds,
  packingProgress,
  packingStorageKey,
  readPackingChecks,
  seasonFromMonth,
  togglePackingCheck,
  writePackingChecks,
  type PackingChecklist,
  type PackingLiveConditions,
} from './packing-concierge.ts';
import type { HouseId } from './market/types.ts';

const FORBIDDEN = /door\s*code|wi-?fi|password|801-\d{3}|book now|instantly book|pay now|\$\s?\d/i;

function publishedCorpus(house: HouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    stay.arrival,
    stay.parking,
    stay.bedrooms ?? '',
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.nearby.flatMap((place) => [place.name, place.note, place.area ?? '']),
  ].join('\n');
}

function item(list: PackingChecklist, id: string) {
  return list.categories.flatMap((category) => category.items).find((entry) => entry.id === id);
}

function liveRiver(partial: {
  cfs: number;
  tempF: number | null;
  state?: 'prime' | 'swift' | 'high';
  short?: string;
  high?: number | null;
  low?: number | null;
  snow48?: number | null;
}): PackingLiveConditions {
  return {
    source: 'fetched',
    unavailable: false,
    houseDay: {
      name: 'Today',
      high: partial.high ?? null,
      low: partial.low ?? null,
      short: partial.short ?? '',
    },
    snow48: partial.snow48 ?? null,
    alerts: [],
    river: {
      ok: true,
      cfs: partial.cfs,
      tempF: partial.tempF,
      ...(partial.state ? { state: partial.state } : {}),
      site: '10163000',
    },
  };
}

test('winter ski packing and summer river packing are different lists', () => {
  const winter = buildPackingChecklist({
    house: 'river',
    season: 'winter',
    activities: ['sundance-ski', 'wellness'],
    party: { adults: 2 },
  });
  const summer = buildPackingChecklist({
    house: 'river',
    season: 'summer',
    activities: ['provo-river'],
    party: { adults: 2 },
  });
  const winterText = exportPackingList(winter);
  const summerText = exportPackingList(summer);

  assert.match(winterText, /goggle/i);
  assert.match(winterText, /base layer/i);
  assert.match(winterText, /winter coat/i);
  assert.equal(/river sandal/i.test(winterText), false);
  assert.equal(item(winter, 'ski-goggles')?.label, 'Ski goggles');
  assert.equal(item(winter, 'river-sandals'), undefined);

  assert.match(summerText, /river sandal/i);
  assert.match(summerText, /license/i);
  assert.match(summerText, /swimsuit/i);
  assert.equal(/goggle/i.test(summerText), false);
  assert.equal(/base layer/i.test(summerText), false);
  assert.equal(item(summer, 'fishing-license') !== undefined, true);

  const suit = item(winter, 'swimsuit');
  assert.match(suit?.why ?? '', /hot tub/i);
  assert.match(suit?.why ?? '', /sauna/i);
  assert.equal(/cedar/i.test(winterText + summerText), false);
});

test('already waiting quotes the published house and stays house-specific', () => {
  const houses = ['river', 'ranch', 'lindon'] as const;
  for (const house of houses) {
    const waiting = houseAlreadyWaiting(house);
    const corpus = publishedCorpus(house);
    assert.ok(waiting.length > 0, house);
    for (const entry of waiting) {
      assert.equal(corpus.includes(entry.source), true, `${house} ${entry.id}: ${entry.source}`);
      if (entry.also) assert.equal(corpus.includes(entry.also), true, `${house} ${entry.id} also`);
      assert.equal(FORBIDDEN.test(`${entry.title} ${entry.detail}`), false, entry.id);
    }
  }

  const ranch = houseAlreadyWaiting('ranch');
  const river = houseAlreadyWaiting('river');
  const lindon = houseAlreadyWaiting('lindon');

  assert.equal(ranch.some((entry) => entry.id === 'pack-n-play'), true);
  assert.match(ranch.find((entry) => entry.id === 'pack-n-play')?.title ?? '', /pack/i);
  assert.match(ranch.find((entry) => entry.id === 'pack-n-play')?.title ?? '', /play/i);
  assert.equal(ranch.some((entry) => entry.id === 'high-chair'), true);
  assert.equal(ranch.some((entry) => entry.id === 'hot-tub'), true);
  assert.equal(ranch.some((entry) => entry.id === 'sauna'), false);
  assert.equal(ranch.some((entry) => entry.id === 'ev-chargers'), false);

  assert.match(river.find((entry) => entry.id === 'ev-chargers')?.title ?? '', /EV charger/i);
  assert.match(river.find((entry) => entry.id === 'sauna')?.title ?? '', /sauna/i);
  assert.match(river.find((entry) => entry.id === 'sauna')?.source ?? '', /barrel sauna/i);
  assert.match(river.find((entry) => entry.id === 'hot-tub')?.title ?? '', /hot tub/i);
  assert.match(river.find((entry) => entry.id === 'game-garage')?.source ?? '', /game garage/i);
  assert.match(river.find((entry) => entry.id === 'game-garage')?.also ?? '', /850/);
  assert.equal(/cedar/i.test(JSON.stringify(river)), false);
  assert.equal(river.some((entry) => entry.id === 'pack-n-play'), false);

  assert.equal(lindon.some((entry) => entry.id === 'hot-tub' || entry.id === 'sauna' || entry.id === 'ev-chargers'), false);
  assert.match(lindon.find((entry) => entry.id === 'aquatics')?.source ?? '', /30-second walk/);
  assert.equal(lindon.find((entry) => entry.id === 'aquatics')?.place, 'walk');
  assert.equal(/hot tub|sauna/i.test(JSON.stringify(lindon)), false);
});

test('toddler gear is packed only when the house does not already publish it', () => {
  const party = { adults: 4, kids: 1, toddlers: 1, dogs: 1 };
  const ranch = buildPackingChecklist({ house: 'ranch', season: 'summer', activities: ['reunion-dinner'], party });
  const lindon = buildPackingChecklist({ house: 'lindon', season: 'summer', activities: ['wellness', 'reunion-dinner'], party });
  const river = buildPackingChecklist({ house: 'river', season: 'summer', activities: ['provo-river'], party });

  assert.equal(item(ranch, 'play-yard'), undefined);
  assert.equal(item(ranch, 'meal-seat'), undefined);
  assert.match(item(ranch, 'dog-kit')?.why ?? '', /fenced yard/i);
  assert.match(exportPackingList(ranch), /Pack \u2019n play/);
  assert.match(exportPackingList(ranch), /High chair/);

  assert.equal(item(lindon, 'play-yard') !== undefined, true);
  assert.match(item(lindon, 'play-yard')?.why ?? '', /does not publish/i);
  assert.equal(item(lindon, 'meal-seat') !== undefined, true);
  assert.match(item(lindon, 'meal-seat')?.why ?? '', /high chair/i);
  assert.match(item(lindon, 'swimsuit')?.why ?? '', /30-second walk/);
  assert.equal(/hot tub|sauna/i.test(item(lindon, 'swimsuit')?.why ?? ''), false);
  assert.match(item(lindon, 'dog-kit')?.why ?? '', /fenced yard/i);
  assert.equal(/hot tub|sauna|\bev charger/i.test(JSON.stringify(lindon)), false);

  assert.equal(item(river, 'play-yard') !== undefined, true);
  assert.equal(/fenced yard/i.test(item(river, 'dog-kit')?.why ?? ''), false);
  assert.match(item(river, 'dog-kit')?.why ?? '', /leash/i);
  assert.match(item(river, 'leave-evse')?.why ?? '', /EV charger/i);
});

test('river safety stays seasonal until a gauge reading is supplied', () => {
  const spring = buildPackingChecklist({
    house: 'river',
    season: 'spring',
    activities: ['provo-river'],
    party: { adults: 2, kids: 1 },
  });
  const advisory = spring.advisories.find((entry) => entry.id === 'river-safety');
  assert.equal(advisory?.live, false);
  assert.equal(advisory?.title, 'Cold, fast water');
  assert.match(advisory?.body ?? '', /The Provo River runs cold and fast, especially in spring/);
  assert.match(advisory?.body ?? '', /life jackets/i);
  assert.match(advisory?.body ?? '', /was not used|not loaded/i);
  assert.equal(/\d+\s*cfs/i.test(advisory?.body ?? ''), false);
  assert.equal(spring.liveBadge, null);
  assert.match(spring.conditionsNote, /not loaded/);
  assert.equal(/snow showers/i.test(exportPackingList(spring)), false);

  const cold = buildPackingChecklist({
    house: 'river',
    season: 'spring',
    activities: ['provo-river'],
    conditions: liveRiver({ cfs: 980, tempF: 39, state: 'high', short: 'Snow showers likely', low: 30, snow48: 8 }),
  });
  const coldNote = cold.advisories.find((entry) => entry.id === 'river-safety');
  const traction = cold.advisories.find((entry) => entry.id === 'canyon-traction');
  assert.equal(coldNote?.live, true);
  assert.equal(coldNote?.title, 'Cold, fast water');
  assert.match(coldNote?.body ?? '', /980 cfs/);
  assert.match(coldNote?.body ?? '', /39/);
  assert.match(coldNote?.body ?? '', /10163000/);
  assert.match(coldNote?.body ?? '', /bank/i);
  assert.equal(traction?.live, true);
  assert.match(traction?.body ?? '', /Snow showers likely/);
  assert.match(traction?.body ?? '', /8 inches/);
  assert.match(traction?.body ?? '', /AWD or 4WD/);
  assert.match(cold.liveBadge ?? '', /980/);
  assert.match(cold.liveBadge ?? '', /39/);
  assert.match(item(cold, 'tube')?.label ?? '', /leave the tube/i);

  const warm = buildPackingChecklist({
    house: 'river',
    season: 'summer',
    activities: ['provo-river'],
    conditions: liveRiver({ cfs: 180, tempF: 64, state: 'prime', short: 'Sunny', high: 88, low: 60, snow48: 0 }),
  });
  const warmNote = warm.advisories.find((entry) => entry.id === 'river-safety');
  assert.equal(warmNote?.title, 'Provo River');
  assert.equal(warmNote?.live, true);
  assert.match(warmNote?.body ?? '', /180 cfs/);
  assert.match(warmNote?.body ?? '', /64/);
  assert.match(warmNote?.body ?? '', /House note/);

  const failed = buildPackingChecklist({
    house: 'river',
    season: 'summer',
    activities: ['provo-river'],
    conditions: {
      source: 'fetched',
      unavailable: true,
      houseDay: null,
      snow48: null,
      alerts: [],
      river: { ok: false, site: '10163000', reason: 'USGS could not be reached.' },
    },
  });
  const failedText = exportPackingList(failed);
  assert.equal(failed.conditionsStatus, 'unavailable');
  assert.match(failedText, /could not be read/);
  assert.match(failedText, /USGS could not be reached/);
  assert.equal(/\d+\s*cfs/i.test(failedText), false);
  assert.match(failedText, /not a calm river|not a calm-river/i);

  const loading = buildPackingChecklist({
    house: 'river',
    season: 'winter',
    activities: ['sundance-ski'],
    conditionsStatus: 'loading',
    conditions: liveRiver({ cfs: 10, tempF: 32, short: 'Blizzard', snow48: 40, low: 0 }),
  });
  const loadingText = exportPackingList(loading);
  assert.equal(loading.liveBadge, null);
  assert.match(loading.conditionsNote, /Still reading/);
  assert.equal(/Blizzard/.test(loadingText), false);
  assert.equal(/\b10 cfs\b/.test(loadingText), false);
});

test('a clear winter reading does not get rewritten as a snow forecast', () => {
  const clear = buildPackingChecklist({
    house: 'ranch',
    season: 'winter',
    activities: ['sundance-ski'],
    conditions: {
      source: 'fetched',
      unavailable: false,
      houseDay: { name: 'Today', high: 48, low: 40, short: 'Sunny' },
      snow48: 0,
      alerts: [],
      river: null,
    },
  });
  const traction = clear.advisories.find((entry) => entry.id === 'canyon-traction');
  assert.equal(clear.conditionsStatus, 'live');
  assert.equal(traction?.live, false);
  assert.match(traction?.body ?? '', /Sunny/);
  assert.match(traction?.body ?? '', /0 inches/);
  assert.match(traction?.body ?? '', /AWD or 4WD/);
  assert.equal(/snow showers/i.test(traction?.body ?? ''), false);
  assert.match(clear.liveBadge ?? '', /Sunny/);
  assert.match(clear.liveBadge ?? '', /48/);
  assert.equal(/\d+\s*cfs/i.test(exportPackingList(clear)), false);
});

test('public conditions keep each house forecast and never invent a missing feed', () => {
  assert.equal(packingConditionsFromPublic(null, 'river'), null);
  const mapped = packingConditionsFromPublic(
    {
      ok: true,
      houses: [
        { id: 'lindon', days: [{ name: 'Today', high: 70, low: 40, short: 'Sunny' }] },
        { id: 'river', days: [{ name: 'Today', high: 40, low: 22, short: 'Snow' }] },
      ],
      sundance: { snow48: 4, days: [] },
      river: { ok: true, site: '10163000', cfs: 200, tempF: 44, state: 'prime' },
      alerts: [{ event: 'Wind Advisory', headline: 'Gusty canyon winds' }],
    },
    'lindon',
  );
  assert.equal(mapped?.houseDay?.high, 70);
  assert.equal(mapped?.houseDay?.short, 'Sunny');
  assert.equal(mapped?.snow48, 4);
  assert.equal(mapped?.river?.ok, true);
  assert.equal(mapped?.unavailable, false);

  const zero = packingConditionsFromPublic({ ok: true, sundance: { snow48: 0 }, houses: [], river: null, alerts: [] }, 'ranch');
  assert.equal(zero?.snow48, 0);
  assert.equal(zero?.unavailable, false);

  const empty = packingConditionsFromPublic(
    { ok: false, sundance: null, houses: [], river: { ok: false, reason: 'USGS could not be reached.', site: '10163000' }, alerts: [] },
    'river',
  );
  assert.equal(empty?.unavailable, true);
  assert.equal(empty?.houseDay, null);
  assert.equal(empty?.river?.ok, false);
});

test('checks persist, progress counts only real rows, and the export is a group list', () => {
  assert.equal(seasonFromMonth(12), 'winter');
  assert.equal(seasonFromMonth(1), 'winter');
  assert.equal(seasonFromMonth(2), 'winter');
  assert.equal(seasonFromMonth(3), 'spring');
  assert.equal(seasonFromMonth(6), 'summer');
  assert.equal(seasonFromMonth(9), 'fall');
  assert.equal(seasonFromMonth(11), 'fall');
  assert.deepEqual(normalizeActivities(['reunion-dinner', 'sundance-ski', 'nope', 'sundance-ski']), ['sundance-ski', 'reunion-dinner']);
  assert.deepEqual(defaultPackActivities('lindon', 'summer'), ['wellness', 'timpanogos-hike']);
  assert.equal(defaultPackActivities('river', 'winter').includes('sundance-ski'), true);
  assert.equal(normalizeParty({ adults: 0, kids: -2, toddlers: 1.8, dogs: 3 }).adults, 1);
  assert.equal(normalizeParty({ adults: 0, kids: -2 }).kids, 0);
  assert.equal(normalizeParty(undefined).adults, 2);

  const memory = new Map<string, string>();
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
  };
  const key = packingStorageKey('river', 'winter');
  assert.equal(key, 'uml-canyon-pack:river:winter');
  writePackingChecks(storage, key, { 'ski-goggles': true, 'bad id': true, nope: false });
  assert.deepEqual(readPackingChecks(storage, key), { 'ski-goggles': true });
  assert.deepEqual(readPackingChecks(undefined, key), {});
  assert.deepEqual(togglePackingCheck({ 'ski-goggles': true }, 'ski-goggles'), {});
  assert.deepEqual(togglePackingCheck({}, 'ski-socks'), { 'ski-socks': true });
  assert.deepEqual(togglePackingCheck({}, 'Bad'), {});
  assert.deepEqual(packingProgress(['a', 'b', 'c'], { a: true }), { done: 1, total: 3, percent: 33 });
  assert.deepEqual(packingProgress([], {}), { done: 0, total: 0, percent: 0 });

  const throwing = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(readPackingChecks(throwing, key), {});
  writePackingChecks(throwing, key, { 'ski-goggles': true });

  const list = buildPackingChecklist({ house: 'river', season: 'summer', activities: ['provo-river', 'reunion-dinner'], party: { adults: 6 } });
  const first = packingItemIds(list)[0];
  assert.ok(first);
  const text = exportPackingList(list, { [first]: true });
  assert.match(text, /CANYON PACKING LIST/);
  assert.match(text, /WHAT TO PACK/);
  assert.match(text, /ALREADY WAITING AT THE HOUSE/);
  assert.match(text, /\[x\]/);
  assert.match(text, /\[ \]/);
  assert.match(text, /does not hold dates/);
  assert.match(text, /kitchen/i);

  const overflow = buildPackingChecklist({ house: 'lindon', season: 'fall', activities: [], party: { adults: 20 } });
  assert.match(overflow.advisories.find((entry) => entry.id === 'party-fit')?.body ?? '', /sleeps 12/);
});

test('guest copy and the studio source stay free of prices, secrets, and booking pitches', () => {
  const houses = ['river', 'ranch', 'lindon'] as const;
  const seasons = ['winter', 'spring', 'summer', 'fall'] as const;
  const plans = [
    ['sundance-ski', 'wellness'],
    ['provo-river', 'timpanogos-hike', 'reunion-dinner'],
  ] as const;
  const parties = [
    { adults: 2, kids: 0, toddlers: 0, dogs: 0 },
    { adults: 2, kids: 2, toddlers: 1, dogs: 1 },
  ];
  for (const house of houses) {
    for (const season of seasons) {
      for (const activities of plans) {
        for (const party of parties) {
          const list = buildPackingChecklist({ house, season, activities: [...activities], party });
          const blob = `${exportPackingList(list)}\n${JSON.stringify(list)}`;
          assert.equal(FORBIDDEN.test(blob), false, `${house} ${season} ${activities.join('+')}`);
          assert.equal(/cedar/i.test(blob), false);
        }
      }
    }
  }

  const engineSrc = readFileSync(new URL('./packing-concierge.ts', import.meta.url), 'utf8');
  const uiSrc = readFileSync(new URL('../components/CanyonPackingStudio.tsx', import.meta.url), 'utf8');
  for (const src of [engineSrc, uiSrc]) {
    assert.equal(src.includes('book now'), false);
    assert.equal(src.includes('instantly book'), false);
    assert.equal(src.includes('pay now'), false);
    assert.equal(/\$\s?\d/.test(src), false);
    assert.equal(/801-\d{3}/.test(src), false);
    assert.equal(/door code/i.test(src), false);
    assert.equal(/wifi password/i.test(src), false);
    assert.equal(/cedar/i.test(src), false);
  }
  assert.match(uiSrc, /prefers-reduced-motion:\s*reduce/);
  assert.match(uiSrc, /data-theme="snow"/);
  assert.match(uiSrc, /alpine-pine/);
  assert.match(uiSrc, /fresh-snow/);
  assert.match(uiSrc, /Copy Packing List/);
  assert.match(uiSrc, /Print Checklist/);
  assert.match(uiSrc, /role="progressbar"/);
  assert.match(uiSrc, /data-bot="canyon-packing-studio"/);
});
