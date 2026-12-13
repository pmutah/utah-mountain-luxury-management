import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameNightDeck } from '../components/GameNightDeck.tsx';
import { formatQuietClock } from './gathering-layout.ts';
import { quietHoursSentence } from './house-rules.ts';
import {
  CHAMPION_LABEL,
  COPY_SCOREBOARD_LABEL,
  CROWDS,
  DEFAULT_EVENT_NAME,
  RESET_BRACKET_LABEL,
  SCOREBOARD_HEADING,
  allGroupGames,
  bracketPathLabel,
  bracketTemplate,
  commitEventName,
  commitTeamName,
  formatTournamentScoreboard,
  freshGameNight,
  gameNightHousesIn,
  gameNightStorageKey,
  gameNightTextIsPublic,
  gatheringBoundary,
  gearHonesty,
  groupGame,
  houseLabel,
  listGroupGames,
  loadGameNight,
  outdoorQuietLine,
  projectBracket,
  publishedPlayZones,
  publishedTableGear,
  renameEvent,
  renameTeam,
  resetGameNight,
  resizeBracket,
  saveGameNight,
  scopeLead,
  scrubGuestDraft,
  scrubGuestLabel,
  setCrowd,
  setMatchWinner,
  stayChampion,
  GEAR_LABEL,
  type BracketSize,
  type GameNightState,
  type GameNightStore,
} from './game-night.ts';

const LIB = readFileSync(new URL('./game-night.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/GameNightDeck.tsx', import.meta.url), 'utf8');

