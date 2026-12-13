import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { KitchenAllergyBoard } from '../components/KitchenAllergyBoard.tsx';
import { houseProfile } from './house-catalog.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  COOLER_STATIONS,
  DIETARY_CHART_LABEL,
  DIETARY_TAGS,
  KITCHEN_STORAGE_PREFIX,
  SHARED_KITCHEN_NOTICE,
  SHEET_HEADING,
  addHousehold,
  assignCooler,
  boardSummary,
  createKitchenBoard,
  kitchenSheet,
  kitchenStorageKey,
  kitchensIn,
  loadKitchenBoard,
  prepLayout,
  removeHousehold,
  resetKitchenBoard,
  saveKitchenBoard,
  scrubGuestText,
  setCoolerPacked,
  sleepCap,
  type KitchenHouse,
  type KitchenStorage,
} from './kitchen-allergy-board.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'kitchen-allergy-board.ts');
const ui = read('src', 'components', 'KitchenAllergyBoard.tsx');
const scopes: KitchenHouse[] = ['river', 'ranch', 'lindon', 'together'];

function markup(house?: KitchenHouse) {
  return renderToStaticMarkup(createElement(KitchenAllergyBoard, house ? { house } : {}));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: KitchenStorage & { data: Record<string, string> } = {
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

function corpus(house: KitchenHouse): string {
  const layout = prepLayout(house);
  return [layout.label, layout.summary, ...layout.zones.flatMap((zone) => [zone.name, zone.guidance]), layout.notice].join('\n');
}

test('sleep caps are read from SLEEPS and SLEEPS_TOGETHER', () => {
  assert.equal(sleepCap('river'), SLEEPS.river);
  assert.equal(sleepCap('ranch'), SLEEPS.ranch);
  assert.equal(sleepCap('lindon'), SLEEPS.lindon);
  assert.equal(sleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(sleepCap('together'), SLEEPS.river + SLEEPS.ranch);
  assert.equal(prepLayout('together').sleeps, SLEEPS_TOGETHER);
  assert.equal(prepLayout('river').sleeps, SLEEPS.river);
  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.doesNotMatch(lib, /sleeps\s*[:=]\s*\d+/i);
  assert.doesNotMatch(lib, /\b(?:22|20|12|42)\b/);
  assert.equal(lib.includes('801-'), false);
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.equal(kitchensIn('together').includes('lindon'), false);
  assert.deepEqual(kitchensIn('together'), ['river', 'ranch']);
});

test('river prep uses the Main Lodge and Recreation Wing kitchenette', () => {
  const text = corpus('river');
  const detail = houseProfile('river').highlights.find((item) => /two kitchens/i.test(item.title))?.detail ?? '';
  assert.match(text, /Main Lodge kitchen/);
  assert.match(text, /Recreation Wing kitchenette/);
  assert.match(text, /two separate kitchen spaces/i);
  assert.match(text, /gluten-free or nut-free prep counter/i);
  assert.match(text, new RegExp(detail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(prepLayout('river').mode, 'split');
  assert.doesNotMatch(text, /fenced|casita|pergola|barbecue|aquatics|sauna|hot tub|charger|lindon/i);
  assert.match(text, /Provo Canyon River House/);
});

test('ranch prep uses the main floor kitchen and detached casita kitchenette', () => {
  const text = corpus('ranch');
  const casita = houseProfile('ranch').rooms.find((room) => /casita/i.test(room.name));
  assert.match(text, /main floor kitchen/i);
  assert.match(text, /detached casita kitchenette/i);
  assert.match(text, /toddlers or strict allergies/i);
  assert.match(text, /pergola/i);
  assert.match(text, /fenced yard/i);
  assert.match(text, /Hot tub under a pergola/);
  assert.match(text, /Fenced yard and lawn/);
  assert.match(text, /Full kitchen with a wide island/);
  assert.ok(casita?.note);
  assert.match(text, new RegExp((casita?.note ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(prepLayout('ranch').mode, 'split');
  assert.doesNotMatch(text, /sauna|river\s*frontage|riverfront|\bEV\b|charger|recreation wing|main lodge|lindon house|barbecue/i);
});

test('lindon prep is one kitchen, a coffee station, a grill, and a fenced yard', () => {
  const text = corpus('lindon');
  assert.match(text, /kitchen and coffee station/i);
  assert.match(text, /single-kitchen counter-zoning guide/i);
  assert.match(text, /Full kitchen/);
  assert.match(text, /Coffee and tea station/);
  assert.match(text, /Barbecue grill/);
  assert.match(text, /Fenced yard/);
  assert.equal(prepLayout('lindon').mode, 'counter');
  assert.equal(prepLayout('lindon').zones.length, 1);
  assert.doesNotMatch(text, /sauna|hot tub|kitchenette|second kitchen|two kitchens|pergola|casita|recreation wing|main lodge|aquatics|provo river/i);
});

test('together is a reunion split and leaves Lindon out', () => {
  const text = corpus('together');
  const sheet = kitchenSheet(createKitchenBoard({ house: 'together' }));
  assert.match(text, /multi-house reunion kitchen split/i);
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Utah Mountain Ranch/);
  assert.match(text, /Recreation Wing kitchenette/);
  assert.match(text, /detached casita kitchenette/i);
  assert.match(text, /Main Lodge kitchen/);
  assert.equal(prepLayout('together').label, 'River House + Utah Mountain Ranch');
  assert.doesNotMatch(text, /Lindon|aquatics|barbecue|stone fireplace|covered front porch/i);
  assert.doesNotMatch(sheet, /Lindon|aquatics|barbecue|stone fireplace/i);
  assert.equal(prepLayout('together').mode, 'split');
});

test('the shared-kitchen safety notice is always present', () => {
  for (const house of scopes) {
    assert.equal(prepLayout(house).notice, SHARED_KITCHEN_NOTICE);
    assert.ok(corpus(house).includes(SHARED_KITCHEN_NOTICE));
    const sheet = kitchenSheet(createKitchenBoard({ house }));
    assert.ok(sheet.includes(SHARED_KITCHEN_NOTICE));
    assert.ok(sheet.includes(SHEET_HEADING));
    assert.equal(sheet.includes('801-'), false);
    assert.equal(sheet.includes(String.fromCharCode(36)), false);
    assert.doesNotMatch(sheet, /book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge/i);
    assert.doesNotMatch(sheet, /medical supplies|allergen-free guarantee/i);
  }
});

test('dietary tally aggregates households and headcount against the published cap', () => {
  let board = createKitchenBoard({ house: 'lindon' });
  assert.equal(board.households.length, 0);
  assert.equal(boardSummary(board).activeFlags, 0);
  assert.equal(boardSummary(board).overCap, false);
  board = addHousehold(board, { label: 'One Family', headcount: 2, tags: [...DIETARY_TAGS] });
  board = addHousehold(board, { label: 'Two Family', headcount: '3', tags: ['gluten_free', 'gluten_free', 'not_a_tag'] });
  const summary = boardSummary(board);
  assert.equal(summary.heads, 5);
  assert.equal(summary.cap, SLEEPS.lindon);
  assert.equal(summary.activeFlags, DIETARY_TAGS.length);
  assert.equal(summary.tally.find((row) => row.tag === 'gluten_free')?.households, 2);
  assert.equal(summary.tally.find((row) => row.tag === 'gluten_free')?.heads, 5);
  assert.equal(summary.tally.find((row) => row.tag === 'vegan')?.households, 1);
  assert.equal(summary.tally.find((row) => row.tag === 'vegan')?.heads, 2);
  assert.deepEqual(board.households[1]?.tags, ['gluten_free']);
  board = addHousehold(board, { label: 'Three Family', headcount: SLEEPS.lindon, tags: [] });
  const over = boardSummary(board);
  assert.equal(over.heads, 5 + SLEEPS.lindon);
  assert.equal(over.overCap, true);
  assert.equal(over.cap, SLEEPS.lindon);
  const clamped = addHousehold(createKitchenBoard({ house: 'river' }), { label: 'Big Family', headcount: SLEEPS.river + 8 });
  assert.equal(clamped.households[0]?.headcount, SLEEPS.river);
});

test('households and cooler assignments can be added, packed, and removed', () => {
  let board = createKitchenBoard({ house: 'ranch', households: 'nope', coolers: null });
  assert.equal(board.house, 'ranch');
  assert.equal(board.coolers.length, COOLER_STATIONS.length);
  assert.equal(board.coolers.every((row) => row.captain === '' && row.packed === false), true);
  board = addHousehold(board, {
    label: 'Park Family',
    headcount: 4,
    tags: ['toddler_friendly', 'nut_free'],
    prepNote: 'Keep snacks in the casita',
  });
  assert.equal(board.households.length, 1);
  assert.equal(board.households[0]?.id, 'hh-1');
  assert.equal(addHousehold(board, { label: '801-555-0199' }).households.length, 1);
  board = assignCooler(board, 'allergy_safe_bin', 'Park Family');
  board = setCoolerPacked(board, 'allergy_safe_bin', true);
  board = setCoolerPacked(board, 'trail_snacks', true);
  board = assignCooler(board, 'beverages_ice', '801-555-0199');
  const summary = boardSummary(board);
  assert.equal(summary.coolerStations, COOLER_STATIONS.length);
  assert.equal(summary.coolerClaimed, 1);
  assert.equal(summary.coolerPacked, 2);
  assert.equal(board.coolers.find((row) => row.station === 'beverages_ice')?.captain, '');
  const partial = createKitchenBoard({
    house: 'ranch',
    coolers: [{ station: 'trail_snacks', captain: 'Lee', packed: 'yes' }, { station: 'moon_bar', captain: 'Nope', packed: true }],
  });
  assert.equal(partial.coolers.length, COOLER_STATIONS.length);
  assert.equal(partial.coolers.find((row) => row.station === 'trail_snacks')?.captain, 'Lee');
  assert.equal(partial.coolers.find((row) => row.station === 'trail_snacks')?.packed, false);
  assert.equal(partial.coolers.find((row) => row.station === 'breakfast_bar')?.captain, '');
  board = removeHousehold(board, board.households[0]?.id ?? '');
  assert.equal(board.households.length, 0);
  assert.equal(removeHousehold(board, 'hh-9').households.length, 0);
});

test('names and notes lose phones, emails, prices, secrets, booking words, and cross-house amenities', () => {
  const dollar = String.fromCharCode(36);
  const priced = scrubGuestText('river', `Nuts ${dollar}12.50 and 40 dollars`);
  assert.match(priced, /Nuts/);
  assert.equal(priced.includes(dollar), false);
  assert.doesNotMatch(priced, /\d/);
  assert.equal(scrubGuestText('lindon', 'Ada ada@example.com Lee'), 'Ada Lee');
  assert.equal(scrubGuestText('ranch', 'Ada (801) 555-0199 Lee'), 'Ada Lee');
  assert.equal(scrubGuestText('river', 'Meet door code 4488 tonight'), 'Meet tonight');
  assert.equal(scrubGuestText('river', 'wifi password alpine'), '');
  assert.equal(scrubGuestText('together', 'Please book now'), 'Please');
  assert.doesNotMatch(scrubGuestText('ranch', 'Instantly book and pay now'), /book|pay/i);
  assert.equal(scrubGuestText('lindon', 'A 5-star rating of 4.9'), 'A');
  const riverNote = scrubGuestText('river', 'Picnic on the fenced yard then Main Lodge');
  assert.doesNotMatch(riverNote, /fenced|casita|pergola/i);
  assert.match(riverNote, /Main Lodge/);
  const ranchNote = scrubGuestText('ranch', 'Skip the sauna and the EV charger, use the casita');
  assert.doesNotMatch(ranchNote, /sauna|charger/i);
  assert.match(ranchNote, /casita/i);
  const lindonNote = scrubGuestText('lindon', 'No hot tub, no sauna, no second kitchen, no kitchenette');
  assert.doesNotMatch(lindonNote, /hot tub|sauna|second kitchen|kitchenette/i);
  const togetherNote = scrubGuestText('together', 'Drop bags at Lindon House for a barbecue');
  assert.doesNotMatch(togetherNote, /lindon|barbecue/i);
  let board = createKitchenBoard({ house: 'river' });
  board = addHousehold(board, {
    label: 'Ada ada@example.com',
    headcount: 2,
    tags: ['gluten_free', 'nut_free'],
    prepNote: 'door code 4488 and book now',
  });
  const sheet = kitchenSheet(board);
  assert.equal(sheet.includes('@'), false);
  assert.equal(sheet.includes('4488'), false);
  assert.doesNotMatch(sheet, /door\s*code|book\s+now/i);
  assert.match(sheet, /Ada/);
  assert.match(sheet, /Gluten free/);
  assert.match(sheet, /Nut free/);
});

test('boards persist per house and ignore corrupt storage', () => {
  const store = memory();
  let river = createKitchenBoard({ house: 'river' });
  river = addHousehold(river, { label: 'River Family', headcount: 3, tags: ['vegan'], prepNote: 'Island prep' });
  river = assignCooler(river, 'breakfast_bar', 'River Family');
  river = setCoolerPacked(river, 'breakfast_bar', true);
  saveKitchenBoard(store, river);
  assert.equal(kitchenStorageKey('river'), `${KITCHEN_STORAGE_PREFIX}:river`);
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, kitchenStorageKey('ranch')), false);
  assert.equal(loadKitchenBoard(store, 'ranch').households.length, 0);
  const loaded = loadKitchenBoard(store, 'river');
  assert.equal(loaded.households[0]?.label, 'River Family');
  assert.deepEqual(loaded.households[0]?.tags, ['vegan']);
  assert.equal(loaded.coolers.find((row) => row.station === 'breakfast_bar')?.packed, true);
  store.setItem(kitchenStorageKey('river'), '{');
  assert.equal(loadKitchenBoard(store, 'river').households.length, 0);
  store.setItem(kitchenStorageKey('river'), JSON.stringify({ v: 1, house: 'ranch', households: [{ label: 'Nope', headcount: 2 }] }));
  assert.equal(loadKitchenBoard(store, 'river').households.length, 0);
  store.setItem(kitchenStorageKey('lindon'), 'null');
  assert.equal(loadKitchenBoard(store, 'lindon').households.length, 0);
  store.setItem(kitchenStorageKey('together'), '[]');
  assert.equal(loadKitchenBoard(store, 'together').households.length, 0);
  const broken: KitchenStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('no');
    },
  };
  assert.equal(loadKitchenBoard(broken, 'ranch').households.length, 0);
  assert.doesNotThrow(() => saveKitchenBoard(broken, createKitchenBoard({ house: 'ranch' })));
  assert.equal(resetKitchenBoard(broken, 'ranch').households.length, 0);
  const fresh = memory();
  saveKitchenBoard(fresh, loaded);
  assert.equal(resetKitchenBoard(fresh, 'river').households.length, 0);
  assert.equal(fresh.getItem(kitchenStorageKey('river')), null);
});

test('KitchenAllergyBoard renders for every house without a browser', () => {
  for (const house of scopes) {
    const html = markup(house);
    assert.match(html, /data-bot="kitchen-allergy-board"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, new RegExp(`data-sleeps="${sleepCap(house)}"`));
    assert.match(html, /role="img"/);
    assert.match(html, new RegExp(DIETARY_CHART_LABEL));
    assert.match(html, /var\(--uml-gold\)/);
    assert.match(html, /var\(--uml-glacier\)/);
    assert.ok(html.includes(SHARED_KITCHEN_NOTICE));
    assert.match(html, /Copy Kitchen &amp; Allergy Sheet|Copy Kitchen & Allergy Sheet/);
    assert.match(html, /data-bot="kitchen-allergy-reset"/);
    assert.match(html, /data-station="allergy_safe_bin"/);
    assert.match(html, /prefers-reduced-motion:\s*reduce/);
    assert.match(html, /:focus-visible/);
  }
  const river = markup('river');
  const ranch = markup('ranch');
  const lindon = markup('lindon');
  const together = markup('together');
  const open = markup();
  assert.match(river, /Recreation Wing kitchenette/);
  assert.doesNotMatch(river, /fenced yard|casita|pergola/i);
  assert.match(ranch, /casita kitchenette/i);
  assert.match(ranch, /fenced yard/i);
  assert.doesNotMatch(ranch, /sauna|\bEV\b|charger/i);
  assert.match(lindon, /single-kitchen counter-zoning guide/i);
  assert.match(lindon, /Barbecue grill/);
  assert.doesNotMatch(lindon, /sauna|hot tub|kitchenette|second kitchen/i);
  assert.match(together, /multi-house reunion kitchen split/i);
  assert.doesNotMatch(together, /Lindon|aquatics|barbecue/i);
  assert.match(open, /data-house="river"/);
  assert.match(open, /data-controlled="no"/);
  assert.match(ui, /export function KitchenAllergyBoard/);
  assert.match(ui, /export type KitchenAllergyBoardProps/);
  assert.match(ui, /house\?: HouseId \| 'together'/);
  assert.match(ui, /data-bot="kitchen-allergy-board"/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /clipboard/);
  assert.match(ui, /prefers-reduced-motion:\s*reduce/);
  assert.match(ui, /:focus-visible/);
  assert.equal(ui.includes('801-'), false);
  assert.doesNotMatch(ui, /book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge/i);
});
