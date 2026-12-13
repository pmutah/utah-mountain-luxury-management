import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';
import { UtahEventsGuide } from '../components/UtahEventsGuide.tsx';
import {
  CATALOG_ANCHORS,
  COPY_BUTTON_LABEL,
  EVENTS_HONESTY,
  EVENTS_HOUSES,
  EVENTS_STORAGE_PREFIX,
  EVENTS_STORAGE_VERSION,
  MAX_EVENTS_BOOKMARK_CHARS,
  PLANNING_MINUTE_NOTE,
  SHORTLIST_TITLE,
  UTAH_EVENTS,
  bestFitHouses,
  bestFitLabel,
  emptyEventBookmarks,
  eventById,
  eventCue,
  eventsAmenityLeaks,
  eventsCopyViolations,
  eventsFor,
  eventsHouseIntro,
  eventsPublicCopy,
  eventsSeasonForMonth,
  eventsStorageKey,
  formatGroupShortlist,
  googleMapsSearchUrl,
  loadEventBookmarks,
  normalizeEventIds,
  resetEventBookmarks,
  resolveEventsHouse,
  saveEventBookmarks,
  savedEvents,
  toggleEventBookmark,
  type EventsBookmarkLog,
  type EventsHouse,
  type EventsStorage,
  type UtahEvent,
} from './utah-events-guide.ts';

const stays: HouseId[] = ['river', 'ranch', 'lindon'];
const uiSource = readFileSync(new URL('../components/UtahEventsGuide.tsx', import.meta.url), 'utf8');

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

function must(id: string): UtahEvent {
  const row = eventById(id);
  assert.ok(row, id);
  return row;
}

