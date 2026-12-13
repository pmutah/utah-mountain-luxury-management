import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { computeMountainLight } from './mountain-alpenglow.ts';
import type { HouseId } from './market/types.ts';
import { representativeDate } from './seasonal-experience.ts';
import {
  ALPINE_LOOP_SEASONAL_WARNING,
  BRIEF_CLOSING,
  BRIEF_TITLE,
  NO_PRICE_NOTE,
  PUBLISHED_MINUTE_NOTE,
  ROAD_STATUS_HONESTY,
  SCENIC_LOOPS,
  SCENIC_REFERENCE_DATES,
  SCENIC_SEASONS,
  SCENIC_STARTS,
  UNPUBLISHED_MINUTE_NOTE,
  VALLEY_MINUTE_NOTE,
  alpineLoopClosureCaution,
  alpineSeasonalRoadsUrl,
  closestHouseForLoop,
  closestHouseForMinutes,
  defaultScenicSeason,
  driveStartFor,
  formatScenicDayBrief,
  goldenHourFor,
  goldenHourPlanNote,
  googleMapsSearchUrl,
  googleMapsWaypointUrl,
  loopClosureCaution,
  loopSeasonLabel,
  loopWaypointUrl,
  parkCityRoute,
  scenicLoopById,
  scenicLoopsFor,
  scenicSeasonForMonth,
  startSetting,
  stopClosestLine,
  stopDriveLine,
  sundanceApproachNote,
} from './scenic-drives.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const houses: HouseId[] = ['ranch', 'lindon', 'river'];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const pin = (id: string) => {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, `missing canyon pin ${id}`);
  return row;
};

const origin = (id: string) => {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(row, `missing travel origin ${id}`);
  return row;
};

function stopOf(loopId: string, stopId: string) {
  const loop = scenicLoopById(loopId);
  assert.ok(loop, loopId);
  const stop = loop.stops.find((item) => item.id === stopId);
  assert.ok(stop, `${loopId}/${stopId}`);
  return stop;
}

test('five curated loops stay on Provo Canyon geography, and only Alpine Loop is seasonal', () => {
  assert.deepEqual(
    SCENIC_LOOPS.map((loop) => loop.id),
    ['provo-bridal', 'alpine-loop', 'deer-midway', 'heber-park-city', 'golden-hour'],
  );
  assert.deepEqual(
    SCENIC_LOOPS.map((loop) => loop.title),
    [
      'Provo Canyon & Bridal Veil Falls',
      'Alpine Loop SR-92 & Cascade Springs',
      'Deer Creek & Midway Swiss Valley',
      'Heber Valley & Park City',
      'Golden-Hour Canyon Photography',
    ],
  );
  assert.deepEqual(SCENIC_SEASONS, ['winter', 'spring', 'summer', 'fall']);
  assert.deepEqual(SCENIC_STARTS, ['river', 'ranch', 'lindon', 'together']);

  const alpine = scenicLoopById('alpine-loop');
  assert.ok(alpine);
  assert.equal(alpine.seasonalRoad, true);
  assert.equal(alpine.yearRound, false);
  assert.deepEqual(alpine.cautionSeasons, ['winter', 'spring']);
  assert.deepEqual(
    SCENIC_LOOPS.filter((loop) => loop.seasonalRoad).map((loop) => loop.id),
    ['alpine-loop'],
  );

  for (const loop of SCENIC_LOOPS) {
    assert.equal(loop.yearRound, !loop.seasonalRoad, loop.id);
    assert.equal(loop.seasonalRoad, loop.cautionSeasons.length > 0, loop.id);
    const ids = loop.stops.map((stop) => stop.id);
    assert.equal(new Set(ids).size, ids.length, loop.id);
    assert.ok(loop.stops.length >= 2, loop.id);
    const anchor = loop.stops.find((stop) => stop.id === loop.anchorStopId);
    assert.ok(anchor?.minutes, `${loop.id} anchor`);
    assert.equal(scenicLoopById(loop.id), loop);
  }

  assert.deepEqual(
    scenicLoopsFor(['golden-hour', 'missing', 'provo-bridal']).map((loop) => loop.id),
    ['provo-bridal', 'golden-hour'],
  );
  assert.equal(scenicLoopsFor(['missing']).length, 0);
});

