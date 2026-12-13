import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CanyonNatureGuide } from '../components/CanyonNatureGuide.tsx';
import { CANYON_LIVE_PORTALS, CANYON_PINS } from './canyon-map.ts';
import {
  ALPINE_LOOP_SEASONAL_URL,
  CATEGORY_LABEL,
  DEFAULT_NATURE_SEASON,
  FIELD_NOTES_AUDIENCE,
  FIELD_NOTES_TITLE,
  MAX_NATURE_LOG_CHARS,
  NATURE_HOUSES,
  NATURE_HOUSE_LABEL,
  NATURE_SEASONS,
  NATURE_SIGHTINGS,
  NATURE_STORAGE_PREFIX,
  NATURE_STORAGE_VERSION,
  PLANNING_MINUTE_NOTE,
  ROAD_STATUS_LINE,
  SEASON_LABEL,
  STEWARDSHIP_LINES,
  UDOT_CANYON_URL,
  buildFieldNotes,
  emptyNatureLog,
  filterSightings,
  isNatureCategory,
  isNatureHouse,
  isNatureSeason,
  loadNatureLog,
  natureChapter,
  natureCopyViolations,
  natureSeasonForMonth,
  natureStorageKey,
  normalizeCheckedIds,
  resetNatureLog,
  saveNatureLog,
  sightingById,
  toggleNatureSighting,
  type NatureCategory,
  type NatureHouse,
  type NatureSeason,
  type NatureStorage,
} from './canyon-nature.ts';
import { houseProfile } from './house-catalog.ts';
import {
  SUNDANCE_PEAK_ELEVATION_FT,
  TIMPANOGOS_ELEVATION_FT,
  UTAH_LAKE_ELEVATION_FT,
  formatFeet,
} from './mountain-terrain.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'canyon-nature.ts');
const ui = read('src', 'components', 'CanyonNatureGuide.tsx');

const pin = (id: string) => {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
};

const portal = (id: string) => {
  const row = CANYON_LIVE_PORTALS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
};

function markup(props: { house?: NatureHouse; month?: number } = {}) {
  return renderToStaticMarkup(createElement(CanyonNatureGuide, props));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: NatureStorage & { data: Record<string, string> } = {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
    removeItem(key) {
      delete data[key];
    },
  };
  return store;
}

function notesCopy(html: string): string {
  const marker = 'data-bot="canyon-nature-notes"';
  const start = html.indexOf(marker);
  const end = html.indexOf('</textarea>', start);
  assert.ok(start >= 0 && end > start);
  return html.slice(start, end);
}

function sheet(house: NatureHouse, season: NatureSeason, category?: NatureCategory | 'all') {
  return buildFieldNotes({ house, season, category });
}

function banned(text: string): void {
  assert.deepEqual(natureCopyViolations(text), []);
  assert.equal(text.includes('$'), false);
  assert.equal(text.includes('801-'), false);
  assert.equal(text.includes('435-'), false);
  assert.doesNotMatch(text, /book now|instantly book|pay now|guaranteed|guarantee|\brating\b|door\s*code|wi-?fi|password/i);
  assert.doesNotMatch(text, /\byou will see\b|\balways see\b|\b\d(?:\.\d)?\s*stars?\b/i);
}

