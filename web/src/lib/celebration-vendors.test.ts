import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CelebrationVendorsGuide } from '../components/CelebrationVendorsGuide.tsx';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { SUNDAY_HOURS_REMINDER, googleMapsSearchUrl, kitchenLine } from './canyon-provisions.ts';
import { formatQuietClock, gatheringQuietClock } from './gathering-layout.ts';
import { houseProfile } from './house-catalog.ts';
import { eventHoldLine, quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  VENDOR_CATEGORIES,
  VENDOR_COPY_LABEL,
  VENDOR_HOUSES,
  VENDOR_NORA_LINE,
  VENDOR_NOTE_LIMIT,
  VENDOR_OCCASIONS,
  VENDOR_PLACE_ANCHORS,
  VENDOR_RESET_LABEL,
  VENDOR_SHEET_CLOSING,
  VENDOR_SHEET_HEADING,
  VENDOR_SHEET_SHARE,
  VENDOR_STATUSES,
  VENDOR_STORAGE_CHAR_LIMIT,
  VENDOR_STORAGE_PREFIX,
  VENDOR_SUNDAY_SHOPS,
  createVendorPlan,
  loadVendorPlan,
  resetVendorPlan,
  saveVendorPlan,
  scrubVendorNote,
  setVendorNeeded,
  setVendorNote,
  setVendorOccasion,
  setVendorStatus,
  vendorArrivalGuard,
  vendorCapacityLine,
  vendorDesk,
  vendorDirectory,
  vendorHousesIn,
  vendorKitchen,
  vendorMapsQuery,
  vendorMapsUrl,
  vendorOccasionNeeds,
  vendorQuietClock,
  vendorSetting,
  vendorSheet,
  vendorSleeps,
  vendorStaging,
  vendorStorageKey,
  vendorTextViolations,
  type VendorCategory,
  type VendorHouse,
  type VendorStore,
} from './celebration-vendors.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'celebration-vendors.ts');
const ui = read('src', 'components', 'CelebrationVendorsGuide.tsx');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const scopes: VendorHouse[] = ['river', 'ranch', 'lindon', 'together'];
const dollar = String.fromCharCode(36);
const phone = ['801', '555', '0199'].join('-');
const otherPhone = ['435', '555', '0148'].join('-');
const CLOCK = `10:00 PM \u2013 6:00 AM`;

