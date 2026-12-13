import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndoorOutingsGuide } from '../components/IndoorOutingsGuide.tsx';
import {
  INDOOR_HOUSES,
  INDOOR_SHEET_HEADING,
  INDOOR_STORAGE_PREFIX,
  MONTH_TRIGGER,
  OUTING_MOODS,
  SUNDAY_HOURS_REMINDER,
  WEATHER_TRIGGERS,
  buildIndoorGuide,
  defaultTriggerForMonth,
  emptyIndoorPlan,
  indoorDrivingAdvisory,
  indoorGeography,
  indoorHomeBase,
  indoorMapsSearchUrl,
  indoorPublicViolations,
  indoorScopeHouses,
  indoorStorageKey,
  loadIndoorPlan,
  normalizeIndoorHouse,
  resetIndoorPlan,
  saveIndoorPlan,
  scrubIndoorNote,
  toggleIndoorStar,
  type IndoorHouse,
  type IndoorPlan,
  type IndoorStore,
  type OutingMood,
  type WeatherTrigger,
} from './indoor-outings.ts';

const HOUSES = INDOOR_HOUSES;
const LIB = readFileSync(new URL('./indoor-outings.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/IndoorOutingsGuide.tsx', import.meta.url), 'utf8');

const SECRET =
  /\$|\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.]|\bdoor\s*codes?\b|\bwi-?fi\b|\bwifi\b|\bpasswords?\b|\bbook\s+now\b|\binstantly\s+book\b|\binstant\s+book\b|\bpay\s+now\b|\bwe\s+will\s+charge\b|\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d(?:\.\d)?\s*stars?\b|\brated\s+\d|\b(?:open|closes?)\s+(?:at|from|until)\b/i;

const STREET = /\b\d{2,5}\s+\w+\s+(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Boulevard|Blvd|Lane|Way)\b/i;

const DIRTY_NOTE =
  'Call (801) 555-0199 or 435-555-0100, book now for $25, wifi password Secret1, door code 4412. We will charge. Instantly book at 9:00 am. Rated 4.8 stars. Pay now.';

function memory(seed?: Record<string, string>): IndoorStore & { snapshot(): Record<string, string> } {
  const box = new Map(Object.entries(seed ?? {}));
  return {
    snapshot() {
      return Object.fromEntries(box);
    },
    getItem(key) {
      return box.has(key) ? (box.get(key) ?? null) : null;
    },
    setItem(key, value) {
      box.set(key, value);
    },
    removeItem(key) {
      box.delete(key);
    },
  };
}

function guide(input: {
  house?: IndoorHouse;
  month?: number;
  trigger?: WeatherTrigger;
  mood?: OutingMood;
  isSunday?: boolean;
  starred?: readonly string[];
  note?: string;
}) {
  return buildIndoorGuide(input);
}

function blob(house: IndoorHouse, trigger: WeatherTrigger, mood: OutingMood, isSunday: boolean, note = ''): string {
  const view = guide({ house, trigger, mood, isSunday, note, starred: [] });
  return [
    view.houseLabel,
    view.advisory,
    view.geography,
    view.homeBase,
    view.sundayCaution,
    view.bands.caption,
    view.sheet,
    ...view.outings.flatMap((outing) => [
      outing.name,
      outing.area,
      outing.driveLabel,
      outing.familyAccess,
      outing.sundayNote,
      outing.mapsUrl,
      outing.corridorLabel,
    ]),
  ].join('\n');
}

function render(props: { house?: IndoorHouse; month?: number } = {}): string {
  return renderToStaticMarkup(createElement(IndoorOutingsGuide, props));
}