test('month 1–12 maps to a season, and a missing month stays deterministic', () => {
  assert.deepEqual(NATURE_SEASONS, ['spring', 'summer', 'autumn', 'winter']);
  assert.equal(SEASON_LABEL.autumn, 'Autumn');
  assert.equal(DEFAULT_NATURE_SEASON, 'autumn');
  assert.equal(natureSeasonForMonth(12), 'winter');
  assert.equal(natureSeasonForMonth(1), 'winter');
  assert.equal(natureSeasonForMonth(2), 'winter');
  assert.equal(natureSeasonForMonth(3), 'spring');
  assert.equal(natureSeasonForMonth(4), 'spring');
  assert.equal(natureSeasonForMonth(5), 'spring');
  assert.equal(natureSeasonForMonth(6), 'summer');
  assert.equal(natureSeasonForMonth(7), 'summer');
  assert.equal(natureSeasonForMonth(8), 'summer');
  assert.equal(natureSeasonForMonth(9), 'autumn');
  assert.equal(natureSeasonForMonth(10), 'autumn');
  assert.equal(natureSeasonForMonth(11), 'autumn');
  assert.equal(natureSeasonForMonth(undefined), 'autumn');
  assert.equal(natureSeasonForMonth(null), 'autumn');
  assert.equal(natureSeasonForMonth(0), 'autumn');
  assert.equal(natureSeasonForMonth(13), 'autumn');
  assert.equal(natureSeasonForMonth(1.5), 'autumn');
  assert.equal(natureSeasonForMonth(Number.NaN), 'autumn');
  assert.equal(natureSeasonForMonth(undefined, new Date(Number.NaN)), 'autumn');
  assert.equal(natureSeasonForMonth(undefined, new Date(2026, 11, 12)), 'winter');
  assert.equal(natureSeasonForMonth(6, new Date(2026, 11, 12)), 'summer');
  assert.equal(buildFieldNotes({ month: 1 }).season, 'winter');
  assert.equal(buildFieldNotes({ month: 7 }).season, 'summer');
  assert.equal(buildFieldNotes({}).house, 'together');
  assert.equal(buildFieldNotes({}).season, 'autumn');
  assert.equal(buildFieldNotes({ season: 'winter', month: 7 }).season, 'winter');
  assert.equal(buildFieldNotes({ clock: new Date(2026, 3, 4) }).season, 'spring');
  assert.equal(isNatureHouse('together'), true);
  assert.equal(isNatureHouse('park'), false);
  assert.equal(isNatureSeason('autumn'), true);
  assert.equal(isNatureSeason('fall'), false);
  assert.equal(isNatureCategory('foliage'), true);
  assert.equal(isNatureCategory('trees'), false);
});

test('each house stays on its published ground, and together leaves the Lindon House out', () => {
  const vivian = pin('vivian');
  const ranch = pin('ranch');
  const lindon = pin('lindon');
  const riverProfile = houseProfile('river');
  const ranchProfile = houseProfile('ranch');
  const lindonProfile = houseProfile('lindon');

  const river = sheet('river', 'autumn').text;
  assert.match(river, /River House/);
  assert.match(river, /riverside lodge on the Provo River at Vivian Park/i);
  assert.match(river, /River frontage at Vivian Park/);
  assert.match(river, /Vivian Park/);
  assert.match(river, new RegExp(formatFeet(vivian.elevationFt).replace(/[.]/g, '\\.')));
  assert.match(river, /American dipper/i);
  assert.match(riverProfile.tagline, /riverside lodge/i);
  banned(river);

  const ranchNotes = sheet('ranch', 'autumn').text;
  assert.match(ranchNotes, /Ranch House/);
  assert.match(ranchNotes, /half-acre lot/);
  assert.match(ranchNotes, /fenced yard and lawn/i);
  assert.match(ranchNotes, /oak-maple/i);
  assert.match(ranchNotes, /Provo Canyon mouth/);
  assert.match(ranchNotes, /nearby Provo River/);
  assert.match(ranchNotes, /mule deer/i);
  assert.match(ranchNotes, /wild turkey/i);
  assert.match(ranchNotes, /red-tailed hawk/i);
  assert.match(ranchNotes, new RegExp(formatFeet(ranch.elevationFt)));
  assert.doesNotMatch(ranchNotes, /river frontage|hot tub|sauna/i);
  assert.match(ranchProfile.scale, /half-acre lot/);
  banned(ranchNotes);

  const lindonNotes = sheet('lindon', 'summer').text;
  assert.match(lindonNotes, /Lindon House/);
  assert.match(lindonNotes, /Mount Timpanogos fills the kitchen window/);
  assert.match(lindonNotes, /Lindon Aquatics Center/);
  assert.match(lindonNotes, /Utah Lake/);
  assert.match(lindonNotes, /Bonneville Shoreline/);
  assert.match(lindonNotes, new RegExp(formatFeet(TIMPANOGOS_ELEVATION_FT)));
  assert.match(lindonNotes, new RegExp(formatFeet(UTAH_LAKE_ELEVATION_FT)));
  assert.match(lindonNotes, new RegExp(formatFeet(lindon.elevationFt)));
  assert.doesNotMatch(lindonNotes, /river frontage|hot tub|sauna|vivian park/i);
  assert.match(lindonProfile.highlights.map((item) => item.detail).join('\n'), /Mount Timpanogos fills the kitchen window/);
  banned(lindonNotes);

  const together = sheet('together', 'summer').text;
  assert.match(together, /two-house Provo Canyon compound/);
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /River frontage at Vivian Park/);
  assert.match(together, /half-acre lot/);
  assert.doesNotMatch(together, /Lindon House|Harcliff|Aquatics|Utah Lake|Bonneville/);
  banned(together);

  for (const house of NATURE_HOUSES) {
    for (const season of NATURE_SEASONS) {
      const notes = sheet(house, season);
      banned(notes.text);
      assert.equal(notes.title, FIELD_NOTES_TITLE);
      assert.match(notes.text, /Family Nature Field Walk Notes/);
      assert.match(notes.text, new RegExp(FIELD_NOTES_AUDIENCE.replace(/[.]/g, '\\.')));
      for (const line of STEWARDSHIP_LINES) assert.ok(notes.text.includes(line), `${house} ${season} stewardship`);
      assert.ok(notes.text.includes(ROAD_STATUS_LINE));
      assert.match(notes.text, /does not report live road status/);
      if (house === 'ranch') assert.doesNotMatch(notes.text, /river frontage|hot tub|sauna/i);
      if (house === 'lindon') assert.doesNotMatch(notes.text, /river frontage|hot tub|sauna|vivian park/i);
      if (house === 'together') assert.doesNotMatch(notes.text, /Lindon House|Harcliff|Aquatics|Utah Lake|Bonneville/);
    }
  }
});