function markup(house?: VendorHouse) {
  return renderToStaticMarkup(createElement(CelebrationVendorsGuide, house ? { house } : {}));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: VendorStore & { data: Record<string, string> } = {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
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

function line(house: VendorHouse, category: VendorCategory) {
  return createVendorPlan({ house }).lines.find((row) => row.category === category);
}

function cleanSource(source: string): string {
  return source.replace(/\$\{/g, '').replace(/\$\//g, '');
}

test('sleep counts, storage, and source stay on the published figures', () => {
  assert.equal(vendorSleeps('river'), SLEEPS.river);
  assert.equal(vendorSleeps('ranch'), SLEEPS.ranch);
  assert.equal(vendorSleeps('lindon'), SLEEPS.lindon);
  assert.equal(vendorSleeps('together'), SLEEPS_TOGETHER);
  assert.equal(vendorSleeps('together'), SLEEPS.river + SLEEPS.ranch);
  assert.deepEqual(vendorHousesIn('together'), ['river', 'ranch']);
  assert.deepEqual(vendorHousesIn('lindon'), ['lindon']);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.match(lib, /SUNDAY_HOURS_REMINDER/);
  assert.match(lib, /googleMapsSearchUrl/);
  assert.match(lib, /formatQuietClock/);
  assert.match(lib, /quietHoursSentence/);
  assert.match(lib, /from '\.\/house-catalog'/);
  assert.match(lib, /from '\.\/house-rules'/);
  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /from '\.\/canyon-provisions'/);
  assert.match(lib, /Pick<Storage, 'getItem' \| 'setItem' \| 'removeItem'>/);
  assert.equal(VENDOR_STORAGE_PREFIX, 'uml-celebration-vendors-v1');
  for (const house of scopes) assert.equal(vendorStorageKey(house), `uml-celebration-vendors-v1:${house}`);
  assert.doesNotMatch(lib, /sleeps\s*[:=]\s*\d+/i);
  assert.equal(cleanSource(lib).includes(dollar), false);
  assert.equal(lib.includes(`${'801'}-`), false);
  assert.equal(lib.includes(`${'435'}-`), false);
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.equal(cleanSource(ui).includes(dollar), false);
  assert.equal(ui.includes(`${'801'}-`), false);
  assert.equal(ui.includes(`${'435'}-`), false);
  assert.doesNotMatch(ui, /Book now|Instantly book|pay now|instant book/i);
  assert.match(ui, /data-bot="celebration-vendors-guide"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /--uml-ink/);
  assert.match(ui, /--uml-gold/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /loadVendorPlan\(window\.localStorage/);
  assert.match(ui, /saveVendorPlan\(window\.localStorage/);
  assert.match(ui, /resetVendorPlan\(window\.localStorage/);
});

test('quiet hours use the published clock for every house', () => {
  for (const house of houses) {
    assert.equal(quietHoursSentence(house), 'Quiet hours 10 PM to 6 AM.');
    assert.equal(formatQuietClock(quietHoursSentence(house)), CLOCK);
    assert.equal(vendorQuietClock(house), CLOCK);
    assert.equal(vendorQuietClock(house), gatheringQuietClock(house));
  }
  assert.equal(vendorQuietClock('together'), CLOCK);
  assert.equal(vendorQuietClock('together'), gatheringQuietClock('together'));
  assert.match(vendorArrivalGuard('river'), new RegExp(`Quiet hours ${CLOCK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.match(vendorCapacityLine('river'), new RegExp(`sleeps ${SLEEPS.river} overnight`));
  assert.match(vendorCapacityLine('together'), new RegExp(`sleep ${SLEEPS_TOGETHER} overnight`));
  assert.equal(vendorCapacityLine('lindon').includes(String(SLEEPS.lindon)), true);
  assert.equal(vendorCapacityLine('together').includes('Lindon House'), false);
});

test('river staging cites the canyon drive, winter US-189, and partial-wing shared grounds', () => {
  const staging = vendorStaging('river');
  const sheet = vendorSheet({ house: 'river' });
  const vivian = CANYON_PINS.find((pin) => pin.id === 'vivian');
  const winter = TRAVEL_ORIGINS.find((row) => row.routeTo.river.includes('US-189') && row.winterNote.includes('US-189'));
  assert.ok(vivian);
  assert.ok(winter);
  assert.equal(staging.includes(houseProfile('river').setting), true);
  assert.match(staging, /Vivian Park/);
  assert.match(staging, /Provo Canyon/);
  assert.match(staging, /Caterers and florists/);
  assert.match(staging, /Orem/);
  assert.match(staging, /Provo/);
  assert.match(staging, /\bUS-189\b/);
  assert.match(staging, /winter US-189 road conditions/i);
  assert.equal(staging.includes(vivian.corridor), true);
  assert.equal(staging.includes(winter.winterNote), true);
  assert.match(staging, /partial-wing/);
  assert.match(staging, /shared grounds/i);
  assert.match(staging, /does not report a live road status/i);
  for (const unit of RIVER_UNIT_DETAIL) assert.equal(staging.includes(unit.name), true, unit.name);
  assert.doesNotMatch(staging, /stone fireplace|Fenced yard and lawn|half-acre|Aquatics|The Lindon House|The Ranch House|sauna/i);
  assert.equal(sheet.includes(staging), true);
  assert.equal(vendorKitchen('river'), kitchenLine('river'));
  assert.match(vendorKitchen('river'), /two kitchens/i);
  assert.match(vendorKitchen('river'), /no grocery at Vivian Park/i);
  assert.doesNotMatch(sheet, /coffee maker|coffee and tea station|stone fireplace|half-acre/i);
  assert.equal(sheet.includes(eventHoldLine('river')), true);
  assert.match(sheet, /written approval/);
  assert.equal(sheet.includes(eventHoldLine('lindon')), false);
});

test('ranch staging stays on the foothill yard and pergola', () => {
  const staging = vendorStaging('ranch');
  const sheet = vendorSheet({ house: 'ranch' });
  const ranch = CANYON_PINS.find((pin) => pin.id === 'ranch');
  assert.ok(ranch);
  assert.equal(staging.includes(houseProfile('ranch').scale), true);
  assert.match(staging, /half-acre/i);
  assert.equal(staging.includes(ranch.corridor), true);
  assert.match(staging, /Lindon Foothills/);
  assert.equal(staging.includes(ranch.note), true);
  assert.match(staging, /Orem/);
  assert.match(staging, /Lindon/);
  assert.match(staging, /Fenced yard and lawn/);
  assert.match(staging, /pergola/i);
  assert.match(staging, /valley streets/);
  assert.doesNotMatch(staging, /sauna|river frontage|Vivian Park|\bUS-189\b|shared grounds|partial-wing|stone fireplace|Aquatics/i);
  assert.equal(sheet.includes(staging), true);
  assert.equal(vendorKitchen('ranch'), kitchenLine('ranch'));
  assert.match(sheet, /coffee maker/i);
  assert.doesNotMatch(sheet, /two kitchens|barrel sauna|shared grounds|written approval|The Lindon House/i);
  assert.equal(sheet.includes(eventHoldLine('ranch')), true);
  assert.equal(vendorSetting('ranch'), houseProfile('ranch').setting);
});

test('lindon staging stays in the valley with the fenced yard and stone fireplace', () => {
  const staging = vendorStaging('lindon');
  const sheet = vendorSheet({ house: 'lindon' });
  assert.equal(staging.includes(houseProfile('lindon').setting), true);
  assert.match(staging, /Lindon/);
  assert.match(staging, /Orem/);
  assert.match(staging, /Provo/);
  assert.match(staging, /valley reach/);
  assert.match(staging, /Stone fireplace/);
  assert.match(staging, /Fenced yard/);
  assert.doesNotMatch(staging, /sauna|hot tub|pergola|\bUS-189\b|Vivian Park|shared grounds|half-acre|partial-wing/i);
  assert.equal(sheet.includes(staging), true);
  assert.equal(vendorKitchen('lindon'), kitchenLine('lindon'));
  assert.match(sheet, /coffee and tea station/i);
  assert.doesNotMatch(sheet, /hot tub|sauna|pergola|US-189|shared grounds|half-acre|written approval/i);
  assert.equal(sheet.includes(eventHoldLine('lindon')), true);
  assert.equal(vendorSetting('lindon'), houseProfile('lindon').setting);
});

test('together is the canyon compound and leaves the Lindon House out', () => {
  const staging = vendorStaging('together');
  const sheet = vendorSheet({ house: 'together' });
  assert.match(staging, /River House and the Ranch House/);
  assert.match(staging, /partial-wing/);
  assert.match(staging, /shared grounds/i);
  assert.match(staging, /Fenced yard and lawn/);
  assert.match(staging, /pergola/i);
  assert.match(staging, /half-acre/i);
  assert.match(staging, /\bUS-189\b/);
  assert.equal(staging.includes('The Lindon House is not part of this compound'), true);
  assert.equal((staging.match(/The Lindon House/g) ?? []).length, 1);
  assert.doesNotMatch(staging, /stone fireplace|Harcliff|Aquatics|coffee and tea station/i);
  assert.equal(vendorSetting('together'), `${houseProfile('ranch').setting} ${houseProfile('river').setting}`);
  assert.equal(vendorSetting('together').includes('Aquatics'), false);
  assert.equal(vendorSetting('together').includes(houseProfile('lindon').setting), false);
  assert.equal(vendorKitchen('together'), kitchenLine('together'));
  assert.equal(sheet.includes(eventHoldLine('river')), true);
  assert.equal(sheet.includes(eventHoldLine('ranch')), true);
  assert.equal(sheet.includes(eventHoldLine('lindon')), false);
  assert.equal(sheet.includes('stone fireplace'), false);
  assert.equal(sheet.includes('Harcliff'), false);
  assert.match(sheet, new RegExp(String(SLEEPS_TOGETHER)));
  assert.equal(sheet.includes(String(SLEEPS.lindon)), false);
});

test('every category is a Google Maps search anchored to the valley and the canyon', () => {
  for (const house of scopes) {
    const directory = vendorDirectory(house);
    assert.deepEqual(
      directory.map((entry) => entry.category),
      [...VENDOR_CATEGORIES],
    );
    for (const entry of directory) {
      assert.equal(entry.mapsUrl, googleMapsSearchUrl(entry.mapsQuery));
      assert.equal(entry.mapsUrl, vendorMapsUrl(entry.category, house));
      assert.equal(entry.mapsQuery, vendorMapsQuery(entry.category, house));
      const url = new URL(entry.mapsUrl);
      assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
      assert.equal(url.searchParams.get('api'), '1');
      const query = url.searchParams.get('query') ?? '';
      for (const place of VENDOR_PLACE_ANCHORS) assert.equal(query.includes(place), true, `${house} ${entry.category} ${place}`);
      assert.equal(query.includes('Utah'), true);
      assert.equal(vendorTextViolations(entry.detail).length, 0, entry.category);
      assert.equal(vendorTextViolations(query).length, 0, entry.category);
      assert.doesNotMatch(entry.detail, /book now|instantly book|pay now|star rating|\d\s*stars?/i);
    }
    if (house === 'river' || house === 'together') assert.match(directory[0]?.mapsQuery ?? '', /Vivian Park/);
    if (house === 'ranch' || house === 'together') assert.match(directory[0]?.mapsQuery ?? '', /foothills/i);
    if (house === 'lindon') assert.match(directory[0]?.mapsQuery ?? '', /Utah Valley/);
  }
});

test('occasion presets toggle categories and keep a clean organizer note', () => {
  const wedding = createVendorPlan({ house: 'river', occasion: 'wedding_weekend' });
  assert.equal(wedding.lines.every((row) => row.needed), true);
  assert.equal(
    vendorOccasionNeeds('family_reunion', 'florals') || vendorOccasionNeeds('family_reunion', 'photography'),
    false,
  );
  assert.equal(vendorOccasionNeeds('family_reunion', 'bakery_cake'), true);
  assert.equal(vendorOccasionNeeds('family_reunion', 'grocery_delivery'), true);
  assert.equal(vendorOccasionNeeds('milestone_birthday', 'grocery_delivery'), false);
  assert.equal(vendorOccasionNeeds('milestone_birthday', 'bakery_cake'), true);
  assert.equal(vendorOccasionNeeds('corporate_offsite', 'catering_chef'), true);
  assert.equal(vendorOccasionNeeds('corporate_offsite', 'bakery_cake'), false);
  assert.equal(vendorOccasionNeeds('corporate_offsite', 'photography'), true);
  const noted = setVendorNote(setVendorNeeded(wedding, 'florals', false), 'bakery_cake', 'Vanilla cake for Sunday');
  const reunion = setVendorOccasion(noted, 'family_reunion');
  assert.equal(reunion.occasion, 'family_reunion');
  assert.equal(reunion.lines.find((row) => row.category === 'bakery_cake')?.note, 'Vanilla cake for Sunday');
  assert.equal(reunion.lines.find((row) => row.category === 'bakery_cake')?.needed, true);
  assert.equal(reunion.lines.find((row) => row.category === 'florals')?.needed, false);
  assert.equal(reunion.lines.find((row) => row.category === 'photography')?.needed, false);
  const kept = setVendorOccasion(reunion, 'not-an-occasion');
  assert.equal(kept.occasion, 'family_reunion');
  assert.equal(kept.lines.find((row) => row.category === 'florals')?.needed, false);
  const contacted = setVendorStatus(reunion, 'catering_chef', 'contacted');
  assert.equal(contacted.lines.find((row) => row.category === 'catering_chef')?.status, 'contacted');
  const ignored = setVendorStatus(contacted, 'catering_chef', 'booked');
  assert.equal(ignored.lines.find((row) => row.category === 'catering_chef')?.status, 'contacted');
  assert.deepEqual(VENDOR_STATUSES, ['to_source', 'contacted', 'confirmed']);
  assert.deepEqual(VENDOR_OCCASIONS, ['wedding_weekend', 'family_reunion', 'milestone_birthday', 'corporate_offsite']);
  assert.deepEqual(VENDOR_HOUSES, ['river', 'ranch', 'lindon', 'together']);
  assert.equal(line('lindon', 'decor_supplies')?.status, 'to_source');
});

test('organizer notes lose secrets and the sheet stays public', () => {
  assert.equal(scrubVendorNote('Cake   for Sunday'), 'Cake for Sunday');
  assert.equal(scrubVendorNote('Door code 4412. Vanilla cake.'), 'Vanilla cake.');
  assert.equal(scrubVendorNote('Wi-Fi password is alpine. Bring plates.'), 'Bring plates.');
  assert.equal(scrubVendorNote(`Call ${phone} about the cake`).includes('801'), false);
  assert.equal(scrubVendorNote(`Text ${otherPhone}`), 'Text');
  assert.equal(scrubVendorNote(`Reach (${'801'}) ${'555'}-${'0199'} Sunday`).includes('801'), false);
  assert.equal(scrubVendorNote('Email guest@example.com about vanilla.').includes('@'), false);
  assert.equal(scrubVendorNote(`Cake ${dollar}20 for Sunday`).includes(dollar), false);
  assert.equal(scrubVendorNote('Book now for Sunday'), 'for Sunday');
  assert.equal(scrubVendorNote('Please instantly book the florist'), 'Please the florist');
  assert.equal(scrubVendorNote('Pay now'), '');
  assert.equal(scrubVendorNote('4.8 stars on the cake'), 'on the cake');
  assert.equal(scrubVendorNote('rated 5 and a vanilla cake').includes('rated'), false);
  assert.equal(vendorTextViolations(phone).includes('phone'), true);
  assert.equal(vendorTextViolations(`Cost ${dollar}12`).includes('price'), true);
  assert.equal(vendorTextViolations('Book now').includes('booking'), true);
  const long = 'Vanilla almond cake '.repeat(20);
  const trimmed = scrubVendorNote(long);
  assert.equal(trimmed.length, VENDOR_NOTE_LIMIT);
  assert.equal(long.startsWith(trimmed), true);
  assert.equal(scrubVendorNote(42), '');
  const dirty = setVendorNote(
    createVendorPlan({ house: 'lindon', occasion: 'milestone_birthday' }),
    'florals',
    `Left a note at guest@example.com and ${phone}. Book now. ${dollar}20. Door code 1000.`,
  );
  const note = dirty.lines.find((row) => row.category === 'florals')?.note ?? 'missing';
  assert.equal(note.includes('@'), false);
  assert.equal(note.includes(dollar), false);
  assert.equal(note.includes('801'), false);
  assert.equal(/book now|door code/i.test(note), false);
  for (const house of scopes) {
    for (const occasion of VENDOR_OCCASIONS) {
      const sheet = vendorSheet({ house, occasion });
      assert.equal(vendorTextViolations(sheet).length, 0, `${house} ${occasion}`);
      assert.equal(sheet.startsWith(VENDOR_SHEET_HEADING), true);
      assert.equal(sheet.endsWith(VENDOR_SHEET_SHARE), true);
      assert.equal(sheet.includes(VENDOR_SHEET_CLOSING), true);
      assert.equal(sheet.split(SUNDAY_HOURS_REMINDER).length - 1, 1, `${house} ${occasion}`);
      assert.equal(sheet.split(VENDOR_NORA_LINE).length - 1, 1, `${house} ${occasion}`);
      assert.equal(sheet.includes(VENDOR_SUNDAY_SHOPS), true);
      assert.equal(sheet.includes(CLOCK), true);
      assert.equal(sheet.includes(String(vendorSleeps(house))), true);
      assert.equal(sheet.includes(vendorStaging(house)), true);
      for (const category of VENDOR_CATEGORIES) assert.equal(sheet.includes(vendorMapsUrl(category, house)), true);
      assert.doesNotMatch(sheet, /book now|instantly book|instant-book|pay now/i);
    }
  }
});

test('shortlist storage is per house and tolerates corrupt or blocked stores', () => {
  const store = memory();
  const plan = setVendorStatus(
    setVendorNote(setVendorOccasion(createVendorPlan({ house: 'river' }), 'corporate_offsite'), 'photography', 'Canyon portraits'),
    'photography',
    'confirmed',
  );
  saveVendorPlan(store, plan);
  const raw = store.data[vendorStorageKey('river')] ?? '';
  assert.equal(raw.includes('"v":1'), true);
  assert.equal(raw.includes('"house":"river"'), true);
  assert.equal(raw.includes('Canyon portraits'), true);
  assert.equal(raw.includes(dollar), false);
  const loaded = loadVendorPlan(store, 'river');
  assert.equal(loaded.occasion, 'corporate_offsite');
  assert.equal(loaded.lines.find((row) => row.category === 'photography')?.status, 'confirmed');
  assert.equal(loaded.lines.find((row) => row.category === 'photography')?.note, 'Canyon portraits');
  assert.equal(loaded.lines.find((row) => row.category === 'bakery_cake')?.needed, false);
  saveVendorPlan(store, setVendorNote(createVendorPlan({ house: 'ranch' }), 'bakery_cake', `Call ${phone} ${dollar}40`));
  assert.equal(store.data[vendorStorageKey('ranch')]?.includes('801'), false);
  assert.equal(store.data[vendorStorageKey('ranch')]?.includes(dollar), false);
  assert.equal(loadVendorPlan(store, 'river').occasion, 'corporate_offsite');
  store.data[vendorStorageKey('lindon')] = '{';
  assert.equal(loadVendorPlan(store, 'lindon').occasion, 'wedding_weekend');
  store.data[vendorStorageKey('lindon')] = JSON.stringify({ v: 2, house: 'lindon', occasion: 'family_reunion' });
  assert.equal(loadVendorPlan(store, 'lindon').occasion, 'wedding_weekend');
  store.data[vendorStorageKey('lindon')] = JSON.stringify({ v: 1, house: 'ranch', occasion: 'family_reunion' });
  assert.equal(loadVendorPlan(store, 'lindon').house, 'lindon');
  assert.equal(loadVendorPlan(store, 'lindon').occasion, 'wedding_weekend');
  store.data[vendorStorageKey('lindon')] = 'x'.repeat(VENDOR_STORAGE_CHAR_LIMIT + 1);
  assert.equal(loadVendorPlan(store, 'lindon').lines.every((row) => row.note === ''), true);
  store.data[vendorStorageKey('lindon')] = JSON.stringify({
    v: 1,
    house: 'lindon',
    occasion: 'family_reunion',
    lines: [{ category: 'bakery_cake', needed: false, status: 'contacted', note: 'Sheet cake' }, { category: 'nope' }],
  });
  const partial = loadVendorPlan(store, 'lindon');
  assert.equal(partial.occasion, 'family_reunion');
  assert.equal(partial.lines.find((row) => row.category === 'bakery_cake')?.needed, false);
  assert.equal(partial.lines.find((row) => row.category === 'bakery_cake')?.status, 'contacted');
  assert.equal(partial.lines.find((row) => row.category === 'bakery_cake')?.note, 'Sheet cake');
  assert.equal(partial.lines.length, VENDOR_CATEGORIES.length);
  const fresh = resetVendorPlan(store, 'river');
  assert.equal(fresh.occasion, 'wedding_weekend');
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, vendorStorageKey('river')), false);
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, vendorStorageKey('ranch')), true);
  const blocked: VendorStore = {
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
  assert.equal(loadVendorPlan(blocked, 'ranch').house, 'ranch');
  assert.doesNotThrow(() => saveVendorPlan(blocked, createVendorPlan({ house: 'ranch' })));
  assert.equal(resetVendorPlan(blocked, 'ranch').occasion, 'wedding_weekend');
  assert.equal(loadVendorPlan(null, 'together').house, 'together');
  assert.doesNotThrow(() => saveVendorPlan(undefined, createVendorPlan({ house: 'together' })));
  assert.equal(resetVendorPlan(undefined, 'together').house, 'together');
});

test('the desk renders the Sunday reminder, Nora line, caps, and copy sheet', () => {
  for (const house of scopes) {
    const html = markup(house);
    const desk = vendorDesk({ house });
    assert.equal(html.includes('data-bot="celebration-vendors-guide"'), true);
    assert.equal(html.includes(`data-house="${house}"`), true);
    assert.equal(html.includes('data-controlled="yes"'), true);
    assert.equal(html.includes(`data-sleeps="${desk.sleeps}"`), true);
    assert.equal(html.includes('data-occasion="wedding_weekend"'), true);
    assert.equal(html.includes(SUNDAY_HOURS_REMINDER), true);
    assert.equal(html.includes(VENDOR_SUNDAY_SHOPS), true);
    assert.equal(html.includes(VENDOR_NORA_LINE), true);
    assert.equal(html.includes(CLOCK), true);
    assert.equal(html.includes(`Sleeps ${desk.sleeps}`), true);
    assert.equal(html.includes(desk.staging.replaceAll('&', '&amp;')), true);
    assert.equal(html.includes(VENDOR_COPY_LABEL), true);
    assert.equal(html.includes(VENDOR_RESET_LABEL), true);
    assert.equal(html.includes(VENDOR_SHEET_HEADING), true);
    assert.equal(html.includes('font-display'), true);
    assert.equal(html.includes('focus-visible'), true);
    assert.equal(html.includes('prefers-reduced-motion'), true);
    assert.equal(html.includes('--uml-'), true);
    assert.equal(html.includes('data-themes="alpine-pine fresh-snow"'), true);
    assert.equal(html.includes('celebration-vendors-house-ranch'), false);
    for (const category of VENDOR_CATEGORIES) {
      assert.equal(html.includes(`data-bot="celebration-vendors-category-${category}"`), true);
      assert.equal(html.includes(`data-bot="celebration-vendors-maps-${category}"`), true);
      assert.equal(html.includes('https://www.google.com/maps/search/'), true);
      assert.equal(html.includes('api=1'), true);
    }
    assert.equal(html.split('data-needed="yes"').length - 1, VENDOR_CATEGORIES.length);
    assert.doesNotMatch(html, /Book now|Instantly book|pay now|801-|435-/i);
    assert.equal(html.includes(dollar), false);
  }
  const open = markup();
  assert.equal(open.includes('data-controlled="no"'), true);
  assert.equal(open.includes('data-house="river"'), true);
  for (const house of VENDOR_HOUSES) assert.equal(open.includes(`data-bot="celebration-vendors-house-${house}"`), true);
  const together = markup('together');
  assert.equal(together.includes('The Lindon House is not part of this compound'), true);
  assert.equal(together.includes('Aquatics'), false);
  assert.equal(together.includes('stone fireplace'), false);
  assert.equal(together.includes('partial-wing'), true);
  const ranch = markup('ranch');
  assert.equal(ranch.includes('Fenced yard and lawn'), true);
  assert.match(ranch, /pergola/i);
  assert.doesNotMatch(ranch, /sauna|US-189|shared grounds|Vivian Park/i);
  const lindon = markup('lindon');
  assert.equal(lindon.includes('Stone fireplace'), true);
  assert.equal(lindon.includes('Fenced yard'), true);
  assert.doesNotMatch(lindon, /sauna|hot tub|pergola|US-189|half-acre|shared grounds/i);
  const river = markup('river');
  assert.match(river, /Caterers and florists/);
  assert.match(river, /shared grounds/i);
  assert.match(river, /partial-wing/);
  assert.match(river, /US-189/);
});