test('minutes and notes stay on the canyon map, and Cascade Springs and Midway invent none', () => {
  const pinned: ReadonlyArray<readonly [string, string, string]> = [
    ['provo-bridal', 'riverwoods', 'riverwoods'],
    ['provo-bridal', 'bridal', 'bridal'],
    ['provo-bridal', 'vivian', 'vivian'],
    ['alpine-loop', 'sundance', 'sundance'],
    ['deer-midway', 'deercreek', 'deercreek'],
    ['heber-park-city', 'deercreek', 'deercreek'],
    ['golden-hour', 'bridal', 'bridal'],
    ['golden-hour', 'vivian', 'vivian'],
    ['golden-hour', 'deercreek', 'deercreek'],
  ];
  for (const [loopId, stopId, pinId] of pinned) {
    const stop = stopOf(loopId, stopId);
    const row = pin(pinId);
    assert.deepEqual(stop.minutes, row.minutes, `${loopId}/${stopId}`);
    assert.equal(stop.mapsQuery, row.mapsQuery, `${loopId}/${stopId}`);
    assert.equal(stop.name, row.name, `${loopId}/${stopId}`);
    assert.equal(stop.note, row.note, `${loopId}/${stopId}`);
    assert.equal(stop.minuteNote, PUBLISHED_MINUTE_NOTE, `${loopId}/${stopId}`);
    for (const house of houses) assert.equal(Number.isInteger(stop.minutes?.[house]), true);
  }

  const valley = stopOf('golden-hour', 'valley-look');
  const lindon = pin('lindon');
  assert.deepEqual(valley.minutes, lindon.minutes);
  assert.equal(valley.note, lindon.note);
  assert.equal(valley.minuteNote, VALLEY_MINUTE_NOTE);
  assert.equal(valley.mapsQuery, 'Mount Timpanogos from Lindon, UT');
  assert.match(valley.photoNote ?? '', /rises to the east/);

  const park = stopOf('heber-park-city', 'park-city');
  const parkCity = origin('parkcity');
  assert.deepEqual(park.minutes, parkCity.minutesTo);
  assert.equal(park.mapsQuery, parkCity.originQuery);
  assert.equal(park.name, parkCity.label);
  assert.equal(park.note, parkCity.winterNote);
  assert.match(park.note, /no mountain pass required/);
  assert.equal(parkCityRoute('river'), parkCity.routeTo.river);
  assert.equal(parkCityRoute('ranch'), parkCity.routeTo.ranch);
  assert.equal(parkCityRoute('lindon'), parkCity.routeTo.lindon);

  for (const [loopId, stopId] of [
    ['alpine-loop', 'cascade-springs'],
    ['deer-midway', 'midway'],
  ] as const) {
    const stop = stopOf(loopId, stopId);
    assert.equal(stop.minutes, null, stopId);
    assert.equal(stop.minuteNote, UNPUBLISHED_MINUTE_NOTE);
    assert.equal(/\b\d+\s*min\b/.test(`${stop.note} ${stop.minuteNote}`), false, stopId);
    assert.equal(/\$/.test(`${stop.note} ${stop.minuteNote}`), false, stopId);
  }

  const cascade = stopOf('alpine-loop', 'cascade-springs');
  assert.match(cascade.note, /upper SR-92/);
  assert.match(cascade.note, /American Fork Canyon/);
  assert.match(cascade.mapsQuery, /Cascade Springs/);
  assert.match(sundanceApproachNote(), new RegExp(`^${escapeRegExp(origin('sundance-origin').winterNote)}`));
  assert.match(sundanceApproachNote(), /snow tires strongly recommended in winter/);

  assert.equal(stopOf('provo-bridal', 'bridal').photoNote, null);
  assert.match(stopOf('golden-hour', 'bridal').photoNote ?? '', /US-189/);
});

