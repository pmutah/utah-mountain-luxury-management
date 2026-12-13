import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CanyonScavengerStudio } from '../components/CanyonScavengerStudio.tsx';
import { formatQuietClock } from './gathering-layout.ts';
import { quietHoursSentence } from './house-rules.ts';
import {
  AGE_LABEL,
  AGE_TIERS,
  BINGO_LINE_MAX,
  COPY_SHEET_LABEL,
  DEFAULT_TEAM_NAME,
  GRID_TILES,
  MODE_LABEL,
  RESET_CARD_LABEL,
  SCAVENGER_HOUSES,
  SCAVENGER_MODES,
  SHEET_TITLE,
  WILDLIFE_RIVER_SAFETY,
  bingoLines,
  buildGrid,
  countCompletedBingos,
  formatScavengerSheet,
  freshScavenger,
  guestTextIsPublic,
  housesOnCard,
  isBlackout,
  loadScavenger,
  progressFor,
  quietHoursReminder,
  resetCard,
  resetScavenger,
  saveScavenger,
  scavengerStorageKey,
  setScavengerAge,
  setScavengerMode,
  setTeamName,
  sanitizeTeamName,
  studioLead,
  toggleTile,
  type AgeTier,
  type ScavengerHouse,
  type ScavengerMode,
  type ScavengerState,
  type ScavengerStore,
} from './canyon-scavenger.ts';

const LIB = readFileSync(new URL('./canyon-scavenger.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/CanyonScavengerStudio.tsx', import.meta.url), 'utf8');
const DOLLAR = String.fromCharCode(36);
const CLOCK = formatQuietClock(quietHoursSentence('river'));

const RIVER_BAN = /fenced\s+yard|\bpool\s+table\b|\barcade\b/i;
const RANCH_BAN = /\bsauna\b|riverfront|\briver\b|\bev\s+chargers?\b/i;
const LINDON_BAN = /hot\s+tub|\bsauna\b|\bpool\s+table\b|\barcade\b|\bgame\s+room\b|riverfront|\briver\b|\bpergola\b/i;

