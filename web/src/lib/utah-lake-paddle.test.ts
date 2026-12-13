import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahLakePaddleGuide } from '../components/UtahLakePaddleGuide.tsx';
import {
  ACTIVITY_DETAIL,
  ACTIVITY_LABEL,
  DEFAULT_PADDLERS,
  LAKE_ACTIVITIES,
  LAKE_ACTIVITY_MODES,
  LAKE_CHECKS,
  LAKE_COPY_LABEL,
  LAKE_GUIDE_HEADING,
  LAKE_HOUSE_LABEL,
  LAKE_HOUSE_TITLE,
  LAKE_RESET_LABEL,
  LAKE_STORAGE_PREFIX,
  MORNING_GLASS_CUE,
  SEASON_COPY,
  UTAH_WATER_SPOTS,
  WATER_HOUSES,
  WATER_SAFETY_NOTICE,
  WATER_SEASONS,
  buildLakeDayKit,
  defaultLakeState,
  formatLakeDaySheet,
  houseLakeIntro,
  houseRinseCue,
  lakeMapsSearchUrl,
  lakeStorageKey,
  loadLakePlan,
  maxPaddlers,
  monthToWaterSeason,
  orderedSpots,
  resetLakePlan,
  saveLakePlan,
  scrubLakeNote,
  type LakeStorage,
  type WaterHouseScope,
} from './utah-lake-paddle.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-lake-paddle.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(fileURLToPath(new URL('../components/UtahLakePaddleGuide.tsx', import.meta.url)), 'utf8');

const CLOCK = /\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d{1,2}\s*(?:am|pm)\b|\bopen\s+(?:daily|from|until|at)\b|\bcloses?\s+at\b/i;
const CALENDAR =
  /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|(?<![/\d])20\d{2}\b/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.\s]\d{3}\b|\+\d{10,15}\b/;
const PRICE = /\$|\b(?:dollars|usd)\b/i;
const RATING = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const SECRET = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
const ADDRESS = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;

const ABSENT: Record<WaterHouseScope, RegExp> = {
  river: /fenced yard|pool table|arcade|casita|pergola|covered porch|barbecue grill/i,
  ranch: /barrel sauna|\bsauna\b|septic|ev charger|riverfront|heated game garage|main lodge|covered porch|barbecue grill/i,
  lindon: /hot tub|\bsauna\b|septic|ev charger|game room|pergola|casita|game garage|main lodge/i,
  together: /covered porch|barbecue grill|stone fireplace/i,
};

const PRESENT: Record<WaterHouseScope, RegExp> = {
  river: /heated game garage/i,
  ranch: /fenced yard/i,
  lindon: /barbecue grill/i,
  together: /heated game garage/i,
};

function memoryStore(): LakeStorage & { data: Map<string, string> } {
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

function corpusFor(house: WaterHouseScope): string {
  return [
    LAKE_HOUSE_LABEL[house],
    LAKE_HOUSE_TITLE[house],
    houseLakeIntro(house),
    houseRinseCue(house),
    WATER_SAFETY_NOTICE,
    MORNING_GLASS_CUE,
    LAKE_GUIDE_HEADING,
    LAKE_COPY_LABEL,
    LAKE_RESET_LABEL,
    ...WATER_SEASONS.flatMap((id) => [SEASON_COPY[id].label, SEASON_COPY[id].detail]),
    ...LAKE_ACTIVITIES.flatMap((id) => [ACTIVITY_LABEL[id], ACTIVITY_DETAIL[id]]),
    ...LAKE_CHECKS.flatMap((item) => [item.label, item.detail]),
    ...UTAH_WATER_SPOTS.flatMap((spot) => [spot.name, spot.area, spot.summary, spot.windCue, spot.mapsQuery, spot.mapsUrl]),
    formatLakeDaySheet(defaultLakeState(house, 8)),
    formatLakeDaySheet(defaultLakeState(house, 10)),
    formatLakeDaySheet(defaultLakeState(house, 1)),
  ].join('\n');
}

function guardProblems(text: string): string[] {
  const problems: string[] = [];
  if (PRICE.test(text)) problems.push('price');
  if (PHONE.test(text)) problems.push('phone');
  if (CLOCK.test(text)) problems.push('clock');
  if (CALENDAR.test(text)) problems.push('calendar');
  if (RATING.test(text)) problems.push('rating');
  if (BOOKING.test(text)) problems.push('booking');
  if (SECRET.test(text)) problems.push('secret');
  if (ADDRESS.test(text)) problems.push('address');
  return problems;
}

function renderHouse(house: WaterHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahLakePaddleGuide, { house, month }));
}

