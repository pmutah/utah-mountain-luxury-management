import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahPicnicOverlooksGuide } from '../components/UtahPicnicOverlooksGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  PICNIC_HOUSES,
  PICNIC_LNT_NOTICE,
  PICNIC_SEASON_GUIDE,
  PICNIC_SPOTS,
  PICNIC_STORAGE_LIMIT,
  PICNIC_STORAGE_PREFIX,
  PICNIC_VIBES,
  clampPicnicGroup,
  defaultPicnicPlan,
  formatPicnicOverlookSheet,
  loadPicnicPlan,
  monthToPicnicSeason,
  picnicChecks,
  picnicHousePrep,
  picnicPublishIssues,
  picnicPublishedCorpus,
  picnicSleepCap,
  picnicStayClock,
  picnicStayHouses,
  picnicStorageKey,
  picnicSupplies,
  picnicSupplyLine,
  preparePicnicPlan,
  resetPicnicPlan,
  resolvePicnicHouse,
  savePicnicPlan,
  scrubPicnicNote,
  visiblePicnicSpots,
  type PicnicHouseScope,
  type PicnicStorage,
} from './utah-picnic-overlooks.ts';

const libSource = readFileSync(fileURLToPath(new URL('./utah-picnic-overlooks.ts', import.meta.url)), 'utf8');
const uiSource = readFileSync(fileURLToPath(new URL('../components/UtahPicnicOverlooksGuide.tsx', import.meta.url)), 'utf8');

const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801-\d|\+\d{10,15}\b/;
const SHARED_AMENITY =
  /fenced yard|fenced lawn|pool table|arcade|sauna|riverbank|riverfront|hot tub|swimwear|game room|covered porch|stone fireplace|brick fireplace|pergola|casita|coffee station|heated game garage|main lodge/i;

function memoryStorage(): PicnicStorage & { getItem(key: string): string | null } {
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

function render(house?: PicnicHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahPicnicOverlooksGuide, { house, month }));
}

function sharedGuestCopy(): string {
  return [
    PICNIC_LNT_NOTICE,
    ...Object.values(PICNIC_SEASON_GUIDE).flatMap((season) => [season.label, season.span, season.detail]),
    ...PICNIC_SPOTS.flatMap((spot) => [spot.name, spot.area, spot.summary, spot.seasonNote, spot.mapQuery]),
  ].join('\n');
}

test('monthToPicnicSeason maps the picnic year and keeps winter gates honest', () => {
  for (const month of [12, 1, 2]) assert.equal(monthToPicnicSeason(month), 'winter_thermos_and_home', String(month));
  for (const month of [3, 4, 5, 9, 10, 11]) assert.equal(monthToPicnicSeason(month), 'shoulder_sun_layers', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToPicnicSeason(month), 'warm_canyon_picnic', String(month));
  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToPicnicSeason(month), 'warm_canyon_picnic', String(month));
  }
  assert.equal(defaultPicnicPlan('river', 1).season, 'winter_thermos_and_home');
  assert.equal(defaultPicnicPlan('ranch', 4).season, 'shoulder_sun_layers');
  assert.equal(defaultPicnicPlan('lindon', 8).season, 'warm_canyon_picnic');
  assert.equal(defaultPicnicPlan('together', 10).season, 'shoulder_sun_layers');
  assert.equal(defaultPicnicPlan('together').season, 'warm_canyon_picnic');
  assert.equal(preparePicnicPlan({ house: 'ranch', season: 'nope' }, 1).season, 'winter_thermos_and_home');

  const winter = PICNIC_SEASON_GUIDE.winter_thermos_and_home.detail;
  assert.match(winter, /chilly canyon/i);
  assert.match(winter, /Kyhv Peak/);
  assert.match(winter, /Alpine Loop/);
  assert.match(winter, /closed by the winter snow gate/i);
  assert.match(winter, /UDOT/);
  assert.match(winter, /Forest Service/);
  assert.match(winter, /South Fork/);
  assert.match(winter, /Big Springs/);
  assert.match(winter, /seasonal canyon-road/i);
  assert.match(winter, /thermos picnic/i);
  assert.match(PICNIC_SEASON_GUIDE.shoulder_sun_layers.detail, /snow gate/i);
  assert.match(PICNIC_SEASON_GUIDE.shoulder_sun_layers.detail, /layer/i);
  assert.match(PICNIC_SEASON_GUIDE.warm_canyon_picnic.detail, /warm canyon picnic window/i);
  assert.match(PICNIC_SEASON_GUIDE.warm_canyon_picnic.detail, /verify the UDOT/i);
  assert.match(PICNIC_SEASON_GUIDE.warm_canyon_picnic.detail, /fire and grill restrictions/i);

  const kyhv = PICNIC_SPOTS.find((spot) => spot.id === 'kyhv-peak');
  const alpine = PICNIC_SPOTS.find((spot) => spot.id === 'cascade-alpine');
  const southFork = PICNIC_SPOTS.find((spot) => spot.id === 'south-fork-big-springs');
  assert.equal(kyhv?.stepFree, false);
  assert.equal(alpine?.stepFree, false);
  assert.match(`${kyhv?.summary} ${kyhv?.seasonNote}`, /steep/i);
  assert.match(`${kyhv?.summary} ${kyhv?.seasonNote}`, /Closed by the winter snow gate/);
  assert.match(`${kyhv?.summary} ${kyhv?.seasonNote}`, /UDOT/);
  assert.match(`${kyhv?.summary} ${kyhv?.seasonNote}`, /USFS/);
  assert.match(`${alpine?.summary} ${alpine?.seasonNote}`, /summer-only/i);
  assert.match(`${alpine?.summary} ${alpine?.seasonNote}`, /snow gate/i);
  assert.match(`${alpine?.summary} ${alpine?.seasonNote}`, /USFS fee-corridor notice/);
  assert.match(`${alpine?.summary} ${alpine?.seasonNote}`, /does not quote a price/i);
  assert.match(`${southFork?.summary} ${southFork?.seasonNote}`, /seasonal canyon road and gate status in winter/i);

  assert.match(render('river', 1), /chilly canyon/i);
  assert.match(render('river', 1), /closed by the winter snow gate/i);
  assert.match(render('river', 12), /Kyhv Peak/);
  assert.match(render('ranch', 1), /Alpine Loop/);
  assert.match(render('lindon', 2), /thermos picnic/i);
  assert.match(render('together', 4), /snow gate/i);
  assert.match(render('lindon', 8), /warm canyon picnic window/i);
  const winterSheet = formatPicnicOverlookSheet(defaultPicnicPlan('ranch', 1));
  assert.match(winterSheet, /Kyhv Peak/);
  assert.match(winterSheet, /Alpine Loop/);
  assert.match(winterSheet, /snow gate/i);
  assert.match(winterSheet, /chilly canyon/i);
  assert.equal(winterSheet.includes(PICNIC_LNT_NOTICE), true);
});