test('the River House is the closest canyon access, and a named house keeps its own minutes', () => {
  assert.equal(pin('vivian').minutes.river, 0);
  for (const loop of SCENIC_LOOPS) {
    assert.equal(closestHouseForLoop(loop), 'river', loop.id);
    const drive = driveStartFor(loop, 'together');
    assert.equal(drive.houseUsed, 'river', loop.id);
    assert.equal(drive.closestHouse, 'river', loop.id);
    assert.equal(drive.originQuery, HOUSE_DESTINATION_QUERY.river, loop.id);
    assert.equal(drive.minutes, driveStartFor(loop, 'river').minutes, loop.id);
    const anchor = loop.stops.find((stop) => stop.id === loop.anchorStopId);
    assert.ok(anchor?.minutes);
    assert.ok(anchor.minutes.river < anchor.minutes.ranch, loop.id);
    assert.ok(anchor.minutes.river < anchor.minutes.lindon, loop.id);
    for (const house of houses) {
      const named = driveStartFor(loop, house);
      assert.equal(named.houseUsed, house);
      assert.equal(named.closestHouse, 'river');
      assert.equal(named.minutes, anchor.minutes[house]);
      assert.equal(named.originQuery, HOUSE_DESTINATION_QUERY[house]);
      assert.equal(named.closestMinutes, anchor.minutes.river);
    }
  }

  const vivian = stopOf('provo-bridal', 'vivian');
  assert.equal(stopDriveLine(vivian, 'river'), 'The River House is on this pin.');
  assert.match(driveStartFor(scenicLoopById('provo-bridal')!, 'river').sentence, /already at/);
  assert.match(
    driveStartFor(scenicLoopById('provo-bridal')!, 'ranch').sentence,
    new RegExp(`From The Ranch House: about ${pin('vivian').minutes.ranch} min planning drive to`),
  );

  assert.equal(closestHouseForMinutes(stopOf('provo-bridal', 'riverwoods').minutes!), 'ranch');
  assert.equal(closestHouseForMinutes(stopOf('golden-hour', 'valley-look').minutes!), 'lindon');
  assert.equal(closestHouseForLoop(scenicLoopById('golden-hour')!), 'river');
  assert.equal(driveStartFor(scenicLoopById('golden-hour')!, 'river').minutes, pin('bridal').minutes.river);
  assert.equal(driveStartFor(scenicLoopById('alpine-loop')!, 'river').minutes, pin('sundance').minutes.river);
  assert.equal(driveStartFor(scenicLoopById('deer-midway')!, 'river').minutes, pin('deercreek').minutes.river);
  assert.equal(
    driveStartFor(scenicLoopById('heber-park-city')!, 'river').minutes,
    origin('parkcity').minutesTo.river,
  );

  assert.match(stopClosestLine(stopOf('golden-hour', 'valley-look'), 'river') ?? '', /Lindon House is on this pin/);
  assert.equal(stopClosestLine(stopOf('golden-hour', 'valley-look'), 'lindon'), null);
  assert.equal(closestHouseForMinutes({ ranch: 8, lindon: 8, river: 9 }), 'ranch');
  assert.equal(closestHouseForMinutes({ ranch: 8, lindon: 7, river: 8 }), 'lindon');
  assert.equal(closestHouseForMinutes({ ranch: 8, lindon: 8, river: 8 }), 'ranch');

  const ranchBrief = formatScenicDayBrief({ start: 'ranch', season: 'fall', loopIds: ['provo-bridal'] });
  assert.match(ranchBrief, /Closest house: The River House/);
  assert.match(ranchBrief, new RegExp(escapeRegExp(houseProfile('ranch').setting)));
  assert.equal(/Together uses the closest house/.test(ranchBrief), false);
  assert.equal(startSetting('ranch'), houseProfile('ranch').setting);
  assert.equal(startSetting('together'), null);
});