class MemoryStore implements ScavengerStore {
  readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function blockedStore(): ScavengerStore {
  return {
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
}

function eachCard(visit: (house: ScavengerHouse, mode: ScavengerMode, age: AgeTier) => void): void {
  for (const house of SCAVENGER_HOUSES) {
    for (const mode of SCAVENGER_MODES) {
      for (const age of AGE_TIERS) visit(house, mode, age);
    }
  }
}

function clueText(house: ScavengerHouse, mode: ScavengerMode, age: AgeTier): string {
  return buildGrid(house, mode, age).tiles.map((tile) => tile.clue).join('\n');
}

test('every house, mode, and age builds the same 16 unique clues twice', () => {
  assert.equal(SCAVENGER_HOUSES.length * SCAVENGER_MODES.length * AGE_TIERS.length, 36);
  eachCard((house, mode, age) => {
    const first = buildGrid(house, mode, age);
    const second = buildGrid(house, mode, age);
    assert.deepEqual(second, first);
    assert.equal(first.house, house);
    assert.equal(first.mode, mode);
    assert.equal(first.ageTier, age);
    assert.equal(first.tiles.length, GRID_TILES);
    assert.equal(new Set(first.tiles.map((tile) => tile.id)).size, GRID_TILES);
    assert.equal(new Set(first.tiles.map((tile) => tile.clue)).size, GRID_TILES);
    assert.equal(guestTextIsPublic(first.tiles.map((tile) => tile.clue).join('\n')), true);
  });
  const little = buildGrid('river', 'around_the_house', 'little_explorers');
  const junior = buildGrid('river', 'around_the_house', 'junior_rangers');
  const reunion = buildGrid('river', 'around_the_house', 'all_ages_reunion');
  for (let index = 0; index < GRID_TILES; index += 1) {
    const young = little.tiles[index]?.clue;
    const mid = junior.tiles[index]?.clue;
    const all = reunion.tiles[index]?.clue;
    assert.notEqual(young, mid);
    assert.notEqual(young, all);
    assert.notEqual(mid, all);
  }
  assert.doesNotMatch(LIB, /Math\.random/);
  assert.doesNotMatch(LIB, /\blocalStorage\b|\bdocument\b|\bnavigator\b|window\.localStorage|window\.document/);
});

test('tiles stay on the published amenities for each house', () => {
  const river = clueText('river', 'around_the_house', 'little_explorers');
  assert.match(river, /Provo River/);
  assert.match(river, /Main Lodge great room/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /heated game garage/);
  assert.match(river, /barrel sauna/);
  assert.match(river, /hot tub deck/);
  assert.match(river, /canyon pines/);
  assert.doesNotMatch(river, RIVER_BAN);

  const ranch = clueText('ranch', 'around_the_house', 'junior_rangers');
  assert.match(ranch, /fenced/);
  assert.match(ranch, /timber pergola/);
  assert.match(ranch, /hot tub/);
  assert.match(ranch, /pool table/);
  assert.match(ranch, /arcade cabinet/);
  assert.match(ranch, /casita/);
  assert.match(ranch, /Lindon foothill mountain view/);
  assert.doesNotMatch(ranch, RANCH_BAN);

  const lindon = clueText('lindon', 'around_the_house', 'all_ages_reunion');
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /covered front porch/);
  assert.match(lindon, /fenced yard/);
  assert.match(lindon, /coffee and tea station/);
  assert.match(lindon, /Wasatch/);
  assert.doesNotMatch(lindon, LINDON_BAN);

  eachCard((house, mode, age) => {
    for (const tile of buildGrid(house, mode, age).tiles) {
      if (tile.house === 'river') assert.equal(RIVER_BAN.test(tile.clue), false, tile.clue);
      if (tile.house === 'ranch') assert.equal(RANCH_BAN.test(tile.clue), false, tile.clue);
      if (tile.house === 'lindon') assert.equal(LINDON_BAN.test(tile.clue), false, tile.clue);
      if (house !== 'lindon') assert.notEqual(tile.house, 'lindon');
    }
    if (mode === 'rainy_snowy_indoors') {
      assert.equal(buildGrid(house, mode, age).tiles.every((tile) => tile.outdoor === false), true);
    }
  });
});

test('together is the River House and the Ranch, and the Lindon House stays off the card', () => {
  assert.deepEqual(housesOnCard('together'), ['river', 'ranch']);
  assert.deepEqual(housesOnCard('lindon'), ['lindon']);
  assert.match(studioLead('together'), /Lindon House is not on this card/);
  const together = buildGrid('together', 'around_the_house', 'little_explorers');
  const river = buildGrid('river', 'around_the_house', 'little_explorers');
  const ranch = buildGrid('ranch', 'around_the_house', 'little_explorers');
  assert.deepEqual(
    together.tiles.map((tile) => tile.house),
    ['river', 'ranch', 'river', 'ranch', 'river', 'ranch', 'river', 'ranch', 'river', 'ranch', 'river', 'ranch', 'river', 'ranch', 'river', 'ranch'],
  );
  assert.equal(together.tiles[0]?.clue, river.tiles[0]?.clue);
  assert.equal(together.tiles[1]?.clue, ranch.tiles[0]?.clue);
  const blob = together.tiles.map((tile) => tile.clue).join('\n');
  assert.match(blob, /Provo River/);
  assert.match(blob, /pool table/);
  assert.match(blob, /arcade cabinet/);
  assert.doesNotMatch(blob, /Lindon House/);
  assert.doesNotMatch(blob, /stone fireplace/i);
  assert.doesNotMatch(blob, /coffee and tea station/i);
  assert.equal(scavengerStorageKey('together'), 'uml-canyon-scavenger-v1:together');
  assert.equal(scavengerStorageKey('river'), 'uml-canyon-scavenger-v1:river');
  assert.equal(scavengerStorageKey('ranch'), 'uml-canyon-scavenger-v1:ranch');
  assert.equal(scavengerStorageKey('lindon'), 'uml-canyon-scavenger-v1:lindon');
});

test('bingo lines cover 4 rows, 4 columns, 2 diagonals, and blackout at 16', () => {
  const grid = buildGrid('ranch', 'rainy_snowy_indoors', 'junior_rangers');
  const ids = grid.tiles.map((tile) => tile.id);
  assert.deepEqual(
    bingoLines(grid).map((line) => line.id),
    ['row-0', 'row-1', 'row-2', 'row-3', 'col-0', 'col-1', 'col-2', 'col-3', 'diag-main', 'diag-anti'],
  );
  assert.deepEqual(bingoLines(grid)[0]?.tileIds, ids.slice(0, 4));
  assert.deepEqual(bingoLines(grid)[4]?.tileIds, [ids[0], ids[4], ids[8], ids[12]]);
  assert.deepEqual(bingoLines(grid)[8]?.tileIds, [ids[0], ids[5], ids[10], ids[15]]);
  assert.deepEqual(bingoLines(grid)[9]?.tileIds, [ids[3], ids[6], ids[9], ids[12]]);

  assert.equal(countCompletedBingos([], grid), 0);
  assert.equal(isBlackout([], grid), false);
  assert.equal(countCompletedBingos(ids.slice(0, 3), grid), 0);
  assert.equal(countCompletedBingos(ids.slice(0, 4), grid), 1);
  assert.equal(countCompletedBingos([ids[0], ids[1], ids[2], ids[3], ids[4], ids[8], ids[12]].filter((id): id is string => Boolean(id)), grid), 2);
  assert.equal(countCompletedBingos([ids[0], ids[5], ids[10], ids[15]].filter((id): id is string => Boolean(id)), grid), 1);
  assert.equal(countCompletedBingos([ids[3], ids[6], ids[9], ids[12]].filter((id): id is string => Boolean(id)), grid), 1);

  const almost = ids.slice(0, 15);
  assert.equal(countCompletedBingos(almost, grid), 7);
  assert.equal(isBlackout(almost, grid), false);
  assert.equal(countCompletedBingos(ids, grid), BINGO_LINE_MAX);
  assert.equal(isBlackout(ids, grid), true);
  assert.equal(progressFor(ids, grid).blackout, true);
  assert.equal(progressFor(ids, grid).bingos, 10);
  assert.equal(countCompletedBingos(buildGrid('river', 'around_the_house', 'little_explorers').tiles.map((tile) => tile.id), grid), 0);
});

test('the printable sheet lists 16 marks, quiet hours, and the wildlife line', () => {
  assert.equal(CLOCK, '10:00 PM \u2013 6:00 AM');
  assert.equal(quietHoursSentence('river'), 'Quiet hours 10 PM to 6 AM.');
  eachCard((house, mode, age) => {
    const sheet = formatScavengerSheet({ ...freshScavenger(house), mode, ageTier: age });
    const grid = buildGrid(house, mode, age);
    assert.match(sheet, new RegExp(`^${SHEET_TITLE}`, 'm'));
    assert.match(sheet, new RegExp(MODE_LABEL[mode].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(sheet, new RegExp(AGE_LABEL[age].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.equal(sheet.split('\n').filter((line) => line.startsWith('[')).length, GRID_TILES);
    for (const tile of grid.tiles) assert.ok(sheet.includes(tile.clue));
    assert.match(sheet, /Progress: 0 of 16/);
    assert.match(sheet, /Bingo lines: 0 of 10/);
    assert.match(sheet, /Blackout: not yet/);
    assert.ok(sheet.includes(CLOCK));
    assert.match(sheet, /outdoor and yard clues/i);
    assert.ok(sheet.includes(WILDLIFE_RIVER_SAFETY));
    assert.match(sheet, /deer, birds, and squirrels/);
    assert.match(sheet, /wildflowers/);
    assert.equal(guestTextIsPublic(sheet), true);
    assert.doesNotMatch(sheet, /book now|instantly book|pay now|we will charge/i);
  });

  let state = freshScavenger('lindon');
  const grid = buildGrid(state.house, state.mode, state.ageTier);
  state = toggleTile(state, grid.tiles[0]?.id ?? '');
  state = toggleTile(state, grid.tiles[2]?.id ?? '');
  const marked = formatScavengerSheet(state);
  assert.match(marked, /\[x\] 1\./);
  assert.match(marked, /\[ \] 2\./);
  assert.match(marked, /\[x\] 3\./);
  assert.match(marked, /Progress: 2 of 16/);

  let full: ScavengerState = freshScavenger('river');
  const riverGrid = buildGrid(full.house, full.mode, full.ageTier);
  for (const tile of riverGrid.tiles) full = toggleTile(full, tile.id);
  const done = formatScavengerSheet(full);
  assert.match(done, /Progress: 16 of 16/);
  assert.match(done, /Bingo lines: 10 of 10/);
  assert.match(done, /Blackout: every clue is found/);
  assert.equal(done.split('\n').filter((line) => line.startsWith('[x]')).length, 16);
  assert.match(formatScavengerSheet(freshScavenger('together')), /The Lindon House is not on this card/);
});

test('team names lose prices, phones, codes, Wi-Fi passwords, and booking words', () => {
  assert.equal(sanitizeTeamName('Cousins 801-555-0199'), 'Cousins');
  assert.equal(sanitizeTeamName('Call (435) 555-0100 later'), 'Call later');
  assert.equal(sanitizeTeamName(`Spades ${DOLLAR}40 cup`), 'Spades cup');
  assert.equal(sanitizeTeamName('Book now Lions'), 'Lions');
  assert.equal(sanitizeTeamName('Instantly book the final'), 'the final');
  assert.equal(sanitizeTeamName('Pay now please'), 'please');
  assert.equal(sanitizeTeamName('we will charge extra'), 'extra');
  assert.equal(sanitizeTeamName('5-star Crew'), 'Crew');
  assert.equal(sanitizeTeamName('   '), DEFAULT_TEAM_NAME);
  const coded = sanitizeTeamName('Captains door code 4491');
  assert.match(coded, /Captains/);
  assert.doesNotMatch(coded, /4491|door code/i);
  const wireless = sanitizeTeamName('Guests Wi-Fi password Alpine');
  assert.match(wireless, /Guests/);
  assert.doesNotMatch(wireless, /wi-?fi|password|alpine/i);
  const sheet = formatScavengerSheet({ ...freshScavenger('ranch'), teamName: 'Book now Wolves' });
  assert.match(sheet, /Team: Wolves/);
  assert.doesNotMatch(sheet, /book now/i);
  assert.equal(guestTextIsPublic(sheet), true);

  const named = setTeamName(freshScavenger('river'), 'Pine Cubs');
  const grid = buildGrid(named.house, named.mode, named.ageTier);
  const marked = toggleTile(named, grid.tiles[0]?.id ?? '');
  const cleared = resetCard(marked);
  assert.equal(cleared.teamName, 'Pine Cubs');
  assert.deepEqual([...cleared.checkedIds], []);
  const moved = setScavengerMode(marked, 'provo_canyon_explorer');
  assert.equal(moved.mode, 'provo_canyon_explorer');
  assert.equal(moved.checkedIds.length, 0);
  assert.equal(moved.teamName, 'Pine Cubs');
  assert.equal(setScavengerAge(marked, 'all_ages_reunion').ageTier, 'all_ages_reunion');
  assert.equal(toggleTile(named, 'not-a-real-tile'), named);
});

test('each house keeps its own card, and corrupt or blocked storage stays safe', () => {
  const store = new MemoryStore();
  const riverGrid = buildGrid('river', 'around_the_house', 'little_explorers');
  let river = setTeamName(freshScavenger('river'), 'River Cubs');
  river = toggleTile(river, riverGrid.tiles[0]?.id ?? '');
  assert.equal(saveScavenger(store, river), true);
  assert.equal(saveScavenger(store, setTeamName(freshScavenger('ranch'), 'Ranch Cubs')), true);
  assert.equal(loadScavenger(store, 'river').teamName, 'River Cubs');
  assert.deepEqual([...loadScavenger(store, 'river').checkedIds], [riverGrid.tiles[0]?.id]);
  assert.equal(loadScavenger(store, 'ranch').teamName, 'Ranch Cubs');
  assert.equal(loadScavenger(store, 'ranch').checkedIds.length, 0);
  assert.equal(loadScavenger(store, 'lindon').teamName, DEFAULT_TEAM_NAME);
  assert.equal(loadScavenger(null, 'together').house, 'together');

  const key = scavengerStorageKey('river');
  store.setItem(key, '{');
  assert.equal(loadScavenger(store, 'river').teamName, DEFAULT_TEAM_NAME);
  store.setItem(key, 'not-json');
  assert.equal(loadScavenger(store, 'river').house, 'river');
  store.setItem(key, 'null');
  assert.equal(loadScavenger(store, 'river').mode, 'around_the_house');
  store.setItem(key, JSON.stringify({ version: 2, house: 'river', teamName: 'Nope' }));
  assert.equal(loadScavenger(store, 'river').teamName, DEFAULT_TEAM_NAME);
  store.setItem(key, JSON.stringify({ version: 1, house: 'ranch', teamName: 'Wrong House' }));
  assert.equal(loadScavenger(store, 'river').teamName, DEFAULT_TEAM_NAME);
  store.setItem(
    key,
    JSON.stringify({
      version: 1,
      house: 'river',
      mode: 'around_the_house',
      ageTier: 'little_explorers',
      teamName: `Pay now ${DOLLAR}20 801-555-0100`,
      checkedIds: ['missing-tile', riverGrid.tiles[1]?.id, riverGrid.tiles[1]?.id],
    }),
  );
  const salvaged = loadScavenger(store, 'river');
  assert.equal(salvaged.teamName, DEFAULT_TEAM_NAME);
  assert.deepEqual([...salvaged.checkedIds], [riverGrid.tiles[1]?.id]);
  assert.equal(guestTextIsPublic(salvaged.teamName), true);

  const blocked = blockedStore();
  assert.equal(loadScavenger(blocked, 'lindon').house, 'lindon');
  assert.equal(saveScavenger(blocked, freshScavenger('lindon')), false);
  assert.equal(resetScavenger(blocked, 'ranch').house, 'ranch');
  assert.equal(saveScavenger(store, river), true);
  assert.equal(resetScavenger(store, 'river').teamName, DEFAULT_TEAM_NAME);
  assert.equal(store.getItem(key), null);
  assert.equal(loadScavenger(store, 'ranch').teamName, 'Ranch Cubs');
});

test('the studio renders a keyboard bingo card without mounting a route', () => {
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const html = renderToStaticMarkup(createElement(CanyonScavengerStudio, { house }));
    assert.match(html, /data-bot="canyon-scavenger-studio"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.equal((html.match(/data-bot="canyon-scavenger-tile"/g) ?? []).length, 16);
    assert.match(html, /role="img"/);
    assert.match(html, /<title>[^<]*of 16 clues found<\/title>/);
    assert.match(html, /--uml-gold/);
    assert.match(html, /--uml-glacier/);
    assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /:focus-visible/);
    assert.match(html, /Around the House/);
    assert.match(html, /Provo Canyon Explorer/);
    assert.match(html, /Rainy \/ Snowy Indoors/);
    assert.match(html, /Ages 3\u20136/);
    assert.match(html, /Ages 7\u201312/);
    assert.match(html, /All-Ages Reunion/);
    assert.match(html, /10:00 PM/);
    assert.match(html, /Watch river currents with an adult/);
    assert.match(html, new RegExp(COPY_SHEET_LABEL));
    assert.match(html, new RegExp(RESET_CARD_LABEL));
    assert.match(html, /data-bot="canyon-scavenger-sheet"/);
    assert.match(html, /aria-pressed="true"[^>]*data-bot="canyon-scavenger-mode-around_the_house"/);
    assert.match(html, /aria-pressed="true"[^>]*data-bot="canyon-scavenger-age-little_explorers"/);
    assert.equal((html.match(/aria-pressed="false"[^>]*data-bot="canyon-scavenger-tile"/g) ?? []).length, 16);
    if (house === 'lindon') {
      assert.doesNotMatch(html, /hot tub|sauna|pool table|arcade|game room|riverfront/i);
    }
    if (house === 'ranch') {
      assert.doesNotMatch(html, /sauna|riverfront|EV charger/i);
    }
    if (house === 'river') {
      assert.doesNotMatch(html, /fenced yard|pool table|arcade/i);
    }
    if (house === 'together') {
      assert.equal(html.includes('data-house="lindon"'), false);
      assert.match(html, /Lindon House is not on this card/);
      assert.doesNotMatch(html, /stone fireplace/i);
    }
  }
  const bare = renderToStaticMarkup(createElement(CanyonScavengerStudio, {}));
  assert.match(bare, /data-house="river"/);
  assert.match(UI, /data-bot="canyon-scavenger-studio"/);
  assert.match(UI, /window\.localStorage/);
  assert.match(UI, /\.select\(\)/);
  assert.match(UI, /aria-pressed/);
  assert.match(quietHoursReminder('lindon'), /10:00 PM \u2013 6:00 AM/);
});
