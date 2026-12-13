import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';
import {
  ALL_SPANS_LINE,
  BRIEF_CLOSING,
  BRIEF_TITLE,
  EXCURSION_BASECAMPS,
  EXCURSION_HONESTY,
  EXCURSION_SEASONS,
  EXCURSION_SPAN_DETAIL,
  NO_PRICE_NOTE,
  PUBLISHED_MINUTE_NOTE,
  UTAH_EXCURSIONS,
  basecampHouses,
  cautionActive,
  closestPublishedHouse,
  defaultExcursionSeason,
  excursionById,
  excursionDirectionsUrl,
  excursionDriveLines,
  excursionSeasonForMonth,
  excursionsFor,
  formatUtahExcursionBrief,
  googleMapsSearchUrl,
  seasonalCautionExcursions,
  seasonalRoadsHref,
  type Excursion,
  type ExcursionBasecamp,
  type ExcursionSeason,
} from './utah-excursions.ts';

const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const libSource = readFileSync(new URL('./utah-excursions.ts', import.meta.url), 'utf8');
const uiSource = readFileSync(new URL('../components/UtahExcursionsGuide.tsx', import.meta.url), 'utf8');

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

function must(id: string): Excursion {
  const row = excursionById(id);
  assert.ok(row, id);
  return row;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function block(row: Excursion, house: ExcursionBasecamp, season: ExcursionSeason): string {
  const brief = formatUtahExcursionBrief({ house, season, span: row.span });
  const start = brief.indexOf(row.name);
  assert.ok(start >= 0, row.id);
  return brief.slice(start);
}

test('catalog groups half days, full days, and Mighty 5 road pairs in published order', () => {
  assert.deepEqual(
    UTAH_EXCURSIONS.map((row) => row.id),
    [
      'timpanogos-cave',
      'sundance-stewart',
      'park-city-main',
      'thanksgiving-point',
      'slc-museum',
      'midway-homestead',
      'mirror-lake',
      'mighty-arches',
      'mighty-capitol-reef',
      'mighty-bryce',
      'mighty-zion',
    ],
  );
  assert.deepEqual(
    excursionsFor('half-day').map((row) => row.id),
    ['timpanogos-cave', 'sundance-stewart', 'park-city-main', 'thanksgiving-point'],
  );
  assert.deepEqual(
    excursionsFor('full-day').map((row) => row.id),
    ['slc-museum', 'midway-homestead', 'mirror-lake'],
  );
  assert.deepEqual(
    excursionsFor('road-trip-pair').map((row) => row.id),
    ['mighty-arches', 'mighty-capitol-reef', 'mighty-bryce', 'mighty-zion'],
  );
  assert.equal(excursionsFor('all').length, 11);
  assert.match(ALL_SPANS_LINE, /Mighty 5/);
  assert.match(EXCURSION_SPAN_DETAIL['road-trip-pair'], /extended Utah itinerary|multi-day Utah itinerary/);
});

test('published drives match canyon-map pins and travel origins', () => {
  const sundance = must('sundance-stewart');
  const sundancePin = pin('sundance');
  const sundanceOrigin = origin('sundance-origin');
  assert.equal(sundance.published.length, 1);
  assert.equal(sundance.published[0]?.kind, 'canyon-pin');
  assert.equal(sundance.published[0]?.role, 'destination');
  assert.equal(sundance.published[0]?.sourceId, 'sundance');
  assert.deepEqual(sundance.published[0]?.minutes, sundancePin.minutes);
  assert.deepEqual(sundance.published[0]?.minutes, minutesTo('sundance-origin'));
  assert.equal(sundance.published[0]?.corridorNote, sundanceOrigin.winterNote);
  assert.deepEqual(sundance.published[0]?.routeTo, sundanceOrigin.routeTo);
  assert.equal(sundance.maps[0]?.query, sundancePin.mapsQuery);
  assert.match(sundance.summary, /Stewart Falls/);
  assert.match(sundance.summary, /on foot/);
  assert.ok(sundance.summary.includes(sundancePin.note));
  assert.equal(sundance.approximateNote, null);

  const park = must('park-city-main');
  const parkOrigin = origin('parkcity');
  assert.equal(park.published[0]?.kind, 'travel-origin');
  assert.equal(park.published[0]?.role, 'destination');
  assert.equal(park.published[0]?.sourceId, 'parkcity');
  assert.deepEqual(park.published[0]?.minutes, minutesTo('parkcity'));
  assert.equal(park.published[0]?.corridorNote, parkOrigin.winterNote);
  assert.deepEqual(park.published[0]?.routeTo, parkOrigin.routeTo);
  assert.equal(park.maps[0]?.query, parkOrigin.originQuery);
  assert.match(park.name, /Historic Main Street/);
  assert.match(park.spanReason, /canyon-map minutes/);
  assert.match(park.spanReason, new RegExp(`River House ${parkOrigin.minutesTo.river}`));
  assert.match(park.spanReason, new RegExp(`Lindon House ${parkOrigin.minutesTo.lindon}`));

  const point = must('thanksgiving-point');
  const pointOrigin = origin('siliconslopes');
  assert.equal(point.published[0]?.sourceId, 'siliconslopes');
  assert.equal(point.published[0]?.role, 'destination');
  assert.deepEqual(point.published[0]?.minutes, minutesTo('siliconslopes'));
  assert.equal(point.maps[0]?.query, pointOrigin.originQuery);
  assert.match(point.name, /Gardens & Museums/);
  assert.match(point.summary, /Gardens|gardens/);
  assert.match(point.summary, /museums/);

  assert.equal(closestPublishedHouse(sundance)?.house, 'river');
  assert.equal(closestPublishedHouse(sundance)?.minutes, sundancePin.minutes.river);
  assert.equal(closestPublishedHouse(park)?.house, 'river');
  assert.equal(closestPublishedHouse(park)?.minutes, parkOrigin.minutesTo.river);
  assert.equal(closestPublishedHouse(point)?.house, 'ranch');
  assert.equal(closestPublishedHouse(point)?.minutes, pointOrigin.minutesTo.ranch);
});

test('Timpanogos Cave, Mirror Lake, and Mighty 5 parks publish no canyon-map minute', () => {
  for (const id of [
    'timpanogos-cave',
    'mirror-lake',
    'mighty-arches',
    'mighty-capitol-reef',
    'mighty-bryce',
    'mighty-zion',
  ]) {
    const row = must(id);
    assert.deepEqual(row.published, [], id);
    assert.equal(closestPublishedHouse(row), null, id);
    assert.match(row.approximateNote ?? '', /Approximate planning estimate/, id);
    assert.match(row.approximateNote ?? '', /publishes no minute/, id);
    for (const house of houses) assert.deepEqual(excursionDriveLines(row, house), [], id);
  }
  assert.equal(/venue-matrix/.test(libSource), false);
});

test('the Salt Lake museum drive is an estimate and the airport row stays a corridor reference', () => {
  const row = must('slc-museum');
  const slc = origin('slc');
  assert.equal(row.published.length, 1);
  assert.equal(row.published[0]?.role, 'corridor-reference');
  assert.equal(row.published[0]?.sourceId, 'slc');
  assert.deepEqual(row.published[0]?.minutes, minutesTo('slc'));
  assert.equal(row.published[0]?.corridorNote, null);
  assert.equal(row.published[0]?.routeTo, null);
  assert.equal(closestPublishedHouse(row), null);
  assert.notEqual(row.maps[0]?.query, slc.originQuery);
  assert.match(row.maps[0]?.query ?? '', /Natural History Museum of Utah/);
  assert.match(row.maps[1]?.query ?? '', /Downtown Salt Lake City/);
  assert.match(row.approximateNote ?? '', /corridor reference/);
  assert.match(row.approximateNote ?? '', /Approximate planning estimate/);
  assert.equal(libSource.includes(slc.winterNote), false);
  const line = excursionDriveLines(row, 'lindon').join('\n');
  assert.match(line, new RegExp(`${slc.minutesTo.lindon} published planning minutes`));
  assert.match(line, /corridor reference/);
  assert.match(line, new RegExp(escapeRegExp(PUBLISHED_MINUTE_NOTE)));
});

test('Midway uses the Deer Creek pin and a short continuation, not a long haul', () => {
  const row = must('midway-homestead');
  const deer = pin('deercreek');
  assert.equal(row.published[0]?.role, 'approach');
  assert.equal(row.published[0]?.kind, 'canyon-pin');
  assert.equal(row.published[0]?.sourceId, 'deercreek');
  assert.deepEqual(row.published[0]?.minutes, deer.minutes);
  assert.equal(row.maps[1]?.query, deer.mapsQuery);
  assert.match(row.maps[0]?.query ?? '', /Homestead Crater/);
  assert.ok(row.summary.includes(deer.note));
  assert.match(row.spanReason, /short continuation/);
  assert.match(row.approximateNote ?? '', /short continuation/);
  assert.match(row.approximateNote ?? '', /none is added/);
  assert.match(row.approximateNote ?? '', /Approximate planning estimate/);
  assert.doesNotMatch(row.approximateNote ?? '', /four hours|two-hour|1-2 hours|one to two hours/i);
  assert.equal(closestPublishedHouse(row)?.house, 'river');
  assert.equal(closestPublishedHouse(row)?.minutes, deer.minutes.river);
  const riverLine = excursionDriveLines(row, 'river').join('\n');
  assert.match(riverLine, new RegExp(`${deer.minutes.river} published planning minutes`));
});

test('winter and spring surface seasonal cautions for Timpanogos Cave and Mirror Lake', () => {
  const cave = must('timpanogos-cave');
  const mirror = must('mirror-lake');
  assert.deepEqual([...cave.cautionSeasons], ['winter', 'spring']);
  assert.deepEqual([...mirror.cautionSeasons], ['winter', 'spring']);
  assert.match(cave.seasonNote, /May through October/);
  assert.match(cave.seasonNote, /Recreation\.gov/);
  assert.match(cave.seasonNote, /reservation on Recreation\.gov is required/);
  assert.match(cave.seasonNote, /No ticket price is quoted/);
  assert.match(cave.seasonNote, /Winter and spring/);
  assert.match(cave.summary, /American Fork Canyon/);
  assert.match(cave.summary, /Alpine Loop summit/);
  assert.ok(cave.summary.includes(pin('lindon').note));
  assert.equal(cave.links.some((link) => link.href === 'https://www.nps.gov/tica'), true);
  assert.equal(cave.links.some((link) => link.href === 'https://www.recreation.gov/'), true);

  assert.match(mirror.seasonNote, /summer and fall/);
  assert.match(mirror.seasonNote, /Winter snow shuts/);
  assert.match(mirror.seasonNote, /spring often still has the byway shut/);
  assert.match(mirror.seasonNote, /does not report live road status/);
  assert.match(mirror.summary, /Kamas/);
  assert.match(mirror.summary, /Uinta/);

  for (const row of UTAH_EXCURSIONS) {
    if (row.id === 'timpanogos-cave' || row.id === 'mirror-lake') continue;
    assert.deepEqual([...row.cautionSeasons], [], row.id);
  }

  for (const season of ['winter', 'spring'] as const) {
    assert.deepEqual(
      seasonalCautionExcursions(season).map((row) => row.id),
      ['timpanogos-cave', 'mirror-lake'],
    );
    assert.equal(cautionActive(cave, season), true);
    assert.equal(cautionActive(mirror, season), true);
    const brief = formatUtahExcursionBrief({ house: 'river', season, span: 'all' });
    assert.match(brief, /Seasonal cautions this season:/);
    assert.match(brief, new RegExp(`- ${cave.name}:`));
    assert.match(brief, new RegExp(`- ${mirror.name}:`));
    assert.equal(brief.match(/Seasonal caution is on for/g)?.length, 2);
    assert.match(brief, new RegExp(`Seasonal caution is on for ${season === 'winter' ? 'Winter' : 'Spring'}`));
  }
});

test('summer and fall keep the standing notes and turn the seasonal caution off', () => {
  const cave = must('timpanogos-cave');
  const mirror = must('mirror-lake');
  for (const season of ['summer', 'fall'] as const) {
    assert.deepEqual(seasonalCautionExcursions(season), []);
    assert.equal(cautionActive(cave, season), false);
    assert.equal(cautionActive(mirror, season), false);
    const brief = formatUtahExcursionBrief({ house: 'together', season, span: 'all' });
    assert.match(brief, /Seasonal cautions this season: none/);
    assert.equal(/Seasonal caution is on/.test(brief), false);
    assert.match(brief, /May through October/);
    assert.match(brief, /Recreation\.gov/);
    assert.match(brief, /Winter snow shuts/);
  }
});

test('Mighty 5 parks stay multi-day pairings several hours from Provo Canyon', () => {
  const joined = UTAH_EXCURSIONS.filter((row) => row.span === 'road-trip-pair')
    .map((row) => `${row.name}\n${row.summary}\n${row.approximateNote}`)
    .join('\n');
  assert.match(joined, /Arches/);
  assert.match(joined, /Moab/);
  assert.match(joined, /Canyonlands/);
  assert.match(joined, /fifth Mighty 5/);
  assert.match(joined, /Capitol Reef/);
  assert.match(joined, /Bryce Canyon/);
  assert.match(joined, /Zion/);
  assert.match(joined, /Springdale/);
  const shortDrive = /\b(1|one)\s*-?\s*hours?\b|\bunder an hour\b|\b60 minutes\b|\b45 minutes\b/i;
  for (const id of ['mighty-arches', 'mighty-capitol-reef', 'mighty-bryce', 'mighty-zion']) {
    const row = must(id);
    const text = `${row.name}\n${row.spanReason}\n${row.summary}\n${row.seasonNote}\n${row.approximateNote}`;
    assert.match(text, /Mighty 5/, id);
    assert.match(text, /extended Utah itinerary/, id);
    assert.match(text, /multi-hour/, id);
    assert.match(text, /several hours each way/, id);
    assert.match(text, /Approximate planning estimate/, id);
    assert.match(text, /four hours each way|four to five hours each way/, id);
    assert.doesNotMatch(text, shortDrive, id);
    assert.equal(text.includes('afternoon loop'), false, id);
    const portion = block(row, 'together', 'summer');
    assert.match(portion, /multi-hour road trip/, id);
    assert.doesNotMatch(portion, shortDrive, id);
  }
});

test('Google Maps search URLs encode queries and directions start at the house', () => {
  for (const row of UTAH_EXCURSIONS) {
    for (const map of row.maps) {
      const url = googleMapsSearchUrl(map.query);
      const parsed = new URL(url);
      assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
      assert.equal(parsed.searchParams.get('api'), '1');
      assert.equal(parsed.searchParams.get('query'), map.query);
      assert.equal(url.includes(' '), false, map.query);
    }
    for (const house of houses) {
      const url = new URL(excursionDirectionsUrl(row, house));
      assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
      assert.equal(url.searchParams.get('api'), '1');
      assert.equal(url.searchParams.get('origin'), HOUSE_DESTINATION_QUERY[house]);
      assert.equal(url.searchParams.get('destination'), row.maps[0]?.query);
      assert.equal(url.searchParams.get('travelmode'), 'driving');
    }
  }
  const ampersand = 'Natural History Museum of Utah & Downtown';
  const encoded = googleMapsSearchUrl(ampersand);
  assert.match(encoded, /%26/);
  assert.match(encoded, /Natural\+History\+Museum\+of\+Utah/);
  assert.equal(new URL(encoded).searchParams.get('query'), ampersand);
  assert.equal(encoded.includes(' '), false);
  assert.equal(encoded.includes('&Downtown'), false);
});

test('briefs quote the house catalog and the day-trip title', () => {
  assert.equal(BRIEF_TITLE, 'Utah Excursion Day-Trip Brief');
  const river = formatUtahExcursionBrief({ house: 'river', season: 'fall', span: 'half-day' });
  assert.equal(river.startsWith(`${BRIEF_TITLE}\n`), true);
  assert.match(river, new RegExp(escapeRegExp(houseProfile('river').tagline)));
  assert.match(river, new RegExp(escapeRegExp(houseProfile('river').setting)));
  assert.equal(river.includes(houseProfile('ranch').tagline), false);
  assert.match(river, /House catalog setting for The River House/);
  assert.match(river, new RegExp(escapeRegExp(origin('parkcity').winterNote)));
  assert.match(river, new RegExp(escapeRegExp(origin('parkcity').routeTo.river)));
  assert.match(river, /Stewart Falls Trailhead/);
  assert.equal(river.includes('Zion'), false);
  assert.equal(river.includes('Mirror Lake'), false);

  const together = formatUtahExcursionBrief({ house: 'together', season: 'summer', span: 'all' });
  for (const house of houses) {
    assert.match(together, new RegExp(escapeRegExp(houseProfile(house).setting)));
    assert.match(together, new RegExp(escapeRegExp(houseProfile(house).tagline)));
  }
  assert.match(together, /Provo Canyon basecamp is the River House at Vivian Park/);
  assert.match(together, new RegExp(escapeRegExp(BRIEF_CLOSING)));
  assert.match(together, new RegExp(escapeRegExp(EXCURSION_HONESTY)));
  assert.match(together, new RegExp(escapeRegExp(NO_PRICE_NOTE)));
  assert.deepEqual(basecampHouses('together'), ['river', 'ranch', 'lindon']);
  assert.deepEqual([...EXCURSION_BASECAMPS], ['together', 'river', 'ranch', 'lindon']);
});

test('span filters keep each outing on its own brief', () => {
  const half = formatUtahExcursionBrief({ span: 'half-day', season: 'summer', house: 'ranch' });
  assert.match(half, /Timpanogos Cave National Monument/);
  assert.match(half, /Thanksgiving Point Gardens & Museums/);
  assert.equal(half.includes('Zion (Mighty 5)'), false);
  assert.equal(half.includes('Mirror Lake Scenic Byway'), false);
  assert.match(half, new RegExp(escapeRegExp(EXCURSION_SPAN_DETAIL['half-day'])));

  const full = formatUtahExcursionBrief({ span: 'full-day', season: 'winter', house: 'lindon' });
  assert.match(full, /Natural History Museum of Utah/);
  assert.match(full, /Homestead Crater/);
  assert.match(full, /Mirror Lake Scenic Byway/);
  assert.equal(full.includes('Historic Main Street'), false);
  assert.match(full, /short continuation/);

  const road = formatUtahExcursionBrief({ span: 'road-trip-pair', season: 'fall', house: 'together' });
  assert.match(road, /Zion \(Mighty 5\)/);
  assert.match(road, /Arches & Moab/);
  assert.match(road, /Capitol Reef/);
  assert.match(road, /Bryce Canyon/);
  assert.equal(road.includes('Stewart Falls'), false);
  assert.equal(road.includes('Under an hour'), false);
  assert.match(road, /multi-day Utah itinerary/);
});

test('season months follow the canyon calendar in America/Denver', () => {
  assert.equal(excursionSeasonForMonth(12), 'winter');
  assert.equal(excursionSeasonForMonth(1), 'winter');
  assert.equal(excursionSeasonForMonth(2), 'winter');
  assert.equal(excursionSeasonForMonth(3), 'winter');
  assert.equal(excursionSeasonForMonth(4), 'spring');
  assert.equal(excursionSeasonForMonth(5), 'spring');
  assert.equal(excursionSeasonForMonth(6), 'summer');
  assert.equal(excursionSeasonForMonth(7), 'summer');
  assert.equal(excursionSeasonForMonth(8), 'summer');
  assert.equal(excursionSeasonForMonth(9), 'fall');
  assert.equal(excursionSeasonForMonth(10), 'fall');
  assert.equal(excursionSeasonForMonth(11), 'fall');
  assert.throws(() => excursionSeasonForMonth(0), /outside 1-12/);
  assert.throws(() => excursionSeasonForMonth(13), /outside 1-12/);
  assert.equal(defaultExcursionSeason(new Date('2026-01-15T18:00:00Z')), 'winter');
  assert.equal(defaultExcursionSeason(new Date('2026-03-20T18:00:00Z')), 'winter');
  assert.equal(defaultExcursionSeason(new Date('2026-05-10T18:00:00Z')), 'spring');
  assert.equal(defaultExcursionSeason(new Date('2026-07-20T18:00:00Z')), 'summer');
  assert.equal(defaultExcursionSeason(new Date('2026-10-05T18:00:00Z')), 'fall');
  assert.equal(defaultExcursionSeason(new Date('2026-11-15T18:00:00Z')), 'fall');
  assert.equal(defaultExcursionSeason(new Date('2026-12-20T18:00:00Z')), 'winter');
});

test('seasonal-roads href is the canyon-map portal and its blurb is not copied', () => {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  assert.ok(portal);
  assert.equal(seasonalRoadsHref(), portal.href);
  assert.equal(libSource.includes(portal.detail), false);
  assert.equal(libSource.includes(portal.href), false);
  assert.equal(uiSource.includes(portal.detail), false);
  const mirror = must('mirror-lake');
  assert.equal(mirror.links.some((link) => link.href === portal.href), true);
});

test('briefs and source stay free of prices, secrets, phone numbers, and instant booking', () => {
  const briefs = EXCURSION_BASECAMPS.flatMap((house) =>
    EXCURSION_SEASONS.flatMap((season) =>
      (['all', 'half-day', 'full-day', 'road-trip-pair'] as const).map((span) =>
        formatUtahExcursionBrief({ house, season, span }),
      ),
    ),
  );
  const generated = briefs.join('\n');
  const blob = [libSource, uiSource, generated].join('\n');

  assert.match(generated, /does not promise a live drive time/);
  assert.match(generated, /does not report live road status/);
  assert.equal(/\$/.test(generated), false);
  assert.equal(/\$\d/.test(blob), false);
  assert.equal(/\bUSD\b/.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\b(wi-?fi|door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instant book|reserve now|pay now|book instantly|instant booking)\b/i.test(blob), false);
  assert.equal(/\b(currently open|currently closed|open today|closed today)\b/i.test(blob), false);
  assert.equal(/\bis (open|closed)\b/i.test(generated), false);
  assert.equal(/\blive traffic\b/i.test(blob), false);
  assert.equal(generated.includes(origin('slc').winterNote), false);
  assert.equal(/\bFast Wi-Fi\b/.test(generated), false);
  for (const brief of briefs) {
    assert.equal(brief.startsWith(`${BRIEF_TITLE}\n`), true);
    assert.match(brief, new RegExp(escapeRegExp(BRIEF_CLOSING)));
  }
});

test('the guide component exposes span and season filters, cautions, maps, and copy', () => {
  assert.match(uiSource, /data-bot="utah-excursions-guide"/);
  assert.match(uiSource, /house\?: HouseId/);
  assert.match(uiSource, /initialSeason\?: 'winter' \| 'spring' \| 'summer' \| 'fall'/);
  assert.match(uiSource, /--uml-gold/);
  assert.match(uiSource, /--uml-gold-ink/);
  assert.match(uiSource, /--uml-ink/);
  assert.match(uiSource, /--uml-muted/);
  assert.match(uiSource, /--uml-line/);
  assert.match(uiSource, /--uml-card/);
  assert.match(uiSource, /--uml-surface-2/);
  assert.match(uiSource, /--uml-bg/);
  assert.match(uiSource, /--uml-shadow/);
  assert.match(uiSource, /data-bot="utah-excursions-season"/);
  assert.match(uiSource, /data-bot="utah-excursions-span"/);
  assert.match(uiSource, /data-bot="utah-excursions-house"/);
  assert.match(uiSource, /data-bot="utah-excursions-season-caution"/);
  assert.match(uiSource, /data-bot="utah-excursions-caution"/);
  assert.match(uiSource, /data-bot="utah-excursions-card"/);
  assert.match(uiSource, /data-bot="utah-excursions-maps"/);
  assert.match(uiSource, /data-bot="utah-excursions-directions"/);
  assert.match(uiSource, /data-bot="utah-excursions-copy"/);
  assert.match(uiSource, /data-bot="utah-excursions-brief"/);
  assert.match(uiSource, /data-bot="utah-excursions-honesty"/);
  assert.match(uiSource, /data-bot="utah-excursions-estimate"/);
  assert.match(uiSource, /cautionActive/);
  assert.match(uiSource, /seasonalCautionExcursions/);
  assert.match(uiSource, /googleMapsSearchUrl/);
  assert.match(uiSource, /formatUtahExcursionBrief/);
  assert.match(uiSource, /EXCURSION_SEASONS\.map/);
  assert.match(uiSource, /EXCURSION_SPAN_FILTERS\.map/);
  assert.match(uiSource, /Copy brief/);
  assert.match(uiSource, /Google Maps search/);
  assert.match(uiSource, /BRIEF_TITLE/);
  assert.match(uiSource, /data-seasonal-caution=\{cautions\.length > 0 \? 'on' : 'off'\}/);
  assert.match(uiSource, /data-caution=\{caution \? 'on' : 'off'\}/);
});