test('Alpine Loop winter and spring closure caution stays honest in summer and fall', () => {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  assert.ok(portal);
  assert.match(portal.detail, /remains open/);
  assert.equal(alpineSeasonalRoadsUrl(), portal.href);
  assert.equal(ALPINE_LOOP_SEASONAL_WARNING.includes(portal.detail), false);
  assert.equal(ALPINE_LOOP_SEASONAL_WARNING.includes('remains open'), false);
  assert.match(ALPINE_LOOP_SEASONAL_WARNING, /closes through winter/);
  assert.match(ALPINE_LOOP_SEASONAL_WARNING, /snow season/);
  assert.match(ALPINE_LOOP_SEASONAL_WARNING, /stays closed into spring/);
  assert.match(ALPINE_LOOP_SEASONAL_WARNING, /Cascade Springs/);
  assert.match(ALPINE_LOOP_SEASONAL_WARNING, /does not report live road status/);
  assert.match(ALPINE_LOOP_SEASONAL_WARNING, new RegExp(escapeRegExp(portal.href)));
  assert.equal(/\bopen\b/i.test(ALPINE_LOOP_SEASONAL_WARNING), false);
  assert.equal(/\btoday\b/i.test(ALPINE_LOOP_SEASONAL_WARNING), false);
  assert.equal(/\bis closed\b/i.test(ALPINE_LOOP_SEASONAL_WARNING), false);
  assert.equal(/\bplowed\b/i.test(ALPINE_LOOP_SEASONAL_WARNING), false);

  const alpine = scenicLoopById('alpine-loop')!;
  const provo = scenicLoopById('provo-bridal')!;
  for (const season of ['winter', 'spring'] as const) {
    assert.equal(alpineLoopClosureCaution(season), true);
    assert.equal(loopClosureCaution(alpine, season), true);
    assert.equal(loopClosureCaution(provo, season), false);
    assert.match(loopSeasonLabel(alpine, season), /^Seasonal-closure caution\./);
    const brief = formatScenicDayBrief({ start: 'river', season });
    assert.match(brief, /Seasonal-closure caution/);
    assert.match(brief, /closes through winter/);
    assert.match(brief, /upper Alpine Loop is not the photo plan/);
    assert.match(brief, new RegExp(escapeRegExp(portal.href)));
    assert.match(goldenHourPlanNote(season), /Seasonal-closure caution/);
    assert.match(goldenHourPlanNote(season), /US-189/);
  }

  for (const season of ['summer', 'fall'] as const) {
    assert.equal(alpineLoopClosureCaution(season), false);
    assert.equal(loopClosureCaution(alpine, season), false);
    assert.match(loopSeasonLabel(alpine, season), /^Seasonal road\./);
    assert.match(loopSeasonLabel(alpine, season), /closes through winter/);
    const brief = formatScenicDayBrief({ start: 'lindon', season });
    assert.equal(/Seasonal-closure caution/.test(brief), false);
    assert.match(brief, /Seasonal road\./);
    assert.match(brief, /does not report live road status/);
    assert.match(brief, /closes through winter/);
    assert.equal(/not the photo plan/.test(goldenHourPlanNote(season)), false);
  }

  const winterCut = formatScenicDayBrief({ season: 'winter', loopIds: ['provo-bridal'] });
  assert.equal(winterCut.includes('Alpine Loop SR-92 & Cascade Springs'), false);
  assert.match(winterCut, /Seasonal-closure caution/);
  assert.match(winterCut, /Cascade Springs/);
  assert.match(winterCut, new RegExp(escapeRegExp(portal.href)));

  const summerCut = formatScenicDayBrief({ season: 'summer', loopIds: ['provo-bridal'] });
  assert.equal(/Seasonal-closure caution/.test(summerCut), false);
  assert.equal(summerCut.includes('Cascade Springs'), false);
  assert.match(summerCut, /does not report live road status/);
});