function memory(): EventsStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function tagged(html: string, bot: string): string[] {
  const pattern = new RegExp(`data-bot="${bot}"[^>]*>([^<]*)`, 'g');
  return [...html.matchAll(pattern)].map((match) =>
    (match[1] ?? '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&apos;/g, "'"),
  );
}

test('almanac keeps the sixteen signature events in season order', () => {
  assert.deepEqual(
    UTAH_EVENTS.map((event) => event.id),
    [
      'sundance-ski',
      'soldier-hollow',
      'heber-holiday-train',
      'canyon-holiday',
      'tulip-festival',
      'byu-graduation',
      'bridal-veil-runoff',
      'provo-river-hatch',
      'sundance-summer-stage',
      'freedom-festival',
      'swiss-days',
      'deer-creek-summer',
      'fall-foliage',
      'sundance-harvest',
      'cornbellys',
      'brown-trout',
    ],
  );
  assert.deepEqual(
    EVENTS_HOUSES.map((house) => eventsFor().length),
    [16, 16, 16, 16],
  );
  for (const season of ['winter', 'spring', 'summer', 'autumn'] as const) {
    assert.equal(eventsFor({ season }).length, 4, season);
  }
  assert.equal(eventsFor({ season: 'winter', interest: 'arts_music' }).length, 0);
  assert.deepEqual(
    eventsFor({ season: 'summer', interest: 'arts_music' }).map((event) => event.id),
    ['sundance-summer-stage'],
  );
  assert.deepEqual(
    eventsFor({ interest: 'holiday_seasonal' }).map((event) => event.id),
    ['heber-holiday-train', 'canyon-holiday', 'freedom-festival', 'swiss-days', 'cornbellys'],
  );
  assert.equal(eventsFor({ season: 'nope', interest: 'nope' }).length, 16);
  assert.equal(must('canyon-holiday').window, 'Typically December');
  for (const event of UTAH_EVENTS) {
    assert.match(event.window, /^Typically /);
    if (event.id !== 'canyon-holiday') assert.match(event.window, /–/);
    assert.match(event.crowd, /US-189|parking|tickets|traffic|lot/);
    const parsed = new URL(event.mapsUrl);
    assert.equal(parsed.origin + parsed.pathname, 'https://www.google.com/maps/search/');
    assert.equal(parsed.searchParams.get('api'), '1');
    assert.equal(parsed.searchParams.get('query'), event.mapsQuery);
    assert.equal(event.mapsUrl, googleMapsSearchUrl(event.mapsQuery));
  }
});

test('published minutes stay on the canyon map', () => {
  const sundance = pin('sundance');
  const ski = must('sundance-ski');
  assert.deepEqual(ski.minutes, sundance.minutes);
  assert.equal(ski.mapsQuery, sundance.mapsQuery);
  assert.deepEqual(bestFitHouses(ski, 'river'), ['river']);
  assert.match(eventCue(ski, 'river'), new RegExp(`${sundance.minutes.river}-minute`));
  assert.match(eventCue(ski, 'together'), new RegExp(`${sundance.minutes.river}-minute`));
  assert.match(eventCue(ski, 'together'), new RegExp(`${sundance.minutes.ranch}-minute`));
  assert.doesNotMatch(eventCue(ski, 'together'), new RegExp(`\\b${sundance.minutes.lindon}-minute\\b`));
  assert.match(eventCue(ski, 'lindon'), new RegExp(`${sundance.minutes.lindon}-minute`));

  const deer = pin('deercreek');
  const hollow = must('soldier-hollow');
  assert.equal(hollow.minuteKind, 'published-stop');
  assert.deepEqual(hollow.minutes, deer.minutes);
  assert.match(eventCue(hollow, 'together'), /does not invent a minute beyond the published stop/);
  assert.doesNotMatch(eventCue(hollow, 'together'), new RegExp(`\\b${deer.minutes.lindon}-minute\\b`));

  const train = must('heber-holiday-train');
  const swiss = must('swiss-days');
  assert.deepEqual(train.minutes, deer.minutes);
  assert.deepEqual(swiss.minutes, deer.minutes);

  const bridal = pin('bridal');
  const falls = must('bridal-veil-runoff');
  assert.deepEqual(falls.minutes, bridal.minutes);
  assert.equal(falls.mapsQuery, bridal.mapsQuery);
  assert.match(falls.detail, /607-foot/);
  assert.doesNotMatch(eventCue(falls, 'together'), new RegExp(`\\b${bridal.minutes.lindon}-minute\\b`));

  const lehi = origin('siliconslopes');
  const tulips = must('tulip-festival');
  assert.deepEqual(tulips.minutes, { river: lehi.minutesTo.river, ranch: lehi.minutesTo.ranch, lindon: lehi.minutesTo.lindon });
  assert.equal(tulips.mapsQuery, lehi.originQuery);
  assert.deepEqual(bestFitHouses(tulips, 'ranch'), ['ranch']);
  assert.deepEqual(bestFitHouses(tulips, 'together'), ['ranch']);
  assert.match(eventCue(tulips, 'lindon'), new RegExp(`${lehi.minutesTo.lindon}-minute`));
  assert.doesNotMatch(eventCue(tulips, 'together'), new RegExp(`\\b${lehi.minutesTo.lindon}-minute\\b`));
  assert.equal(must('cornbellys').mapsQuery, lehi.originQuery);

  const byu = origin('byu');
  const graduation = must('byu-graduation');
  assert.deepEqual(graduation.minutes, { river: byu.minutesTo.river, ranch: byu.minutesTo.ranch, lindon: byu.minutesTo.lindon });
  assert.equal(graduation.mapsQuery, byu.originQuery);
  assert.deepEqual(bestFitHouses(graduation, 'lindon'), ['ranch', 'lindon']);
  assert.deepEqual(bestFitHouses(graduation, 'together'), ['ranch']);
  assert.match(graduation.detail, /Lavell Edwards Stadium/);
  assert.deepEqual(must('freedom-festival').minutes, graduation.minutes);
  assert.equal(must('freedom-festival').minuteKind, 'published-stop');

  const vivian = pin('vivian');
  const hatch = must('provo-river-hatch');
  assert.deepEqual(hatch.minutes, vivian.minutes);
  assert.equal(hatch.minutes.river, 0);
  assert.match(eventCue(hatch, 'river'), /on this water at Vivian Park/);
  assert.match(eventCue(hatch, 'ranch'), /not on this water/);
  assert.match(eventCue(hatch, 'ranch'), new RegExp(`${vivian.minutes.ranch}-minute`));
  assert.match(eventCue(hatch, 'lindon'), new RegExp(`${vivian.minutes.lindon}-minute`));
  assert.doesNotMatch(eventCue(hatch, 'lindon'), /Vivian Park/);
  assert.deepEqual(must('brown-trout').minutes, vivian.minutes);
  assert.match(must('deer-creek-summer').detail, /Boating, paddleboarding/);
  assert.match(must('fall-foliage').detail, /upper Alpine Loop summit/);
  assert.equal(must('fall-foliage').minuteKind, 'published-stop');
  assert.deepEqual(must('fall-foliage').minutes, sundance.minutes);
});

test('together is the River and Ranch compound and excludes the Lindon House', () => {
  assert.equal(resolveEventsHouse('together'), 'together');
  assert.equal(resolveEventsHouse('river'), 'river');
  assert.equal(resolveEventsHouse('nope'), 'together');
  for (const event of UTAH_EVENTS) {
    const together = eventCue(event, 'together');
    const fit = bestFitLabel(event, 'together') ?? '';
    assert.equal(eventsAmenityLeaks('together', `${together}\n${fit}`).length, 0, event.id);
    assert.doesNotMatch(together, /Lindon House|Harcliff|Aquatics|\bUVU\b/, event.id);
    assert.doesNotMatch(fit, /Lindon House/, event.id);
    assert.match(together, /River House/, event.id);
    assert.match(together, /Ranch House/, event.id);
  }
  const intro = eventsHouseIntro('together');
  assert.match(intro, /River House and the Ranch House/);
  assert.doesNotMatch(intro, /Lindon House|Harcliff|Aquatics|\bUVU\b/);
  assert.doesNotMatch(eventsHouseIntro('lindon'), /Vivian Park|river frontage|hot tub/);
  assert.doesNotMatch(eventsHouseIntro('ranch'), /river frontage|Aquatics|Vivian Park/);
  assert.match(eventsHouseIntro('river'), /Vivian Park/);
  assert.doesNotMatch(eventsHouseIntro('river'), /hot tub|Aquatics|Lindon House/);
});

test('house cues repeat catalog geography and do not leak amenities', () => {
  const river = houseProfile('river');
  const ranch = houseProfile('ranch');
  const lindon = houseProfile('lindon');
  assert.ok(river.tagline.includes(CATALOG_ANCHORS.riverLodge));
  assert.ok(river.story.join(' ').includes(CATALOG_ANCHORS.riverSundance));
  assert.ok(river.highlights.some((item) => item.detail.includes(CATALOG_ANCHORS.riverFrontage)));
  assert.ok(river.setting.includes(CATALOG_ANCHORS.riverProvo));
  assert.ok(ranch.setting.includes(CATALOG_ANCHORS.ranchMouth));
  assert.ok(ranch.setting.includes(CATALOG_ANCHORS.ranchByu));
  assert.ok(ranch.setting.includes(CATALOG_ANCHORS.ranchCounty));
  assert.ok(ranch.highlights.some((item) => item.detail.includes(CATALOG_ANCHORS.ranchVenues)));
  assert.ok(lindon.story.join(' ').includes(CATALOG_ANCHORS.lindonCanyon));
  assert.ok(lindon.highlights.some((item) => item.detail.includes(CATALOG_ANCHORS.lindonByu)));
  assert.ok(lindon.amenityGroups.some((group) => group.items.includes(CATALOG_ANCHORS.lindonNearby)));
  assert.ok(lindon.setting.includes(CATALOG_ANCHORS.lindonCounty));

  const ski = must('sundance-ski');
  assert.match(eventCue(ski, 'river'), new RegExp(CATALOG_ANCHORS.riverLodge));
  assert.match(eventCue(ski, 'river'), new RegExp(CATALOG_ANCHORS.riverSundance));
  assert.match(eventCue(ski, 'ranch'), new RegExp(CATALOG_ANCHORS.ranchMouth));
  assert.match(eventCue(ski, 'lindon'), new RegExp(CATALOG_ANCHORS.lindonCanyon));
  assert.match(eventCue(ski, 'lindon'), /Provo Canyon and Sundance/);

  const graduation = must('byu-graduation');
  assert.match(eventCue(graduation, 'ranch'), new RegExp(CATALOG_ANCHORS.ranchByu));
  assert.match(eventCue(graduation, 'lindon'), /about 15 minutes to BYU/i);
  assert.doesNotMatch(eventCue(graduation, 'lindon'), /UVU/);
  assert.doesNotMatch(eventCue(graduation, 'river'), /25 minutes to Provo/);
  assert.doesNotMatch(eventCue(must('tulip-festival'), 'ranch'), /15 minutes from BYU/);

  const hatch = must('provo-river-hatch');
  assert.match(eventCue(hatch, 'river'), /river frontage at Vivian Park/i);
  assert.doesNotMatch(eventCue(hatch, 'ranch'), /river frontage/i);
  assert.doesNotMatch(eventCue(hatch, 'lindon'), /river frontage/i);
  assert.match(eventCue(hatch, 'together'), /river frontage at Vivian Park/i);
  assert.match(eventCue(hatch, 'together'), new RegExp(CATALOG_ANCHORS.ranchMouth));

  for (const event of UTAH_EVENTS) {
    for (const house of EVENTS_HOUSES) {
      const text = `${eventCue(event, house)}\n${bestFitLabel(event, house) ?? ''}`;
      assert.deepEqual(eventsAmenityLeaks(house, text), [], `${event.id} ${house}`);
      assert.deepEqual(eventsCopyViolations(text), [], `${event.id} ${house}`);
      assert.match(eventCue(event, house), new RegExp(PLANNING_MINUTE_NOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.doesNotMatch(`${event.detail}\n${event.crowd}\n${event.window}`, /an hour from Park City|25 minutes to Provo/);
  }
  for (const house of stays) {
    assert.equal(eventsAmenityLeaks(house, eventsHouseIntro(house)).length, 0, house);
  }
});

test('honesty line, copy guards, and month helper reject dates, prices, and phones', () => {
  assert.equal(
    EVENTS_HONESTY,
    'Exact dates and tickets vary each year — confirm current schedules directly with each venue before planning.',
  );
  const blob = eventsPublicCopy();
  assert.equal(blob.includes(EVENTS_HONESTY), true);
  assert.deepEqual(eventsCopyViolations(blob), []);
  assert.equal(blob.includes('$'), false);
  assert.equal(blob.includes('801-'), false);
  assert.equal(blob.includes('435-'), false);
  assert.match(blob, /Sundance winter ski and night ski/);
  assert.match(blob, /Thanksgiving Point Tulip Festival/);
  assert.match(blob, /Cornbelly's at Thanksgiving Point/);
  assert.equal(eventsSeasonForMonth(12), 'winter');
  assert.equal(eventsSeasonForMonth(2), 'winter');
  assert.equal(eventsSeasonForMonth(3), 'spring');
  assert.equal(eventsSeasonForMonth(5), 'spring');
  assert.equal(eventsSeasonForMonth(6), 'summer');
  assert.equal(eventsSeasonForMonth(8), 'summer');
  assert.equal(eventsSeasonForMonth(9), 'autumn');
  assert.equal(eventsSeasonForMonth(11), 'autumn');
  assert.equal(eventsSeasonForMonth(0), null);
  assert.equal(eventsSeasonForMonth(13), null);
  assert.equal(eventsSeasonForMonth(1.5), null);
  assert.deepEqual(eventsCopyViolations(uiSource), []);
  assert.match(uiSource, /data-bot="utah-events-guide"/);
  assert.match(uiSource, /prefers-reduced-motion:\s*reduce/);
  assert.match(uiSource, /font-display/);
  assert.match(uiSource, /focus-visible/);
  assert.match(uiSource, /--uml-ink/);
  assert.match(uiSource, /--uml-gold/);
  assert.match(uiSource, /--uml-card/);
  assert.match(uiSource, /Alpine Pine/);
  assert.match(uiSource, /Fresh Snow/);
  assert.match(uiSource, /\.select\(\)/);
  assert.match(uiSource, /\{COPY_BUTTON_LABEL\}/);
});

test('bookmarks persist per house, ignore corrupt payloads, and reset one house only', () => {
  assert.equal(EVENTS_STORAGE_PREFIX, 'uml-utah-events-v1');
  assert.equal(EVENTS_STORAGE_VERSION, 1);
  assert.equal(MAX_EVENTS_BOOKMARK_CHARS, 8000);
  for (const house of EVENTS_HOUSES) {
    assert.equal(eventsStorageKey(house), `uml-utah-events-v1:${house}`);
  }
  const store = memory();
  const river = emptyEventBookmarks('river');
  const once = toggleEventBookmark(river, 'sundance-ski');
  const twice = toggleEventBookmark(once, 'brown-trout');
  assert.deepEqual(twice.eventIds, ['sundance-ski', 'brown-trout']);
  const removed = toggleEventBookmark(twice, 'sundance-ski');
  assert.deepEqual(removed.eventIds, ['brown-trout']);
  assert.deepEqual(toggleEventBookmark(removed, 'not-an-event').eventIds, ['brown-trout']);
  saveEventBookmarks(store, twice);
  assert.deepEqual(loadEventBookmarks(store, 'river').eventIds, ['sundance-ski', 'brown-trout']);
  assert.deepEqual(loadEventBookmarks(store, 'ranch').eventIds, []);
  assert.equal(store.getItem('uml-utah-events-v1:river')?.includes('$'), false);

  saveEventBookmarks(store, { v: 1, house: 'lindon', eventIds: ['tulip-festival'] });
  resetEventBookmarks(store, 'river');
  assert.equal(store.getItem('uml-utah-events-v1:river'), null);
  assert.deepEqual(loadEventBookmarks(store, 'lindon').eventIds, ['tulip-festival']);

  assert.deepEqual(normalizeEventIds(['nope', 'sundance-ski', 'sundance-ski', 4, '  brown-trout  ']), ['sundance-ski', 'brown-trout']);
  assert.deepEqual(
    savedEvents(['brown-trout', 'sundance-ski']).map((event) => event.id),
    ['sundance-ski', 'brown-trout'],
  );

  store.setItem('uml-utah-events-v1:ranch', '{');
  assert.deepEqual(loadEventBookmarks(store, 'ranch').eventIds, []);
  store.setItem('uml-utah-events-v1:ranch', JSON.stringify({ v: 2, house: 'ranch', eventIds: ['sundance-ski'] }));
  assert.deepEqual(loadEventBookmarks(store, 'ranch').eventIds, []);
  store.setItem('uml-utah-events-v1:ranch', JSON.stringify({ v: 1, house: 'river', eventIds: ['sundance-ski'] }));
  assert.deepEqual(loadEventBookmarks(store, 'ranch').eventIds, []);
  store.setItem('uml-utah-events-v1:ranch', 'x'.repeat(MAX_EVENTS_BOOKMARK_CHARS + 1));
  assert.deepEqual(loadEventBookmarks(store, 'ranch').eventIds, []);
  store.setItem('uml-utah-events-v1:together', JSON.stringify({ v: 1, house: 'together', eventIds: ['swiss-days', 'swiss-days'] }));
  assert.deepEqual(loadEventBookmarks(store, 'together').eventIds, ['swiss-days']);

  const blocked: EventsStorage = {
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
  assert.deepEqual(loadEventBookmarks(blocked, 'river').eventIds, []);
  assert.doesNotThrow(() => saveEventBookmarks(blocked, twice));
  assert.deepEqual(resetEventBookmarks(blocked, 'river').eventIds, []);
  assert.deepEqual(loadEventBookmarks(null, 'river'), emptyEventBookmarks('river'));
  const mismatched: EventsBookmarkLog = { v: 1, house: 'ranch', eventIds: ['sundance-ski'] };
  saveEventBookmarks(null, mismatched);
});

test('group shortlist names saved events, keeps the honesty line, and survives a winter filter', () => {
  const note = formatGroupShortlist({
    house: 'together',
    season: 'winter',
    interest: 'all',
    savedIds: ['brown-trout', 'sundance-ski'],
  });
  assert.equal(note.title, SHORTLIST_TITLE);
  assert.equal(note.house, 'together');
  assert.equal(note.text.startsWith('Group Events Shortlist'), true);
  assert.equal(note.text.includes(EVENTS_HONESTY), true);
  assert.deepEqual(
    note.saved.map((event) => event.id),
    ['sundance-ski', 'brown-trout'],
  );
  assert.match(note.text, /Sundance winter ski and night ski/);
  assert.match(note.text, /Fall Provo River brown-trout season/);
  assert.match(note.text, /Season: Winter/);
  assert.doesNotMatch(note.text, /Lindon House/);
  assert.equal(note.text.includes('$'), false);
  const empty = formatGroupShortlist({ house: 'lindon', savedIds: [] });
  assert.match(empty.text, /None yet/);
  assert.match(empty.text, /The Lindon House/);
  assert.doesNotMatch(empty.text, /Vivian Park/);
  assert.equal(COPY_BUTTON_LABEL, 'Copy Group Events Shortlist');
});

test('guide renders the honesty notice, house scope, and copy control', () => {
  const together = renderToStaticMarkup(
    createElement(UtahEventsGuide, { house: 'together', initialSeason: 'winter' }),
  );
  assert.match(together, /data-bot="utah-events-guide"/);
  assert.match(together, /data-house="together"/);
  assert.match(together, /data-season="winter"/);
  assert.match(together, /data-themes="alpine-pine fresh-snow"/);
  assert.equal(together.includes(EVENTS_HONESTY), true);
  assert.match(together, /Utah Mountain, Sundance, Heber/);
  assert.match(together, /Copy Group Events Shortlist/);
  assert.match(together, /Reset bookmarks/);
  assert.match(together, /data-bot="utah-events-shortlist"/);
  assert.equal(tagged(together, 'utah-events-cue').length, 4);
  for (const cue of tagged(together, 'utah-events-cue')) {
    assert.doesNotMatch(cue, /Lindon House|Harcliff|Aquatics/);
    assert.match(cue, /River House/);
  }
  assert.equal(together.includes('$'), false);
  assert.equal(together.includes('801-'), false);
  assert.doesNotMatch(together, /Book now|Instantly book|pay now/i);

  const lindon = renderToStaticMarkup(createElement(UtahEventsGuide, { house: 'lindon', initialSeason: 'autumn' }));
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-season="autumn"/);
  const lindonCues = tagged(lindon, 'utah-events-cue');
  assert.equal(lindonCues.length, 4);
  for (const cue of lindonCues) {
    assert.match(cue, /Lindon House/);
    assert.doesNotMatch(cue, /Vivian Park|river frontage|hot tub/);
  }
  assert.match(lindon, /data-saved="no"/);
  assert.match(lindon, /None yet/);
});