test('month maps to the default weather trigger', () => {
  for (const [month, trigger] of Object.entries(MONTH_TRIGGER)) {
    assert.equal(defaultTriggerForMonth(Number(month)), trigger);
    assert.equal(guide({ month: Number(month) }).trigger, trigger);
  }
  for (const month of [undefined, 0, 13, 1.5, Number.NaN]) {
    assert.equal(defaultTriggerForMonth(month), 'rainstorm');
  }
  assert.equal(guide({ month: 8, trigger: 'rainstorm' }).trigger, 'rainstorm');
  assert.equal(guide({ month: 1 }).triggerLabel, 'Canyon Snow Hold');
  assert.equal(guide({ month: 4 }).triggerLabel, 'April / Nov Shoulder');
  assert.equal(guide({ month: 11 }).triggerLabel, 'April / Nov Shoulder');
  assert.equal(guide({ month: 7 }).triggerLabel, 'Heat / Smoke Break');
  assert.equal(normalizeIndoorHouse('nope'), 'river');
});

test('drive bands and stay-in fallbacks stay house-true', () => {
  const river = guide({ house: 'river' });
  const ranch = guide({ house: 'ranch' });
  const lindon = guide({ house: 'lindon' });
  const together = guide({ house: 'together' });
  const riverStudio = river.outings.find((item) => item.id === 'sundance-art-studio');
  const ranchStudio = ranch.outings.find((item) => item.id === 'sundance-art-studio');
  const lindonArt = lindon.outings.find((item) => item.id === 'byu-museum-of-art');
  const ranchArt = ranch.outings.find((item) => item.id === 'byu-museum-of-art');
  const riverLife = river.outings.find((item) => item.id === 'thanksgiving-ancient-life');
  const lindonLife = lindon.outings.find((item) => item.id === 'thanksgiving-ancient-life');
  const togetherStudio = together.outings.find((item) => item.id === 'sundance-art-studio');

  assert.ok(riverStudio && ranchStudio && lindonArt && ranchArt && riverLife && lindonLife && togetherStudio);
  assert.deepEqual(
    riverStudio.legs.map((leg) => [leg.house, leg.min, leg.max, leg.route]),
    [['river', 10, 15, 'up US-189']],
  );
  assert.deepEqual(
    ranchStudio.legs.map((leg) => [leg.house, leg.min, leg.max, leg.route]),
    [['ranch', 25, 35, 'up Provo Canyon']],
  );
  assert.equal(lindonArt.driveMin, 10);
  assert.equal(lindonArt.driveMax, 15);
  assert.equal(ranchArt.driveMin, 15);
  assert.equal(ranchArt.driveMax, 20);
  assert.equal(riverLife.driveMin, 35);
  assert.equal(riverLife.driveMax, 45);
  assert.equal(lindonLife.driveMin, 10);
  assert.equal(lindonLife.driveMax, 20);
  assert.ok(riverStudio.driveMax < ranchStudio.driveMin);
  assert.deepEqual(
    togetherStudio.legs.map((leg) => leg.house),
    ['river', 'ranch'],
  );
  assert.match(togetherStudio.driveLabel, /River House about 10\u201315 min up US-189/);
  assert.match(togetherStudio.driveLabel, /Ranch House about 25\u201335 min up Provo Canyon/);
  assert.doesNotMatch(togetherStudio.driveLabel, /lindon/i);

  assert.deepEqual([river.bands.valleyMin, river.bands.valleyMax, river.bands.canyonMin, river.bands.canyonMax], [20, 45, 10, 35]);
  assert.deepEqual([ranch.bands.valleyMin, ranch.bands.valleyMax, ranch.bands.canyonMin, ranch.bands.canyonMax], [10, 25, 25, 50]);
  assert.deepEqual(
    [lindon.bands.valleyMin, lindon.bands.valleyMax, lindon.bands.canyonMin, lindon.bands.canyonMax],
    [10, 20, 25, 45],
  );
  assert.equal(river.bands.valleyCount, 8);
  assert.equal(river.bands.canyonCount, 3);
  assert.equal(together.bands.rows.length, 4);
  assert.match(together.bands.caption, /River House/);
  assert.match(together.bands.caption, /Utah Mountain Ranch/);
  assert.match(river.bands.caption, /Vivian Park/);
  assert.match(river.bands.caption, /Canyon and Midway/);

  assert.match(indoorHomeBase('river'), /heated game garage/);
  assert.match(indoorHomeBase('river'), /barrel sauna/);
  assert.match(indoorHomeBase('river'), /hot tub/);
  assert.match(indoorHomeBase('ranch'), /game room/);
  assert.match(indoorHomeBase('ranch'), /pool table/);
  assert.match(indoorHomeBase('ranch'), /arcade/);
  assert.match(indoorHomeBase('ranch'), /pergola/);
  assert.match(indoorHomeBase('ranch'), /hot tub/);
  assert.match(indoorHomeBase('lindon'), /stone fireplace/);
  assert.match(indoorHomeBase('lindon'), /coffee station/);
  assert.match(indoorHomeBase('together'), /heated game garage/);
  assert.match(indoorHomeBase('together'), /barrel sauna/);
  assert.match(indoorHomeBase('together'), /pool table/);
  assert.match(indoorHomeBase('together'), /arcade/);
  assert.match(indoorGeography('river'), /Vivian Park/);
  assert.match(indoorGeography('river'), /US-189/);
  assert.match(indoorGeography('ranch'), /Lindon foothills/);
  assert.match(indoorGeography('lindon'), /Orem, Provo, Pleasant Grove, and Lehi/);
  assert.deepEqual(indoorScopeHouses('together'), ['river', 'ranch']);
  assert.deepEqual(indoorScopeHouses('lindon'), ['lindon']);

  const snow = indoorDrivingAdvisory('river', 'canyon_snow_hold');
  assert.match(snow, /AWD/);
  assert.match(snow, /US-189/);
  assert.match(snow, /snowy or muddy/);
  assert.match(indoorDrivingAdvisory('ranch', 'shoulder_mud_season'), /April and November/);
});