test('the four seasons say what the Wasatch actually does, without a promised day', () => {
  const alpine = portal('alpine-loop');
  const udot = portal('udot-canyon');
  const sundance = pin('sundance');
  const bridal = pin('bridal');
  assert.equal(ALPINE_LOOP_SEASONAL_URL, alpine.href);
  assert.equal(UDOT_CANYON_URL, udot.href);

  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const autumn = natureChapter(house, 'autumn');
    assert.equal(autumn.title, 'Aspen and bigtooth maple');
    assert.match(autumn.window, /Mid-September to mid-October/);
    assert.match(autumn.window, /Alpine Loop \(SR-92\)/);
    assert.match(autumn.window, /Provo Canyon/);
    assert.match(autumn.window, /aspen/i);
    assert.match(autumn.window, /bigtooth maple/i);
    assert.match(autumn.window, /Elevation and frost shift the exact peak days/);
    assert.match(autumn.window, new RegExp(formatFeet(sundance.elevationFt)));
    assert.match(autumn.window, new RegExp(formatFeet(SUNDANCE_PEAK_ELEVATION_FT)));
    assert.match(autumn.paragraphs.join('\n'), /Cascade Springs/);
    assert.match(autumn.paragraphs.join('\n'), /does not publish a separate Cascade Springs drive time/);
    assert.match(autumn.paragraphs.join('\n'), new RegExp(alpine.detail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(autumn.paragraphs.some((line) => line.includes(ALPINE_LOOP_SEASONAL_URL)));

    const summer = natureChapter(house, 'summer');
    assert.match(summer.window, /Cascade Springs/);
    assert.match(summer.window, /Sundance/);
    assert.match(summer.window, /Timpanogos/);
    assert.match(summer.window, /Lupine/);
    assert.match(summer.window, /Indian paintbrush/);
    assert.match(summer.window, /Columbine/);
    assert.match(summer.window, /Fireweed/);
    assert.match(summer.window, /River birding/);
    assert.match(summer.honesty, /never promised/);

    const spring = natureChapter(house, 'spring');
    assert.match(spring.window, /peak snowmelt runoff at Bridal Veil Falls/i);
    assert.match(spring.window, /607-foot/);
    assert.match(spring.window, /migrating songbirds/i);
    assert.match(spring.window, /viewed from a distance/);
    assert.match(spring.window, /does not quote discharge/);
    assert.match(spring.window, /Never approach/);
    assert.match(spring.paragraphs.join('\n'), new RegExp(`${bridal.minutes[house === 'together' ? 'river' : house]} planning minutes`));

    const winter = natureChapter(house, 'winter');
    assert.match(winter.window, /Bald eagles/);
    assert.match(winter.window, /unfrozen/);
    assert.match(winter.window, /willow/);
    assert.match(winter.window, /Elk and moose/);
    assert.match(winter.window, /snowshoe/i);
    assert.match(winter.honesty, /never promised/);
    assert.match(winter.paragraphs.join('\n'), /upper Alpine Loop summit/);
  }

  const riverWinter = sheet('river', 'winter').text;
  assert.match(riverWinter, /unfrozen stretches of the Provo River/);
  assert.match(riverWinter, /Vivian Park/);
  const ranchWinter = sheet('ranch', 'winter').text;
  assert.match(ranchWinter, /nearby Provo River/);
  assert.match(ranchWinter, /not the Center Street meadow/);
  const lindonWinter = sheet('lindon', 'winter').text;
  assert.match(lindonWinter, /Utah Lake/);
  assert.match(lindonWinter, /bald eagles/i);
  assert.doesNotMatch(lindonWinter, /Vivian Park/);
});

test('the spotting list filters by house, season, and category, and together is river plus ranch', () => {
  assert.equal(new Set(NATURE_SIGHTINGS.map((row) => row.id)).size, NATURE_SIGHTINGS.length);
  assert.ok(NATURE_SIGHTINGS.length >= 16);

  const riverIds = new Set(filterSightings({ house: 'river' }).map((row) => row.id));
  const ranchIds = new Set(filterSightings({ house: 'ranch' }).map((row) => row.id));
  const lindonIds = new Set(filterSightings({ house: 'lindon' }).map((row) => row.id));
  const togetherIds = filterSightings({ house: 'together' }).map((row) => row.id);
  assert.deepEqual(new Set(togetherIds), new Set([...riverIds, ...ranchIds]));
  for (const id of lindonIds) {
    if (!riverIds.has(id) && !ranchIds.has(id)) assert.equal(togetherIds.includes(id), false, id);
  }

  assert.equal(riverIds.has('american-dipper'), true);
  assert.equal(riverIds.has('osprey'), true);
  assert.equal(riverIds.has('river-trout'), true);
  assert.equal(riverIds.has('bald-eagle-river'), true);
  assert.equal(ranchIds.has('wild-turkey'), true);
  assert.equal(ranchIds.has('red-tailed-hawk'), true);
  assert.equal(lindonIds.has('utah-lake-shorebirds'), true);
  assert.equal(lindonIds.has('bald-eagle-lake'), true);
  assert.equal(lindonIds.has('american-dipper'), false);
  assert.equal(lindonIds.has('river-trout'), false);
  assert.equal(togetherIds.includes('utah-lake-shorebirds'), false);
  assert.equal(togetherIds.includes('bald-eagle-lake'), false);
  assert.equal(togetherIds.includes('wild-turkey'), true);

  const nearby = ['american-dipper', 'osprey', 'river-trout', 'bald-eagle-river', 'canyon-moose', 'canyon-elk', 'snowshoe-tracks'];
  for (const id of nearby) {
    const row = sightingById(id);
    assert.ok(row);
    assert.match(row.where.ranch ?? '', /nearby/i);
    assert.equal(row.where.lindon, null);
  }

  const autumnBirds = filterSightings({ house: 'river', season: 'autumn', category: 'birds' });
  assert.ok(autumnBirds.every((row) => row.category === 'birds'));
  assert.equal(autumnBirds.some((row) => row.id === 'osprey'), false);
  assert.equal(autumnBirds.some((row) => row.id === 'american-dipper'), true);
  const summerFlora = filterSightings({ house: 'lindon', season: 'summer', category: 'flora' }).map((row) => row.id);
  assert.ok(summerFlora.includes('lupine'));
  assert.ok(summerFlora.includes('indian-paintbrush'));
  assert.ok(summerFlora.includes('columbine'));
  assert.ok(summerFlora.includes('fireweed'));
  assert.equal(summerFlora.includes('bigtooth-maple'), false);
  const fallColor = filterSightings({ house: 'ranch', season: 'autumn', category: 'foliage' }).map((row) => row.commonName);
  assert.deepEqual(fallColor, ['Bigtooth maple', 'Quaking aspen']);

  const winterRiver = sheet('river', 'winter', 'birds');
  assert.match(winterRiver.text, /\[ \] Bald eagle, Provo River — Birds/);
  assert.doesNotMatch(winterRiver.text, /Osprey/);
  assert.equal(winterRiver.category, 'birds');
  const marked = buildFieldNotes({
    house: 'river',
    season: 'winter',
    category: 'birds',
    checkedIds: ['bald-eagle-river', 'utah-lake-shorebirds', 'nope'],
  });
  assert.deepEqual(marked.checkedIds, ['bald-eagle-river']);
  assert.match(marked.text, /\[x\] Bald eagle, Provo River — Birds/);
  assert.match(marked.text, /Checked 1 of \d+ in this view/);
  assert.match(marked.text, /Nothing in this filter is on the spotting list|Spotting list/);
  const empty = buildFieldNotes({ house: 'lindon', season: 'winter', category: 'foliage' });
  assert.equal(empty.sightings.length, 0);
  assert.match(empty.text, /Nothing in this filter is on the spotting list/);
  assert.equal(CATEGORY_LABEL.flora, 'Flora');
});

test('the spotting log is per house, ignores bad payloads, and resets', () => {
  assert.equal(NATURE_STORAGE_PREFIX, 'uml-canyon-nature-v1');
  assert.equal(NATURE_STORAGE_VERSION, 1);
  for (const house of NATURE_HOUSES) {
    assert.equal(natureStorageKey(house), `uml-canyon-nature-v1:${house}`);
  }

  const store = memory();
  const river = toggleNatureSighting(toggleNatureSighting(emptyNatureLog('river'), 'american-dipper'), 'mule-deer');
  saveNatureLog(store, river);
  saveNatureLog(store, toggleNatureSighting(emptyNatureLog('ranch'), 'wild-turkey'));
  assert.deepEqual(loadNatureLog(store, 'river').checkedIds, ['american-dipper', 'mule-deer']);
  assert.deepEqual(loadNatureLog(store, 'ranch').checkedIds, ['wild-turkey']);
  assert.deepEqual(loadNatureLog(store, 'lindon').checkedIds, []);
  assert.equal(store.data['uml-canyon-nature-v1:river']?.includes('$'), false);
  assert.equal(store.data['uml-canyon-nature-v1:river']?.includes('Lindon House'), false);

  const off = toggleNatureSighting(loadNatureLog(store, 'river'), 'american-dipper');
  assert.deepEqual(off.checkedIds, ['mule-deer']);
  const ignored = toggleNatureSighting(off, 'utah-lake-shorebirds');
  assert.deepEqual(ignored.checkedIds, ['mule-deer']);
  const unknown = toggleNatureSighting(ignored, 'not-a-species');
  assert.deepEqual(unknown.checkedIds, ['mule-deer']);
  assert.deepEqual(normalizeCheckedIds('river', ['american-dipper', 'american-dipper', 'utah-lake-shorebirds', 4, ' mule-deer ']), [
    'american-dipper',
    'mule-deer',
  ]);

  store.data['uml-canyon-nature-v1:river'] = '{';
  assert.deepEqual(loadNatureLog(store, 'river').checkedIds, []);
  store.data['uml-canyon-nature-v1:river'] = JSON.stringify({ v: 1, house: 'ranch', checkedIds: ['wild-turkey'] });
  assert.equal(loadNatureLog(store, 'river').house, 'river');
  assert.deepEqual(loadNatureLog(store, 'river').checkedIds, []);
  store.data['uml-canyon-nature-v1:river'] = JSON.stringify({ v: 2, house: 'river', checkedIds: ['american-dipper'] });
  assert.deepEqual(loadNatureLog(store, 'river').checkedIds, []);
  store.data['uml-canyon-nature-v1:river'] = JSON.stringify({
    v: 1,
    house: 'river',
    checkedIds: ['bald-eagle-river', 'nope', 'bald-eagle-river'],
  });
  assert.deepEqual(loadNatureLog(store, 'river').checkedIds, ['bald-eagle-river']);
  store.data['uml-canyon-nature-v1:ranch'] = 'x'.repeat(MAX_NATURE_LOG_CHARS + 1);
  assert.deepEqual(loadNatureLog(store, 'ranch').checkedIds, []);

  const thrown: NatureStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadNatureLog(thrown, 'lindon').house, 'lindon');
  assert.doesNotThrow(() => saveNatureLog(thrown, emptyNatureLog('lindon')));
  assert.deepEqual(resetNatureLog(thrown, 'together').checkedIds, []);
  assert.equal(loadNatureLog(undefined, 'river').house, 'river');
  assert.doesNotThrow(() => saveNatureLog(undefined, emptyNatureLog('river')));

  saveNatureLog(store, toggleNatureSighting(emptyNatureLog('together'), 'wild-turkey'));
  const cleared = resetNatureLog(store, 'together');
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, natureStorageKey('together')), false);
  assert.deepEqual(cleared.checkedIds, []);
  assert.equal(cleared.v, 1);
});

