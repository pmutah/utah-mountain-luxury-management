import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import {
  DINING_CATEGORIES,
  DINING_PLAN_CLOSING,
  DINING_SPOTS,
  DINING_VIBES,
  HOURS_DISCLAIMER,
  NORA_WISH_HEADING,
  buildDiningPlan,
  closestHouse,
  diningDirectionsUrl,
  diningSpotById,
  filterDiningSpots,
  googleMapsSearchUrl,
  noraReservationWishList,
} from './canyon-dining.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const houses: HouseId[] = ['ranch', 'lindon', 'river'];

const pin = (id: string) => {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, `missing canyon pin ${id}`);
  return row;
};

test('the hours reminder is the Sunday disclaimer, word for word', () => {
  assert.equal(
    HOURS_DISCLAIMER,
    'Hours and seasonal menus change — especially on Sundays — confirm before driving',
  );
  assert.match(HOURS_DISCLAIMER, /Sundays/);
  assert.match(HOURS_DISCLAIMER, /confirm/);
});

test('the directory names the published Sundance, Heber, valley, coffee, and grocery spots', () => {
  const names = DINING_SPOTS.map((spot) => spot.name).join('\n');
  for (const name of [
    'Tree Room',
    'Foundry Grill',
    'Owl Bar',
    'Midway Mercantile',
    'Blue Boar Inn',
    'Back 40 Ranch House Grill',
    'Block Restaurant',
    'Communal',
    'Pizzeria 712',
    'Red Iguana',
    'Slackwater',
    'Sundance Deli',
    'Eliane French Bakery',
    'Rockwell Ice Cream',
    'Harmons',
    'Costco',
    "Smith's",
  ]) {
    assert.match(names, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }

  const ids = (category: (typeof DINING_CATEGORIES)[number]) =>
    DINING_SPOTS.filter((spot) => spot.category === category).map((spot) => spot.id);
  assert.deepEqual(ids('sundance_resort').sort(), ['foundry-grill', 'owl-bar', 'tree-room']);
  assert.deepEqual(ids('midway_heber').sort(), ['back-40', 'blue-boar', 'midway-mercantile']);
  assert.ok(ids('valley_favorites').includes('red-iguana'));
  assert.ok(ids('coffee_bakery').includes('eliane'));
  assert.deepEqual(ids('grocery_provisions').sort(), ['costco-lehi', 'harmons-orem', 'smiths-heber']);
});

test('every spot has a unique id, a real vibe, a Sunday confirm note, and a wish that does not hold a table', () => {
  const ids = DINING_SPOTS.map((spot) => spot.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(DINING_SPOTS.length >= 15, true);

  for (const spot of DINING_SPOTS) {
    assert.ok(DINING_CATEGORIES.includes(spot.category), spot.id);
    assert.ok(spot.vibes.length > 0, spot.id);
    assert.equal(new Set(spot.vibes).size, spot.vibes.length, spot.id);
    for (const vibe of spot.vibes) assert.ok(DINING_VIBES.includes(vibe));
    assert.match(spot.sundayNote, /sunday/i, spot.id);
    assert.match(spot.sundayNote, /confirm/i, spot.id);
    assert.match(spot.noraWish, /does not (hold|place)/, spot.id);
    assert.equal(/\b\d{1,2}:\d{2}\b/.test(`${spot.note} ${spot.sundayNote} ${spot.noraWish}`), false, spot.id);
    assert.equal(diningSpotById(spot.id), spot);
    for (const house of houses) {
      assert.equal(Number.isInteger(spot.minutes[house]), true, spot.id);
      assert.ok(spot.minutes[house] > 0 && spot.minutes[house] < 90, spot.id);
    }
    if (spot.website) {
      assert.match(spot.website, /^https:\/\//);
      assert.equal(/opentable|toasttab|yelp\.com/i.test(spot.website), false, spot.id);
    }
  }
});

test('drive minutes stay anchored to the canyon map and the house catalog', () => {
  const sundance = pin('sundance');
  const riverwoods = pin('riverwoods');
  const deercreek = pin('deercreek');
  const lindon = pin('lindon');
  const slc = TRAVEL_ORIGINS.find((origin) => origin.id === 'slc');
  assert.ok(slc);

  for (const id of ['tree-room', 'foundry-grill', 'owl-bar', 'sundance-deli']) {
    assert.deepEqual(diningSpotById(id)?.minutes, sundance.minutes, id);
  }
  assert.deepEqual(diningSpotById('slackwater')?.minutes, riverwoods.minutes);

  const eliane = diningSpotById('eliane');
  assert.ok(eliane);
  assert.equal(eliane.minutes.river, lindon.minutes.river);
  assert.equal(eliane.minutes.ranch, lindon.minutes.ranch + 2);
  assert.ok(eliane.minutes.lindon > lindon.minutes.lindon);
  assert.ok(eliane.minutes.lindon <= 8);

  for (const id of ['midway-mercantile', 'blue-boar', 'back-40', 'smiths-heber']) {
    const spot = diningSpotById(id);
    assert.ok(spot);
    for (const house of houses) {
      assert.ok(spot.minutes[house] > deercreek.minutes[house], `${id} should sit past Deer Creek from ${house}`);
    }
  }

  const smiths = diningSpotById('smiths-heber');
  const back40 = diningSpotById('back-40');
  assert.ok(smiths && back40);
  for (const house of houses) assert.ok(back40.minutes[house] > smiths.minutes[house]);

  const iguana = diningSpotById('red-iguana');
  assert.ok(iguana);
  for (const house of houses) {
    assert.ok(iguana.minutes[house] <= slc.minutesTo[house]);
    assert.ok(iguana.minutes[house] >= slc.minutesTo[house] - 8);
  }

  assert.match(houseProfile('river').setting, /Vivian Park/);
  assert.match(houseProfile('river').setting, /10 minutes to Sundance/);
  assert.equal(diningSpotById('tree-room')?.minutes.river, 10);
});

test('spots sort by the chosen house, not by a single global distance', () => {
  for (const house of houses) {
    const rows = filterDiningSpots({ house });
    for (let index = 1; index < rows.length; index += 1) {
      const previous = rows[index - 1]!;
      const current = rows[index]!;
      const gap = current.minutes[house] - previous.minutes[house];
      assert.ok(gap >= 0, `${house} sort slipped at ${current.id}`);
      if (gap === 0) assert.ok(previous.name.localeCompare(current.name) <= 0);
    }
  }

  const river = filterDiningSpots({ house: 'river' });
  const lindon = filterDiningSpots({ house: 'lindon' });
  assert.equal(river[0]?.id, 'foundry-grill');
  assert.equal(lindon[0]?.id, 'eliane');
  assert.notEqual(river[0]?.id, lindon[0]?.id);

  const at = (rows: { id: string }[], id: string) => rows.findIndex((spot) => spot.id === id);
  assert.ok(at(river, 'owl-bar') < at(river, 'back-40'));
  assert.ok(at(river, 'back-40') < at(river, 'red-iguana'));
  assert.ok(at(lindon, 'eliane') < at(lindon, 'harmons-orem'));
  assert.ok(at(lindon, 'harmons-orem') < at(lindon, 'tree-room'));

  assert.deepEqual(
    filterDiningSpots({ house: 'river', category: 'grocery_provisions' }).map((spot) => spot.id),
    ['harmons-orem', 'smiths-heber', 'costco-lehi'],
  );
  assert.deepEqual(
    filterDiningSpots({ house: 'lindon', category: 'grocery_provisions' }).map((spot) => spot.id),
    ['harmons-orem', 'costco-lehi', 'smiths-heber'],
  );

  const unscoped = filterDiningSpots();
  assert.equal(unscoped[0]?.id, 'eliane');
  assert.equal(unscoped[1]?.id, 'harmons-orem');
});

test('the closest-house badge follows the shorter planning drive', () => {
  assert.equal(closestHouse(diningSpotById('tree-room')!), 'river');
  assert.equal(closestHouse(diningSpotById('owl-bar')!), 'river');
  assert.equal(closestHouse(diningSpotById('eliane')!), 'lindon');
  assert.equal(closestHouse(diningSpotById('harmons-orem')!), 'lindon');
  assert.equal(closestHouse(diningSpotById('costco-lehi')!), 'lindon');
  assert.equal(closestHouse(diningSpotById('pizzeria-712')!), 'lindon');
  assert.equal(closestHouse(diningSpotById('smiths-heber')!), 'river');
  assert.equal(closestHouse(diningSpotById('back-40')!), 'river');
  assert.equal(closestHouse(diningSpotById('blue-boar')!), 'river');
  assert.equal(closestHouse(diningSpotById('red-iguana')!), 'ranch');
  assert.equal(closestHouse(diningSpotById('slackwater')!), 'ranch');
  assert.equal(closestHouse(diningSpotById('communal')!), 'ranch');

  const slackwater = diningSpotById('slackwater')!;
  assert.ok(slackwater.minutes.river > slackwater.minutes.ranch);
  assert.equal(slackwater.minutes.ranch, pin('riverwoods').minutes.ranch);
});

test('category and vibe filters keep only matching spots', () => {
  assert.deepEqual(
    filterDiningSpots({ house: 'river', category: 'sundance_resort' }).map((spot) => spot.id),
    ['foundry-grill', 'owl-bar', 'tree-room'],
  );
  assert.deepEqual(
    filterDiningSpots({ category: 'sundance_resort', vibe: 'family_kids' }).map((spot) => spot.id),
    ['foundry-grill'],
  );
  assert.deepEqual(
    filterDiningSpots({ house: 'river', category: 'sundance_resort', vibe: 'apres_ski' }).map((spot) => spot.id),
    ['foundry-grill', 'owl-bar'],
  );
  assert.deepEqual(
    filterDiningSpots({ house: 'river', vibe: 'private_catering' }).map((spot) => spot.id),
    ['tree-room', 'blue-boar', 'midway-mercantile', 'red-iguana'],
  );
  assert.deepEqual(
    filterDiningSpots({ house: 'river', vibe: 'date_night' }).map((spot) => spot.id),
    ['owl-bar', 'tree-room', 'block', 'blue-boar', 'communal', 'midway-mercantile'],
  );

  for (const vibe of DINING_VIBES) {
    const rows = filterDiningSpots({ vibe });
    assert.ok(rows.length > 0, vibe);
    for (const spot of rows) assert.ok(spot.vibes.includes(vibe));
    for (const spot of DINING_SPOTS) {
      if (!spot.vibes.includes(vibe)) assert.equal(rows.some((row) => row.id === spot.id), false);
    }
  }

  for (const category of DINING_CATEGORIES) {
    const rows = filterDiningSpots({ category });
    assert.ok(rows.length > 0, category);
    for (const spot of rows) assert.equal(spot.category, category);
  }
});

test('the dinner plan is a Nora wish list with the Sunday disclaimer, and checked ids narrow it', () => {
  const river = buildDiningPlan({ house: 'river', vibe: 'apres_ski' });
  assert.equal(river.house, 'river');
  assert.equal(river.setting, houseProfile('river').setting);
  assert.match(river.setting ?? '', /Vivian Park/);
  assert.equal(river.disclaimer, HOURS_DISCLAIMER);
  assert.ok(river.text.startsWith(HOURS_DISCLAIMER));
  assert.ok(river.text.endsWith(DINING_PLAN_CLOSING));
  assert.match(river.text, /Nora reservation wish list/);
  assert.match(river.text, /Owl Bar/);
  assert.match(river.text, /Foundry Grill/);
  assert.equal(/Tree Room/.test(river.text), false);
  assert.equal(river.noraWishList, noraReservationWishList(river.spots));
  assert.match(river.noraWishList, new RegExp(NORA_WISH_HEADING));

  const checked = buildDiningPlan({
    house: 'lindon',
    category: 'coffee_bakery',
    selectedIds: ['eliane', 'not-a-spot', 'tree-room'],
  });
  assert.deepEqual(checked.spots.map((spot) => spot.id), ['eliane']);
  assert.match(checked.text, /Eliane French Bakery/);
  assert.match(checked.text, /The group checked these tables/);
  assert.equal(/Tree Room/.test(checked.text), false);
  assert.match(checked.text, new RegExp(HOURS_DISCLAIMER));

  const empty = buildDiningPlan({ house: 'ranch', selectedIds: ['not-a-spot'] });
  assert.equal(empty.spots.length, 0);
  assert.match(empty.text, /No tables are on this plan/);
  assert.match(empty.text, /None yet/);
  assert.match(empty.text, new RegExp(HOURS_DISCLAIMER));
  assert.match(empty.setting ?? '', /Lindon/);
});

test('maps links search Google, and directions start at the house address', () => {
  assert.equal(
    googleMapsSearchUrl('Owl Bar, Sundance'),
    'https://www.google.com/maps/search/?api=1&query=Owl+Bar%2C+Sundance',
  );
  const tree = diningSpotById('tree-room');
  assert.ok(tree);
  const directions = diningDirectionsUrl('river', tree);
  assert.match(directions, /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
  assert.match(directions, new RegExp(encodeURIComponent(HOUSE_DESTINATION_QUERY.river).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '|' + 'Vivian'));
  assert.match(directions, /Tree/);
  assert.match(googleMapsSearchUrl(tree.mapsQuery), /maps\/search/);
});

test('the guide and every plan stay free of prices, fake ratings, phones, secrets, and instant booking', () => {
  const plans = houses.flatMap((house) =>
    DINING_VIBES.map((vibe) => buildDiningPlan({ house, vibe }).text),
  );
  const blob = [
    read('src', 'lib', 'canyon-dining.ts'),
    read('src', 'components', 'CanyonDiningGuide.tsx'),
    ...plans,
    buildDiningPlan().text,
  ].join('\n');

  assert.equal(/\$\d/.test(blob), false, 'a price slipped into the guide');
  assert.equal(/\b\d\.\d\s*\/\s*5\b/.test(blob), false);
  assert.equal(/\b(rating|ratings|stars?|reviews?)\b/i.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\b(wi-?fi|door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instant book|reserve now|pay now|book instantly)\b/i.test(blob), false);
  assert.equal(/we'll book|we will book/i.test(blob), false);
});

test('the guide component exposes the bot root, filters, closest-house badge, maps search, and copy action', () => {
  const component = read('src', 'components', 'CanyonDiningGuide.tsx');
  assert.match(component, /data-bot="canyon-dining-guide"/);
  assert.match(component, /data-bot="canyon-dining-disclaimer"/);
  assert.match(component, /data-bot="canyon-dining-closest"/);
  assert.match(component, /data-bot="canyon-dining-maps"/);
  assert.match(component, /data-bot="canyon-dining-copy"/);
  assert.match(component, /Copy dining plan for group/);
  assert.match(component, /Google Maps search/);
  assert.match(component, /Closest house/);
  assert.match(component, /planning drive/);
  assert.match(component, /HOURS_DISCLAIMER/);
  assert.match(component, /googleMapsSearchUrl/);
  assert.match(component, /var\(--uml-/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(component), false);
  assert.equal(
    /\b(bg|text|border|fill|stroke)-(white|black|slate|gray|zinc|neutral|emerald|red|green|blue|amber|yellow)-/.test(
      component,
    ),
    false,
  );
  assert.equal(/Book now|instant book/i.test(component), false);
});