test('amenity words do not leak across houses', () => {
  for (const trigger of WEATHER_TRIGGERS) {
    for (const mood of OUTING_MOODS) {
      for (const isSunday of [false, true]) {
        const river = blob('river', trigger, mood, isSunday);
        const ranch = blob('ranch', trigger, mood, isSunday);
        const lindon = blob('lindon', trigger, mood, isSunday);
        const together = blob('together', trigger, mood, isSunday);
        assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);
        assert.doesNotMatch(ranch, /sauna|riverfront/i);
        assert.doesNotMatch(lindon, /hot tub|sauna|pool table|arcade/i);
        assert.doesNotMatch(together, /lindon/i);
        assert.equal(indoorPublicViolations(river).join(','), '');
        assert.equal(indoorPublicViolations(ranch).join(','), '');
        assert.equal(indoorPublicViolations(lindon).join(','), '');
        assert.equal(indoorPublicViolations(together).join(','), '');
        assert.doesNotMatch(river, SECRET);
        assert.doesNotMatch(ranch, SECRET);
        assert.doesNotMatch(lindon, SECRET);
        assert.doesNotMatch(together, SECRET);
        assert.doesNotMatch(together, STREET);
      }
    }
  }
});

test('rain, snow, mud, and heat change the order without inventing a canyon promise', () => {
  const riverRain = guide({ house: 'river', trigger: 'rainstorm', mood: 'all', isSunday: false });
  const ranchRain = guide({ house: 'ranch', trigger: 'rainstorm', mood: 'all', isSunday: false });
  const lindonRain = guide({ house: 'lindon', trigger: 'rainstorm', mood: 'all', isSunday: false });
  assert.equal(riverRain.outings[0]?.id, 'sundance-art-studio');
  assert.equal(ranchRain.outings[0]?.id, 'provo-orem-climbing');
  assert.equal(lindonRain.outings[0]?.id, 'byu-museum-of-art');

  for (const house of HOUSES) {
    for (const trigger of ['canyon_snow_hold', 'shoulder_mud_season', 'summer_heat_or_smoke'] as const) {
      const view = guide({ house, trigger, mood: 'all', isSunday: false });
      const firstCanyon = view.outings.findIndex((item) => item.corridor === 'canyon_midway');
      const lastValley = view.outings.findLastIndex((item) => item.corridor === 'valley');
      assert.ok(firstCanyon > lastValley, `${house} ${trigger}`);
    }
  }

  const heat = guide({ house: 'lindon', trigger: 'summer_heat_or_smoke', mood: 'all', isSunday: false });
  const crater = heat.outings.findIndex((item) => item.id === 'homestead-crater');
  const museum = heat.outings.findIndex((item) => item.id === 'byu-museum-of-art');
  assert.ok(museum >= 0 && crater > museum);
  assert.match(heat.advisory, /does not publish an index/);
  assert.match(riverRain.advisory, /does not report live road conditions/);
});