test('the guide source stays free of secrets and the card renders both themes', () => {
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.match(ui, /data-bot="canyon-nature-guide"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /alpine-pine fresh-snow/);
  assert.match(ui, /html\[data-theme="snow"\]/);
  assert.match(ui, /loadNatureLog\(window\.localStorage/);
  assert.match(ui, /saveNatureLog\(window\.localStorage/);
  assert.match(ui, /resetNatureLog\(window\.localStorage/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /<textarea/);
  const withoutPrices = (source: string) => source.replace(/\$\{/g, '').replace(/\\\$/g, '');
  assert.equal(withoutPrices(ui).includes('$'), false);
  assert.equal(withoutPrices(lib).includes('$'), false);
  assert.equal(ui.includes('801-'), false);
  assert.equal(ui.includes('435-'), false);
  assert.doesNotMatch(ui, /book now|instantly book|pay now|guaranteed|door\s*code|wi-?fi|password/i);

  const river = markup({ house: 'river', month: 10 });
  assert.match(river, /data-bot="canyon-nature-guide"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-season="autumn"/);
  assert.match(river, /data-month="10"/);
  assert.match(river, /data-themes="alpine-pine fresh-snow"/);
  assert.match(river, /Family Nature Field Walk Notes/);
  assert.match(river, /Aspen and bigtooth maple/);
  assert.match(river, /Mid-September to mid-October/);
  assert.match(river, /American dipper/);
  assert.match(river, /Leave No Trace/);
  assert.match(river, /Never pick wildflowers/);
  assert.match(river, /US-189/);
  assert.match(river, /SR-92/);
  assert.match(river, /Great Basin rattlesnakes/);
  assert.match(river, /sunny rocks/);
  assert.match(river, /Never feed wildlife/);
  assert.match(river, /Never approach or corner/);
  assert.doesNotMatch(river, /\$|801-|435-|Book now|guaranteed/i);
  assert.doesNotMatch(notesCopy(river), /Utah Lake|Lindon House/);

  const lindon = markup({ house: 'lindon', month: 1 });
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-season="winter"/);
  assert.match(lindon, /Utah Lake/);
  assert.match(lindon, /Mount Timpanogos/);
  assert.match(lindon, /Bonneville Shoreline/);
  assert.match(lindon, /Bald eagle, Utah Lake/);
  assert.doesNotMatch(lindon, /Vivian Park|river frontage|hot tub|sauna|American dipper/i);

  const together = markup({ house: 'together', month: 7 });
  assert.match(together, /data-season="summer"/);
  assert.match(together, /Cascade Springs/);
  assert.match(together, /Lupine/);
  assert.match(together, /two-house Provo Canyon compound/);
  assert.match(together, /Wild turkey/);
  assert.doesNotMatch(notesCopy(together), /Lindon House|Harcliff|Aquatics|Utah Lake|Bonneville/);

  const ranch = markup({ house: 'ranch', month: 4 });
  assert.match(ranch, /data-season="spring"/);
  assert.match(ranch, /Bridal Veil Falls/);
  assert.match(ranch, /migrating songbirds/i);
  assert.match(ranch, /nearby/);
  assert.doesNotMatch(ranch, /river frontage|hot tub|sauna/i);

  const open = markup({ month: 9 });
  assert.match(open, /data-house="together"/);
  assert.match(open, /data-season="autumn"/);
  assert.match(open, new RegExp(`data-season="${natureSeasonForMonth(9)}"`));
  for (const house of NATURE_HOUSES) {
    assert.match(open, new RegExp(`data-house="${house}"`));
  }
  assert.match(PLANNING_MINUTE_NOTE, /not live traffic/);
  assert.equal(NATURE_HOUSE_LABEL.together, 'River House & Ranch House');
});
