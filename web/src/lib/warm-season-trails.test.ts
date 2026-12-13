import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';
import {
  BRIEF_CLOSING,
  BRIEF_TITLE,
  CATALOG_MINUTE_NOTE,
  EFFORT_DETAIL,
  EMPTY_OUTINGS_LINE,
  GUIDE_HEADING,
  NO_PRICE_NOTE,
  NO_SAFE_LEVEL,
  PUBLISHED_MINUTE_NOTE,
  SKI_CONCIERGE_NAME,
  TRAIL_BASECAMPS,
  TRAIL_EFFORT_FILTERS,
  TRAIL_HONESTY,
  TRAIL_SEASONS,
  TRAIL_SPORT_FILTERS,
  WARM_PLAN_LINE,
  WARM_SEASON_OUTINGS,
  WINTER_PLAN_LINE,
  basecampHouses,
  cautionActive,
  closestPublishedHouse,
  defaultTrailSeason,
  formatTrailheadGearBrief,
  googleMapsSearchUrl,
  housePublishedMinutes,
  orderOutings,
  outingById,
  outingsFor,
  pickClosestHouse,
  seasonalCautionOutings,
  seasonalRoadsHref,
  snowClosedActive,
  snowClosedOutingList,
  trailDirectionsUrl,
  trailDriveLines,
  trailSeasonForMonth,
  usgsHydrographHref,
  visibleOutings,
  type TrailBasecamp,
  type TrailOuting,
  type TrailSeason,
} from './warm-season-trails.ts';

const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const libSource = readFileSync(new URL('./warm-season-trails.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/WarmSeasonTrailsGuide.tsx', import.meta.url), 'utf8');

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function origin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function minutesTo(id: string): Record<HouseId, number> {
  const row = origin(id);
  return { ranch: row.minutesTo.ranch, lindon: row.minutesTo.lindon, river: row.minutesTo.river };
}