test('Sunday caution sorts friendlier picks first and does not promise hours', () => {
  for (const house of HOUSES) {
    for (const trigger of WEATHER_TRIGGERS) {
      const sunday = guide({ house, trigger, mood: 'all', isSunday: true });
      const leans = sunday.outings.map((item) => item.sundayLean);
      const firstLimited = leans.indexOf('often_limited');
      const lastFriendly = leans.lastIndexOf('friendlier');
      assert.equal(sunday.showSundayBadge, true);
      assert.equal(sunday.sundayCaution, SUNDAY_HOURS_REMINDER);
      assert.match(sunday.sheet, /Sunday check: on/);
      assert.match(sunday.sheet, /Many Utah Valley museums, studios, and local shops/);
      assert.ok(lastFriendly >= 0 && firstLimited > lastFriendly, `${house} ${trigger}`);
      assert.match(sunday.outings[0]?.sundayNote ?? '', /Sunday-friendlier/);
      assert.match(sunday.outings.at(-1)?.sundayNote ?? '', /Sunday caution/);
      assert.doesNotMatch(sunday.sheet, /open Sunday|guaranteed/i);
    }
  }

  const weekday = guide({ house: 'river', trigger: 'rainstorm', mood: 'all', isSunday: false });
  assert.equal(weekday.showSundayBadge, false);
  assert.match(weekday.sheet, /Sunday check: off/);
  assert.match(weekday.sundayCaution, /Sunday/);
  const leans = weekday.outings.map((item) => item.sundayLean);
  assert.ok(leans.indexOf('often_limited') < leans.lastIndexOf('friendlier'));
});

