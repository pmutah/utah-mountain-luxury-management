import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TraditionKeeperStudio } from '../components/TraditionKeeperStudio.tsx';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  CAPTAIN_LIMIT,
  MAX_CUSTOM_TRADITIONS,
  MAX_TRADITION_DAY,
  MAX_TRADITION_STORAGE_CHARS,
  MIN_TRADITION_DAY,
  NOTE_LIMIT,
  TITLE_LIMIT,
  TOGETHER_PAIRING,
  TRADITION_COPY_LABEL,
  TRADITION_HOUSES,
  TRADITION_OCCASIONS,
  TRADITION_RETURN_LINE,
  TRADITION_RUN_HEADING,
  TRADITION_SIGNATURE_KEYS,
  TRADITION_STORAGE_PREFIX,
  TRADITION_WINDOWS,
  addCustomTradition,
  clampTraditionDay,
  createTraditionBoard,
  formatQuietHoursClock,
  formatTraditionRun,
  loadTraditionBoard,
  moveTradition,
  removeCustomTradition,
  resetToStarterTraditions,
  resetTraditionBoard,
  saveTraditionBoard,
  scrubTraditionText,
  setTraditionCaptain,
  setTraditionDay,
  setTraditionNote,
  setTraditionOccasion,
  setTraditionWindow,
  sortTraditions,
  toggleTraditionEnabled,
  toggleTraditionStatus,
  traditionContext,
  traditionLede,
  traditionPlaceFacts,
  traditionPlaces,
  traditionRunViolations,
  traditionSleeps,
  traditionStorageKey,
  traditionTextViolations,
  type TraditionHouse,
  type TraditionSignatureKey,
  type TraditionStorage,
} from './tradition-keeper.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'tradition-keeper.ts');
const ui = read('src', 'components', 'TraditionKeeperStudio.tsx');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const scopes: TraditionHouse[] = ['river', 'ranch', 'lindon', 'together'];

