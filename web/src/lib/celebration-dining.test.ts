import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CelebrationDiningPlanner } from '../components/CelebrationDiningPlanner.tsx';
import { SUNDAY_HOURS_REMINDER, kitchenLine } from './canyon-provisions.ts';
import { houseProfile } from './house-catalog.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  CELEBRATION_BRIEF_CLOSING,
  CELEBRATION_BRIEF_HEADING,
  CELEBRATION_BRIEF_SHARE,
  CELEBRATION_DIETARY_NEEDS,
  CELEBRATION_HOUSES,
  CELEBRATION_MEAL_STYLES,
  CELEBRATION_OCCASIONS,
  CELEBRATION_STORAGE_PREFIX,
  DEFAULT_CELEBRATION_NIGHTS,
  HOST_NAME_LIMIT,
  MAX_CELEBRATION_NIGHTS,
  MENU_NOTE_LIMIT,
  MIN_CELEBRATION_NIGHTS,
  addIsoDays,
  applyOccasionStyles,
  boardHasSunday,
  celebrationBrief,
  celebrationContext,
  celebrationHouseLabel,
  celebrationSleeps,
  celebrationStorageKey,
  celebrationTextViolations,
  clampCelebrationNights,
  clampCelebrationParty,
  createCelebrationBoard,
  defaultMealStyle,
  formatCelebrationDate,
  groundsLine,
  hostShares,
  houseDiningFacts,
  isCelebrationPublic,
  isSunday,
  joinHouseClocks,
  loadCelebrationBoard,
  mealStyleCue,
  parseIsoDate,
  publicMealText,
  resetCelebrationBoard,
  rotationBalance,
  saveCelebrationBoard,
  setArrivalDate,
  setDietaryCount,
  setNights,
  setOccasion,
  setPartySize,
  setSundayShopping,
  slotDate,
  sundayMealRefs,
  updateMealSlot,
  type CelebrationHouse,
  type CelebrationMealStyle,
  type CelebrationOccasion,
  type CelebrationStorage,
} from './celebration-dining.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'celebration-dining.ts');
const ui = read('src', 'components', 'CelebrationDiningPlanner.tsx');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const scopes: CelebrationHouse[] = ['river', 'ranch', 'lindon', 'together'];