test('mood filters and the shortlist own the Plan B sheet', () => {
  const active = guide({ house: 'ranch', trigger: 'rainstorm', mood: 'active_indoor' });
  assert.deepEqual(
    active.outings.map((item) => item.id),
    ['provo-orem-climbing', 'provo-orem-bowling'],
  );
  assert.match(active.sheet, /indoor climbing gym/);
  assert.match(active.sheet, /bowling center/);
  assert.doesNotMatch(active.sheet, /BYU Museum of Art/);

  const arts = guide({ house: 'lindon', mood: 'arts_and_culture', trigger: 'canyon_snow_hold' });
  assert.ok(arts.outings.every((item) => item.moods.includes('arts_and_culture')));
  assert.ok(arts.outings.every((item) => /step-free/.test(item.familyAccess)));

  const shortlist = guide({
    house: 'river',
    trigger: 'canyon_snow_hold',
    mood: 'active_indoor',
    starred: ['heber-artisan-cheese', 'not-a-place'],
  });
  assert.deepEqual(shortlist.starred, ['heber-artisan-cheese']);
  assert.match(shortlist.sheet, /Heber Valley Artisan Cheese/);
  assert.match(shortlist.sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(shortlist.sheet, /Stay-in fallback/);
  assert.match(shortlist.sheet, /heated game garage/);
  assert.doesNotMatch(shortlist.sheet, /climbing gym/);
  assert.equal(shortlist.sheet.startsWith(INDOOR_SHEET_HEADING), true);

  const maps = indoorMapsSearchUrl('BYU Museum of Art Provo Utah');
  assert.equal(maps, 'https://www.google.com/maps/search/?api=1&query=BYU+Museum+of+Art+Provo+Utah');
  for (const outing of guide({ house: 'together' }).outings) {
    assert.match(outing.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  }
});

test('group notes lose phones, prices, codes, and booking pushes', () => {
  const clean = scrubIndoorNote(DIRTY_NOTE);
  assert.equal(clean.includes('801'), false);
  assert.equal(clean.includes('435'), false);
  assert.equal(clean.includes('$'), false);
  assert.doesNotMatch(clean, SECRET);
  assert.deepEqual(indoorPublicViolations(clean), []);
  assert.equal(scrubIndoorNote('book now'), '');
  assert.equal(scrubIndoorNote('Pack layers '), 'Pack layers ');
  assert.equal(scrubIndoorNote(42), '');

  for (const house of HOUSES) {
    const view = guide({ house, note: DIRTY_NOTE, starred: ['provo-city-library'] });
    assert.equal(indoorPublicViolations(view.sheet).join(','), '');
    assert.doesNotMatch(view.sheet, SECRET);
    assert.match(view.sheet, /Provo City Library/);
    assert.match(view.sheet, /No group note yet\.|Call/);
    assert.doesNotMatch(view.note, SECRET);
  }
});

test('shortlist storage is per house and survives corrupt JSON', () => {
  const store = memory();
  const riverPlan: IndoorPlan = {
    version: 1,
    house: 'river',
    starred: ['byu-museum-of-art', 'byu-museum-of-art', 'missing'],
    note: DIRTY_NOTE,
  };
  assert.equal(saveIndoorPlan(store, riverPlan), true);
  assert.equal(indoorStorageKey('river'), `${INDOOR_STORAGE_PREFIX}:river`);
  assert.equal(indoorStorageKey('together'), `${INDOOR_STORAGE_PREFIX}:together`);
  const saved = store.snapshot()[indoorStorageKey('river')] ?? '';
  assert.equal(saved.includes('801'), false);
  assert.equal(saved.includes('$'), false);
  const loaded = loadIndoorPlan(store, 'river');
  assert.deepEqual(loaded.starred, ['byu-museum-of-art']);
  assert.doesNotMatch(loaded.note, SECRET);
  assert.deepEqual(loadIndoorPlan(store, 'ranch'), emptyIndoorPlan('ranch'));

  assert.deepEqual(toggleIndoorStar(loaded.starred, 'provo-orem-climbing'), ['byu-museum-of-art', 'provo-orem-climbing']);
  assert.deepEqual(toggleIndoorStar(['provo-orem-climbing'], 'provo-orem-climbing'), []);
  assert.deepEqual(toggleIndoorStar(['byu-bean-museum'], 'nope'), ['byu-bean-museum']);

  saveIndoorPlan(store, { version: 1, house: 'ranch', starred: ['homestead-crater'], note: 'Ranch note' });
  assert.deepEqual(resetIndoorPlan(store, 'ranch').starred, []);
  assert.deepEqual(loadIndoorPlan(store, 'river').starred, ['byu-museum-of-art']);
  assert.equal(loadIndoorPlan(store, 'ranch').note, '');

  const corrupt = memory({
    [indoorStorageKey('river')]: '{',
    [indoorStorageKey('ranch')]: 'not-json',
    [indoorStorageKey('lindon')]: 'null',
    [indoorStorageKey('together')]: '[]',
  });
  for (const house of HOUSES) {
    assert.deepEqual(loadIndoorPlan(corrupt, house), emptyIndoorPlan(house));
  }

  const messy = memory({
    [indoorStorageKey('lindon')]: JSON.stringify({
      house: 'lindon',
      starred: [1, null, 'byu-bean-museum', 'byu-bean-museum', 'missing'],
      note: 'book now $9',
    }),
    [indoorStorageKey('river')]: JSON.stringify({ house: 'ranch', starred: ['byu-museum-of-art'] }),
  });
  assert.deepEqual(loadIndoorPlan(messy, 'lindon').starred, ['byu-bean-museum']);
  assert.equal(loadIndoorPlan(messy, 'lindon').note, '');
  assert.deepEqual(loadIndoorPlan(messy, 'river'), emptyIndoorPlan('river'));

  const throwing: IndoorStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('quota');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadIndoorPlan(throwing, 'river'), emptyIndoorPlan('river'));
  assert.equal(saveIndoorPlan(throwing, emptyIndoorPlan('river')), false);
  assert.deepEqual(resetIndoorPlan(throwing, 'together'), emptyIndoorPlan('together'));
  assert.equal(saveIndoorPlan(null, emptyIndoorPlan('river')), false);
  assert.deepEqual(loadIndoorPlan(undefined, 'ranch'), emptyIndoorPlan('ranch'));
});

test('the guest guide renders for every house without a browser', () => {
  const pages = [
    render(),
    render({ house: 'river', month: 1 }),
    render({ house: 'ranch', month: 8 }),
    render({ house: 'lindon', month: 4 }),
    render({ house: 'together', month: 11 }),
    render({ month: 6 }),
  ];
  for (const html of pages) {
    assert.match(html, /data-bot="indoor-outings-guide"/);
    assert.match(html, /role="img"/);
    assert.match(html, /<title[^>]*>[\s\S]*Canyon and Midway/);
    assert.match(html, /var\(--uml-gold\)/);
    assert.match(html, /var\(--uml-glacier\)/);
    assert.match(html, /:focus-visible/);
    assert.match(html, /prefers-reduced-motion:\s*reduce/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
    assert.match(html, /Many Utah Valley museums, studios, and local shops/);
    assert.match(html, /data-bot="indoor-copy"/);
    assert.match(html, /data-bot="indoor-reset"/);
    assert.match(html, /data-bot="indoor-note"/);
    assert.match(html, /Save to Plan B/);
    assert.doesNotMatch(html, SECRET);
    assert.doesNotMatch(html, /Book now|Instantly book|pay now|we will charge/i);
  }

  const river = render({ house: 'river', month: 12 });
  const ranch = render({ house: 'ranch', month: 8 });
  const lindon = render({ house: 'lindon', month: 5 });
  const together = render({ house: 'together', month: 3 });
  const plain = render();

  assert.match(river, /data-house="river"/);
  assert.match(river, /data-trigger="canyon_snow_hold"/);
  assert.match(river, /data-bot="indoor-trigger-canyon_snow_hold"[^>]*aria-pressed="true"/);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);

  assert.match(ranch, /data-trigger="summer_heat_or_smoke"/);
  assert.match(ranch, /data-bot="indoor-trigger-summer_heat_or_smoke"[^>]*aria-pressed="true"/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /arcade/);
  assert.match(ranch, /Lindon foothills/);
  assert.doesNotMatch(ranch, /sauna|riverfront/i);

  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-trigger="rainstorm"/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /coffee station/);
  assert.doesNotMatch(lindon, /hot tub|sauna|pool table|arcade/i);

  assert.match(together, /data-house="together"/);
  assert.match(together, /data-trigger="canyon_snow_hold"/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /heated game garage/);
  assert.doesNotMatch(together, /lindon/i);

  assert.match(plain, /data-house="river"/);
  assert.match(plain, /data-trigger="rainstorm"/);
  assert.match(plain, /data-sunday="no"/);
  assert.match(render({ month: 4 }), /data-trigger="shoulder_mud_season"/);
  assert.match(render({ month: 6 }), /data-bot="indoor-trigger-rainstorm"[^>]*aria-pressed="true"/);
});

test('the engine stays DOM-free and the guide wires storage and copy', () => {
  assert.doesNotMatch(LIB, /\b(?:document|window|navigator|localStorage|sessionStorage)\b/);
  assert.match(UI, /window\.localStorage/);
  assert.match(UI, /loadIndoorPlan\(window\.localStorage/);
  assert.match(UI, /saveIndoorPlan\(window\.localStorage/);
  assert.match(UI, /resetIndoorPlan\(window\.localStorage/);
  assert.match(UI, /data-bot="indoor-outings-guide"/);
  assert.match(UI, /indoor-sunday-caution/);
  assert.match(UI, /\.select\(\)/);
  assert.match(UI, /navigator\.clipboard/);
  assert.match(UI, /role="img"/);
  assert.match(UI, /--uml-gold/);
  assert.match(UI, /--uml-glacier/);
  assert.match(UI, /:focus-visible/);
  assert.match(UI, /prefers-reduced-motion/);
});