function markup(house?: TraditionHouse) {
  return renderToStaticMarkup(createElement(TraditionKeeperStudio, house ? { house } : {}));
}

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: TraditionStorage & { data: Record<string, string>; raw: () => string } = {
    data,
    raw() {
      return JSON.stringify(data);
    },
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

function moment(house: TraditionHouse, key: TraditionSignatureKey) {
  return createTraditionBoard({ house }).moments.find((item) => item.signatureKey === key);
}

test('sleep counts, clocks, and storage keys stay on the published houses', () => {
  assert.equal(traditionSleeps('river'), SLEEPS.river);
  assert.equal(traditionSleeps('ranch'), SLEEPS.ranch);
  assert.equal(traditionSleeps('lindon'), SLEEPS.lindon);
  assert.equal(traditionSleeps('together'), SLEEPS_TOGETHER);
  assert.equal(traditionSleeps('together'), SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(traditionSleeps('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(traditionPlaces('together'), ['river', 'ranch']);
  assert.equal(traditionPlaces('lindon').includes('ranch'), false);
  assert.equal(TRADITION_STORAGE_PREFIX, 'uml-tradition-keeper-v1');
  for (const house of TRADITION_HOUSES) {
    assert.equal(traditionStorageKey(house), `uml-tradition-keeper-v1:${house}`);
  }
  assert.equal(MIN_TRADITION_DAY, 1);
  assert.equal(MAX_TRADITION_DAY, 7);
  assert.deepEqual([...TRADITION_OCCASIONS], [
    'family_reunion',
    'wedding_weekend',
    'annual_ski_week',
    'milestone_birthday',
    'friends_retreat',
  ]);
  assert.deepEqual([...TRADITION_WINDOWS], ['morning', 'afternoon', 'golden_hour', 'evening']);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.match(lib, /quietHoursSentence/);
  assert.match(lib, /houseStay/);
  assert.match(lib, /houseProfile/);
  assert.doesNotMatch(lib, /sleeps\s*[:=]\s*\d+/i);
  assert.equal(lib.replace(/\$\{/g, '').replace(/\$\//g, '').includes('$'), false);
  assert.equal(lib.includes('801-'), false);
  assert.equal(lib.includes('435-'), false);
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.equal(ui.replace(/\$\{/g, '').replace(/\$\//g, '').includes('$'), false);
  assert.equal(ui.includes('801-'), false);
  assert.equal(ui.includes('435-'), false);
  assert.doesNotMatch(ui, /book now|instantly book|instant book|pay now|reserve now/i);
  assert.match(ui, /data-bot="tradition-keeper-studio"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /TRADITION_COPY_LABEL/);
  assert.match(lib, /Copy Group Tradition Run-of-Show/);
});

test('published place facts match the catalog and the stay guide', () => {
  for (const house of houses) {
    const facts = traditionPlaceFacts(house);
    assert.equal(facts.sleeps, SLEEPS[house]);
    assert.equal(facts.quietHours, quietHoursSentence(house));
    assert.equal(facts.checkIn, houseStay(house).checkIn);
    assert.equal(facts.checkOut, houseStay(house).checkOut);
    assert.equal(facts.checkIn, '4:00 PM');
    assert.equal(facts.checkOut, '11:00 AM');
    assert.match(facts.quietHours, /10 PM/);
    assert.match(facts.quietHours, /6 AM/);
    assert.equal(formatQuietHoursClock(facts.quietHours), '10:00 PM \u2013 6:00 AM');
  }
  const river = traditionPlaceFacts('river');
  assert.equal(river.hasSauna, true);
  assert.equal(river.hasHotTub, true);
  assert.equal(river.hasRiver, true);
  assert.equal(river.hasGameGarage, true);
  assert.equal(river.hasMainLodge, true);
  assert.equal(river.hasPergola, false);
  assert.equal(river.hasCasita, false);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Barrel sauna/);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Heated game garage/);

  const ranch = traditionPlaceFacts('ranch');
  assert.equal(ranch.hasSauna, false);
  assert.equal(ranch.hasHotTub, true);
  assert.equal(ranch.hasPergola, true);
  assert.equal(ranch.hasRiver, false);
  assert.equal(ranch.hasGameRoom, true);
  assert.equal(ranch.hasCasita, true);
  assert.equal(ranch.hasCoffee, true);
  assert.equal(ranch.hasLawn, true);
  assert.equal(ranch.hasStoneFireplace, false);

  const lindon = traditionPlaceFacts('lindon');
  assert.equal(lindon.hasSauna, false);
  assert.equal(lindon.hasHotTub, false);
  assert.equal(lindon.hasPergola, false);
  assert.equal(lindon.hasStoneFireplace, true);
  assert.equal(lindon.hasPorch, true);
  assert.equal(lindon.hasBalcony, true);
  assert.equal(lindon.hasFencedYard, true);
  assert.equal(lindon.hasGrill, true);
});

test('signature cards are house-accurate and quiet hours fence the evening heat', () => {
  assert.equal(createTraditionBoard({ house: 'river' }).moments.length, 4);
  assert.equal(createTraditionBoard({ house: 'ranch' }).moments.length, 4);
  assert.equal(createTraditionBoard({ house: 'lindon' }).moments.length, 3);
  assert.equal(createTraditionBoard({ house: 'together' }).moments.length, 8);
  assert.equal(TRADITION_SIGNATURE_KEYS.length, 11);

  const portrait = moment('river', 'river-portrait');
  const hearth = moment('river', 'river-hearth');
  const garage = moment('river', 'river-garage');
  const thermal = moment('river', 'river-thermal');
  assert.equal(portrait?.title, 'Provo Riverbank golden-hour family portrait');
  assert.equal(portrait?.window, 'golden_hour');
  assert.equal(portrait?.day, 1);
  assert.match(portrait?.note ?? '', /Provo River frontage/);
  assert.match(portrait?.note ?? '', /cold and fast/);
  assert.equal(hearth?.title, 'Main Lodge hearth welcome toast');
  assert.match(hearth?.note ?? '', /Main Lodge/);
  assert.match(hearth?.note ?? '', /Great room with a fireplace/);
  assert.equal(garage?.title, 'Heated Game Garage tournament night');
  assert.match(garage?.note ?? '', /Heated game garage/);
  assert.equal(thermal?.title, 'Thermal barrel-sauna and hot-tub recovery hour');
  assert.equal(thermal?.window, 'evening');
  assert.match(thermal?.note ?? '', /Barrel sauna/);
  assert.match(thermal?.note ?? '', /Hot tub/);
  assert.match(thermal?.note ?? '', /before quiet hours/i);
  assert.ok(thermal?.note.includes(quietHoursSentence('river')));

  const lawn = moment('ranch', 'ranch-portrait');
  const games = moment('ranch', 'ranch-games');
  const stars = moment('ranch', 'ranch-stars');
  const coffee = moment('ranch', 'ranch-coffee');
  assert.equal(lawn?.title, 'Wide lawn and pergola sunset portrait');
  assert.equal(lawn?.window, 'golden_hour');
  assert.match(lawn?.note ?? '', /Fenced yard and lawn/);
  assert.match(lawn?.note ?? '', /timber pergola/i);
  assert.equal(games?.title, 'Game Room evening tournament');
  assert.match(games?.note ?? '', /Pool table/);
  assert.equal(stars?.title, 'Pergola hot-tub stargazing unwind');
  assert.match(stars?.note ?? '', /Hot tub under a pergola/);
  assert.match(stars?.note ?? '', /hot tub cover/i);
  assert.equal(coffee?.title, 'Quiet detached-casita morning coffee');
  assert.equal(coffee?.window, 'morning');
  assert.match(coffee?.note ?? '', /detached casita/i);
  assert.match(coffee?.note ?? '', /after quiet hours/i);
  assert.match(coffee?.note ?? '', /Coffee maker/);
  for (const card of [lawn, games, stars, coffee]) {
    assert.doesNotMatch(card?.note ?? '', /sauna|riverbank|provo river|river frontage/i);
  }

  const stone = moment('lindon', 'lindon-hearth');
  const porch = moment('lindon', 'lindon-portrait');
  const yard = moment('lindon', 'lindon-yard');
  assert.equal(stone?.title, 'Stone fireplace welcome toast');
  assert.match(stone?.note ?? '', /Stone fireplace/);
  assert.equal(porch?.title, 'Covered front porch and balcony golden-hour portrait');
  assert.equal(porch?.window, 'golden_hour');
  assert.match(porch?.note ?? '', /Covered front porch/);
  assert.match(porch?.note ?? '', /Private balcony with bistro seating/);
  assert.equal(yard?.title, 'Fenced backyard barbecue and lawn games');
  assert.equal(yard?.window, 'afternoon');
  assert.match(yard?.note ?? '', /Barbecue grill/);
  assert.match(yard?.note ?? '', /Fenced yard/);
  assert.match(yard?.note ?? '', /lawn games/i);
  for (const card of [stone, porch, yard]) {
    assert.doesNotMatch(card?.note ?? '', /sauna|hot tub|hot-tub|pergola/i);
  }

  const together = createTraditionBoard({ house: 'together' });
  assert.equal(together.moments.some((item) => item.place === 'lindon'), false);
  assert.deepEqual(
    [...new Set(together.moments.map((item) => item.place))].sort(),
    ['ranch', 'river'],
  );
  assert.equal(traditionLede('together'), TOGETHER_PAIRING);
  assert.match(TOGETHER_PAIRING, /barrel sauna stays at the River House/i);
  assert.match(TOGETHER_PAIRING, /hot tub under the pergola stays at the Ranch House/i);
});

test('occasion presets move signature days and keep the captain', () => {
  const reunion = moment('river', 'river-thermal');
  const ski = createTraditionBoard({ house: 'river', occasion: 'annual_ski_week' }).moments.find(
    (item) => item.signatureKey === 'river-thermal',
  );
  const friends = createTraditionBoard({ house: 'river', occasion: 'friends_retreat' }).moments.find(
    (item) => item.signatureKey === 'river-garage',
  );
  const wedding = createTraditionBoard({ house: 'river', occasion: 'wedding_weekend' }).moments.find(
    (item) => item.signatureKey === 'river-portrait',
  );
  assert.equal(reunion?.day, 2);
  assert.equal(ski?.day, 1);
  assert.equal(ski?.window, 'evening');
  assert.equal(friends?.day, 1);
  assert.equal(wedding?.day, 2);
  assert.equal(createTraditionBoard({ house: 'lindon', occasion: 'milestone_birthday' }).moments.every((item) => item.day === 1), true);

  let board = createTraditionBoard({ house: 'river' });
  const id = board.moments.find((item) => item.signatureKey === 'river-thermal')?.id ?? '';
  board = setTraditionCaptain(board, id, 'Sam');
  board = setTraditionOccasion(board, 'annual_ski_week');
  const next = board.moments.find((item) => item.signatureKey === 'river-thermal');
  assert.equal(board.occasion, 'annual_ski_week');
  assert.equal(next?.day, 1);
  assert.equal(next?.captain, 'Sam');
  assert.equal(setTraditionOccasion(board, 'prom'), board);
  assert.equal(createTraditionBoard({ house: 'moab' }).house, 'river');
  assert.equal(createTraditionBoard().occasion, 'family_reunion');
});

test('days, windows, status, and order can be changed without dropping starters', () => {
  const board = createTraditionBoard({ house: 'lindon' });
  const sorted = sortTraditions(board.moments);
  const first = sorted[0];
  const second = sorted[1];
  assert.ok(first && second);
  assert.equal(moveTradition(board, first.id, 'earlier'), board);
  const moved = moveTradition(board, first.id, 'later');
  const next = sortTraditions(moved.moments);
  assert.equal(next[0]?.id, second.id);
  assert.equal(next[1]?.id, first.id);
  assert.equal(moved.moments.length, board.moments.length);

  const id = first.id;
  assert.equal(setTraditionDay(board, id, 0), board);
  assert.equal(setTraditionDay(board, id, 99).moments.find((item) => item.id === id)?.day, 7);
  assert.equal(setTraditionDay(board, id, 'nope'), board);
  assert.equal(clampTraditionDay('3'), 3);
  assert.equal(clampTraditionDay(0), 1);
  assert.equal(clampTraditionDay(8), 7);
  assert.equal(setTraditionWindow(board, id, 'midnight'), board);
  assert.equal(setTraditionWindow(board, id, 'morning').moments.find((item) => item.id === id)?.window, 'morning');

  const done = toggleTraditionStatus(board, id);
  assert.equal(done.moments.find((item) => item.id === id)?.status, 'done');
  assert.match(formatTraditionRun(done), /Done/);
  assert.equal(toggleTraditionStatus(done, id).moments.find((item) => item.id === id)?.status, 'planned');

  const held = toggleTraditionEnabled(board, id);
  assert.equal(held.moments.find((item) => item.id === id)?.enabled, false);
  assert.equal(formatTraditionRun(held).includes(first.title), false);
  assert.match(formatTraditionRun(held), /Quiet hours/);
});

test('captains and custom traditions are scrubbed before they reach the run-of-show', () => {
  const board = createTraditionBoard({ house: 'river' });
  const id = board.moments[0]?.id ?? '';
  const named = setTraditionCaptain(board, id, 'Aunt Lila');
  assert.match(formatTraditionRun(named), /Family captain \/ photographer: Aunt Lila/);
  const secret = setTraditionCaptain(board, id, 'Call 801-555-0100');
  assert.equal(secret.moments.find((item) => item.id === id)?.captain, 'Call');
  assert.match(formatTraditionRun(secret), /Family captain \/ photographer: Call/);
  assert.equal(formatTraditionRun(secret).includes('801-'), false);

  const custom = addCustomTradition(board, {
    title: 'Puzzle walk',
    day: 4,
    window: 'morning',
    captain: 'Noah',
    note: 'Meet by the hearth',
  });
  const added = custom.moments.find((item) => item.title === 'Puzzle walk');
  assert.equal(added?.day, 4);
  assert.equal(added?.window, 'morning');
  assert.equal(added?.captain, 'Noah');
  assert.equal(added?.source, 'custom');
  assert.match(formatTraditionRun(custom), /Puzzle walk/);

  const priced = addCustomTradition(board, { title: 'Toast $20 Book now', note: 'wifi password alpine' });
  const toast = priced.moments.find((item) => item.source === 'custom');
  assert.equal(toast?.title, 'Toast');
  assert.equal(toast?.note, '');
  assert.equal(formatTraditionRun(priced).includes('$'), false);
  assert.doesNotMatch(formatTraditionRun(priced), /book now|wifi|password/i);

  const noted = addCustomTradition(board, { title: 'Hearth puzzle', note: 'Hearth toast. Door code 4488.' });
  assert.equal(noted.moments.find((item) => item.title === 'Hearth puzzle')?.note, 'Hearth toast.');

  const ranch = createTraditionBoard({ house: 'ranch' });
  assert.equal(addCustomTradition(ranch, { title: 'Evening sauna' }), ranch);
  const riverfront = addCustomTradition(ranch, { title: 'Lawn portraits', note: 'A Provo River float' });
  assert.equal(riverfront.moments.find((item) => item.title === 'Lawn portraits')?.note, '');
  assert.doesNotMatch(formatTraditionRun(riverfront), /provo river|sauna/i);

  const together = createTraditionBoard({ house: 'together' });
  assert.equal(addCustomTradition(together, { title: 'Ranch sauna night' }), together);
  assert.equal(addCustomTradition(together, { title: 'Stone fireplace story', place: 'lindon' }), together);
  const placed = addCustomTradition(together, { title: 'Casita cocoa', place: 'ranch', window: 'morning' });
  assert.equal(placed.moments.find((item) => item.title === 'Casita cocoa')?.place, 'ranch');

  assert.equal(addCustomTradition(board, { title: '   ' }), board);
  assert.equal(addCustomTradition(board, { title: '$20' }), board);
  assert.equal(scrubTraditionText('Loved it, 5 stars', TITLE_LIMIT), 'Loved it,');
  assert.equal(scrubTraditionText('Rated 4.8 pay now', NOTE_LIMIT), '');
  assert.ok(traditionTextViolations('Book now').includes('booking'));
  assert.ok(traditionTextViolations('435-555-0100').includes('phone'));
  assert.equal(scrubTraditionText('Call 435-555-0199 tomorrow', CAPTAIN_LIMIT), 'Call tomorrow');
  assert.equal(setTraditionNote(board, id, 'A signature note'), board);

  let full = board;
  for (let index = 0; index < MAX_CUSTOM_TRADITIONS; index += 1) {
    full = addCustomTradition(full, { title: `Custom ${index}`, day: 3, window: 'afternoon' });
  }
  assert.equal(full.moments.filter((item) => item.source === 'custom').length, MAX_CUSTOM_TRADITIONS);
  assert.equal(addCustomTradition(full, { title: 'One too many' }), full);
  const customId = full.moments.find((item) => item.title === 'Custom 0')?.id ?? '';
  const removed = removeCustomTradition(full, customId);
  assert.equal(removed.moments.some((item) => item.id === customId), false);
  assert.equal(removeCustomTradition(removed, id), removed);
});

test('the run-of-show names quiet hours, stay clocks, and next year without a card', () => {
  for (const house of scopes) {
    const board = createTraditionBoard({ house, occasion: 'family_reunion' });
    const run = formatTraditionRun(board);
    const context = traditionContext(house);
    assert.deepEqual(traditionRunViolations(house, run), []);
    assert.ok(run.startsWith(TRADITION_RUN_HEADING));
    assert.ok(run.includes(context.quietHours));
    assert.ok(run.includes('10:00 PM \u2013 6:00 AM'));
    assert.ok(run.includes(`Check-in ${context.checkIn}.`));
    assert.ok(run.includes(`Check-out ${context.checkOut}.`));
    assert.ok(run.includes(`Sleeps ${traditionSleeps(house)}`));
    assert.ok(run.endsWith(TRADITION_RETURN_LINE));
    assert.match(run, /UtahMountainLuxury\.com/);
    assert.match(run, /no card upfront/i);
    assert.equal(run.includes('$'), false);
    assert.equal(run.includes('801-'), false);
    assert.equal(run.includes('435-'), false);
    assert.doesNotMatch(run, /book now|instantly book|instant book|pay now|reserve now|\d(?:\.\d)?\s*stars?/i);
  }

  const ranchRun = formatTraditionRun(createTraditionBoard({ house: 'ranch' }));
  assert.doesNotMatch(ranchRun, /sauna|riverbank|provo river|river frontage/i);
  assert.match(ranchRun, /pergola/i);
  assert.match(ranchRun, /detached casita/i);

  const lindonRun = formatTraditionRun(createTraditionBoard({ house: 'lindon' }));
  assert.doesNotMatch(lindonRun, /sauna|hot tub|hot-tub|pergola/i);
  assert.match(lindonRun, /Stone fireplace/);
  assert.match(lindonRun, /Covered front porch/);

  const togetherRun = formatTraditionRun(createTraditionBoard({ house: 'together' }));
  assert.match(togetherRun, /Two-house canyon celebration/);
  assert.match(togetherRun, /Barrel sauna/);
  assert.match(togetherRun, /Hot tub under a pergola/);
  assert.match(togetherRun, /Heated game garage/i);
  assert.doesNotMatch(togetherRun, /Lindon House|stone fireplace|covered front porch|barbecue grill|aquatics/i);
  assert.equal(traditionSleeps('together') === SLEEPS.lindon, false);

  const riverRun = formatTraditionRun(createTraditionBoard({ house: 'river' }));
  assert.match(riverRun, /Provo River frontage/);
  assert.match(riverRun, /Main Lodge/);
  assert.doesNotMatch(riverRun, /pergola|casita|barbecue/i);
});

test('local vault persistence tolerates corrupt payloads and blocked storage', () => {
  let board = createTraditionBoard({ house: 'river', occasion: 'wedding_weekend' });
  const id = board.moments.find((item) => item.signatureKey === 'river-portrait')?.id ?? '';
  board = setTraditionCaptain(board, id, 'June');
  board = setTraditionDay(board, id, 5);
  board = toggleTraditionStatus(board, id);
  board = addCustomTradition(board, {
    title: 'Puzzle walk',
    day: 4,
    window: 'morning',
    captain: 'Noah',
    note: 'Meet by the hearth',
  });
  const store = memory();
  saveTraditionBoard(store, board);
  assert.equal(store.data[traditionStorageKey('river')]?.includes('$'), false);
  assert.equal(store.data[traditionStorageKey('river')]?.includes('801-'), false);

  const loaded = loadTraditionBoard(store, 'river');
  assert.equal(loaded.occasion, 'wedding_weekend');
  assert.equal(loaded.moments.find((item) => item.signatureKey === 'river-portrait')?.captain, 'June');
  assert.equal(loaded.moments.find((item) => item.signatureKey === 'river-portrait')?.day, 5);
  assert.equal(loaded.moments.find((item) => item.signatureKey === 'river-portrait')?.status, 'done');
  assert.equal(loaded.moments.find((item) => item.title === 'Puzzle walk')?.window, 'morning');
  assert.equal(loaded.house, 'river');

  const parsed = JSON.parse(store.data[traditionStorageKey('river')] ?? '{}') as {
    moments: Array<Record<string, unknown>>;
  };
  const hearth = parsed.moments.find((item) => item.signatureKey === 'river-hearth');
  assert.ok(hearth);
  hearth.note = 'Door code 1234 and wifi password secret';
  hearth.captain = '801-555-0199';
  parsed.moments.push({
    source: 'custom',
    place: 'lindon',
    title: 'Aquatics afternoon',
    day: 2,
    window: 'afternoon',
  });
  store.data[traditionStorageKey('river')] = JSON.stringify(parsed);
  const cleaned = loadTraditionBoard(store, 'river');
  assert.equal(cleaned.moments.find((item) => item.signatureKey === 'river-hearth')?.captain, '');
  assert.doesNotMatch(cleaned.moments.find((item) => item.signatureKey === 'river-hearth')?.note ?? '', /door code|wifi/i);
  assert.equal(cleaned.moments.some((item) => item.place === 'lindon'), false);
  assert.doesNotMatch(formatTraditionRun(cleaned), /door code|wifi|801-/i);

  store.data[traditionStorageKey('river')] = '{';
  assert.equal(loadTraditionBoard(store, 'river').occasion, 'family_reunion');
  store.data[traditionStorageKey('river')] = JSON.stringify({ v: 2, house: 'river', occasion: 'friends_retreat' });
  assert.equal(loadTraditionBoard(store, 'river').occasion, 'family_reunion');
  store.data[traditionStorageKey('river')] = JSON.stringify({ v: 1, house: 'ranch', occasion: 'friends_retreat', moments: [] });
  assert.equal(loadTraditionBoard(store, 'river').house, 'river');
  assert.equal(loadTraditionBoard(store, 'river').moments.some((item) => item.place === 'ranch'), false);
  store.data[traditionStorageKey('river')] = 'x'.repeat(MAX_TRADITION_STORAGE_CHARS + 1);
  assert.equal(loadTraditionBoard(store, 'river').moments.length, 4);
  store.data[traditionStorageKey('river')] = '   ';
  assert.equal(loadTraditionBoard(store, 'river').moments.length, 4);
  store.data[traditionStorageKey('river')] = JSON.stringify(['nope']);
  assert.equal(loadTraditionBoard(store, 'river').house, 'river');

  const blocked: TraditionStorage = {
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
  assert.equal(loadTraditionBoard(blocked, 'ranch').house, 'ranch');
  assert.doesNotThrow(() => saveTraditionBoard(blocked, createTraditionBoard({ house: 'ranch' })));
  assert.equal(resetTraditionBoard(blocked, 'ranch').moments.length, 4);
  assert.equal(loadTraditionBoard(null, 'together').house, 'together');
  assert.doesNotThrow(() => saveTraditionBoard(undefined, createTraditionBoard({ house: 'together' })));

  saveTraditionBoard(store, board);
  const reset = resetTraditionBoard(store, 'river');
  assert.equal(store.data[traditionStorageKey('river')], undefined);
  assert.equal(reset.occasion, 'family_reunion');
  assert.equal(reset.moments.some((item) => item.source === 'custom'), false);

  const kept = resetToStarterTraditions(board);
  assert.equal(kept.occasion, 'wedding_weekend');
  assert.equal(kept.moments.some((item) => item.source === 'custom'), false);
  assert.equal(kept.moments.find((item) => item.signatureKey === 'river-portrait')?.day, 2);
  assert.equal(kept.moments.find((item) => item.signatureKey === 'river-portrait')?.captain, '');
});

test('the studio renders a copyable Alpine Pine run-of-show for each house', () => {
  const river = markup('river');
  assert.match(river, /data-bot="tradition-keeper-studio"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-controlled="yes"/);
  assert.match(river, /data-sleeps="22"/);
  assert.match(river, /Provo Riverbank golden-hour family portrait/);
  assert.match(river, /Main Lodge hearth welcome toast/);
  assert.match(river, /Heated Game Garage tournament night/);
  assert.match(river, /Thermal barrel-sauna and hot-tub recovery hour/);
  assert.match(river, /Quiet hours 10 PM to 6 AM/);
  assert.match(river, /10:00 PM/);
  assert.match(river, /6:00 AM/);
  assert.match(river, /4:00 PM/);
  assert.match(river, /11:00 AM/);
  assert.match(river, /UtahMountainLuxury\.com/);
  assert.match(river, /no card upfront/);
  assert.match(river, new RegExp(TRADITION_COPY_LABEL));
  assert.match(river, /data-bot="tradition-keeper-copy"/);
  assert.match(river, /data-bot="tradition-keeper-run"/);
  assert.match(river, /data-bot="tradition-keeper-reset"/);
  assert.match(river, /data-bot="tradition-keeper-add"/);
  assert.match(river, /font-display/);
  assert.doesNotMatch(river, /book now|instantly book|pay now|801-|435-|\$|wifi password|door code/i);
  assert.equal(river.includes('data-bot="tradition-keeper-house-lindon"'), false);

  const ranch = markup('ranch');
  assert.match(ranch, /Wide lawn and pergola sunset portrait/);
  assert.match(ranch, /Game Room evening tournament/);
  assert.match(ranch, /Pergola hot-tub stargazing unwind/);
  assert.match(ranch, /Quiet detached-casita morning coffee/);
  assert.match(ranch, new RegExp(`Sleeps ${SLEEPS.ranch}`));
  assert.doesNotMatch(ranch, /sauna|riverbank|provo river|river frontage/i);

  const lindon = markup('lindon');
  assert.match(lindon, /Stone fireplace welcome toast/);
  assert.match(lindon, /Covered front porch and balcony golden-hour portrait/);
  assert.match(lindon, /Fenced backyard barbecue and lawn games/);
  assert.match(lindon, new RegExp(`Sleeps ${SLEEPS.lindon}`));
  assert.doesNotMatch(lindon, /sauna|hot tub|hot-tub|pergola/i);

  const together = markup('together');
  assert.match(together, /Two-house canyon celebration/);
  assert.match(together, /barrel sauna stays at the River House/i);
  assert.match(together, /hot tub under the pergola stays at the Ranch House/i);
  assert.match(together, new RegExp(`Sleeps ${SLEEPS_TOGETHER}`));
  assert.match(together, /data-bot="tradition-keeper-custom-place"/);
  assert.doesNotMatch(together, /Lindon House|stone fireplace|covered front porch|barbecue grill|aquatics/i);

  const open = markup();
  assert.match(open, /data-controlled="no"/);
  assert.match(open, /data-bot="tradition-keeper-house-together"/);
  assert.match(open, /data-bot="tradition-keeper-house-lindon"/);
  assert.match(open, /data-bot="tradition-keeper-occasion-annual_ski_week"/);
  assert.match(open, /aria-pressed="true"/);
});