function markup(house?: CelebrationHouse) {
  return renderToStaticMarkup(createElement(CelebrationDiningPlanner, house ? { house } : {}));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: CelebrationStorage & { data: Record<string, string> } = {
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

function findSunday(): string {
  for (let offset = 0; offset < 7; offset += 1) {
    const iso = addIsoDays('2026-12-12', offset);
    assert.ok(iso);
    if (isSunday(iso)) return iso;
  }
  throw new Error('expected a Sunday within a week of 2026-12-12');
}

test('sleep counts are the published SLEEPS figures and are not copied as literals', () => {
  assert.equal(celebrationSleeps('river'), SLEEPS.river);
  assert.equal(celebrationSleeps('ranch'), SLEEPS.ranch);
  assert.equal(celebrationSleeps('lindon'), SLEEPS.lindon);
  assert.equal(celebrationSleeps('together'), SLEEPS_TOGETHER);
  assert.equal(celebrationSleeps('together'), SLEEPS.river + SLEEPS.ranch);
  assert.equal(celebrationContext('together').sleeps, SLEEPS.river + SLEEPS.ranch);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.doesNotMatch(lib, /sleeps\s*[:=]\s*\d+/i);
  assert.equal(lib.replace(/\$\{/g, '').replace(/\$\//g, '').includes('$'), false);
  assert.equal(lib.includes('801-'), false);
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.equal(lib.includes('confirm before driving'), false);
  assert.equal(lib.includes('There is no grocery at Vivian Park'), false);
  assert.match(lib, /SUNDAY_HOURS_REMINDER/);
  assert.match(lib, /kitchenLine/);
});

test('kitchen lines and kitchen lists stay on the published house', () => {
  for (const house of scopes) {
    assert.equal(celebrationContext(house).kitchen, kitchenLine(house));
    assert.equal(celebrationHouseLabel(house), celebrationContext(house).label);
  }
  assert.deepEqual(houseDiningFacts('river').kitchenItems, ['Two kitchens', 'Dining for the full group']);
  assert.deepEqual(houseDiningFacts('lindon').kitchenItems, ['Full kitchen', 'Coffee and tea station']);
  assert.deepEqual(houseDiningFacts('ranch').kitchenItems, [
    'Full kitchen with a wide island',
    'Stainless appliances',
    'Dining table for the group',
    'Coffee maker',
    'Dishwasher',
    'Its own bath and kitchenette, apart from the main house.',
  ]);
  assert.match(celebrationContext('river').kitchen, /two kitchens/i);
  assert.match(celebrationContext('river').kitchen, /Vivian Park/);
  assert.match(celebrationContext('ranch').kitchen, /coffee maker/i);
  assert.match(celebrationContext('ranch').kitchen, /dining table/i);
  assert.match(celebrationContext('lindon').kitchen, /coffee and tea station/i);
  assert.doesNotMatch(celebrationContext('river').kitchen, /coffee maker/i);
  assert.doesNotMatch(celebrationContext('lindon').kitchen, /two kitchens/i);
  assert.doesNotMatch(celebrationContext('ranch').kitchen, /two kitchens/i);
  assert.equal(
    celebrationContext('together').setting,
    `${houseProfile('ranch').setting} ${houseProfile('river').setting}`,
  );
});

test('grounds and features do not leak another house', () => {
  assert.deepEqual(houseDiningFacts('river').groundsItems, ['Provo River frontage', 'Hot tub', 'Barrel sauna', 'Fire pit']);
  assert.deepEqual(houseDiningFacts('ranch').groundsItems, [
    'Hot tub under a pergola',
    'Gas fire pit with seating',
    'Fenced yard and lawn',
    'Garden beds',
    'Patio furniture',
  ]);
  assert.deepEqual(houseDiningFacts('lindon').groundsItems, [
    'Private balcony with bistro seating',
    'Covered front porch',
    'Fenced yard',
    'Barbecue grill',
  ]);

  const river = houseDiningFacts('river');
  const ranch = houseDiningFacts('ranch');
  const lindon = houseDiningFacts('lindon');
  assert.deepEqual(river.features, {
    fireplace: true,
    twoKitchens: true,
    grill: false,
    pergola: false,
    barrelSauna: true,
    hotTub: true,
    riverFrontage: true,
    fencedYard: false,
    lawn: false,
    coffee: false,
    diningTable: true,
    island: true,
    cateringKitchen: true,
  });
  assert.deepEqual(ranch.features, {
    fireplace: true,
    twoKitchens: false,
    grill: false,
    pergola: true,
    barrelSauna: false,
    hotTub: true,
    riverFrontage: false,
    fencedYard: true,
    lawn: true,
    coffee: true,
    diningTable: true,
    island: true,
    cateringKitchen: false,
  });
  assert.deepEqual(lindon.features, {
    fireplace: true,
    twoKitchens: false,
    grill: true,
    pergola: false,
    barrelSauna: false,
    hotTub: false,
    riverFrontage: false,
    fencedYard: true,
    lawn: false,
    coffee: true,
    diningTable: false,
    island: false,
    cateringKitchen: false,
  });

  for (const item of river.groundsItems) {
    const outside = houseProfile('river').amenityGroups.find((group) => group.title === 'Outside');
    assert.ok(outside?.items.includes(item), item);
  }
  assert.equal(river.groundsItems.includes('Three EV chargers'), false);
  assert.equal(river.groundsItems.includes('Parking for a crowd'), false);
  assert.equal(lindon.groundsItems.includes('Off-street parking'), false);
  assert.match(river.waterCaution ?? '', /cold and fast/);
  assert.equal(river.waterCaution, houseStay('river').notes.find((note) => /river/i.test(note.title))?.body);
  assert.equal(ranch.waterCaution, null);
  assert.equal(lindon.waterCaution, null);
  assert.match(groundsLine(river), /Barrel sauna/);
  assert.doesNotMatch(groundsLine(river), /pergola|fenced yard|barbecue grill/i);
  assert.match(groundsLine(ranch), /pergola/i);
  assert.match(groundsLine(ranch), /Fenced yard and lawn/);
  assert.doesNotMatch(groundsLine(ranch), /barrel sauna|Provo River|barbecue grill/i);
  assert.match(groundsLine(lindon), /Fenced yard/);
  assert.match(groundsLine(lindon), /Barbecue grill/);
  assert.doesNotMatch(groundsLine(lindon), /pergola|hot tub|barrel sauna|Provo River/i);
  assert.equal(celebrationContext('together').houses.map((row) => row.house).join(','), 'ranch,river');
});

test('clocks come from the stay guide and split only when the houses differ', () => {
  for (const house of houses) {
    assert.equal(celebrationContext(house).checkIn, houseStay(house).checkIn);
    assert.equal(celebrationContext(house).checkOut, houseStay(house).checkOut);
  }
  assert.equal(celebrationContext('together').checkIn, houseStay('ranch').checkIn);
  assert.equal(celebrationContext('together').checkOut, houseStay('river').checkOut);
  assert.equal(
    joinHouseClocks([
      { label: 'The Ranch House', clock: '4:00 PM' },
      { label: 'The River House', clock: '4:00 PM' },
    ]),
    '4:00 PM',
  );
  assert.equal(
    joinHouseClocks([
      { label: 'The Ranch House', clock: '4:00 PM' },
      { label: 'The River House', clock: '5:00 PM' },
    ]),
    'The Ranch House 4:00 PM, The River House 5:00 PM',
  );
  assert.equal(joinHouseClocks([{ label: 'The Ranch House', clock: '4:00 PM $' }]), '');
});

test('occasion, style, and night presets stay on the published menu', () => {
  assert.deepEqual(CELEBRATION_OCCASIONS, [
    'family_reunion',
    'ski_weekend',
    'wedding_gathering',
    'corporate_retreat',
    'holiday_table',
  ]);
  assert.deepEqual(CELEBRATION_MEAL_STYLES, [
    'welcome_grazing',
    'hearth_supper',
    'long_table_dinner',
    'morning_brunch',
    'outdoor_grill',
    'catered_drop_off',
  ]);
  assert.deepEqual(CELEBRATION_DIETARY_NEEDS, ['gluten_free', 'dairy_free', 'vegetarian', 'nut_free', 'kid_friendly']);
  assert.equal(MIN_CELEBRATION_NIGHTS, 2);
  assert.equal(MAX_CELEBRATION_NIGHTS, 5);
  assert.equal(DEFAULT_CELEBRATION_NIGHTS, 3);

  for (const occasion of CELEBRATION_OCCASIONS) {
    for (const nights of [2, 3, 4, 5]) {
      for (let night = 1; night <= nights; night += 1) {
        assert.equal(defaultMealStyle(occasion, 'breakfast', night, nights), 'morning_brunch');
      }
    }
  }
  assert.equal(defaultMealStyle('family_reunion', 'dinner', 1, 4), 'welcome_grazing');
  assert.equal(defaultMealStyle('family_reunion', 'dinner', 2, 4), 'long_table_dinner');
  assert.equal(defaultMealStyle('ski_weekend', 'dinner', 3, 4), 'hearth_supper');
  assert.equal(defaultMealStyle('corporate_retreat', 'dinner', 2, 5), 'catered_drop_off');
  assert.equal(defaultMealStyle('wedding_gathering', 'dinner', 1, 2), 'welcome_grazing');
  assert.equal(defaultMealStyle('wedding_gathering', 'dinner', 2, 2), 'long_table_dinner');
  assert.equal(defaultMealStyle('wedding_gathering', 'dinner', 1, 5), 'welcome_grazing');
  assert.equal(defaultMealStyle('wedding_gathering', 'dinner', 3, 5), 'catered_drop_off');
  assert.equal(defaultMealStyle('wedding_gathering', 'dinner', 5, 5), 'long_table_dinner');
  assert.equal(defaultMealStyle('holiday_table', 'dinner', 1, 3), 'long_table_dinner');
  assert.equal(defaultMealStyle('holiday_table', 'dinner', 3, 3), 'hearth_supper');
});

test('party, nights, and dietary counts stay inside the house', () => {
  assert.equal(clampCelebrationNights(undefined), 3);
  assert.equal(clampCelebrationNights(1), 2);
  assert.equal(clampCelebrationNights(2), 2);
  assert.equal(clampCelebrationNights(5), 5);
  assert.equal(clampCelebrationNights(9), 5);
  assert.equal(clampCelebrationNights(2.8), 2);
  assert.equal(clampCelebrationNights('4'), 4);
  assert.equal(clampCelebrationNights('nope'), 3);
  for (const house of scopes) {
    const sleeps = celebrationSleeps(house);
    assert.equal(clampCelebrationParty(house, undefined), sleeps);
    assert.equal(clampCelebrationParty(house, sleeps + 8), sleeps);
    assert.equal(clampCelebrationParty(house, 0), 1);
    assert.equal(clampCelebrationParty(house, -4), 1);
    assert.equal(clampCelebrationParty(house, 1.9), 1);
  }
  const board = createCelebrationBoard({ house: 'lindon', partySize: 4 });
  assert.equal(board.partySize, 4);
  assert.equal(board.dietary.nut_free, 0);
  const counted = setDietaryCount(board, 'nut_free', 9);
  assert.equal(counted.dietary.nut_free, 4);
  assert.equal(board.dietary.nut_free, 0);
  assert.equal(setDietaryCount(counted, 'gluten_free', '2').dietary.gluten_free, 2);
  assert.equal(setDietaryCount(counted, 'vegetarian', -1).dietary.vegetarian, 0);
  assert.equal(setDietaryCount(counted, 'vegan', 1), counted);
  const shrunk = setPartySize(counted, 2);
  assert.equal(shrunk.partySize, 2);
  assert.equal(shrunk.dietary.nut_free, 2);
  assert.equal(setPartySize(shrunk, SLEEPS.lindon + 3).partySize, SLEEPS.lindon);
});

test('dates, Sunday meals, and the canonical hours line', () => {
  assert.equal(parseIsoDate('2024-02-29'), '2024-02-29');
  assert.equal(parseIsoDate('2026-02-29'), null);
  assert.equal(parseIsoDate('2026-13-01'), null);
  assert.equal(parseIsoDate('12/13/2026'), null);
  assert.equal(parseIsoDate(''), null);
  assert.equal(addIsoDays('2026-12-31', 1), '2027-01-01');
  const sunday = findSunday();
  const saturday = addIsoDays(sunday, -1);
  assert.ok(saturday);
  assert.match(formatCelebrationDate(sunday) ?? '', /^Sunday,/);
  assert.match(formatCelebrationDate(addIsoDays(sunday, 1) ?? '') ?? '', /^Monday,/);
  assert.equal(slotDate(null, 1, 'dinner'), null);
  assert.equal(slotDate(saturday, 1, 'dinner'), saturday);
  assert.equal(slotDate(saturday, 1, 'breakfast'), sunday);

  const clear = createCelebrationBoard({ house: 'ranch', arrivalDate: saturday, nights: 2 });
  assert.equal(boardHasSunday(clear), true);
  const refs = sundayMealRefs(clear);
  assert.equal(refs.some((line) => line.includes('Night 1') && line.includes('breakfast')), true);
  assert.equal(refs.some((line) => line.includes('Night 2') && line.includes('Evening dinner')), true);
  assert.equal(refs.some((line) => line.includes('Night 1') && line.includes('Arrival dinner')), false);

  const monday = addIsoDays(sunday, 1);
  assert.ok(monday);
  const weekday = createCelebrationBoard({ house: 'ranch', arrivalDate: monday, nights: 2 });
  assert.equal(boardHasSunday(weekday), false);
  assert.equal(celebrationBrief(weekday).includes(SUNDAY_HOURS_REMINDER), false);

  const shopping = setSundayShopping(weekday, true);
  assert.equal(boardHasSunday(shopping), true);
  assert.equal(celebrationBrief(shopping).split(SUNDAY_HOURS_REMINDER).length - 1, 1);
  assert.match(celebrationBrief(shopping), /Sunday shopping is on this board/);

  const prep = updateMealSlot(weekday, 2, 'breakfast', { sundayPrep: true });
  assert.equal(boardHasSunday(prep), true);
  assert.match(sundayMealRefs(prep).join('\n'), /Night 2 Checkout breakfast/);
  assert.equal(celebrationBrief(prep).split(SUNDAY_HOURS_REMINDER).length - 1, 1);
  assert.equal(setArrivalDate(shopping, '2026-02-29').arrivalDate, null);
  assert.equal(setArrivalDate(shopping, sunday).arrivalDate, sunday);
});

test('meal cues quote the listing that owns the amenity', () => {
  const riverGrill = mealStyleCue('river', 'outdoor_grill');
  const ranchGrill = mealStyleCue('ranch', 'outdoor_grill');
  const lindonGrill = mealStyleCue('lindon', 'outdoor_grill');
  const togetherGrill = mealStyleCue('together', 'outdoor_grill');
  assert.match(riverGrill, /does not name a barbecue grill/i);
  assert.match(riverGrill, /Barrel sauna/);
  assert.doesNotMatch(riverGrill, /Barbecue grill|pergola|Fenced yard/);
  assert.match(ranchGrill, /does not name a barbecue grill/i);
  assert.match(ranchGrill, /pergola/i);
  assert.doesNotMatch(ranchGrill, /Barrel sauna|Barbecue grill/);
  assert.match(lindonGrill, /Barbecue grill/);
  assert.doesNotMatch(lindonGrill, /does not name a barbecue grill/i);
  assert.match(togetherGrill, /does not name a barbecue grill/i);
  assert.match(togetherGrill, /Barrel sauna/);
  assert.match(togetherGrill, /pergola/i);
  assert.doesNotMatch(togetherGrill, /Barbecue grill/);

  assert.match(mealStyleCue('river', 'catered_drop_off'), /second kitchen/i);
  assert.match(mealStyleCue('river', 'catered_drop_off'), /catering/i);
  assert.match(mealStyleCue('ranch', 'catered_drop_off'), /does not place an order/i);
  assert.doesNotMatch(mealStyleCue('ranch', 'catered_drop_off'), /recreation wing/i);
  assert.match(mealStyleCue('together', 'catered_drop_off'), /recreation wing/i);
  assert.match(mealStyleCue('together', 'catered_drop_off'), /does not place an order/i);

  assert.match(mealStyleCue('river', 'morning_brunch'), /does not name a coffee maker/i);
  assert.match(mealStyleCue('ranch', 'morning_brunch'), /Coffee maker/);
  assert.match(mealStyleCue('lindon', 'morning_brunch'), /Coffee and tea station/);
  assert.match(mealStyleCue('river', 'long_table_dinner'), /Dining for the full group/);
  assert.match(mealStyleCue('ranch', 'long_table_dinner'), /Dining table for the group/);
  assert.match(mealStyleCue('lindon', 'long_table_dinner'), /seating the listing already has/i);
  assert.match(mealStyleCue('ranch', 'hearth_supper'), /brick fireplace/i);
  assert.match(mealStyleCue('lindon', 'hearth_supper'), /Stone fireplace/);
  assert.match(mealStyleCue('river', 'hearth_supper'), /fireplace/i);
  assert.doesNotMatch(mealStyleCue('ranch', 'hearth_supper'), /barrel sauna|Stone fireplace/i);
  assert.match(mealStyleCue('ranch', 'welcome_grazing'), /wide island/i);
  assert.match(mealStyleCue('lindon', 'welcome_grazing'), /Full kitchen/);
});

test('the brief is shareable, public, and house-specific', () => {
  for (const house of scopes) {
    for (const occasion of CELEBRATION_OCCASIONS) {
      for (const nights of [2, 3, 4, 5]) {
        const board = createCelebrationBoard({
          house,
          occasion,
          nights,
          partySize: 4,
          sundayShopping: true,
          dietary: { gluten_free: 1, dairy_free: 0, vegetarian: 2, nut_free: 1, kid_friendly: 3 },
        });
        const text = celebrationBrief(board);
        assert.deepEqual(celebrationTextViolations(text), [], `${house} ${occasion} ${nights}`);
        assert.equal(text.split(SUNDAY_HOURS_REMINDER).length - 1, 1);
        assert.match(text, new RegExp(`Sleeps ${celebrationSleeps(house)}`));
        assert.match(text, /Party: 4 of/);
        assert.match(text, /Gluten free: 1/);
        assert.match(text, /Kid friendly: 3/);
        assert.match(text, /One guest can count in more than one row/);
        assert.equal(text.startsWith(CELEBRATION_BRIEF_HEADING), true);
        assert.match(text, new RegExp(CELEBRATION_BRIEF_CLOSING));
        assert.match(text, new RegExp(CELEBRATION_BRIEF_SHARE));
      }
    }
  }

  const river = celebrationBrief(createCelebrationBoard({ house: 'river' }));
  const ranch = celebrationBrief(createCelebrationBoard({ house: 'ranch' }));
  const lindon = celebrationBrief(createCelebrationBoard({ house: 'lindon' }));
  const together = celebrationBrief(createCelebrationBoard({ house: 'together' }));
  assert.match(river, /Barrel sauna/);
  assert.match(river, /Provo River/);
  assert.match(river, /cold and fast/);
  assert.match(river, /two kitchens/i);
  assert.doesNotMatch(river, /pergola|fenced yard|barbecue grill|casita|aquatics|stone fireplace|coffee and tea station/i);
  assert.doesNotMatch(river, /wi-?fi/i);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Wi-Fi/);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.match(ranch, /Coffee maker/);
  assert.match(ranch, /kitchenette/i);
  assert.doesNotMatch(ranch, /barrel sauna|Provo River|Vivian Park|two kitchens|barbecue grill|stone fireplace/i);
  assert.doesNotMatch(ranch, /cold and fast/);
  assert.match(lindon, /Barbecue grill/);
  assert.match(lindon, /Fenced yard/);
  assert.match(lindon, /Coffee and tea station/);
  assert.doesNotMatch(lindon, /pergola|hot tub|barrel sauna|Provo River|two kitchens|Vivian|kitchenette/i);
  assert.match(together, /pergola/i);
  assert.match(together, /Barrel sauna/);
  assert.match(together, /Coffee maker/);
  assert.match(together, /does not name a coffee maker/i);
  assert.doesNotMatch(together, /Barbecue grill|Stone fireplace|Aquatics|Coffee and tea station|bistro/i);
  assert.match(together, /cold and fast/);
});

test('host notes, styles, and fairness edits stay immutable', () => {
  assert.equal(isCelebrationPublic('Roast chicken'), true);
  assert.equal(isCelebrationPublic('Tray $'), false);
  assert.equal(publicMealText('  The   Parkers  ', HOST_NAME_LIMIT), 'The Parkers');
  assert.equal(publicMealText('Tray $', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('Call 801-555-0100', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('The door code is hidden', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('Fast Wi-Fi', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('The password is alpine', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('Please Book now', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('instantly book the table', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('pay now', MENU_NOTE_LIMIT), '');
  assert.equal(publicMealText('a'.repeat(MENU_NOTE_LIMIT + 40), MENU_NOTE_LIMIT).length, MENU_NOTE_LIMIT);

  const board = createCelebrationBoard({ house: 'river', nights: 2 });
  const named = updateMealSlot(board, 1, 'dinner', { host: '  The Parkers ', note: 'Roast chicken', style: 'outdoor_grill' });
  assert.equal(board.rotation[0]?.dinner.host, '');
  assert.notEqual(named, board);
  assert.equal(named.rotation[0]?.dinner.host, 'The Parkers');
  assert.equal(named.rotation[0]?.dinner.note, 'Roast chicken');
  assert.equal(named.rotation[0]?.dinner.style, 'outdoor_grill');
  assert.equal(updateMealSlot(board, 9, 'dinner', { host: 'Ada' }), board);
  assert.equal(updateMealSlot(board, 1, 'lunch', { host: 'Ada' }), board);
  const secret = updateMealSlot(board, 1, 'breakfast', { note: 'wifi password 801-555-0199 and Book now' });
  assert.equal(secret.rotation[0]?.breakfast.note, '');
  assert.equal(celebrationTextViolations(celebrationBrief(secret)).length, 0);

  const kept = setNights(
    updateMealSlot(createCelebrationBoard({ house: 'ranch', nights: 2 }), 2, 'dinner', { host: 'The Kims', style: 'outdoor_grill' }),
    4,
  );
  assert.equal(kept.nights, 4);
  assert.equal(kept.rotation[1]?.dinner.host, 'The Kims');
  assert.equal(kept.rotation[1]?.dinner.style, 'outdoor_grill');
  assert.equal(kept.rotation[3]?.dinner.host, '');
  assert.equal(kept.rotation[3]?.dinner.style, defaultMealStyle('family_reunion', 'dinner', 4, 4));
  const trimmed = setNights(kept, 2);
  assert.equal(trimmed.rotation.length, 2);
  assert.equal(trimmed.rotation[1]?.dinner.host, 'The Kims');

  const ski = setOccasion(named, 'ski_weekend');
  assert.equal(ski.rotation[0]?.dinner.host, 'The Parkers');
  assert.equal(ski.rotation[0]?.dinner.note, 'Roast chicken');
  assert.equal(ski.rotation[0]?.dinner.style, 'hearth_supper');
  assert.equal(ski.rotation[0]?.breakfast.style, 'morning_brunch');
  assert.equal(setOccasion(ski, 'ski_weekend'), ski);
  assert.equal(setOccasion(ski, 'not-an-occasion'), ski);
  const styled = applyOccasionStyles({ ...ski, occasion: 'corporate_retreat' });
  assert.equal(styled.rotation[0]?.dinner.style, 'catered_drop_off');
  assert.equal(styled.rotation[0]?.dinner.host, 'The Parkers');

  let even = createCelebrationBoard({ house: 'lindon', nights: 2 });
  even = updateMealSlot(even, 1, 'dinner', { host: 'Ada' });
  even = updateMealSlot(even, 2, 'dinner', { host: 'ada' });
  even = updateMealSlot(even, 1, 'breakfast', { host: 'Bea' });
  even = updateMealSlot(even, 2, 'breakfast', { host: 'Bea' });
  const shares = hostShares(even);
  assert.equal(shares.find((row) => row.host === 'Ada')?.meals, 2);
  assert.equal(shares.find((row) => row.host === 'Bea')?.meals, 2);
  assert.equal(rotationBalance(even).even, true);

  const uneven = updateMealSlot(even, 1, 'breakfast', { host: 'Ada' });
  assert.equal(hostShares(uneven).find((row) => row.host === 'Ada')?.meals, 3);
  assert.equal(hostShares(uneven).find((row) => row.host === 'Bea')?.meals, 1);
  assert.equal(rotationBalance(uneven).even, false);
  assert.match(rotationBalance(uneven).line, /uneven/i);
  assert.match(rotationBalance(createCelebrationBoard({ house: 'river' })).line, /Name a host family/);
  const solo = updateMealSlot(createCelebrationBoard({ house: 'river', nights: 2 }), 1, 'dinner', { host: 'Ada' });
  assert.match(rotationBalance(solo).line, /One host family/);
});

test('storage is per house, tolerant of bad data, and reset clears the key', () => {
  assert.equal(CELEBRATION_STORAGE_PREFIX, 'uml-celebration-dining-v1');
  for (const house of CELEBRATION_HOUSES) {
    assert.equal(celebrationStorageKey(house), `uml-celebration-dining-v1:${house}`);
  }
  const store = memory();
  const river = updateMealSlot(createCelebrationBoard({ house: 'river', nights: 3, partySize: 6 }), 1, 'dinner', {
    host: 'The Parkers',
    note: 'Soup',
    sundayPrep: true,
  });
  const withDiet = setDietaryCount(setSundayShopping(river, true), 'nut_free', 2);
  saveCelebrationBoard(store, withDiet);
  saveCelebrationBoard(store, updateMealSlot(createCelebrationBoard({ house: 'ranch' }), 1, 'breakfast', { host: 'The Kims' }));
  const loaded = loadCelebrationBoard(store, 'river');
  assert.equal(loaded.house, 'river');
  assert.equal(loaded.partySize, 6);
  assert.equal(loaded.sundayShopping, true);
  assert.equal(loaded.dietary.nut_free, 2);
  assert.equal(loaded.rotation[0]?.dinner.host, 'The Parkers');
  assert.equal(loaded.rotation[0]?.dinner.note, 'Soup');
  assert.equal(loaded.rotation[0]?.dinner.sundayPrep, true);
  assert.equal(loadCelebrationBoard(store, 'ranch').rotation[0]?.breakfast.host, 'The Kims');
  assert.equal(loadCelebrationBoard(store, 'lindon').house, 'lindon');
  assert.equal(loadCelebrationBoard(store, 'lindon').rotation[0]?.dinner.host, '');
  assert.equal(store.data['uml-celebration-dining-v1:river']?.includes('$'), false);

  store.data['uml-celebration-dining-v1:river'] = '{';
  assert.equal(loadCelebrationBoard(store, 'river').rotation[0]?.dinner.host, '');
  store.data['uml-celebration-dining-v1:river'] = JSON.stringify({ v: 1, house: 'ranch', rotation: [] });
  assert.equal(loadCelebrationBoard(store, 'river').house, 'river');
  store.data['uml-celebration-dining-v1:river'] = JSON.stringify({ v: 2, house: 'river' });
  assert.equal(loadCelebrationBoard(store, 'river').partySize, SLEEPS.river);
  store.data['uml-celebration-dining-v1:river'] = JSON.stringify({
    v: 1,
    house: 'river',
    partySize: 500,
    dietary: { nut_free: 80, gluten_free: '3' },
    rotation: [{ dinner: { host: 'Ada $', style: 'outdoor_grill', note: 'Fruit', sundayPrep: true } }],
  });
  const repaired = loadCelebrationBoard(store, 'river');
  assert.equal(repaired.partySize, SLEEPS.river);
  assert.equal(repaired.dietary.nut_free, SLEEPS.river);
  assert.equal(repaired.dietary.gluten_free, 3);
  assert.equal(repaired.rotation[0]?.dinner.host, '');
  assert.equal(repaired.rotation[0]?.dinner.style, 'outdoor_grill');
  assert.equal(repaired.rotation[0]?.dinner.note, 'Fruit');
  assert.equal(repaired.rotation.length, DEFAULT_CELEBRATION_NIGHTS);

  store.data['uml-celebration-dining-v1:ranch'] = 'x'.repeat(20001);
  assert.equal(loadCelebrationBoard(store, 'ranch').house, 'ranch');
  assert.equal(loadCelebrationBoard(store, 'ranch').rotation[0]?.breakfast.host, '');

  const thrown: CelebrationStorage = {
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
  assert.equal(loadCelebrationBoard(thrown, 'river').house, 'river');
  assert.doesNotThrow(() => saveCelebrationBoard(thrown, createCelebrationBoard({ house: 'river' })));
  const fresh = resetCelebrationBoard(thrown, 'lindon');
  assert.equal(fresh.house, 'lindon');
  assert.equal(fresh.partySize, SLEEPS.lindon);
  assert.equal(fresh.nights, DEFAULT_CELEBRATION_NIGHTS);
  assert.equal(fresh.sundayShopping, false);
  assert.equal(fresh.arrivalDate, null);

  saveCelebrationBoard(store, withDiet);
  const reset = resetCelebrationBoard(store, 'river');
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, celebrationStorageKey('river')), false);
  assert.equal(reset.rotation[0]?.dinner.host, '');
  assert.equal(loadCelebrationBoard(store, 'ranch').rotation[0]?.breakfast.host, '');
  assert.equal(loadCelebrationBoard(undefined, 'river').house, 'river');
  assert.doesNotThrow(() => saveCelebrationBoard(undefined, createCelebrationBoard({ house: 'river' })));
});

test('the planner renders both themes from tokens and the published house', () => {
  assert.match(ui, /data-bot="celebration-dining-planner"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /alpine-pine fresh-snow/);
  assert.match(ui, /loadCelebrationBoard\(window\.localStorage/);
  assert.match(ui, /saveCelebrationBoard\(window\.localStorage/);
  assert.match(ui, /resetCelebrationBoard\(window\.localStorage/);
  assert.match(ui, /\.select\(\)/);
  assert.equal(ui.replace(/\$\{/g, '').replace(/\$\//g, '').includes('$'), false);
  assert.equal(ui.includes('801-'), false);
  assert.doesNotMatch(ui, /book now|instantly book|pay now/i);
  assert.equal(ui.includes('confirm before driving'), false);
  assert.doesNotMatch(ui, /barrel sauna|pergola|fenced yard|barbecue grill/i);

  const open = markup();
  assert.match(open, /data-bot="celebration-dining-planner"/);
  assert.match(open, /data-house="river"/);
  assert.match(open, /data-controlled="no"/);
  assert.match(open, /data-bot="celebration-dining-house-lindon"/);
  assert.match(open, /data-sunday="no"/);
  assert.doesNotMatch(open, /confirm before driving/);
  assert.match(open, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(open, /data-bot="celebration-dining-night-3"/);
  assert.doesNotMatch(open, /data-bot="celebration-dining-night-4"/);

  const river = markup('river');
  const ranch = markup('ranch');
  const lindon = markup('lindon');
  const together = markup('together');
  assert.match(river, /data-controlled="yes"/);
  assert.doesNotMatch(ranch, /data-bot="celebration-dining-house-river"/);
  assert.match(river, new RegExp(`Sleeps ${SLEEPS.river}`));
  assert.match(ranch, new RegExp(`data-sleeps="${SLEEPS.ranch}"`));
  assert.match(lindon, new RegExp(`data-sleeps="${SLEEPS.lindon}"`));
  assert.match(together, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));
  assert.match(river, new RegExp(houseStay('river').checkIn));
  assert.match(river, /Barrel sauna/);
  assert.match(river, /Provo River/);
  assert.doesNotMatch(river, /pergola|fenced yard|barbecue grill|wi-?fi|801-|\$|book now|pay now/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.doesNotMatch(ranch, /barrel sauna|Provo River|barbecue grill|\$/i);
  assert.match(lindon, /Barbecue grill/);
  assert.match(lindon, /Fenced yard/);
  assert.doesNotMatch(lindon, /pergola|hot tub|barrel sauna|Provo River|\$/i);
  assert.match(together, /pergola/i);
  assert.match(together, /Barrel sauna/);
  assert.doesNotMatch(together, /Barbecue grill|bistro|\$/i);
  for (const html of [river, ranch, lindon, together]) {
    assert.match(html, /font-display/);
    assert.match(html, /Group meal rotation/);
    assert.match(html, /data-bot="celebration-dining-copy"/);
    assert.match(html, /data-bot="celebration-dining-reset"/);
    assert.match(html, /data-bot="celebration-dining-brief"/);
    assert.deepEqual(celebrationTextViolations(html), []);
  }
});

test('unknown houses fall back to the River House board', () => {
  const board = createCelebrationBoard({ house: 'cabin', nights: 9, occasion: 'gala' });
  assert.equal(board.house, 'river');
  assert.equal(board.nights, 5);
  assert.equal(board.occasion, 'family_reunion');
  assert.equal(board.partySize, SLEEPS.river);
  assert.equal(board.rotation.length, 5);
  const occasion: CelebrationOccasion = 'holiday_table';
  const style: CelebrationMealStyle = 'hearth_supper';
  assert.equal(defaultMealStyle(occasion, 'dinner', 5, 5), style);
});