class MemoryStore implements GameNightStore {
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

function blockedStore(): GameNightStore {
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

function named(size: BracketSize = 4): GameNightState {
  const seeds = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
  return seeds.slice(0, size).reduce(
    (state, name, index) => renameTeam(state, `t${index + 1}`, name),
    freshGameNight('river', size),
  );
}

function play(state: GameNightState, picks: ReadonlyArray<readonly [string, string]>): GameNightState {
  return picks.reduce((current, [matchId, teamId]) => setMatchWinner(current, matchId, teamId), state);
}

function zoneBlob(house: 'river' | 'ranch' | 'lindon' | 'together'): string {
  return publishedPlayZones(house)
    .map((zone) => `${zone.title}\n${zone.detail}\n${zone.citation}`)
    .join('\n');
}

function claims(text: string, amenity: RegExp): boolean {
  const plain = text.replace(/<[^>]+>/g, ' ');
  return plain.split(/(?<=\.)\s+/).some((sentence) => amenity.test(sentence) && !/does not name|do not require|listing does not|not part of/i.test(sentence));
}

test('together is the River House and the Ranch House, and Lindon stays out', () => {
  assert.deepEqual(gameNightHousesIn('together'), ['river', 'ranch']);
  assert.equal(houseLabel('together'), 'The Ranch House and the River House');
  assert.equal(publishedPlayZones('together').some((zone) => zone.house === 'lindon'), false);
  assert.match(scopeLead('together'), /not part of it/);
  assert.doesNotMatch(scopeLead('together'), /stone fireplace/i);
  assert.equal(gameNightStorageKey('together'), 'uml-game-night-v1:together');
  assert.equal(gameNightStorageKey('river'), 'uml-game-night-v1:river');
  assert.equal(gameNightStorageKey('ranch'), 'uml-game-night-v1:ranch');
  assert.equal(gameNightStorageKey('lindon'), 'uml-game-night-v1:lindon');
});

test('play zones cite the published listing and refuse invented gear', () => {
  const river = zoneBlob('river');
  assert.match(river, /Heated game garage/);
  assert.match(river, /About 850 sq ft of games and river gear/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Recreation room and den/);
  assert.match(river, /The recreation wing/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Great room with a fireplace/);
  assert.match(river, /dining table for the whole party/i);
  assert.match(river, /Provo River frontage/);
  assert.match(river, /cold and fast/);
  assert.match(river, /life jackets/);
  assert.equal(claims(river, /pool table|arcade|sauna|hot tub/i), false);

  const ranch = zoneBlob('ranch');
  assert.match(ranch, /A game room for the group/);
  assert.match(ranch, /Pool table, arcade cabinet, theater seating, and a bar downstairs/);
  assert.match(ranch, /lower level is the fun one/i);
  assert.match(ranch, /living room with a brick fireplace/i);
  assert.match(ranch, /Dining table for the group/);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.equal(claims(ranch, /sauna/i), false);
  assert.equal(claims(ranch, /hot tub/i), false);

  const lindon = zoneBlob('lindon');
  assert.match(lindon, /Stone fireplace/);
  assert.match(lindon, /stone fireplace in the living room/i);
  assert.match(lindon, /Full kitchen/);
  assert.match(lindon, /Coffee and tea station/);
  assert.match(lindon, /Covered front porch/);
  assert.match(lindon, /^Fenced yard$/m);
  assert.match(lindon, /meal hub/i);
  assert.equal(claims(lindon, /sauna|hot tub|pool table|arcade|game room|dining table/i), false);

  assert.deepEqual(publishedTableGear('river'), []);
  assert.deepEqual(publishedTableGear('lindon'), []);
  assert.deepEqual(publishedTableGear('ranch'), ['Pool table', 'Stand-up arcade', 'Theater seating and a bar']);
  assert.deepEqual(publishedTableGear('together'), publishedTableGear('ranch'));
});

test('outdoor zones carry the published quiet-hours clock', () => {
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const line = outdoorQuietLine(house);
    const sentence = quietHoursSentence(house === 'together' ? 'river' : house);
    assert.equal(sentence, 'Quiet hours 10 PM to 6 AM.');
    assert.match(line, /10:00 PM \u2013 6:00 AM/);
    assert.ok(line.includes(formatQuietClock(sentence)));
    assert.ok(line.includes(sentence));
    assert.match(line, /Outdoor decks, yards, porches, and riverbank grounds/);
    for (const zone of publishedPlayZones(house)) {
      assert.equal(zone.quietOutdoor, zone.kind === 'outdoor');
    }
  }
  const riverOutdoor = publishedPlayZones('river').filter((zone) => zone.kind === 'outdoor');
  assert.deepEqual(riverOutdoor.map((zone) => zone.id), ['river-riverbank']);
  assert.match(gatheringBoundary('river'), /No parties or events without written approval/);
  assert.match(gatheringBoundary('ranch'), /The Ranch House: No parties\./);
  assert.match(gatheringBoundary('lindon'), /The Lindon House: No parties\./);
  assert.match(gatheringBoundary('together'), /The River House: No parties or events without written approval/);
  assert.doesNotMatch(gatheringBoundary('together'), /Lindon House:/);
});

test('four-team and eight-team brackets follow single elimination', () => {
  const four = bracketTemplate(4);
  assert.equal(four.length, 3);
  assert.deepEqual(four.map((match) => match.round), ['semifinal', 'semifinal', 'final']);
  assert.deepEqual(four[0], {
    id: 'sf1',
    round: 'semifinal',
    index: 1,
    home: { kind: 'seed', seed: 1 },
    away: { kind: 'seed', seed: 4 },
  });
  assert.deepEqual(four[1]?.home, { kind: 'seed', seed: 2 });
  assert.deepEqual(four[1]?.away, { kind: 'seed', seed: 3 });
  assert.equal(bracketPathLabel(4), 'Semifinals, then the final.');

  const eight = bracketTemplate(8);
  assert.equal(eight.length, 7);
  assert.deepEqual(
    eight.filter((match) => match.round === 'quarterfinal').map((match) => [match.home, match.away]),
    [
      [{ kind: 'seed', seed: 1 }, { kind: 'seed', seed: 8 }],
      [{ kind: 'seed', seed: 4 }, { kind: 'seed', seed: 5 }],
      [{ kind: 'seed', seed: 2 }, { kind: 'seed', seed: 7 }],
      [{ kind: 'seed', seed: 3 }, { kind: 'seed', seed: 6 }],
    ],
  );
  assert.deepEqual(eight[4]?.home, { kind: 'winner', matchId: 'qf1' });
  assert.deepEqual(eight[4]?.away, { kind: 'winner', matchId: 'qf2' });
  assert.deepEqual(eight[5]?.home, { kind: 'winner', matchId: 'qf3' });
  assert.deepEqual(eight[5]?.away, { kind: 'winner', matchId: 'qf4' });
  assert.equal(eight[6]?.id, 'final');
  assert.equal(bracketPathLabel(8), 'Quarterfinals, then semifinals, then the final.');
});

test('a finalist cannot be picked before both semifinals have winners', () => {
  const start = named(4);
  assert.equal(setMatchWinner(start, 'qf1', 't1'), start);
  assert.equal(setMatchWinner(start, 'final', 't1'), start);
  assert.equal(stayChampion(start), null);
  const semis = play(start, [
    ['sf1', 't1'],
    ['sf2', 't2'],
  ]);
  const view = projectBracket(semis);
  const final = view.rounds.find((round) => round.id === 'final')?.matches[0];
  assert.equal(final?.homeName, 'Alpha');
  assert.equal(final?.awayName, 'Bravo');
  assert.equal(final?.winnerId, null);
});

test('the bracket crowns a stay champion and keeps a downstream winner that is still valid', () => {
  const start = named(4);
  const crowned = play(start, [
    ['sf1', 't4'],
    ['sf2', 't2'],
    ['final', 't2'],
  ]);
  assert.deepEqual(stayChampion(crowned), { teamId: 't2', name: 'Bravo' });
  const stillBravo = setMatchWinner(crowned, 'sf1', 't1');
  assert.equal(stillBravo.winners.sf1, 't1');
  assert.equal(stillBravo.winners.sf2, 't2');
  assert.equal(stillBravo.winners.final, 't2');
  assert.equal(stayChampion(stillBravo)?.name, 'Bravo');

  const lostFinalist = play(start, [
    ['sf1', 't4'],
    ['sf2', 't2'],
    ['final', 't4'],
  ]);
  const cleared = setMatchWinner(lostFinalist, 'sf1', 't1');
  assert.equal(cleared.winners.sf1, 't1');
  assert.equal(cleared.winners.sf2, 't2');
  assert.equal(cleared.winners.final, undefined);
  assert.equal(stayChampion(cleared), null);
});

test('an eight-team bracket clears only the downstream picks the new winner invalidates', () => {
  const start = named(8);
  const filled = play(start, [
    ['qf1', 't1'],
    ['qf2', 't4'],
    ['qf3', 't2'],
    ['qf4', 't3'],
    ['sf1', 't1'],
    ['sf2', 't2'],
    ['final', 't1'],
  ]);
  assert.equal(stayChampion(filled)?.name, 'Alpha');
  const changed = setMatchWinner(filled, 'qf1', 't8');
  assert.equal(changed.winners.qf1, 't8');
  assert.equal(changed.winners.qf2, 't4');
  assert.equal(changed.winners.sf1, undefined);
  assert.equal(changed.winners.sf2, 't2');
  assert.equal(changed.winners.final, undefined);
  assert.equal(stayChampion(changed), null);

  const kept = play(start, [
    ['qf1', 't1'],
    ['qf2', 't4'],
    ['qf3', 't2'],
    ['qf4', 't3'],
    ['sf1', 't4'],
    ['sf2', 't2'],
    ['final', 't2'],
  ]);
  const still = setMatchWinner(kept, 'qf1', 't8');
  assert.equal(still.winners.sf1, 't4');
  assert.equal(still.winners.final, 't2');
  assert.equal(stayChampion(still)?.name, 'Bravo');

  const otherSide = setMatchWinner(kept, 'qf2', 't5');
  assert.equal(otherSide.winners.qf2, 't5');
  assert.equal(otherSide.winners.sf1, undefined);
  assert.equal(otherSide.winners.sf2, 't2');
  assert.equal(otherSide.winners.final, undefined);
});

test('resizing the bracket keeps names and drops pairings that no longer exist', () => {
  const eight = renameEvent(named(8), 'Reunion Trivia Showdown');
  const played = play(eight, [
    ['qf1', 't1'],
    ['sf1', 't1'],
  ]);
  const four = resizeBracket(played, 4);
  assert.equal(four.size, 4);
  assert.equal(four.eventName, 'Reunion Trivia Showdown');
  assert.deepEqual(four.teams.map((team) => team.name), ['Alpha', 'Bravo', 'Charlie', 'Delta']);
  assert.deepEqual(four.winners, {});
  const back = resizeBracket(four, 8);
  assert.equal(back.teams.length, 8);
  assert.equal(back.teams[4]?.name, 'Team 5');
  assert.equal(back.teams[0]?.name, 'Alpha');
  assert.deepEqual(back.winners, {});
  assert.equal(resizeBracket(back, 8), back);
});

test('guest names lose phones, prices, door codes, passwords, and booking phrases', () => {
  assert.equal(scrubGuestDraft('Family ', 72), 'Family ');
  assert.equal(scrubGuestLabel('Cousins 801-555-0199', 'Team 2', 36).includes('801'), false);
  assert.match(scrubGuestLabel('Cousins 801-555-0199', 'Team 2', 36), /^Cousins$/);
  assert.equal(scrubGuestLabel('Call (435) 555-0100', 'Team 3', 36).includes('435'), false);
  assert.equal(scrubGuestLabel('Spades $40 cup', 'Family Game Night', 72), 'Spades cup');
  assert.equal(scrubGuestLabel('Book now Lions', 'Team 1', 36), 'Lions');
  assert.equal(scrubGuestLabel('Instantly book the final', 'Team 1', 36), 'the final');
  assert.equal(scrubGuestLabel('Pay now please', 'Team 1', 36), 'please');
  assert.equal(scrubGuestLabel('5-star Crew', 'Team 1', 36), 'Crew');
  const coded = scrubGuestLabel('Captains door code 4491', 'Team 4', 36);
  assert.doesNotMatch(coded, /door\s*code|4491/i);
  assert.match(coded, /Captains/);
  const wireless = scrubGuestLabel('Guests Wi-Fi password Alpine', 'Team 5', 36);
  assert.doesNotMatch(wireless, /wi-?fi|password|alpine/i);
  assert.equal(scrubGuestLabel('   ', 'Team 1', 36), 'Team 1');
  const untouched = freshGameNight('river');
  assert.equal(renameTeam(untouched, 't9', 'Nope'), untouched);

  const drafted = renameTeam(freshGameNight('lindon'), 't1', '');
  assert.equal(drafted.teams[0]?.name, '');
  assert.equal(commitTeamName(drafted, 't1').teams[0]?.name, 'Team 1');
  const event = commitEventName(renameEvent(freshGameNight('ranch'), '   '));
  assert.equal(event.eventName, DEFAULT_EVENT_NAME);
});

test('storage is per house and survives a bad or blocked store', () => {
  const store = new MemoryStore();
  const state = setCrowd(
    play(renameEvent(named(4), 'Family Spades Cup'), [
      ['sf1', 't1'],
      ['sf2', 't3'],
      ['final', 't1'],
    ]),
    'teens_adults',
  );
  assert.equal(saveGameNight(store, { ...state, house: 'ranch' }), true);
  const loaded = loadGameNight(store, 'ranch');
  assert.equal(loaded.eventName, 'Family Spades Cup');
  assert.equal(loaded.crowd, 'teens_adults');
  assert.equal(stayChampion(loaded)?.name, 'Alpha');
  assert.equal(loadGameNight(store, 'river').eventName, DEFAULT_EVENT_NAME);

  store.setItem(gameNightStorageKey('river'), '{');
  assert.equal(loadGameNight(store, 'river').size, 4);
  store.setItem(gameNightStorageKey('river'), JSON.stringify({ version: 2, house: 'river', size: 8 }));
  assert.equal(loadGameNight(store, 'river').size, 4);
  store.setItem(
    gameNightStorageKey('river'),
    JSON.stringify({
      version: 1,
      house: 'ranch',
      size: 8,
      eventName: 'Wrong house',
      teams: [],
      winners: { final: 't1' },
    }),
  );
  assert.equal(loadGameNight(store, 'river').eventName, DEFAULT_EVENT_NAME);
  store.setItem(
    gameNightStorageKey('lindon'),
    JSON.stringify({
      version: 1,
      house: 'lindon',
      size: 4,
      eventName: 'Call 801-555-0199',
      teams: [{ id: 't1', name: 'Ace $12' }],
      winners: { sf1: 't9', final: 't1' },
      crowd: 'nope',
    }),
  );
  const repaired = loadGameNight(store, 'lindon');
  assert.equal(repaired.eventName, 'Call');
  assert.equal(repaired.teams[0]?.name, 'Ace');
  assert.equal(repaired.winners.sf1, undefined);
  assert.equal(repaired.winners.final, undefined);
  assert.equal(repaired.crowd, 'all_ages');

  const blocked = blockedStore();
  assert.equal(loadGameNight(blocked, 'river').house, 'river');
  assert.equal(saveGameNight(blocked, freshGameNight('river')), false);
  assert.equal(resetGameNight(blocked, 'ranch').eventName, DEFAULT_EVENT_NAME);
  assert.equal(loadGameNight(null, 'together').house, 'together');
  assert.equal(saveGameNight(undefined, freshGameNight('together')), false);

  const resetStore = new MemoryStore();
  saveGameNight(resetStore, freshGameNight('ranch'));
  const cleared = resetGameNight(resetStore, 'ranch');
  assert.equal(resetStore.map.has(gameNightStorageKey('ranch')), false);
  assert.equal(cleared.size, 4);
  assert.deepEqual(cleared.winners, {});
});

test('the scoreboard is a public bracket, quiet-hours note, and game list', () => {
  const state = setCrowd(
    play(renameEvent(named(4), 'Family Spades Cup'), [
      ['sf1', 't1'],
      ['sf2', 't2'],
      ['final', 't1'],
    ]),
    'kids_friendly',
  );
  const board = formatTournamentScoreboard({ ...state, house: 'river' });
  assert.match(board, new RegExp(`^${SCOREBOARD_HEADING}`));
  assert.match(board, /The River House/);
  assert.match(board, /Family Spades Cup/);
  assert.match(board, /Semifinals/);
  assert.match(board, /Semifinal 1: Alpha vs Delta — winner Alpha/);
  assert.match(board, /Final: Alpha vs Bravo — winner Alpha/);
  assert.match(board, new RegExp(`${CHAMPION_LABEL}\\nAlpha`));
  assert.match(board, /10:00 PM \u2013 6:00 AM/);
  assert.match(board, /Quiet hours 10 PM to 6 AM/);
  assert.match(board, /Heated game garage/);
  assert.match(board, /Charades Championship/);
  assert.equal(board.includes('Mafia'), false);
  assert.equal(gameNightTextIsPublic(board), true);
  assert.equal(claims(board, /pool table|arcade|sauna|hot tub/i), false);

  const together = formatTournamentScoreboard(freshGameNight('together', 8));
  assert.match(together, /Not yet crowned/);
  assert.match(together, /Quarterfinal 1: Team 1 vs Team 8 — winner pending/);
  assert.match(together, /Winner of Quarterfinal 1/);
  assert.match(together, /not part of this gathering/);
  assert.equal(claims(together, /sauna|hot tub|stone fireplace/i), false);
  assert.equal(claims(gearHonesty('lindon'), /sauna|hot tub|pool table|game room/i), false);
  assert.equal(claims(gearHonesty('ranch'), /pool table/i), true);
  assert.equal(claims(gearHonesty('river'), /pool table|arcade/i), false);
});

test('crowd filters stay on zero-gear and bring-your-own classics', () => {
  const games = allGroupGames();
  assert.equal(new Set(games.map((game) => game.id)).size, games.length);
  for (const game of games) {
    assert.ok(game.crowds.length > 0, game.id);
    assert.equal(gameNightTextIsPublic(`${game.title} ${game.summary} ${game.how}`), true, game.id);
    assert.equal(claims(`${game.title}. ${game.summary}. ${game.how}`, /pool table|arcade cabinet|sauna|hot tub/i), false, game.id);
  }
  for (const crowd of CROWDS) {
    const rows = listGroupGames(crowd.id);
    assert.ok(rows.length >= 4, crowd.id);
    assert.ok(rows.every((game) => game.crowds.includes(crowd.id)));
  }
  assert.equal(listGroupGames('kids_friendly').some((game) => game.id === 'mafia' || game.id === 'spades'), false);
  assert.equal(listGroupGames('teens_adults').some((game) => game.id === 'spades'), true);
  assert.equal(listGroupGames('grandparents_friendly').some((game) => game.id === 'hearts'), true);
  assert.equal(listGroupGames('all_ages').some((game) => game.id === 'charades'), true);
  assert.equal(groupGame('spades')?.gear, 'cards');
  assert.equal(groupGame('charades')?.gear, 'none');
  assert.equal(groupGame('missing'), null);
  assert.equal(GEAR_LABEL.cards, 'Bring a deck of cards');
  assert.ok(games.filter((game) => game.gear === 'cards').length >= 3);
  assert.match(groupGame('spades')?.how ?? '', /does not promise a deck/i);
});

test('pure helpers never touch the DOM, and the deck wires storage plus a textarea fallback', () => {
  assert.doesNotMatch(LIB, /\b(document|window|localStorage|navigator)\b/);
  assert.match(UI, /data-bot="game-night-deck"/);
  assert.match(UI, /data-themes="alpine-pine fresh-snow"/);
  assert.match(UI, /font-display/);
  assert.match(UI, /var\(--uml-ink\)/);
  assert.match(UI, /var\(--uml-gold\)/);
  assert.match(UI, /html\[data-theme="snow"\]/);
  assert.match(UI, /prefers-reduced-motion:\s*reduce/);
  assert.match(UI, /<textarea/);
  assert.match(UI, /\.select\(\)/);
  assert.match(UI, /execCommand\('copy'\)/);
  assert.match(UI, /localStorage/);
  assert.match(UI, /game-night-reset/);
  assert.match(UI, /COPY_SCOREBOARD_LABEL/);
  assert.doesNotMatch(UI, /801-|435-|Book now|Instantly book|pay now|password|\$\d/i);
});

test('the deck renders each stay without promising unpublished gear', () => {
  const river = renderToStaticMarkup(createElement(GameNightDeck, { house: 'river' }));
  assert.match(river, /data-bot="game-night-deck"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-size="4"/);
  assert.match(river, /data-bot="game-night-zone-river-game-garage"/);
  assert.match(river, /data-bot="game-night-zone-river-recreation-wing"/);
  assert.match(river, /data-bot="game-night-zone-river-main-lodge"/);
  assert.match(river, /data-bot="game-night-zone-river-riverbank"/);
  assert.match(river, /data-quiet="true"/);
  assert.match(river, /data-bot="game-night-quiet"/);
  assert.match(river, /10:00 PM \u2013 6:00 AM/);
  assert.match(river, /Quiet hours 10 PM to 6 AM/);
  assert.match(river, /Heated game garage/);
  assert.match(river, /Recreation room and den/);
  assert.match(river, /data-bot="game-night-round-semifinal"/);
  assert.match(river, /data-bot="game-night-round-final"/);
  assert.doesNotMatch(river, /data-bot="game-night-round-quarterfinal"/);
  assert.match(river, /data-bot="game-night-size-8"/);
  assert.match(river, /data-bot="game-night-copy"/);
  assert.match(river, /Copy Tournament Bracket (&|&amp;) Scoreboard/);
  assert.match(river, /data-bot="game-night-reset"/);
  assert.match(river, new RegExp(RESET_BRACKET_LABEL));
  assert.match(river, /data-bot="game-night-scoreboard"/);
  assert.match(river, /Not yet crowned/);
  assert.match(river, /Family Game Night/);
  assert.equal(claims(river, /pool table|arcade|sauna|hot tub/i), false);
  assert.equal(gameNightTextIsPublic(river.replace(/<[^>]+>/g, ' ')), true);

  const ranch = renderToStaticMarkup(createElement(GameNightDeck, { house: 'ranch' }));
  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /Pool table, arcade cabinet/);
  assert.match(ranch, /Stand-up arcade/);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.match(ranch, /brick fireplace/i);
  assert.equal(claims(ranch, /sauna/i), false);
  assert.doesNotMatch(ranch, /data-house="lindon"|data-house="river"/);

  const lindon = renderToStaticMarkup(createElement(GameNightDeck, { house: 'lindon' }));
  assert.match(lindon, /Living room by the stone fireplace/);
  assert.match(lindon, /Kitchen and coffee station/);
  assert.match(lindon, /Covered front porch/);
  assert.match(lindon, /does not name a game room/i);
  assert.equal(claims(lindon, /sauna|hot tub|pool table|arcade|game room/i), false);
  assert.doesNotMatch(lindon, /data-bot="game-night-gear-list"/);

  const together = renderToStaticMarkup(createElement(GameNightDeck, { house: 'together' }));
  assert.match(together, /data-house="together"/);
  assert.match(together, /Heated game garage/);
  assert.match(together, /Fenced yard and lawn/);
  assert.match(together, /not part of this gathering/);
  assert.doesNotMatch(together, /data-house="lindon"/);
  assert.equal(claims(together, /stone fireplace|sauna|hot tub/i), false);

  const fallback = renderToStaticMarkup(createElement(GameNightDeck, {}));
  assert.match(fallback, /data-house="river"/);
});

test('renaming the champion updates the scoreboard without leaving the bracket', () => {
  const crowned = play(named(4), [
    ['sf1', 't1'],
    ['sf2', 't2'],
    ['final', 't1'],
  ]);
  const renamed = renameTeam(crowned, 't1', 'East Table');
  assert.equal(stayChampion(renamed)?.name, 'East Table');
  assert.match(formatTournamentScoreboard(renamed), /Stay Champion\nEast Table/);
  assert.equal(setCrowd(renamed, 'grandparents_friendly').crowd, 'grandparents_friendly');
  assert.equal(setCrowd(renamed, 'grandparents_friendly').winners.final, 't1');
});