test('monthToWaterSeason maps summer, shoulder, winter, and falls back', () => {
  for (const month of [6, 7, 8]) assert.equal(monthToWaterSeason(month), 'summer', `month ${month}`);
  for (const month of [5, 9, 10]) assert.equal(monthToWaterSeason(month), 'shoulder', `month ${month}`);
  for (const month of [11, 12, 1, 2, 3, 4]) assert.equal(monthToWaterSeason(month), 'winter', `month ${month}`);
  assert.equal(monthToWaterSeason(), 'summer');
  assert.equal(monthToWaterSeason(undefined), 'summer');
  assert.equal(monthToWaterSeason(0), 'summer');
  assert.equal(monthToWaterSeason(13), 'summer');
  assert.equal(monthToWaterSeason(6.5), 'summer');
  assert.equal(monthToWaterSeason(Number.NaN), 'summer');
  assert.equal(monthToWaterSeason(Number.POSITIVE_INFINITY), 'summer');
});

test('kit clamps to published sleeps and matches one PFD per paddler', () => {
  assert.match(LIB_SOURCE, /import \{ SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.equal(maxPaddlers('river'), SLEEPS.river);
  assert.equal(maxPaddlers('ranch'), SLEEPS.ranch);
  assert.equal(maxPaddlers('lindon'), SLEEPS.lindon);
  assert.equal(maxPaddlers('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  for (const house of WATER_HOUSES) {
    const cap = maxPaddlers(house);
    assert.equal(buildLakeDayKit(house, 0, 'summer').paddlers, 1);
    assert.equal(buildLakeDayKit(house, -4, 'summer').paddlers, 1);
    assert.equal(buildLakeDayKit(house, Number.NaN, 'summer').paddlers, 1);
    assert.equal(buildLakeDayKit(house, cap + SLEEPS.lindon, 'winter').paddlers, cap);
    assert.equal(buildLakeDayKit(house, cap, 'shoulder').pfds, cap);
  }

  for (let paddlers = 1; paddlers <= SLEEPS.lindon; paddlers += 1) {
    const kit = buildLakeDayKit('lindon', paddlers, 'summer');
    assert.equal(kit.pfds, paddlers);
    assert.equal(kit.boards + kit.kayaks * 2, paddlers);
    assert.ok(kit.boards >= 1);
    assert.ok(kit.kayaks >= 0);
    assert.ok(kit.dryBags >= 1);
    assert.ok(kit.coolers >= 1);
    assert.ok(kit.waterGallons >= 1);
  }

  const topped = buildLakeDayKit('together', SLEEPS_TOGETHER + SLEEPS.lindon, 'summer');
  assert.equal(topped.paddlers, SLEEPS_TOGETHER);
  assert.equal(topped.pfds, SLEEPS_TOGETHER);
  assert.equal(topped.maxPaddlers, SLEEPS_TOGETHER);

  const summer = buildLakeDayKit('ranch', 6, 'summer');
  const shoulder = buildLakeDayKit('ranch', 6, 'shoulder');
  const winter = buildLakeDayKit('ranch', 6, 'winter');
  assert.equal(summer.pfds, 6);
  assert.equal(summer.boards, 2);
  assert.equal(summer.kayaks, 2);
  assert.equal(summer.dryBags, 3);
  assert.equal(summer.waterGallons, 6);
  assert.equal(shoulder.waterGallons, 5);
  assert.equal(winter.waterGallons, 3);
  assert.ok(summer.waterGallons > winter.waterGallons);
  assert.equal(buildLakeDayKit('river', 4, 'monsoon').season, 'summer');
});

test('house rinse and staging cues do not leak another house amenity', () => {
  assert.match(houseRinseCue('river'), /heated game garage/);
  assert.match(houseRinseCue('river'), /barrel sauna/);
  assert.match(houseRinseCue('river'), /hot tub/);
  assert.match(houseRinseCue('river'), /Main Lodge/);
  assert.match(houseRinseCue('river'), /Recreation Wing/);
  assert.match(houseRinseCue('river'), /Deer Creek/);
  assert.match(houseRinseCue('ranch'), /fenced yard/);
  assert.match(houseRinseCue('ranch'), /casita/);
  assert.match(houseRinseCue('ranch'), /pergola hot tub/);
  assert.match(houseRinseCue('ranch'), /Lindon Marina/);
  assert.match(houseRinseCue('ranch'), /American Fork Canyon/);
  assert.doesNotMatch(houseRinseCue('ranch'), /Lindon House/);
  assert.match(houseRinseCue('lindon'), /fenced yard/);
  assert.match(houseRinseCue('lindon'), /covered porch/);
  assert.match(houseRinseCue('lindon'), /barbecue grill/);
  assert.match(houseRinseCue('lindon'), /Utah Lake/);
  assert.match(houseRinseCue('lindon'), /Lindon Marina/);
  assert.match(houseRinseCue('together'), /Lindon House is not part of this stay/);
  assert.match(houseRinseCue('together'), /Deer Creek/);
  assert.match(houseRinseCue('together'), /American Fork Canyon/);
  assert.match(houseRinseCue('together'), /heated game garage/);
  assert.match(houseRinseCue('together'), /barrel sauna/);
  assert.match(houseRinseCue('together'), /fenced yard/);
  assert.match(houseRinseCue('together'), /pergola hot tub/);
  assert.match(houseRinseCue('together'), /casita/);
  assert.doesNotMatch(houseLakeIntro('together'), /Lindon House/);

  for (const house of WATER_HOUSES) {
    assert.doesNotMatch(houseRinseCue(house), ABSENT[house], house);
    assert.match(houseRinseCue(house), PRESENT[house], house);
    const html = renderHouse(house, 7);
    assert.doesNotMatch(html, ABSENT[house], `${house} render`);
    assert.match(html, PRESENT[house], `${house} render`);
  }
});

test('catalog, sheets, and renders stay free of phones, prices, hours, dates, ratings, and booking language', () => {
  assert.equal(UTAH_WATER_SPOTS.length, 5);
  assert.equal(new Set(UTAH_WATER_SPOTS.map((spot) => spot.id)).size, UTAH_WATER_SPOTS.length);
  for (const house of WATER_HOUSES) {
    const problems = guardProblems(corpusFor(house));
    assert.deepEqual(problems, [], `${house} corpus: ${problems.join(',')}`);
    const html = renderHouse(house, 8);
    const htmlProblems = guardProblems(html);
    assert.deepEqual(htmlProblems, [], `${house} html: ${htmlProblems.join(',')}`);
  }
  assert.doesNotMatch(UI_SOURCE, BOOKING);
  assert.doesNotMatch(UI_SOURCE, PHONE);
  assert.doesNotMatch(UI_SOURCE, SECRET);
});

test('water, wind, PFD, and DEQ notice is in every render and every sheet', () => {
  for (const house of WATER_HOUSES) {
    for (const month of [1, 5, 8, 10, 12]) {
      const html = renderHouse(house, month);
      assert.equal(html.includes(WATER_SAFETY_NOTICE), true, `${house} ${month} render`);
      const sheet = formatLakeDaySheet(defaultLakeState(house, month));
      assert.equal(sheet.includes(WATER_SAFETY_NOTICE), true, `${house} ${month} sheet`);
      assert.equal(sheet.includes(MORNING_GLASS_CUE), true);
      assert.equal(sheet.includes(houseRinseCue(house)), true);
    }
  }
  assert.equal(formatLakeDaySheet().includes(WATER_SAFETY_NOTICE), true);
});

test('Google Maps search links are valid and carry no phone, address, or price', () => {
  for (const spot of UTAH_WATER_SPOTS) {
    const url = new URL(spot.mapsUrl);
    assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), spot.mapsQuery);
    assert.equal(spot.mapsUrl, lakeMapsSearchUrl(spot.mapsQuery));
    assert.equal(spot.mapsUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.equal(guardProblems(`${spot.mapsQuery}\n${spot.mapsUrl}`).join(','), '');
    for (const mode of spot.activities) {
      assert.equal((LAKE_ACTIVITY_MODES as readonly string[]).includes(mode), true);
    }
  }
  assert.deepEqual(
    UTAH_WATER_SPOTS.filter((spot) => !spot.activities.includes('scenic_boat')).map((spot) => spot.id),
    ['tibble-fork'],
  );
  assert.equal(orderedSpots('river', 'all')[0]?.id, 'deer-creek');
  assert.equal(orderedSpots('ranch', 'all')[0]?.id, 'utah-lake');
  assert.equal(orderedSpots('lindon', 'all')[0]?.id, 'utah-lake');
  assert.equal(orderedSpots('together', 'all')[0]?.id, 'deer-creek');
  const html = renderHouse('together', 7);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\//);
});

test('scrubLakeNote strips phones, prices, codes, booking words, and wrong-house amenities', () => {
  const dirty =
    'Meet Ada at ada@example.com or 801-555-0199 or (801) 555-0100 or 801.555.0110 or +18015550120. Fee is $48 and 25 dollars and USD 15. Door code 4455. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating and rated 4.8.';
  for (const house of WATER_HOUSES) {
    const clean = scrubLakeNote(house, dirty);
    assert.equal(guardProblems(clean).join(','), '', house);
    assert.doesNotMatch(clean, /ada@example|alpine|4455|star|rated/i);
    assert.equal(scrubLakeNote(house, clean), clean);
  }

  assert.equal(scrubLakeNote('river', 'Bring the blue dry bag after breakfast.'), 'Bring the blue dry bag after breakfast.');
  assert.match(scrubLakeNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /barrel sauna/i);
  assert.match(scrubLakeNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /heated game garage/i);
  assert.doesNotMatch(scrubLakeNote('river', 'Dry gear on the fenced yard by the pool table and arcade.'), /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(scrubLakeNote('river', 'The game room is downstairs.'), /game room/i);
  assert.match(scrubLakeNote('ranch', 'Dry gear on the fenced yard, then the pergola hot tub.'), /fenced yard/i);
  assert.match(scrubLakeNote('ranch', 'The arcade stays dry.'), /arcade/i);
  assert.doesNotMatch(scrubLakeNote('ranch', 'Warm up in the barrel sauna on the riverfront. The EV charger and the septic are not here.'), /sauna|riverfront|ev charger|septic/i);
  assert.match(scrubLakeNote('ranch', 'Launch at Lindon Marina.'), /Lindon Marina/);
  assert.doesNotMatch(scrubLakeNote('ranch', 'Sleep at the Lindon House.'), /Lindon House/i);
  assert.doesNotMatch(scrubLakeNote('lindon', 'Then the hot tubs and the barrel sauna and the game room.'), /hot tub|sauna|game room/i);
  assert.match(scrubLakeNote('lindon', 'Dry PFDs on the covered porch.'), /covered porch/i);
  assert.match(scrubLakeNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /heated game garage/i);
  assert.match(scrubLakeNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /barrel sauna/i);
  assert.match(scrubLakeNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /fenced yard/i);
  assert.match(scrubLakeNote('together', 'The pool table stays inside.'), /pool table/i);
  assert.doesNotMatch(scrubLakeNote('together', 'Wait on the covered porch at the Lindon House, then the barbecue grill by the stone fireplace.'), /covered porch|lindon house|barbecue|stone fireplace/i);
  assert.equal(scrubLakeNote('river', 12), '');
  assert.equal(scrubLakeNote('river', 'Book now.', 0), '');
});

test('plans persist per house, survive corrupt JSON, and reset one house only', () => {
  for (const house of WATER_HOUSES) {
    assert.equal(lakeStorageKey(house), `${LAKE_STORAGE_PREFIX}:${house}`);
  }
  assert.equal(lakeStorageKey('nope'), `${LAKE_STORAGE_PREFIX}:together`);

  const store = memoryStore();
  const river = saveLakePlan(store, {
    house: 'river',
    spotIds: ['deer-creek', 'not-a-spot', 'deer-creek'],
    paddlers: SLEEPS.river + SLEEPS.lindon,
    activity: 'sup_kayak',
    season: 'winter',
    checklist: { pfds: true, mussels: true },
    note: 'Fee $48. Call 801-555-0199. Book now. Fenced yard.',
  });
  assert.equal(river.paddlers, SLEEPS.river);
  assert.deepEqual(river.spotIds, ['deer-creek']);
  assert.equal(river.activity, 'sup_kayak');
  assert.equal(river.season, 'winter');
  assert.equal(river.checklist.pfds, true);
  assert.equal(river.checklist.mussels, true);
  assert.equal(river.checklist.dryBags, false);
  assert.doesNotMatch(river.note, /fenced yard|book now|801/i);
  assert.equal(river.note.includes('$'), false);

  saveLakePlan(store, { house: 'ranch', spotIds: ['utah-lake'], paddlers: 3, season: 'shoulder', activity: 'shoreline', note: 'Marina morning.' });
  const rawRiver = store.getItem(`${LAKE_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('deer-creek'), true);
  assert.equal(rawRiver?.includes('$'), false);
  assert.doesNotMatch(rawRiver ?? '', PHONE);
  assert.equal(store.getItem(`${LAKE_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${LAKE_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadLakePlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.season, 'winter');
  assert.equal(loadedRiver.state.checklist.pfds, true);
  const loadedRanch = loadLakePlan(store, 'ranch', 8);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.spotIds, ['utah-lake']);
  assert.equal(loadedRanch.state.note, 'Marina morning.');
  assert.equal(loadedRanch.state.season, 'shoulder');

  store.setItem(`${LAKE_STORAGE_PREFIX}:lindon`, '{');
  assert.equal(loadLakePlan(store, 'lindon', 6).saved, false);
  assert.deepEqual(loadLakePlan(store, 'lindon', 6).state.spotIds, []);
  assert.equal(loadLakePlan(store, 'lindon', 6).state.season, 'summer');
  store.setItem(`${LAKE_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadLakePlan(store, 'lindon', 9).saved, false);
  store.setItem(`${LAKE_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadLakePlan(store, 'lindon', 9).saved, false);
  store.setItem(`${LAKE_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 1, house: 'ranch', spotIds: ['utah-lake'], note: 'wrong house' }));
  assert.equal(loadLakePlan(store, 'lindon', 3).saved, false);
  assert.equal(loadLakePlan(store, 'lindon', 3).state.house, 'lindon');
  store.setItem(`${LAKE_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 2, house: 'lindon', spotIds: ['utah-lake'] }));
  assert.equal(loadLakePlan(store, 'lindon', 3).saved, false);
  store.setItem(`${LAKE_STORAGE_PREFIX}:lindon`, 'x'.repeat(20001));
  assert.equal(loadLakePlan(store, 'lindon', 7).saved, false);
  assert.equal(loadLakePlan(store, 'river', 8).saved, true);

  const reset = resetLakePlan(store, 'river', 8);
  assert.equal(store.getItem(`${LAKE_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.season, 'summer');
  assert.deepEqual(reset.spotIds, []);
  assert.equal(store.getItem(`${LAKE_STORAGE_PREFIX}:ranch`)?.includes('utah-lake'), true);
  assert.equal(loadLakePlan(store, 'ranch', 1).state.season, 'shoulder');
});

test('plain-text lake sheet reflects saved spots, paddlers, kit counts, and readiness', () => {
  const sheet = formatLakeDaySheet({
    house: 'river',
    spotIds: ['strawberry', 'deer-creek'],
    paddlers: 6,
    activity: 'scenic_boat',
    season: 'summer',
    checklist: { pfds: true, advisories: true, mussels: false },
    note: 'Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. Fenced yard after.',
  });
  assert.match(sheet, /House: Provo Canyon River House/);
  assert.match(sheet, /Season: Summer/);
  assert.match(sheet, /Paddlers: 6/);
  assert.match(sheet, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(sheet, /PFDs: 6/);
  assert.match(sheet, /Boards: 2/);
  assert.match(sheet, /Kayaks: 2/);
  assert.match(sheet, /Dry bags: 3/);
  assert.match(sheet, /Drinking water gallons: 6/);
  assert.match(sheet, /Coolers: 1/);
  assert.match(sheet, /Deer Creek Reservoir/);
  assert.match(sheet, /Strawberry Reservoir/);
  assert.match(sheet, new RegExp(MORNING_GLASS_CUE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, new RegExp(WATER_SAFETY_NOTICE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(sheet, /PFDs packed: ready/);
  assert.match(sheet, /Dry bags: still to pack/);
  assert.match(sheet, /Sun protection: still to pack/);
  assert.match(sheet, /DEQ and weather checked: ready/);
  assert.match(sheet, /Drain, clean, and dry zebra-mussel boat rinse: still to pack/);
  assert.doesNotMatch(sheet, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.match(sheet, /Scenic boat/);

  const hidden = formatLakeDaySheet({
    house: 'ranch',
    spotIds: ['tibble-fork'],
    paddlers: 2,
    activity: 'scenic_boat',
    season: 'winter',
    note: 'Cove morning.',
  });
  assert.match(hidden, /Tibble Fork Reservoir/);
  assert.match(hidden, /Paddlers: 2/);
  assert.match(hidden, /Cove morning/);
  assert.equal(
    orderedSpots('ranch', 'scenic_boat').some((spot) => spot.id === 'tibble-fork'),
    false,
  );
  assert.match(hidden, /scenic shoreline walks/i);
  assert.match(formatLakeDaySheet(defaultLakeState('lindon', 6)), /None saved yet/);
  assert.match(formatLakeDaySheet(defaultLakeState('lindon', 6)), /None yet/);
});

test('SSR smoke render exposes the lake guide root for every stay scope', () => {
  for (const house of WATER_HOUSES) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-lake-paddle-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, new RegExp(`data-storage-key="${LAKE_STORAGE_PREFIX}:${house}"`));
    assert.match(html, /data-bot="utah-lake-safety-notice"/);
    assert.match(html, /data-bot="utah-lake-copy"/);
    assert.match(html, /data-bot="utah-lake-reset"/);
    assert.match(html, /Copy Lake-Day Sheet/);
    assert.match(html, />Reset</);
    assert.match(html, /PFDs packed/);
    assert.match(html, /zebra-mussel/i);
    assert.match(html, /DEQ and weather checked/);
    const kit = buildLakeDayKit(house, DEFAULT_PADDLERS, 'summer');
    assert.match(html, new RegExp(`data-pfds="${kit.pfds}"`));
    assert.match(html, new RegExp(`data-boards="${kit.boards}"`));
    assert.match(html, new RegExp(`data-kayaks="${kit.kayaks}"`));
    assert.match(html, new RegExp(`data-max="${maxPaddlers(house)}"`));
    for (const spot of UTAH_WATER_SPOTS) assert.match(html, new RegExp(`data-bot="utah-lake-spot-${spot.id}"`));
  }
  const fallback = renderToStaticMarkup(createElement(UtahLakePaddleGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-season="summer"/);
  assert.match(fallback, /data-bot="utah-lake-paddle-guide"/);
});

test('first render follows the month for season and kit size', () => {
  const winter = renderHouse('river', 1);
  assert.match(winter, /data-season="winter"/);
  assert.match(winter, /scenic shoreline walks/i);
  assert.match(winter, /aria-pressed="true"/);
  const winterKit = buildLakeDayKit('river', DEFAULT_PADDLERS, 'winter');
  assert.match(winter, new RegExp(`data-gallons="${winterKit.waterGallons}"`));

  const shoulder = renderHouse('ranch', 10);
  assert.match(shoulder, /data-season="shoulder"/);
  assert.match(shoulder, /wetsuit or a dry layer/i);

  const summer = renderHouse('lindon', 8);
  assert.match(summer, /data-season="summer"/);
  assert.match(summer, /morning glass/i);
  assert.match(summer, new RegExp(`data-max="${SLEEPS.lindon}"`));

  const together = renderHouse('together', 4);
  assert.match(together, /data-season="winter"/);
  assert.match(together, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(together, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
});

test('scenic boat filter drops Tibble Fork and shoreline keeps every reservoir', () => {
  const scenic = orderedSpots('together', 'scenic_boat').map((spot) => spot.id);
  assert.equal(scenic.includes('tibble-fork'), false);
  assert.equal(scenic.includes('deer-creek'), true);
  assert.equal(scenic.includes('jordanelle'), true);
  assert.equal(scenic.includes('utah-lake'), true);
  assert.equal(scenic.includes('strawberry'), true);
  assert.equal(orderedSpots('lindon', 'shoreline').length, UTAH_WATER_SPOTS.length);
  assert.equal(orderedSpots('river', 'sup_kayak').length, UTAH_WATER_SPOTS.length);
  const html = renderToStaticMarkup(createElement(UtahLakePaddleGuide, { house: 'ranch', month: 7 }));
  assert.match(html, /Tibble Fork Reservoir/);
  assert.match(html, /non-motorized/i);
  assert.match(html, /Hailstone and Rock Cliff/);
  assert.match(html, /Utah DEQ water-quality advisories/);
});