test('group size clamps to published sleep caps and together leaves Lindon out', () => {
  assert.match(libSource, /import \{ SLEEPS, SLEEPS_TOGETHER, houseStay \} from '\.\/house-stay'/);
  assert.match(libSource, /quietHoursSentence/);
  assert.equal(libSource.includes(houseStay('river').checkIn), false);
  assert.equal(libSource.includes(quietHoursSentence('river')), false);
  assert.equal(uiSource.includes(houseStay('river').checkIn), false);
  assert.equal(uiSource.includes(quietHoursSentence('river')), false);
  assert.doesNotMatch(libSource, /sleeps 22|sleeps 20|sleeps 12|sleeps 42/i);
  assert.doesNotMatch(uiSource, /sleeps 22|sleeps 20|sleeps 12|sleeps 42/i);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(picnicSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(picnicSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(picnicStayHouses('together'), ['river', 'ranch']);
  assert.deepEqual(picnicStayHouses('river'), ['river']);
  assert.deepEqual(picnicStayHouses('ranch'), ['ranch']);
  assert.deepEqual(picnicStayHouses('lindon'), ['lindon']);
  assert.equal(picnicSleepCap('river'), SLEEPS.river);
  assert.equal(picnicSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(picnicSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(picnicSleepCap('nope'), SLEEPS_TOGETHER);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const cap = SLEEPS[house];
    assert.equal(clampPicnicGroup(house, cap + 9), cap, house);
    assert.equal(clampPicnicGroup(house, cap + 0.9), cap, house);
    assert.equal(defaultPicnicPlan(house).groupSize <= cap, true, house);
    assert.equal(picnicSupplies(clampPicnicGroup(house, cap + 3)).waterBottles, cap, house);
  }
  assert.equal(clampPicnicGroup('together', SLEEPS_TOGETHER + SLEEPS.lindon), SLEEPS_TOGETHER);
  assert.equal(clampPicnicGroup('ranch', 0), 1);
  assert.equal(clampPicnicGroup('river', -8), 1);
  assert.equal(clampPicnicGroup('lindon', Number.NaN), 1);
  assert.equal(clampPicnicGroup('river', Number.POSITIVE_INFINITY), 1);
  assert.equal(clampPicnicGroup('lindon', 1.9), 1);
  assert.equal(clampPicnicGroup('lindon', '4'), 1);
  assert.equal(clampPicnicGroup('together', SLEEPS_TOGETHER), SLEEPS_TOGETHER);
  assert.equal(picnicSupplies(clampPicnicGroup('together', SLEEPS_TOGETHER + SLEEPS.lindon)).waterBottles, SLEEPS_TOGETHER);
});

test('house prep stays on the house that actually has those rooms', () => {
  assert.doesNotMatch(sharedGuestCopy(), SHARED_AMENITY);

  const river = picnicHousePrep('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /Main Lodge kitchen counter/);
  assert.match(river, /heated game garage/);
  assert.match(river, /Vivian Park meadow is right next door/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /quiet hours/i);
  assert.doesNotMatch(river, /fenced yard|fenced lawn|pool table|arcade|casita|pergola|covered porch|stone fireplace|brick fireplace|game room|coffee station/i);

  const ranch = picnicHousePrep('ranch');
  assert.match(ranch, /Lindon foothills/i);
  assert.match(ranch, /Lindon City Park/);
  assert.match(ranch, /Provo Canyon mouth/);
  assert.match(ranch, /fenced yard/);
  assert.match(ranch, /brick fireplace/);
  assert.match(ranch, /pergola hot tub/);
  assert.match(ranch, /detached casita/);
  assert.doesNotMatch(ranch, /sauna|riverbank|riverfront|heated game garage|main lodge|covered porch|stone fireplace|game room|coffee station/i);

  const lindon = picnicHousePrep('lindon');
  assert.match(lindon, /kitchen and coffee station/);
  assert.match(lindon, /covered porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /stone fireplace/);
  assert.doesNotMatch(lindon, /hot tub|sauna|swimwear|game room|heated game garage|pergola|casita|brick fireplace|barrel/i);

  const together = picnicHousePrep('together');
  assert.match(together, /River House and the Ranch House only/);
  assert.match(together, /Lindon House is not part of this stay/);
  assert.match(together, /Main Lodge kitchen counter/);
  assert.match(together, /heated game garage/);
  assert.match(together, /barrel sauna/);
  assert.match(together, /Vivian Park meadow is right next door/);
  assert.match(together, /quiet hours/i);
  assert.match(together, /Lindon City Park/);
  assert.match(together, /Provo Canyon mouth/);
  assert.match(together, /fenced yard/);
  assert.match(together, /brick fireplace/);
  assert.match(together, /pergola hot tub/);
  assert.match(together, /detached casita/);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station|game room/i);

  const riverHtml = render('river', 7);
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.match(riverHtml, /Main Lodge kitchen counter/);
  assert.match(riverHtml, /Vivian Park meadow is right next door/);
  assert.doesNotMatch(riverHtml, /fenced yard|fenced lawn|pool table|arcade|covered porch|stone fireplace|coffee station/i);

  const ranchHtml = render('ranch', 7);
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /fenced yard/i);
  assert.match(ranchHtml, /brick fireplace/i);
  assert.match(ranchHtml, /detached casita/i);
  assert.match(ranchHtml, /Lindon City Park/);
  assert.match(ranchHtml, /Provo Canyon mouth/);
  assert.doesNotMatch(ranchHtml, /sauna|riverbank|riverfront|heated game garage|main lodge|covered porch|stone fireplace|coffee station/i);

  const lindonHtml = render('lindon', 7);
  assert.match(lindonHtml, /covered porch/i);
  assert.match(lindonHtml, /fenced yard/i);
  assert.match(lindonHtml, /stone fireplace/i);
  assert.match(lindonHtml, /coffee station/i);
  assert.doesNotMatch(lindonHtml, /hot tub|sauna|swimwear|game room|heated game garage|pergola|casita|brick fireplace/i);

  const togetherHtml = render('together', 7);
  assert.match(togetherHtml, /Lindon House is not part of this stay/);
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /fenced yard/i);
  assert.match(togetherHtml, /heated game garage/i);
  assert.doesNotMatch(togetherHtml, /covered porch|stone fireplace|coffee station|game room/i);
});

test('Lindon packing list omits hot tub, sauna, and swimwear', () => {
  assert.equal(picnicChecks('lindon', 4).some((item) => item.id === 'warm_return'), false);
  for (const house of ['river', 'ranch', 'together'] as const) {
    const soak = picnicChecks(house, 4).find((item) => item.id === 'warm_return');
    assert.ok(soak, house);
    assert.match(`${soak?.label} ${soak?.detail}`, /swimwear/i);
  }
  assert.match(picnicChecks('river', 4).map((item) => item.detail).join(' '), /barrel sauna/i);
  assert.match(picnicChecks('river', 4).map((item) => item.detail).join(' '), /heated game garage/i);
  assert.match(picnicChecks('ranch', 4).map((item) => item.detail).join(' '), /pergola hot tub/i);
  assert.match(picnicChecks('ranch', 4).map((item) => item.detail).join(' '), /fenced yard/i);
  assert.match(picnicChecks('ranch', 4).map((item) => item.detail).join(' '), /brick fireplace/i);
  assert.doesNotMatch(picnicChecks('ranch', 4).map((item) => item.detail).join(' '), /sauna/i);
  const lindonLines = picnicChecks('lindon', 4).map((item) => `${item.label} ${item.detail}`).join('\n');
  assert.doesNotMatch(lindonLines, /swimwear|hot tub|sauna|game room/i);
  assert.match(lindonLines, /coffee station/);
  assert.match(lindonLines, /Never feed deer/);
  assert.match(lindonLines, /Kyhv Peak/);

  const forced = formatPicnicOverlookSheet({
    house: 'lindon',
    checklist: { warm_return: true, coolers: true },
    note: 'Pack swimwear for the hot tub and the barrel sauna.',
  });
  assert.doesNotMatch(forced, /swimwear|hot tub|sauna/i);
  assert.match(forced, /Coolers: packed/);
  assert.doesNotMatch(render('lindon', 6), /data-bot="utah-picnic-check-warm_return"/);
  assert.match(render('river', 6), /data-bot="utah-picnic-check-warm_return"/);
  assert.match(render('river', 6), /swimwear/i);
  assert.match(render('ranch', 6), /swimwear/i);
  assert.doesNotMatch(render('ranch', 6), /sauna/i);
});

test('Leave No Trace, wildlife, fire, and seasonal-gate notices are always present', () => {
  assert.match(PICNIC_LNT_NOTICE, /Leave No Trace/);
  assert.match(PICNIC_LNT_NOTICE, /pack out every wrapper and food scrap/i);
  assert.match(PICNIC_LNT_NOTICE, /never feed deer, squirrels, or birds/i);
  assert.match(PICNIC_LNT_NOTICE, /fire and grill restrictions/i);
  assert.match(PICNIC_LNT_NOTICE, /county and city park websites/i);
  assert.match(PICNIC_LNT_NOTICE, /first-come/);
  assert.match(PICNIC_LNT_NOTICE, /reserved/);
  assert.match(PICNIC_LNT_NOTICE, /Kyhv Peak/);
  assert.match(PICNIC_LNT_NOTICE, /Alpine Loop/);
  assert.match(PICNIC_LNT_NOTICE, /seasonal road gates/i);
  assert.match(PICNIC_LNT_NOTICE, /UDOT/);

  for (const house of PICNIC_HOUSES) {
    for (const month of [1, 4, 8, 10, 12]) {
      const html = render(house, month);
      assert.equal(html.includes(PICNIC_LNT_NOTICE), true, `${house} ${month} notice`);
      assert.match(html, /data-bot="utah-picnic-overlooks-lnt"/);
      const sheet = formatPicnicOverlookSheet(defaultPicnicPlan(house, month));
      assert.equal(sheet.includes(PICNIC_LNT_NOTICE), true, `${house} ${month} sheet`);
      assert.match(sheet, /Never feed deer, squirrels, or birds/);
      assert.match(sheet, /fire and grill restrictions/i);
      assert.match(sheet, /seasonal road gates/i);
      assert.match(sheet, /first-come/);
    }
  }
  const bare = formatPicnicOverlookSheet();
  assert.equal(bare.includes(PICNIC_LNT_NOTICE), true);
  assert.match(bare, /House: River House \+ Ranch House/);
});

test('map links are Google search queries without a street address, phone, or price', () => {
  assert.equal(PICNIC_SPOTS.length, 7);
  assert.deepEqual(
    PICNIC_SPOTS.map((spot) => spot.name),
    [
      'Vivian Park',
      'Bridal Veil Falls Riverside Picnic Area',
      'South Fork Park & Big Springs Park',
      "Nunn's Park",
      'Kyhv Peak / Squaw Peak Overlook',
      'Lindon City Park & Fryer Park',
      'Cascade Springs & Alpine Loop Overlook Pullouts',
    ],
  );
  const vivian = PICNIC_SPOTS.find((spot) => spot.id === 'vivian-park');
  assert.match(vivian?.summary ?? '', /Heber Creeper/);
  assert.match(vivian?.summary ?? '', /paved walking access/i);
  const bridal = PICNIC_SPOTS.find((spot) => spot.id === 'bridal-veil');
  assert.match(bridal?.summary ?? '', /waterfall mist/i);
  assert.match(bridal?.summary ?? '', /paved parkway/i);
  const lindonParks = PICNIC_SPOTS.find((spot) => spot.id === 'lindon-fryer');
  assert.match(lindonParks?.summary ?? '', /stroller/i);
  assert.match(lindonParks?.summary ?? '', /playgrounds/i);
  assert.equal(lindonParks?.stepFree, true);
  assert.equal(vivian?.stepFree, true);
  assert.equal(bridal?.stepFree, true);

  for (const spot of PICNIC_SPOTS) {
    const url = new URL(spot.mapUrl);
    assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), spot.mapQuery);
    assert.equal(spot.mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.equal(picnicPublishIssues(`${spot.mapQuery}\n${spot.mapUrl}\n${spot.summary}`).join(','), '');
    assert.doesNotMatch(spot.mapQuery, /\d{1,5}\s+\w+\s+(?:street|st|avenue|ave|road|rd|drive|dr)\b/i);
    assert.doesNotMatch(spot.mapQuery, PHONE);
  }
  const html = render('together', 7);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(html, /Heber Creeper/);
  assert.match(html, /USFS fee-corridor notice/);
});