function must(id: string): TrailOuting {
  const row = outingById(id);
  assert.ok(row, id);
  return row;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function block(brief: string, name: string): string {
  const token = `. ${name}\nSport:`;
  const start = brief.indexOf(token);
  assert.ok(start >= 0, name);
  const rest = brief.slice(start + token.length);
  const next = rest.search(/\n\d+\. /);
  return next === -1 ? brief.slice(start) : brief.slice(start, start + token.length + next);
}

test('catalog keeps the four warm-season sports and the effort scale', () => {
  assert.deepEqual(
    WARM_SEASON_OUTINGS.map((row) => row.id),
    [
      'parkway-stroll',
      'parkway-bike',
      'provo-river-float',
      'deer-creek-paddle',
      'soldier-hollow',
      'stewart-falls',
      'sundance-mtb',
      'alpine-loop-ride',
      'utah-valley-golf',
      'timpanogos-summit',
    ],
  );
  assert.deepEqual(
    outingsFor('hiking').map((row) => row.id),
    ['parkway-stroll', 'stewart-falls', 'timpanogos-summit'],
  );
  assert.deepEqual(
    outingsFor('biking').map((row) => row.id),
    ['parkway-bike', 'sundance-mtb', 'alpine-loop-ride'],
  );
  assert.deepEqual(
    outingsFor('paddle').map((row) => row.id),
    ['provo-river-float', 'deer-creek-paddle'],
  );
  assert.deepEqual(
    outingsFor('golf').map((row) => row.id),
    ['soldier-hollow', 'utah-valley-golf'],
  );
  assert.deepEqual(
    outingsFor('all', 'easy').map((row) => row.id),
    ['parkway-stroll', 'parkway-bike', 'deer-creek-paddle'],
  );
  assert.deepEqual(
    outingsFor('all', 'moderate').map((row) => row.id),
    ['provo-river-float', 'soldier-hollow', 'stewart-falls', 'sundance-mtb', 'alpine-loop-ride', 'utah-valley-golf'],
  );
  assert.deepEqual(outingsFor('all', 'alpine').map((row) => row.id), ['timpanogos-summit']);
  assert.deepEqual(outingsFor('golf', 'alpine').map((row) => row.id), []);
  assert.deepEqual(outingsFor('biking', 'easy').map((row) => row.id), ['parkway-bike']);
  assert.match(EFFORT_DETAIL.alpine, /alpine start/);
  assert.match(EFFORT_DETAIL.alpine, /hydration/);
  assert.match(EFFORT_DETAIL.alpine, /early-summer snowfield/);
  assert.equal(GUIDE_HEADING, 'Wasatch Back Trails, Mountain Biking, Deer Creek Paddle & Golf');
});

test('published drives match canyon-map pins and the Thanksgiving Point origin', () => {
  const bridal = pin('bridal');
  const vivian = pin('vivian');
  const sundance = pin('sundance');
  const deer = pin('deercreek');
  const sundanceOrigin = origin('sundance-origin');
  const point = origin('siliconslopes');

  const stroll = must('parkway-stroll');
  assert.deepEqual(
    stroll.published.map((drive) => drive.sourceId),
    ['bridal', 'vivian'],
  );
  assert.equal(stroll.published[0]?.kind, 'canyon-pin');
  assert.equal(stroll.published[0]?.role, 'destination');
  assert.deepEqual(stroll.published[0]?.minutes, bridal.minutes);
  assert.deepEqual(stroll.published[1]?.minutes, vivian.minutes);
  assert.equal(stroll.maps[0]?.query, bridal.mapsQuery);
  assert.equal(stroll.maps[1]?.query, vivian.mapsQuery);
  assert.equal(stroll.approximateNote, null);
  assert.ok(stroll.summary.includes(bridal.note));
  assert.ok(stroll.summary.includes(vivian.note));
  assert.match(stroll.summary, /overlook/);
  assert.match(stroll.summary, /not a climb/);

  const bike = must('parkway-bike');
  assert.deepEqual(bike.published[0]?.minutes, vivian.minutes);
  assert.deepEqual(bike.published[1]?.minutes, bridal.minutes);
  assert.match(bike.summary, /family/);
  assert.match(bike.summary, /e-bike/);
  assert.equal(bike.approximateNote, null);
  const riverTrail = houseProfile('river').highlights.find((item) => item.title === 'On the Provo River');
  assert.ok(riverTrail);
  assert.ok(bike.summary.includes(riverTrail.detail));
  assert.equal(libSource.includes('where the paved canyon trail ends'), false);

  for (const id of ['stewart-falls', 'sundance-mtb'] as const) {
    const row = must(id);
    assert.equal(row.published[0]?.kind, 'canyon-pin');
    assert.equal(row.published[0]?.sourceId, 'sundance');
    assert.equal(row.published[0]?.role, 'destination');
    assert.deepEqual(row.published[0]?.minutes, sundance.minutes);
    assert.equal(row.published[0]?.corridorNote, sundanceOrigin.winterNote);
    assert.deepEqual(row.published[0]?.routeTo, sundanceOrigin.routeTo);
    assert.equal(row.maps[0]?.query, sundance.mapsQuery);
    assert.ok(row.summary.includes(sundance.note));
  }

  const loop = must('alpine-loop-ride');
  assert.equal(loop.published[0]?.role, 'approach');
  assert.equal(loop.published[0]?.sourceId, 'sundance');
  assert.deepEqual(loop.published[0]?.minutes, sundance.minutes);
  assert.equal(loop.published[0]?.corridorNote, sundanceOrigin.winterNote);
  assert.match(loop.summary, /snow-free/);
  assert.match(loop.seasonNote, /snow-closed/);

  const paddle = must('deer-creek-paddle');
  assert.equal(paddle.published[0]?.role, 'destination');
  assert.equal(paddle.published[0]?.sourceId, 'deercreek');
  assert.deepEqual(paddle.published[0]?.minutes, deer.minutes);
  assert.equal(paddle.maps[0]?.query, deer.mapsQuery);
  assert.equal(paddle.approximateNote, null);
  assert.ok(paddle.summary.includes(deer.note));

  const golf = must('utah-valley-golf');
  assert.equal(golf.published[0]?.kind, 'travel-origin');
  assert.equal(golf.published[0]?.role, 'destination');
  assert.equal(golf.published[0]?.sourceId, 'siliconslopes');
  assert.deepEqual(golf.published[0]?.minutes, minutesTo('siliconslopes'));
  assert.equal(golf.published[0]?.corridorNote, point.winterNote);
  assert.deepEqual(golf.published[0]?.routeTo, point.routeTo);
  assert.equal(golf.maps[0]?.query, point.originQuery);
  assert.match(golf.name, /Utah Valley/);
  assert.match(golf.summary, /Timpanogos Golf Club/);
  assert.match(golf.summary, /Hobble Creek/);
  assert.match(golf.summary, /Thanksgiving Point/);

  assert.equal(libSource.includes('607-foot'), false);
  assert.equal(libSource.includes('Heber Creeper'), false);
  assert.equal(libSource.includes('Foundry Grill'), false);
  assert.equal(libSource.includes('ziplining above the dam'), false);
  assert.equal(libSource.includes(sundanceOrigin.winterNote), false);
  assert.equal(/\b(ranch|lindon|river):\s*\d+/.test(libSource + uiSource), false);
});

test('unpinned trailheads and courses stay approximate planning estimates', () => {
  const timp = must('timpanogos-summit');
  assert.deepEqual(timp.published, []);
  assert.equal(closestPublishedHouse(timp), null);
  assert.match(timp.approximateNote ?? '', /Approximate planning estimate/);
  assert.match(timp.approximateNote ?? '', /no minute is shown/);
  assert.match(timp.approximateNote ?? '', /Aspen Grove/);
  assert.match(timp.approximateNote ?? '', /Timpooneke/);
  assert.match(timp.summary, /alpine start/);
  assert.match(timp.seasonNote, /alpine start/);
  assert.match(timp.seasonNote, /Hydration/);
  assert.match(timp.seasonNote, /Early-summer snowfields/);
  assert.match(timp.gear.join('\n'), /Alpine start/);
  assert.match(timp.gear.join('\n'), /Hydration/);
  assert.equal(timp.effort, 'alpine');
  const mountain = houseProfile('lindon').highlights.find((item) => item.title === 'Mountain views');
  assert.ok(mountain);
  assert.ok(timp.summary.includes(mountain.detail));
  assert.ok(timp.summary.includes(pin('lindon').note));
  assert.equal(libSource.includes('fills the kitchen window'), false);
  for (const house of houses) assert.deepEqual(trailDriveLines(timp, house), []);

  const stewart = must('stewart-falls');
  assert.match(stewart.approximateNote ?? '', /Approximate planning estimate/);
  assert.match(stewart.approximateNote ?? '', /Aspen Grove/);
  assert.match(stewart.approximateNote ?? '', /none is added/);
  assert.match(stewart.summary, /on foot/);
  assert.equal(stewart.maps[1]?.query, 'Stewart Falls Trailhead, Sundance, UT');

  const soldier = must('soldier-hollow');
  assert.equal(soldier.published[0]?.role, 'approach');
  assert.equal(soldier.published[0]?.sourceId, 'deercreek');
  assert.deepEqual(soldier.published[0]?.minutes, pin('deercreek').minutes);
  assert.match(soldier.approximateNote ?? '', /short continuation/);
  assert.match(soldier.approximateNote ?? '', /none is added/);
  assert.match(soldier.approximateNote ?? '', /Soldier Hollow/);
  assert.equal(closestPublishedHouse(soldier)?.what, pin('deercreek').name);
  assert.notEqual(closestPublishedHouse(soldier)?.what.includes('Soldier Hollow'), true);

  const loop = must('alpine-loop-ride');
  assert.match(loop.approximateNote ?? '', /none is added/);
  assert.match(loop.approximateNote ?? '', /summit beyond Sundance/);
  assert.match(loop.approximateNote ?? '', /live road status/);

  const float = must('provo-river-float');
  assert.match(float.approximateNote ?? '', /none is added/);
  assert.match(float.approximateNote ?? '', /other than Vivian Park/);
  assert.equal(float.published[0]?.sourceId, 'vivian');

  const valley = must('utah-valley-golf');
  assert.match(valley.approximateNote ?? '', /no minute is shown/);
  assert.match(valley.approximateNote ?? '', /Timpanogos Golf Club/);
  assert.match(valley.approximateNote ?? '', /Hobble Creek/);
  assert.match(valley.approximateNote ?? '', /Silicon Slopes/);
});

test('closest house and ordering follow published minutes', () => {
  const bridal = pin('bridal');
  const vivian = pin('vivian');
  const sundance = pin('sundance');
  const deer = pin('deercreek');
  const point = origin('siliconslopes');

  const stroll = must('parkway-stroll');
  assert.equal(closestPublishedHouse(stroll)?.house, 'river');
  assert.equal(closestPublishedHouse(stroll)?.minutes, vivian.minutes.river);
  assert.equal(closestPublishedHouse(stroll)?.what, vivian.name);
  assert.equal(housePublishedMinutes(stroll, 'ranch'), Math.min(bridal.minutes.ranch, vivian.minutes.ranch));
  assert.equal(housePublishedMinutes(stroll, 'river'), vivian.minutes.river);
  const riverLines = trailDriveLines(stroll, 'river').join('\n');
  assert.match(riverLines, new RegExp(`${bridal.minutes.river} published planning minutes`));
  assert.match(riverLines, new RegExp(`${vivian.minutes.river} published planning minutes`));
  assert.match(riverLines, new RegExp(escapeRegExp(PUBLISHED_MINUTE_NOTE)));

  assert.equal(closestPublishedHouse(must('stewart-falls'))?.house, 'river');
  assert.equal(closestPublishedHouse(must('stewart-falls'))?.minutes, sundance.minutes.river);
  assert.equal(closestPublishedHouse(must('deer-creek-paddle'))?.minutes, deer.minutes.river);
  assert.equal(closestPublishedHouse(must('soldier-hollow'))?.house, 'river');
  assert.equal(closestPublishedHouse(must('soldier-hollow'))?.minutes, deer.minutes.river);
  assert.equal(closestPublishedHouse(must('utah-valley-golf'))?.house, 'ranch');
  assert.equal(closestPublishedHouse(must('utah-valley-golf'))?.minutes, point.minutesTo.ranch);
  assert.equal(closestPublishedHouse(must('timpanogos-summit')), null);

  assert.equal(pickClosestHouse({ ranch: 10, lindon: 10, river: 10 }), 'ranch');
  assert.equal(pickClosestHouse({ ranch: 12, lindon: 9, river: 9 }), 'lindon');
  assert.equal(pickClosestHouse({ ranch: vivian.minutes.ranch, lindon: vivian.minutes.lindon, river: vivian.minutes.river }), 'river');

  const riverSummer = visibleOutings({ house: 'river', season: 'summer' }).map((row) => row.id);
  assert.deepEqual(riverSummer.slice(0, 3), ['parkway-stroll', 'parkway-bike', 'provo-river-float']);
  assert.ok(deer.minutes.river < sundance.minutes.river);
  assert.ok(riverSummer.indexOf('deer-creek-paddle') < riverSummer.indexOf('stewart-falls'));
  assert.ok(riverSummer.indexOf('soldier-hollow') < riverSummer.indexOf('stewart-falls'));
  assert.ok(sundance.minutes.river < point.minutesTo.river);
  assert.ok(riverSummer.indexOf('alpine-loop-ride') < riverSummer.indexOf('utah-valley-golf'));
  assert.equal(riverSummer.at(-1), 'timpanogos-summit');

  const ranchSummer = orderOutings(WARM_SEASON_OUTINGS, 'ranch', 'summer').map((row) => row.id);
  assert.ok(bridal.minutes.ranch < point.minutesTo.ranch);
  assert.ok(point.minutesTo.ranch < vivian.minutes.ranch);
  assert.ok(ranchSummer.indexOf('parkway-stroll') < ranchSummer.indexOf('utah-valley-golf'));
  assert.ok(ranchSummer.indexOf('utah-valley-golf') < ranchSummer.indexOf('provo-river-float'));
  assert.ok(sundance.minutes.ranch < deer.minutes.ranch);
  assert.ok(ranchSummer.indexOf('stewart-falls') < ranchSummer.indexOf('deer-creek-paddle'));

  const together = visibleOutings({ house: 'together', season: 'summer' }).map((row) => row.id);
  assert.deepEqual(together.slice(0, 3), ['parkway-stroll', 'parkway-bike', 'provo-river-float']);
  assert.ok(sundance.minutes.river < point.minutesTo.ranch);
  assert.ok(together.indexOf('sundance-mtb') < together.indexOf('utah-valley-golf'));
  assert.equal(together.at(-1), 'timpanogos-summit');

  const hiking = visibleOutings({ sport: 'hiking', house: 'together', season: 'summer' }).map((row) => row.id);
  assert.deepEqual(hiking, ['parkway-stroll', 'stewart-falls', 'timpanogos-summit']);
});

test('winter sinks snow-closed plans and points to the paved walk and ski concierge', () => {
  assert.deepEqual(
    snowClosedOutingList('winter').map((row) => row.id),
    ['stewart-falls', 'sundance-mtb', 'alpine-loop-ride', 'timpanogos-summit'],
  );
  assert.equal(snowClosedActive(must('parkway-stroll'), 'winter'), false);
  assert.equal(must('parkway-stroll').winterPosture, 'paved-walk');
  assert.equal(must('parkway-bike').winterPosture, 'paved-walk');
  assert.equal(cautionActive(must('parkway-stroll'), 'winter'), false);
  assert.equal(snowClosedActive(must('sundance-mtb'), 'winter'), true);
  assert.equal(snowClosedActive(must('alpine-loop-ride'), 'winter'), true);
  assert.match(must('sundance-mtb').seasonNote, /summer and fall/);
  assert.match(must('sundance-mtb').seasonNote, /snow-closed/);
  assert.match(must('sundance-mtb').seasonNote, /does not report a lift schedule/);
  assert.match(WINTER_PLAN_LINE, /snow-closed/);
  assert.match(WINTER_PLAN_LINE, /paved lower canyon/);
  assert.match(WINTER_PLAN_LINE, new RegExp(escapeRegExp(SKI_CONCIERGE_NAME)));
  assert.equal(SKI_CONCIERGE_NAME, 'Ski Trip Concierge');

  const winter = orderOutings(WARM_SEASON_OUTINGS, 'river', 'winter').map((row) => row.id);
  assert.deepEqual(winter.slice(0, 2), ['parkway-stroll', 'parkway-bike']);
  assert.ok(origin('siliconslopes').minutesTo.river > pin('sundance').minutes.river);
  assert.ok(winter.indexOf('utah-valley-golf') < winter.indexOf('stewart-falls'));
  assert.ok(winter.indexOf('utah-valley-golf') < winter.indexOf('sundance-mtb'));
  assert.ok(winter.indexOf('provo-river-float') < winter.indexOf('deer-creek-paddle'));
  assert.equal(winter.at(-1), 'timpanogos-summit');

  const brief = formatTrailheadGearBrief({ house: 'together', season: 'winter', sport: 'all', effort: 'all' });
  assert.match(brief, new RegExp(escapeRegExp(WINTER_PLAN_LINE)));
  assert.match(brief, /Snow-closed plan for Winter/);
  assert.match(brief, /Ski Trip Concierge/);
  assert.match(brief, /paved lower canyon/);
  assert.equal(brief.includes(WARM_PLAN_LINE), false);
  for (const name of ['Stewart Falls', 'Sundance lift-served mountain biking', 'Alpine Loop road cycling', 'Mount Timpanogos']) {
    assert.match(brief, new RegExp(`- ${escapeRegExp(name)}: Snow-closed plan for Winter`));
  }
});

test('spring keeps the high country snow-closed and summer does not pretend a live opening', () => {
  assert.deepEqual(
    snowClosedOutingList('spring').map((row) => row.id),
    ['sundance-mtb', 'alpine-loop-ride', 'timpanogos-summit'],
  );
  assert.equal(snowClosedActive(must('stewart-falls'), 'spring'), false);
  assert.equal(cautionActive(must('stewart-falls'), 'spring'), true);
  assert.match(must('stewart-falls').seasonNote, /Spring often still holds snow/);
  assert.deepEqual(snowClosedOutingList('summer'), []);
  assert.deepEqual(snowClosedOutingList('fall'), []);

  const summer = formatTrailheadGearBrief({ house: 'river', season: 'summer', sport: 'all', effort: 'all' });
  assert.match(summer, new RegExp(escapeRegExp(WARM_PLAN_LINE)));
  assert.equal(summer.includes('Snow-closed plan for'), false);
  assert.equal(summer.includes(SKI_CONCIERGE_NAME), false);
  assert.match(summer, /Early-summer snowfields/);
  assert.match(summer, /morning glass/);
  assert.match(summer, /snow-closed/);
  assert.match(summer, /Seasonal caution is on for Summer/);

  const spring = formatTrailheadGearBrief({ house: 'together', season: 'spring', sport: 'all', effort: 'all' });
  assert.match(spring, /Snow-closed plan for Spring/);
  assert.equal(spring.includes(SKI_CONCIERGE_NAME), false);
  assert.match(spring, /Spring often still holds snow/);
});

test('seasonal caution lists skip outings already marked snow-closed', () => {
  assert.deepEqual(
    seasonalCautionOutings('winter').map((row) => row.id),
    ['parkway-bike', 'provo-river-float', 'deer-creek-paddle', 'soldier-hollow', 'utah-valley-golf'],
  );
  assert.deepEqual(
    seasonalCautionOutings('spring').map((row) => row.id),
    ['provo-river-float', 'deer-creek-paddle', 'stewart-falls'],
  );
  assert.deepEqual(
    seasonalCautionOutings('summer').map((row) => row.id),
    ['provo-river-float', 'deer-creek-paddle', 'timpanogos-summit'],
  );
  assert.deepEqual(
    seasonalCautionOutings('fall').map((row) => row.id),
    ['provo-river-float', 'deer-creek-paddle', 'timpanogos-summit'],
  );
  assert.equal(cautionActive(must('deer-creek-paddle'), 'summer'), true);
  assert.equal(snowClosedActive(must('timpanogos-summit'), 'summer'), false);
  assert.equal(snowClosedActive(must('timpanogos-summit'), 'spring'), true);
  assert.equal(snowClosedActive(must('timpanogos-summit'), 'fall'), false);
});

test('Deer Creek wind, the river float, and golf tee sheets stay honest', () => {
  const deer = must('deer-creek-paddle');
  assert.match(deer.seasonNote, /morning glass/);
  assert.match(deer.seasonNote, /Wind commonly builds through the afternoon/);
  assert.match(deer.seasonNote, /does not quote a rental rate or a day-use fee/);
  assert.match(deer.summary, /paddleboarding/i);
  assert.match(deer.summary, /kayaking/i);
  assert.equal(deer.effort, 'easy');
  assert.equal(deer.winterPosture, 'cold-water');

  const float = must('provo-river-float');
  assert.match(float.summary, /Cold snowmelt/);
  assert.match(float.seasonNote, /Cold snowmelt/);
  assert.match(float.seasonNote, new RegExp(escapeRegExp(NO_SAFE_LEVEL)));
  assert.match(float.gear.join('\n'), new RegExp(escapeRegExp(NO_SAFE_LEVEL)));
  assert.match(float.seasonNote, /USGS hydrograph/);
  assert.equal(float.winterPosture, 'flow-watch');
  assert.equal(float.links.some((link) => link.href === usgsHydrographHref()), true);

  for (const id of ['soldier-hollow', 'utah-valley-golf'] as const) {
    const row = must(id);
    assert.match(row.seasonNote, /Check the public tee sheet directly/);
    assert.match(row.seasonNote, /does not hold a tee time/);
    assert.match(row.seasonNote, /does not quote a greens fee/);
    assert.match(row.gear.join('\n'), /Check the public tee sheet directly/);
    assert.equal(row.winterPosture, 'tee-sheet');
    assert.match(row.parkingNote, /does not quote/);
  }

  const golfOnly = formatTrailheadGearBrief({ house: 'ranch', season: 'fall', sport: 'golf', effort: 'all' });
  assert.match(golfOnly, /Check the public tee sheet directly/);
  assert.equal(golfOnly.includes('today'), false);
  assert.equal(golfOnly.includes('e-bike'), false);
  assert.equal(golfOnly.includes('Early-summer snowfields'), false);
});

test('Google Maps search URLs encode queries and directions start at the house', () => {
  for (const row of WARM_SEASON_OUTINGS) {
    for (const map of row.maps) {
      const url = googleMapsSearchUrl(map.query);
      const parsed = new URL(url);
      assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
      assert.equal(parsed.searchParams.get('api'), '1');
      assert.equal(parsed.searchParams.get('query'), map.query);
      assert.equal(url.includes(' '), false, map.query);
      assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    }
    for (const house of houses) {
      const url = new URL(trailDirectionsUrl(row, house));
      assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
      assert.equal(url.searchParams.get('api'), '1');
      assert.equal(url.searchParams.get('origin'), HOUSE_DESTINATION_QUERY[house]);
      assert.equal(url.searchParams.get('destination'), row.maps[0]?.query);
      assert.equal(url.searchParams.get('travelmode'), 'driving');
    }
    assert.ok(row.gear.length >= 3, row.id);
    assert.match(row.parkingNote, /does not quote/, row.id);
  }
  const ampersand = 'Bridal Veil Falls & Parkway';
  const encoded = googleMapsSearchUrl(ampersand);
  assert.match(encoded, /%26/);
  assert.match(encoded, /Bridal\+Veil\+Falls/);
  assert.equal(new URL(encoded).searchParams.get('query'), ampersand);
  assert.equal(encoded.includes(' '), false);
  assert.equal(encoded.includes('&Parkway'), false);
});

test('briefs quote the house catalog for the selected basecamp only', () => {
  assert.equal(BRIEF_TITLE, 'Copyable Trailhead & Gear Brief');
  const river = formatTrailheadGearBrief({ house: 'river', season: 'fall', sport: 'hiking', effort: 'all' });
  assert.equal(river.startsWith(`${BRIEF_TITLE}\n`), true);
  assert.match(river, new RegExp(escapeRegExp(houseProfile('river').tagline)));
  assert.match(river, new RegExp(escapeRegExp(houseProfile('river').setting)));
  assert.match(river, /House catalog setting for The River House/);
  assert.equal(river.includes(houseProfile('ranch').tagline), false);
  assert.equal(river.includes(houseProfile('ranch').setting), false);
  assert.equal(river.includes(houseProfile('lindon').tagline), false);
  assert.match(river, /Lindon Aquatics Center/);
  assert.match(river, new RegExp(escapeRegExp(CATALOG_MINUTE_NOTE)));
  assert.match(river, /The River House: shortest published drive/);
  assert.equal(river.includes('The Ranch House: shortest published drive'), false);
  const timp = block(river, 'Mount Timpanogos');
  assert.match(timp, /No published canyon-map minute/);
  assert.match(timp, /The River House has no published minute on this outing/);
  assert.equal(timp.includes('published planning minutes from'), false);

  const together = formatTrailheadGearBrief({ house: 'together', season: 'summer', sport: 'all', effort: 'all' });
  for (const house of houses) {
    assert.match(together, new RegExp(escapeRegExp(houseProfile(house).tagline)));
    assert.match(together, new RegExp(escapeRegExp(houseProfile(house).setting)));
  }
  assert.match(together, /The River House at Vivian Park is on the paved Provo River Parkway/);
  assert.match(together, new RegExp(escapeRegExp(origin('sundance-origin').winterNote)));
  assert.match(together, new RegExp(escapeRegExp(origin('sundance-origin').routeTo.river)));
  assert.equal(together.includes(origin('slc').winterNote), false);
  assert.equal(together.includes(origin('parkcity').winterNote), false);
  assert.equal(libSource.includes(houseProfile('ranch').tagline), false);
  assert.match(together, /Gear checklist:/);
  assert.match(together, /Parking:/);
  assert.deepEqual(basecampHouses('together'), ['river', 'ranch', 'lindon']);
  assert.deepEqual([...TRAIL_BASECAMPS], ['together', 'river', 'ranch', 'lindon']);
});

test('filters keep the brief on the selected sport and effort', () => {
  const alpine = formatTrailheadGearBrief({ house: 'lindon', season: 'summer', sport: 'all', effort: 'alpine' });
  assert.match(alpine, /Mount Timpanogos/);
  assert.match(alpine, /Early-summer snowfields/);
  assert.equal(alpine.includes('Deer Creek paddle'), false);
  assert.equal(alpine.includes('Soldier Hollow'), false);
  assert.match(alpine, new RegExp(escapeRegExp(EFFORT_DETAIL.alpine)));

  const easy = formatTrailheadGearBrief({ house: 'river', season: 'summer', sport: 'all', effort: 'easy' });
  assert.match(easy, /Provo River Parkway stroll/);
  assert.match(easy, /Provo River Parkway paved ride/);
  assert.match(easy, /Deer Creek paddle/);
  assert.equal(/\n\d+\. Stewart Falls\n/.test(easy), false);
  assert.equal(/\n\d+\. Mount Timpanogos\n/.test(easy), false);
  assert.match(easy, /Mount Timpanogos/);

  const empty = formatTrailheadGearBrief({ house: 'ranch', season: 'winter', sport: 'golf', effort: 'alpine' });
  assert.match(empty, new RegExp(escapeRegExp(EMPTY_OUTINGS_LINE)));
  assert.equal(empty.includes('Soldier Hollow golf'), false);
  assert.match(empty, /Snow-closed this season: none/);
  assert.match(empty, new RegExp(escapeRegExp(WINTER_PLAN_LINE)));
});

test('every published minute in a full brief is a canyon-map figure', () => {
  const brief = formatTrailheadGearBrief({ house: 'together', season: 'summer', sport: 'all', effort: 'all' });
  const allowed = new Set<number>();
  for (const row of CANYON_PINS) {
    for (const house of houses) allowed.add(row.minutes[house]);
  }
  for (const row of TRAVEL_ORIGINS) {
    for (const house of houses) allowed.add(row.minutesTo[house]);
  }
  const found = [...brief.matchAll(/(\d+) published planning minutes/g)].map((match) => Number(match[1]));
  assert.ok(found.length > 0);
  for (const minute of found) assert.equal(allowed.has(minute), true, String(minute));
  assert.equal(found.includes(pin('sundance').minutes.river), true);
  assert.equal(found.includes(pin('deercreek').minutes.river), true);
  assert.equal(found.includes(origin('siliconslopes').minutesTo.ranch), true);
});

test('season months follow the canyon calendar in America/Denver', () => {
  assert.equal(trailSeasonForMonth(12), 'winter');
  assert.equal(trailSeasonForMonth(1), 'winter');
  assert.equal(trailSeasonForMonth(2), 'winter');
  assert.equal(trailSeasonForMonth(3), 'winter');
  assert.equal(trailSeasonForMonth(4), 'spring');
  assert.equal(trailSeasonForMonth(5), 'spring');
  assert.equal(trailSeasonForMonth(6), 'summer');
  assert.equal(trailSeasonForMonth(7), 'summer');
  assert.equal(trailSeasonForMonth(8), 'summer');
  assert.equal(trailSeasonForMonth(9), 'fall');
  assert.equal(trailSeasonForMonth(10), 'fall');
  assert.equal(trailSeasonForMonth(11), 'fall');
  assert.throws(() => trailSeasonForMonth(0), /outside 1-12/);
  assert.throws(() => trailSeasonForMonth(13), /outside 1-12/);
  assert.equal(defaultTrailSeason(new Date('2026-01-15T18:00:00Z')), 'winter');
  assert.equal(defaultTrailSeason(new Date('2026-03-20T18:00:00Z')), 'winter');
  assert.equal(defaultTrailSeason(new Date('2026-05-10T18:00:00Z')), 'spring');
  assert.equal(defaultTrailSeason(new Date('2026-07-20T18:00:00Z')), 'summer');
  assert.equal(defaultTrailSeason(new Date('2026-10-05T18:00:00Z')), 'fall');
  assert.equal(defaultTrailSeason(new Date('2026-11-15T18:00:00Z')), 'fall');
  assert.equal(defaultTrailSeason(new Date('2026-12-12T18:00:00Z')), 'winter');
  assert.equal(defaultTrailSeason(new Date('2026-12-20T18:00:00Z')), 'winter');
});

test('seasonal-roads and hydrograph hrefs come from the canyon map and blurbs are not copied', () => {
  const roads = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  const gage = CANYON_LIVE_PORTALS.find((row) => row.id === 'usgs-vivian');
  assert.ok(roads);
  assert.ok(gage);
  assert.equal(seasonalRoadsHref(), roads.href);
  assert.equal(usgsHydrographHref(), gage.href);
  assert.equal(libSource.includes(roads.detail), false);
  assert.equal(libSource.includes(roads.href), false);
  assert.equal(libSource.includes(gage.detail), false);
  assert.equal(libSource.includes(gage.href), false);
  assert.equal(uiSource.includes(roads.detail), false);
  assert.equal(uiSource.includes(gage.detail), false);
  assert.equal(must('alpine-loop-ride').links.some((link) => link.href === roads.href), true);
  assert.equal(must('timpanogos-summit').links.some((link) => link.href === roads.href), true);
  assert.equal(must('provo-river-float').links.some((link) => link.href === gage.href), true);
  const brief = formatTrailheadGearBrief({ house: 'river', season: 'summer', sport: 'paddle', effort: 'all' });
  assert.equal(brief.includes(gage.detail), false);
  assert.equal(brief.includes(roads.detail), false);
  assert.match(brief, new RegExp(escapeRegExp(gage.href)));
});

test('gear checklists, pure functions, and the copy guard hold for every filter', () => {
  const briefs = TRAIL_BASECAMPS.flatMap((house) =>
    TRAIL_SEASONS.flatMap((season) =>
      TRAIL_SPORT_FILTERS.flatMap((sport) =>
        TRAIL_EFFORT_FILTERS.map((effort) => formatTrailheadGearBrief({ house, season, sport, effort })),
      ),
    ),
  );
  const generated = briefs.join('\n');
  const blob = [libSource, uiSource, generated].join('\n');
  assert.equal(generated.replaceAll(NO_SAFE_LEVEL, '').toLowerCase().includes('today'), false);
  assert.match(generated, new RegExp(escapeRegExp(NO_SAFE_LEVEL)));
  assert.equal(/\$/.test(generated), false);
  assert.equal(/\$\d/.test(blob), false);
  assert.equal(/\bUSD\b/.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\b(wi-?fi|door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instantly book|instant book|pay now|book instantly|instant booking)\b/i.test(blob), false);
  assert.equal(/\b(currently open|currently closed|open today|closed today)\b/i.test(blob), false);
  assert.equal(/\bis (open|closed)\b/i.test(generated), false);
  assert.equal(/\blive traffic\b/i.test(blob), false);
  assert.equal(/\bFast Wi-Fi\b/.test(generated), false);
  assert.equal(/★|⭐/.test(generated), false);
  assert.equal(/\brated\b/i.test(generated), false);
  assert.match(generated, /does not promise a live drive time/);
  assert.match(generated, /does not quote a greens fee/);
  for (const brief of briefs) {
    assert.equal(brief.startsWith(`${BRIEF_TITLE}\n`), true, brief.slice(0, 40));
    assert.match(brief, new RegExp(escapeRegExp(BRIEF_CLOSING)));
    assert.match(brief, new RegExp(escapeRegExp(TRAIL_HONESTY)));
    assert.match(brief, new RegExp(escapeRegExp(NO_PRICE_NOTE)));
  }
  assert.equal(/document\.|navigator\.|localStorage|window\./.test(libSource), false);
  const summerFloat = block(
    formatTrailheadGearBrief({ house: 'together', season: 'summer', sport: 'paddle', effort: 'moderate' }),
    'Provo River scenic float',
  );
  assert.match(summerFloat, /Gear checklist:/);
  assert.match(summerFloat, new RegExp(escapeRegExp(NO_SAFE_LEVEL)));
  assert.doesNotMatch(summerFloat, /safe to float/);
});

test('the guide exposes filters, snow flags, maps, themes, and a textarea copy fallback', () => {
  assert.match(uiSource, /data-bot="warm-season-trails-guide"/);
  assert.match(uiSource, /house\?: HouseId \| 'together'/);
  assert.match(uiSource, /initialSeason\?: 'spring' \| 'summer' \| 'fall' \| 'winter'/);
  assert.match(uiSource, /Alpine Pine/);
  assert.match(uiSource, /Fresh Snow/);
  assert.match(uiSource, /html\[data-theme="snow"\]/);
  assert.match(uiSource, /prefers-reduced-motion/);
  assert.match(uiSource, /focus-visible/);
  assert.match(uiSource, /font-display/);
  assert.match(uiSource, /--uml-gold/);
  assert.match(uiSource, /--uml-gold-ink/);
  assert.match(uiSource, /--uml-ink/);
  assert.match(uiSource, /--uml-muted/);
  assert.match(uiSource, /--uml-line/);
  assert.match(uiSource, /--uml-card/);
  assert.match(uiSource, /--uml-surface-2/);
  assert.match(uiSource, /--uml-bg/);
  assert.match(uiSource, /--uml-shadow/);
  assert.match(uiSource, /--uml-bg-glow/);
  assert.match(uiSource, /--uml-glacier/);
  assert.match(uiSource, /data-themes="alpine-pine fresh-snow"/);
  assert.match(uiSource, /data-bot="warm-season-trails-season"/);
  assert.match(uiSource, /data-bot="warm-season-trails-sport"/);
  assert.match(uiSource, /data-bot="warm-season-trails-effort"/);
  assert.match(uiSource, /data-bot="warm-season-trails-house"/);
  assert.match(uiSource, /data-bot="warm-season-trails-winter"/);
  assert.match(uiSource, /data-bot="warm-season-trails-snow-flag"/);
  assert.match(uiSource, /data-bot="warm-season-trails-caution"/);
  assert.match(uiSource, /data-bot="warm-season-trails-card"/);
  assert.match(uiSource, /data-bot="warm-season-trails-maps"/);
  assert.match(uiSource, /data-bot="warm-season-trails-directions"/);
  assert.match(uiSource, /data-bot="warm-season-trails-gear"/);
  assert.match(uiSource, /data-bot="warm-season-trails-parking"/);
  assert.match(uiSource, /data-bot="warm-season-trails-copy"/);
  assert.match(uiSource, /data-bot="warm-season-trails-brief"/);
  assert.match(uiSource, /data-bot="warm-season-trails-closest"/);
  assert.match(uiSource, /data-bot="warm-season-trails-estimate"/);
  assert.match(uiSource, /data-bot="warm-season-trails-honesty"/);
  assert.match(uiSource, /<textarea/);
  assert.match(uiSource, /briefRef\.current\?\.select\(\)/);
  assert.match(uiSource, /navigator\.clipboard\?\.writeText/);
  assert.match(uiSource, /Google Maps search/);
  assert.match(uiSource, /Copy brief/);
  assert.match(uiSource, /GUIDE_HEADING/);
  assert.match(uiSource, /formatTrailheadGearBrief/);
  assert.match(uiSource, /visibleOutings/);
  assert.match(uiSource, /defaultTrailSeason/);
  assert.match(uiSource, /TRAIL_SEASONS\.map/);
  assert.match(uiSource, /TRAIL_SPORT_FILTERS\.map/);
  assert.match(uiSource, /TRAIL_EFFORT_FILTERS\.map/);
  assert.match(uiSource, /data-winter=\{season === 'winter' \? 'on' : 'off'\}/);
  assert.match(uiSource, /data-snow-closed=\{closed\.length > 0 \? 'on' : 'off'\}/);
  assert.match(uiSource, /data-snow-closed=\{snowed \? 'on' : 'off'\}/);
  const seasons = ['spring', 'summer', 'fall', 'winter'] as const satisfies readonly TrailSeason[];
  for (const season of seasons) assert.equal(TRAIL_SEASONS.includes(season), true);
  for (const house of ['together', 'river', 'ranch', 'lindon'] as const satisfies readonly TrailBasecamp[]) {
    assert.equal(TRAIL_BASECAMPS.includes(house), true);
  }
});