test('Google Maps search and waypoint URLs encode queries', () => {
  assert.equal(
    googleMapsSearchUrl('Bridal Veil Falls, Provo Canyon, UT'),
    'https://www.google.com/maps/search/?api=1&query=Bridal+Veil+Falls%2C+Provo+Canyon%2C+UT',
  );
  assert.equal(
    googleMapsSearchUrl('Cascade Springs & Alpine Loop'),
    'https://www.google.com/maps/search/?api=1&query=Cascade+Springs+%26+Alpine+Loop',
  );

  for (const loop of SCENIC_LOOPS) {
    for (const stop of loop.stops) {
      const url = googleMapsSearchUrl(stop.mapsQuery);
      assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
      const parsed = new URL(url);
      assert.equal(parsed.searchParams.get('api'), '1');
      assert.equal(parsed.searchParams.get('query'), stop.mapsQuery);
      assert.equal(url.includes(' '), false, stop.id);
      assert.equal(url.includes(','), false, stop.id);
    }
  }

  const encoded = googleMapsWaypointUrl('Vivian Park, Provo Canyon, UT 84604', [
    'Bridal Veil Falls, Provo Canyon, UT',
    'Deer Creek State Park, Midway, UT',
  ]);
  assert.match(encoded, /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
  assert.match(encoded, /api=1/);
  assert.match(encoded, /travelmode=driving/);
  assert.match(encoded, /Bridal\+Veil\+Falls%2C\+Provo\+Canyon%2C\+UT/);
  assert.match(encoded, /Deer\+Creek\+State\+Park%2C\+Midway%2C\+UT/);
  assert.match(encoded, /Vivian\+Park%2C\+Provo\+Canyon%2C\+UT\+84604/);
  assert.equal(encoded.includes(' '), false);
  assert.equal(encoded.includes(','), false);
  const parsed = new URL(encoded);
  assert.equal(parsed.searchParams.get('origin'), 'Vivian Park, Provo Canyon, UT 84604');
  assert.equal(parsed.searchParams.get('waypoints'), 'Bridal Veil Falls, Provo Canyon, UT');
  assert.equal(parsed.searchParams.get('destination'), 'Deer Creek State Park, Midway, UT');
  assert.equal(parsed.searchParams.get('travelmode'), 'driving');

  assert.equal(googleMapsWaypointUrl('Lindon, UT', []), googleMapsSearchUrl('Lindon, UT'));
  const one = new URL(googleMapsWaypointUrl('Lindon, UT', ['Bridal Veil Falls, Provo Canyon, UT']));
  assert.equal(one.searchParams.get('waypoints'), null);
  assert.equal(one.searchParams.get('destination'), 'Bridal Veil Falls, Provo Canyon, UT');
  assert.equal(one.searchParams.get('origin'), 'Lindon, UT');

  const provoUrl = loopWaypointUrl(scenicLoopById('provo-bridal')!, 'lindon');
  assert.match(provoUrl, /%7C/);
  assert.equal(provoUrl.includes(' '), false);
  assert.equal(provoUrl.includes(','), false);
  assert.equal(new URL(provoUrl).searchParams.get('origin'), HOUSE_DESTINATION_QUERY.lindon);

  const alpine = scenicLoopById('alpine-loop')!;
  const riverRoute = new URL(loopWaypointUrl(alpine, 'river'));
  assert.equal(riverRoute.searchParams.get('origin'), HOUSE_DESTINATION_QUERY.river);
  assert.equal(riverRoute.searchParams.get('waypoints'), alpine.stops[0]?.mapsQuery);
  assert.equal(riverRoute.searchParams.get('destination'), alpine.stops.at(-1)?.mapsQuery);
  assert.equal(new URL(loopWaypointUrl(alpine, 'ranch')).searchParams.get('origin'), HOUSE_DESTINATION_QUERY.ranch);
  assert.equal(
    new URL(loopWaypointUrl(alpine, 'together')).searchParams.get('origin'),
    HOUSE_DESTINATION_QUERY.river,
  );

  const brief = formatScenicDayBrief({ start: 'river', season: 'fall', loopIds: ['provo-bridal'] });
  assert.match(brief, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(brief, /https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/);
  assert.match(brief, /Bridal\+Veil\+Falls%2C\+Provo\+Canyon%2C\+UT/);
  const urls = brief.match(/https:\/\/\S+/g) ?? [];
  assert.ok(urls.length >= 4);
  for (const url of urls) {
    assert.equal(/\s/.test(url), false, url);
    assert.equal(url.includes(','), false, url);
  }
});

test('golden-hour clocks come from the mountain calculator', () => {
  assert.equal(SCENIC_REFERENCE_DATES.winter, representativeDate('ski', 2026));
  assert.equal(SCENIC_REFERENCE_DATES.spring, representativeDate('spring', 2026));
  assert.equal(SCENIC_REFERENCE_DATES.summer, representativeDate('river', 2026));
  assert.equal(SCENIC_REFERENCE_DATES.fall, representativeDate('fall', 2026));

  for (const season of SCENIC_SEASONS) {
    for (const start of houses) {
      const note = goldenHourFor(season, start);
      const light = computeMountainLight(SCENIC_REFERENCE_DATES[season], start);
      assert.ok(light);
      assert.equal(note.house, start);
      assert.equal(note.date, light.date);
      assert.equal(note.sunrise, light.sunrise);
      assert.equal(note.goldenHourStart, light.goldenHourStart);
      assert.equal(note.sunset, light.sunset);
      assert.match(note.line, new RegExp(escapeRegExp(light.alpenglowLine)));
      assert.match(formatScenicDayBrief({ start, season, loopIds: ['golden-hour'] }), new RegExp(escapeRegExp(light.alpenglowLine)));
    }
    const together = goldenHourFor(season, 'together');
    const riverLight = computeMountainLight(SCENIC_REFERENCE_DATES[season], 'river');
    assert.ok(riverLight);
    assert.equal(together.house, 'river');
    assert.equal(together.goldenHourStart, riverLight.goldenHourStart);
    assert.equal(together.sunset, riverLight.sunset);
  }

  const winterRiver = goldenHourFor('winter', 'river');
  const winterLindon = goldenHourFor('winter', 'lindon');
  assert.notEqual(winterRiver.goldenHourStart, winterLindon.goldenHourStart);
  assert.notEqual(winterRiver.sunset, goldenHourFor('summer', 'river').sunset);
  assert.match(winterRiver.line, /Reference winter day 2026-01-15/);
  assert.match(winterRiver.line, /Vivian Park/);
  assert.match(winterLindon.line, /Harcliff/);
});

test('season months and the copyable brief stay on the house catalog', () => {
  const byMonth = [
    'winter',
    'winter',
    'winter',
    'spring',
    'spring',
    'summer',
    'summer',
    'summer',
    'fall',
    'fall',
    'fall',
    'winter',
  ] as const;
  byMonth.forEach((season, index) => {
    assert.equal(scenicSeasonForMonth(index + 1), season);
  });
  assert.throws(() => scenicSeasonForMonth(0), /1-12/);
  assert.equal(defaultScenicSeason(new Date('2026-01-15T18:00:00Z')), 'winter');
  assert.equal(defaultScenicSeason(new Date('2026-05-10T18:00:00Z')), 'spring');
  assert.equal(defaultScenicSeason(new Date('2026-07-20T18:00:00Z')), 'summer');
  assert.equal(defaultScenicSeason(new Date('2026-10-05T18:00:00Z')), 'fall');
  assert.equal(defaultScenicSeason(new Date('2026-12-12T18:00:00Z')), 'winter');

  const together = formatScenicDayBrief();
  assert.ok(together.startsWith(BRIEF_TITLE));
  assert.ok(together.endsWith(BRIEF_CLOSING));
  assert.match(together, /Season: Winter/);
  assert.match(together, /Start: Together/);
  assert.match(together, /The River House is the closest canyon access on every loop/);
  assert.match(together, new RegExp(escapeRegExp(ROAD_STATUS_HONESTY)));
  assert.match(together, new RegExp(escapeRegExp(NO_PRICE_NOTE)));
  for (const house of houses) {
    assert.match(together, new RegExp(escapeRegExp(houseProfile(house).setting)));
  }
  assert.match(together, /no mountain pass required/);
  assert.match(together, /an hour from Park City/);
  assert.match(together, new RegExp(`${origin('parkcity').minutesTo.river} min planning drive from The River House`));

  const ordered = formatScenicDayBrief({
    start: 'river',
    season: 'fall',
    loopIds: ['golden-hour', 'provo-bridal'],
  });
  assert.ok(ordered.indexOf('1. Provo Canyon & Bridal Veil Falls') < ordered.indexOf('2. Golden-Hour Canyon Photography'));
  assert.equal(ordered.includes('Alpine Loop SR-92 & Cascade Springs'), false);

  const empty = formatScenicDayBrief({ season: 'summer', loopIds: [] });
  assert.match(empty, /No loops are on this brief/);
  assert.match(empty, /Golden hour/);
  assert.match(empty, /does not report live road status/);
  assert.equal(/Seasonal-closure caution/.test(empty), false);
});

test('briefs and source stay free of prices, live road claims, secrets, and phone numbers', () => {
  const briefs = SCENIC_STARTS.flatMap((start) => SCENIC_SEASONS.map((season) => formatScenicDayBrief({ start, season })));
  const notes = [
    ...SCENIC_SEASONS.map((season) => goldenHourPlanNote(season)),
    ...SCENIC_SEASONS.map((season) => goldenHourFor(season, 'together').line),
    ...SCENIC_LOOPS.flatMap((loop) => SCENIC_SEASONS.map((season) => loopSeasonLabel(loop, season))),
    sundanceApproachNote(),
    ALPINE_LOOP_SEASONAL_WARNING,
    formatScenicDayBrief(),
    formatScenicDayBrief({ season: 'winter', loopIds: [] }),
  ];
  const blob = [
    read('src', 'lib', 'scenic-drives.ts'),
    read('src', 'components', 'ScenicDrivesStudio.tsx'),
    ...briefs,
    ...notes,
  ].join('\n');

  assert.match(blob, /does not report live road status/);
  const generated = [...briefs, ...notes].join('\n');
  assert.equal(/\$/.test(generated), false, 'a price slipped into a brief');
  assert.equal(/\$\d/.test(blob), false, 'a price slipped into the guide');
  assert.equal(/\b\d\.\d\s*\/\s*5\b/.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\b(wi-?fi|door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instant book|reserve now|pay now|book instantly)\b/i.test(blob), false);
  assert.equal(/we'll book|we will book/i.test(blob), false);
  assert.equal(/\bopen\b/i.test(blob), false);
  assert.equal(/\btoday\b/i.test(blob), false);
  assert.equal(/\b(plowed|chains required|traction law)\b/i.test(blob), false);
  assert.equal(/\b(currently open|currently closed|open today|closed today)\b/i.test(blob), false);
  assert.equal(/\b(road|loop|highway) is (open|closed)\b/i.test(blob), false);
  assert.equal(/\bis (open|closed)\b/i.test(blob), false);
  assert.equal(/\bUDOT (says|reports|shows)\b/.test(blob), false);
  assert.equal(/\blive traffic\b/i.test(blob), false);
  assert.equal(blob.includes('remains open'), false);

  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  assert.ok(portal);
  assert.equal(read('src', 'lib', 'scenic-drives.ts').includes(portal.detail), false);
});

test('the studio exposes the season filter, house starts, caution, golden hour, maps, and copy', () => {
  const component = read('src', 'components', 'ScenicDrivesStudio.tsx');
  assert.match(component, /data-bot="scenic-drives-studio"/);
  assert.match(component, /house\?: HouseId/);
  assert.match(component, /initialSeason\?: ScenicSeason/);
  assert.match(component, /const caution = alpineLoopClosureCaution\(season\)/);
  assert.match(component, /data-alpine-caution=\{caution \? 'on' : 'off'\}/);
  assert.match(component, /loopClosureCaution\(loop, season\)/);
  assert.match(component, /data-bot="scenic-alpine-caution"/);
  assert.match(component, /scenic-alpine-warning/);
  assert.match(component, /loop\.seasonalRoad \? 'scenic-alpine-warning'/);
  assert.match(component, /data-bot="scenic-golden-hour"/);
  assert.match(component, /data-bot="scenic-golden-note"/);
  assert.match(component, /data-bot="scenic-copy"/);
  assert.match(component, /data-bot="scenic-maps"/);
  assert.match(component, /data-bot="scenic-waypoints"/);
  assert.match(component, /data-bot="scenic-brief"/);
  assert.match(component, /data-bot="scenic-closest"/);
  assert.match(component, /data-bot="scenic-honesty"/);
  assert.match(component, /data-bot="scenic-prices"/);
  assert.match(component, /scenic-season-\$\{id\}/);
  assert.match(component, /scenic-start-\$\{id\}/);
  assert.match(component, /SCENIC_SEASONS\.map/);
  assert.match(component, /SCENIC_STARTS\.map/);
  assert.match(component, /Alpine caution/);
  assert.match(component, /Copy scenic day-drive brief/);
  assert.match(component, /Google Maps search/);
  assert.match(component, /Google Maps route/);
  assert.match(component, /googleMapsSearchUrl/);
  assert.match(component, /loopWaypointUrl/);
  assert.match(component, /var\(--uml-/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(component), false);
  assert.equal(
    /\b(bg|text|border|fill|stroke)-(white|black|slate|gray|zinc|neutral|emerald|red|green|blue|amber|yellow)-/.test(
      component,
    ),
    false,
  );
  assert.equal(/\bopen\b/i.test(component), false);
  assert.equal(/\bbook now\b/i.test(component), false);
});