test('published copy invents no prices, phones, hours, ratings, or booking pushes', () => {
  for (const house of PICNIC_HOUSES) {
    const problems = picnicPublishIssues(picnicPublishedCorpus(house));
    assert.deepEqual(problems, [], `${house} corpus: ${problems.join(',')}`);
    const htmlProblems = picnicPublishIssues(render(house, 8));
    assert.deepEqual(htmlProblems, [], `${house} html: ${htmlProblems.join(',')}`);
    const winterProblems = picnicPublishIssues(render(house, 1));
    assert.deepEqual(winterProblems, [], `${house} winter html: ${winterProblems.join(',')}`);
  }
  assert.doesNotMatch(uiSource, BOOKING);
  assert.doesNotMatch(uiSource, PHONE);
  assert.doesNotMatch(uiSource, /\$\d/);
  assert.doesNotMatch(libSource, /\$\d/);
  assert.doesNotMatch(render('together', 6), /book now|instantly book|pay now|we will charge|star rating|rated \d|park hours|open daily/i);
  assert.match(PICNIC_LNT_NOTICE, /first-come/);
  assert.match(sharedGuestCopy(), /fee-corridor/i);
  assert.equal(sharedGuestCopy().includes('$'), false);
});

test('scrubPicnicNote strips secrets, prices, phones, and wrong-house amenities', () => {
  const dollar = String.fromCharCode(36);
  const dirty = `Meet Ada at ada@example.com or 801-555-0199 or (801) 555-0100 or 801.555.0110 or +18015550120. Fee is ${dollar}48 and 25 dollars and USD 15. Door code 4455. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating and rated 4.8.`;
  for (const house of PICNIC_HOUSES) {
    const clean = scrubPicnicNote(house, dirty);
    assert.deepEqual(picnicPublishIssues(clean), [], house);
    assert.doesNotMatch(clean, /ada@example|alpine|4455|star|rated|book now|instantly book|pay now|we will charge/i);
    assert.equal(clean.includes(dollar), false, house);
    assert.equal(scrubPicnicNote(house, clean), clean, house);
  }
  assert.equal(scrubPicnicNote('river', 'Bring the blue blanket after breakfast.'), 'Bring the blue blanket after breakfast.');
  assert.match(scrubPicnicNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /barrel sauna/i);
  assert.match(scrubPicnicNote('river', 'Warm up in the hot tub after the heated game garage.'), /hot tub/i);
  assert.doesNotMatch(scrubPicnicNote('river', 'Use the pergola hot tub.'), /pergola|hot tub/i);
  assert.doesNotMatch(scrubPicnicNote('river', 'Dry gear on the fenced yard by the pool table and arcade.'), /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(
    scrubPicnicNote('ranch', 'Warm up in the barrel sauna on the riverbank beside the heated game garage.'),
    /sauna|riverbank|heated game garage/i,
  );
  assert.match(scrubPicnicNote('ranch', 'Spread the backup on the fenced yard, then the pergola hot tub.'), /fenced yard/i);
  assert.match(scrubPicnicNote('ranch', 'Spread the backup on the fenced yard, then the pergola hot tub.'), /pergola hot tub/i);
  assert.match(scrubPicnicNote('ranch', 'Rest in the detached casita by the brick fireplace.'), /casita/i);
  assert.match(scrubPicnicNote('ranch', 'Rest in the detached casita by the brick fireplace.'), /brick fireplace/i);
  assert.doesNotMatch(
    scrubPicnicNote('lindon', 'Then the hot tub and the barrel sauna and swimwear and the game room on the riverfront.'),
    /hot tub|sauna|swimwear|game room|riverfront/i,
  );
  assert.match(scrubPicnicNote('lindon', 'Eat on the covered porch by the stone fireplace and the coffee station.'), /covered porch/i);
  assert.match(scrubPicnicNote('lindon', 'Eat on the covered porch by the stone fireplace and the coffee station.'), /stone fireplace/i);
  assert.match(scrubPicnicNote('lindon', 'Eat on the covered porch by the stone fireplace and the coffee station.'), /coffee station/i);
  assert.match(scrubPicnicNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /heated game garage/i);
  assert.match(scrubPicnicNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /barrel sauna/i);
  assert.match(scrubPicnicNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /fenced yard/i);
  assert.match(scrubPicnicNote('together', 'Picnic at Lindon City Park after the pergola hot tub.'), /Lindon City Park/);
  assert.doesNotMatch(
    scrubPicnicNote('together', 'Wait on the covered porch at the Lindon House by the stone fireplace and the coffee station.'),
    /covered porch|lindon house|stone fireplace|coffee station/i,
  );
  assert.equal(scrubPicnicNote('river', 12), '');
  assert.equal(scrubPicnicNote('river', 'Book now.', 0), '');
  assert.equal(scrubPicnicNote('river', '   '), '');
});

test('plans persist per house and recover from corrupt JSON', () => {
  for (const house of PICNIC_HOUSES) {
    assert.equal(picnicStorageKey(house), `${PICNIC_STORAGE_PREFIX}:${house}`);
  }
  assert.equal(picnicStorageKey('nope'), `${PICNIC_STORAGE_PREFIX}:together`);

  const store = memoryStorage();
  const river = savePicnicPlan(store, {
    house: 'river',
    spotIds: ['vivian-park', 'not-a-spot', 'vivian-park', 'kyhv-peak'],
    groupSize: SLEEPS.river + SLEEPS.lindon,
    vibe: 'sunset_overlook',
    stepFree: true,
    season: 'winter_thermos_and_home',
    checklist: { coolers: true, gate_check: true, warm_return: true },
    note: 'Fee $48. Call 801-555-0199. Book now. Fenced yard.',
  });
  assert.equal(river.groupSize, SLEEPS.river);
  assert.deepEqual(river.spotIds, ['vivian-park', 'kyhv-peak']);
  assert.equal(river.vibe, 'sunset_overlook');
  assert.equal(river.stepFree, true);
  assert.equal(river.season, 'winter_thermos_and_home');
  assert.equal(river.checklist.coolers, true);
  assert.equal(river.checklist.gate_check, true);
  assert.equal(river.checklist.warm_return, true);
  assert.equal(river.checklist.blankets, false);
  assert.doesNotMatch(river.note, /fenced yard|book now|801/i);
  assert.equal(river.note.includes('$'), false);
  assert.equal(picnicSupplies(river.groupSize).waterBottles, SLEEPS.river);

  savePicnicPlan(store, {
    house: 'ranch',
    spotIds: ['lindon-fryer'],
    groupSize: 3,
    season: 'shoulder_sun_layers',
    vibe: 'valley_stroller_friendly',
    note: 'Valley lawn if the canyon breeze picks up.',
  });
  const rawRiver = store.getItem(`${PICNIC_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('vivian-park'), true);
  assert.equal(rawRiver?.includes('$'), false);
  assert.doesNotMatch(rawRiver ?? '', PHONE);
  assert.equal(store.getItem(`${PICNIC_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${PICNIC_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadPicnicPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.plan.season, 'winter_thermos_and_home');
  assert.equal(loadedRiver.plan.checklist.coolers, true);
  assert.equal(loadedRiver.plan.stepFree, true);
  const loadedRanch = loadPicnicPlan(store, 'ranch', 8);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.plan.spotIds, ['lindon-fryer']);
  assert.equal(loadedRanch.plan.note, 'Valley lawn if the canyon breeze picks up.');
  assert.equal(loadedRanch.plan.season, 'shoulder_sun_layers');
  assert.equal(loadedRanch.plan.vibe, 'valley_stroller_friendly');

  const typed = savePicnicPlan(store, { house: 'together', stepFree: 'yes', vibe: 'not-a-vibe', groupSize: '4' });
  assert.equal(typed.stepFree, false);
  assert.equal(typed.vibe, 'all');
  assert.equal(typed.groupSize, 1);
  assert.equal(typed.house, 'together');

  store.setItem(`${PICNIC_STORAGE_PREFIX}:lindon`, '{');
  assert.equal(loadPicnicPlan(store, 'lindon', 4).saved, false);
  assert.equal(loadPicnicPlan(store, 'lindon', 4).plan.season, 'shoulder_sun_layers');
  assert.equal(loadPicnicPlan(store, 'lindon', 4).plan.house, 'lindon');
  store.setItem(`${PICNIC_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadPicnicPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${PICNIC_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadPicnicPlan(store, 'lindon', 9).saved, false);
  store.setItem(
    `${PICNIC_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', spotIds: ['lindon-fryer'], note: 'wrong house' }),
  );
  assert.equal(loadPicnicPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadPicnicPlan(store, 'lindon', 3).plan.house, 'lindon');
  store.setItem(`${PICNIC_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 2, house: 'lindon', spotIds: ['vivian-park'] }));
  assert.equal(loadPicnicPlan(store, 'lindon', 3).saved, false);
  store.setItem(`${PICNIC_STORAGE_PREFIX}:lindon`, 'x'.repeat(PICNIC_STORAGE_LIMIT + 1));
  assert.equal(loadPicnicPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadPicnicPlan(store, 'river', 8).saved, true);
  assert.equal(loadPicnicPlan(store, 'lindon', 1).plan.checklist.warm_return, false);

  const throwing: PicnicStorage = {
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
  assert.equal(loadPicnicPlan(throwing, 'ranch', 1).saved, false);
  assert.equal(savePicnicPlan(throwing, { house: 'ranch', groupSize: 2 }).house, 'ranch');
  assert.equal(resetPicnicPlan(throwing, 'ranch', 1).season, 'winter_thermos_and_home');

  const reset = resetPicnicPlan(store, 'river', 8);
  assert.equal(store.getItem(`${PICNIC_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.season, 'warm_canyon_picnic');
  assert.deepEqual(reset.spotIds, []);
  assert.equal(store.getItem(`${PICNIC_STORAGE_PREFIX}:ranch`)?.includes('lindon-fryer'), true);
  assert.equal(loadPicnicPlan(store, 'ranch', 1).plan.season, 'shoulder_sun_layers');
  assert.equal(loadPicnicPlan(null, 'lindon', 2).saved, false);
  assert.equal(loadPicnicPlan(null, 'lindon', 2).plan.season, 'winter_thermos_and_home');
});

test('the overlook sheet carries the plan, the published stay clock, and the notice', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const clock = picnicStayClock(house);
    assert.equal(clock.checkIn, houseStay(house).checkIn);
    assert.equal(clock.checkOut, houseStay(house).checkOut);
    assert.equal(clock.quietHours, quietHoursSentence(house));
    assert.ok(clock.quietHours.length > 0);
    const html = render(house, 6);
    assert.equal(html.includes(clock.checkIn), true, house);
    assert.equal(html.includes(clock.checkOut), true, house);
    assert.equal(html.includes(clock.quietHours), true, house);
    const sheet = formatPicnicOverlookSheet(defaultPicnicPlan(house, 6));
    assert.equal(sheet.includes(clock.checkIn), true, `${house} sheet in`);
    assert.equal(sheet.includes(clock.checkOut), true, `${house} sheet out`);
    assert.equal(sheet.includes(clock.quietHours), true, `${house} sheet quiet`);
    assert.equal(sheet.includes(picnicHousePrep(house)), true, house);
    assert.equal(sheet.includes(PICNIC_LNT_NOTICE), true, house);
  }
  const together = picnicStayClock('together');
  assert.equal(together.checkIn, houseStay('river').checkIn);
  assert.equal(together.checkOut, houseStay('ranch').checkOut);
  assert.equal(together.quietHours, quietHoursSentence('river'));
  assert.equal(together.quietHours, quietHoursSentence('ranch'));

  const sheet = formatPicnicOverlookSheet({
    house: 'river',
    spotIds: ['kyhv-peak', 'bridal-veil'],
    groupSize: 6,
    vibe: 'sunset_overlook',
    season: 'warm_canyon_picnic',
    checklist: { water: true, blankets: true, pack_out: false },
    note: 'Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. Fenced yard after.',
  });
  assert.match(sheet, /Picnic & Sunset Overlook Sheet/);
  assert.match(sheet, /House: River House/);
  assert.match(sheet, /Season: Warm canyon picnic/);
  assert.match(sheet, /Vibe: Sunset overlook/);
  assert.match(sheet, /Group: 6/);
  assert.match(sheet, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(sheet, /Kyhv Peak \/ Squaw Peak Overlook/);
  assert.match(sheet, /Bridal Veil Falls Riverside Picnic Area/);
  assert.match(sheet, /Closed by the winter snow gate/);
  assert.match(sheet, /Water bottles: packed/);
  assert.match(sheet, /Blankets: packed/);
  assert.match(sheet, /Pack out every scrap: still to pack/);
  assert.match(sheet, /Blankets: 2/);
  assert.match(sheet, /Trash bags: 1/);
  assert.match(sheet, /Water bottles: 6/);
  assert.match(sheet, /heated game garage/);
  assert.equal(sheet.includes(PICNIC_LNT_NOTICE), true);
  assert.doesNotMatch(sheet, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);
  assert.match(formatPicnicOverlookSheet(defaultPicnicPlan('lindon', 6)), /None chosen yet/);
  assert.match(formatPicnicOverlookSheet(defaultPicnicPlan('lindon', 6)), /None yet/);
  assert.doesNotMatch(formatPicnicOverlookSheet(defaultPicnicPlan('ranch', 8)), /sauna|riverbank|riverfront/i);
});

test('supplies scale with the group, and filters honor vibe and step-free access', () => {
  assert.deepEqual(picnicSupplies(1), { blankets: 1, trashBags: 1, waterBottles: 1 });
  assert.deepEqual(picnicSupplies(4), { blankets: 1, trashBags: 1, waterBottles: 4 });
  assert.deepEqual(picnicSupplies(5), { blankets: 2, trashBags: 1, waterBottles: 5 });
  assert.deepEqual(picnicSupplies(7), { blankets: 2, trashBags: 2, waterBottles: 7 });
  const cap = SLEEPS_TOGETHER;
  const scaled = picnicSupplies(clampPicnicGroup('together', cap + SLEEPS.lindon));
  assert.equal(scaled.waterBottles, cap);
  assert.equal(scaled.blankets, Math.ceil(cap / 4));
  assert.equal(scaled.trashBags, Math.ceil(cap / 6));
  const line = picnicSupplyLine(1);
  assert.match(line, /1 blanket/);
  assert.match(line, /1 trash bag/);
  assert.match(line, /1 water bottle/);
  assert.equal(picnicPublishIssues(picnicSupplyLine(cap)).join(','), '');
  assert.equal(picnicSupplyLine(cap).includes('$'), false);
  const packLine = picnicChecks('river', 7).find((item) => item.id === 'blankets')?.detail ?? '';
  assert.match(packLine, /2 blankets/);
  assert.match(picnicChecks('river', 7).find((item) => item.id === 'trash_bags')?.detail ?? '', /2 trash bags/);
  assert.match(picnicChecks('river', 7).find((item) => item.id === 'water')?.detail ?? '', /7 water bottles/);

  assert.deepEqual(
    visiblePicnicSpots('sunset_overlook', false).map((spot) => spot.id),
    ['kyhv-peak', 'cascade-alpine'],
  );
  assert.deepEqual(visiblePicnicSpots('sunset_overlook', true).map((spot) => spot.id), []);
  assert.deepEqual(visiblePicnicSpots('valley_stroller_friendly', true).map((spot) => spot.id), ['lindon-fryer']);
  assert.deepEqual(visiblePicnicSpots('all', true).map((spot) => spot.id), ['vivian-park', 'bridal-veil', 'nunns-park', 'lindon-fryer']);
  assert.deepEqual(visiblePicnicSpots('shaded_pavilion', true).map((spot) => spot.id), ['vivian-park', 'lindon-fryer']);
  assert.equal(visiblePicnicSpots('riverside_meadow', false).some((spot) => spot.id === 'kyhv-peak'), false);
  assert.equal(visiblePicnicSpots('nope', false).length, PICNIC_SPOTS.length);
  assert.deepEqual([...PICNIC_VIBES], ['riverside_meadow', 'sunset_overlook', 'shaded_pavilion', 'valley_stroller_friendly']);

  const html = render('together', 6);
  assert.match(html, /data-vibe="all"/);
  assert.match(html, /data-step-free="no"/);
  assert.match(html, /Stroller and step-free/);
  assert.match(html, /data-bot="utah-picnic-supplies"/);
  assert.match(html, /data-blankets="1"/);
  assert.match(html, /data-water-bottles="4"/);
  assert.match(html, /Pack 1 blanket, 1 trash bag, and 4 water bottles/);
});

test('SSR renders all four stay scopes from the picnic guide root', () => {
  for (const house of PICNIC_HOUSES) {
    const html = render(house, 7);
    const cap = picnicSleepCap(house);
    assert.match(html, /data-bot="utah-picnic-overlooks-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-season="warm_canyon_picnic"/);
    assert.match(html, /data-vibe="all"/);
    assert.match(html, /data-step-free="no"/);
    assert.match(html, /data-group="4"/);
    assert.match(html, new RegExp(`data-sleep-cap="${cap}"`));
    assert.match(html, new RegExp(`data-storage-key="${PICNIC_STORAGE_PREFIX}:${house}"`));
    assert.match(html, /data-bot="utah-picnic-overlooks-notice"/);
    assert.match(html, /data-bot="utah-picnic-overlooks-lnt"/);
    assert.match(html, /data-bot="utah-picnic-overlooks-copy"/);
    assert.match(html, /data-bot="utah-picnic-overlooks-reset"/);
    assert.match(html, /data-bot="utah-picnic-overlooks-sheet"/);
    assert.match(html, /data-bot="utah-picnic-step-free"/);
    assert.match(html, /Copy Picnic (?:&|&amp;) Sunset Overlook Sheet/);
    assert.match(html, /Leave No Trace and Canyon Wildlife/);
    for (const spot of PICNIC_SPOTS) {
      assert.match(html, new RegExp(`data-bot="utah-picnic-spot-${spot.id}"`));
      assert.match(html, new RegExp(`data-bot="utah-picnic-map-${spot.id}"`));
    }
    for (const vibe of PICNIC_VIBES) {
      assert.match(html, new RegExp(`data-bot="utah-picnic-vibe-${vibe}"`));
    }
    assert.match(html, /data-bot="utah-picnic-vibe-all"/);
    for (const season of ['warm_canyon_picnic', 'shoulder_sun_layers', 'winter_thermos_and_home'] as const) {
      assert.match(html, new RegExp(`data-bot="utah-picnic-season-${season}"`));
    }
  }
  const fallback = renderToStaticMarkup(createElement(UtahPicnicOverlooksGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-season="warm_canyon_picnic"/);
  assert.match(fallback, /Lindon House is not part of this stay/);
  const invalid = renderToStaticMarkup(
    createElement(UtahPicnicOverlooksGuide, { house: 'nope' as PicnicHouseScope, month: 2 }),
  );
  assert.match(invalid, /data-house="together"/);
  assert.match(invalid, /data-season="winter_thermos_and_home"/);
  assert.equal(resolvePicnicHouse('nope'), 'together');
  assert.match(render('ranch', 1), /data-season="winter_thermos_and_home"/);
  assert.match(render('lindon', 5), /data-season="shoulder_sun_layers"/);
  assert.match(render('river', 11), /data-season="shoulder_sun_layers"/);
  assert.match(render('together', 6), /data-season="warm_canyon_picnic"/);
  assert.doesNotMatch(render('lindon', 1), /hot tub|sauna|swimwear/i);
  assert.match(render('lindon', 1), /Closed by the winter snow gate/);
  assert.match(render('lindon', 1), /USFS fee-corridor notice/);
});
