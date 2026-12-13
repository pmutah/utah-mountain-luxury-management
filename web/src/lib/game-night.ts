/**
 * Family game-night bracket, play spaces, and scoreboard for a stay.
 *
 * Play spaces are citations of the house catalog and the guest guide.
 * A pool table, an arcade, a hot tub, or a sauna is named only when that
 * listing already says so. Quiet hours are the published house-rule clock.
 * Pure functions never touch the DOM. Persistence takes a Storage-shaped
 * adapter and swallows quota and privacy errors.
 */

import { formatQuietClock, gatheringHouseLabel, gatheringHousesIn } from './gathering-layout';
import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const GAME_NIGHT_STORAGE_PREFIX = 'uml-game-night-v1';

export const GAME_NIGHT_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type GameNightHouse = (typeof GAME_NIGHT_HOUSES)[number];

export const BRACKET_SIZES = [4, 8] as const;

export type BracketSize = (typeof BRACKET_SIZES)[number];

export const CROWDS = [
  { id: 'all_ages', label: 'All ages' },
  { id: 'kids_friendly', label: 'Kids' },
  { id: 'teens_adults', label: 'Teens and adults' },
  { id: 'grandparents_friendly', label: 'Grandparents' },
] as const;

export type CrowdId = (typeof CROWDS)[number]['id'];

export const ROUNDS = ['quarterfinal', 'semifinal', 'final'] as const;

export type RoundId = (typeof ROUNDS)[number];

export const GEAR_NEEDS = ['none', 'cards', 'paper'] as const;

export type GearNeed = (typeof GEAR_NEEDS)[number];

export const GEAR_LABEL: Record<GearNeed, string> = {
  none: 'Zero gear',
  cards: 'Bring a deck of cards',
  paper: 'Paper and a pencil the group packs',
};

export const DEFAULT_EVENT_NAME = 'Family Game Night';

export const SCOREBOARD_HEADING = 'Game Night Tournament';

export const COPY_SCOREBOARD_LABEL = 'Copy Tournament Bracket & Scoreboard';

export const RESET_BRACKET_LABEL = 'Reset bracket';

export const CHAMPION_LABEL = 'Stay Champion';

export const EVENT_NAME_LIMIT = 72;

export const TEAM_NAME_LIMIT = 36;

export const CROWD_LABEL: Record<CrowdId, string> = {
  all_ages: 'All ages',
  kids_friendly: 'Kids',
  teens_adults: 'Teens and adults',
  grandparents_friendly: 'Grandparents',
};

export const ROUND_TITLE: Record<RoundId, string> = {
  quarterfinal: 'Quarterfinals',
  semifinal: 'Semifinals',
  final: 'Final',
};

const ROUND_SINGULAR: Record<RoundId, string> = {
  quarterfinal: 'Quarterfinal',
  semifinal: 'Semifinal',
  final: 'Final',
};

const AREA_PREFIXES = ['801', '435'] as const;

const DOLLAR = String.fromCharCode(36);

export type PlayRole = 'play' | 'gathering' | 'meal' | 'grounds';

export type PlayZone = {
  id: string;
  house: HouseId;
  houseLabel: string;
  title: string;
  detail: string;
  citation: string;
  kind: 'indoor' | 'outdoor';
  role: PlayRole;
  quietOutdoor: boolean;
};

export type BracketSlot =
  | { readonly kind: 'seed'; readonly seed: number }
  | { readonly kind: 'winner'; readonly matchId: string };

export type BracketMatchTemplate = {
  id: string;
  round: RoundId;
  index: number;
  home: BracketSlot;
  away: BracketSlot;
};

export type GameNightTeam = {
  id: string;
  name: string;
};

export type GameNightState = {
  version: 1;
  house: GameNightHouse;
  eventName: string;
  size: BracketSize;
  teams: GameNightTeam[];
  winners: Record<string, string>;
  crowd: CrowdId;
};

export type ResolvedMatch = {
  id: string;
  round: RoundId;
  roundTitle: string;
  label: string;
  index: number;
  homeId: string | null;
  awayId: string | null;
  homeName: string;
  awayName: string;
  winnerId: string | null;
  winnerName: string | null;
};

export type BracketRoundView = {
  id: RoundId;
  label: string;
  matches: ResolvedMatch[];
};

export type StayChampion = {
  teamId: string;
  name: string;
};

export type BracketProjection = {
  rounds: BracketRoundView[];
  champion: StayChampion | null;
};

export type GroupGame = {
  id: string;
  title: string;
  summary: string;
  how: string;
  players: string;
  crowds: readonly CrowdId[];
  gear: GearNeed;
};

/** Callers may pass the browser storage object. Tests pass an in-memory store. */
export type GameNightStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const FOUR_TEAM: readonly BracketMatchTemplate[] = [
  { id: 'sf1', round: 'semifinal', index: 1, home: { kind: 'seed', seed: 1 }, away: { kind: 'seed', seed: 4 } },
  { id: 'sf2', round: 'semifinal', index: 2, home: { kind: 'seed', seed: 2 }, away: { kind: 'seed', seed: 3 } },
  { id: 'final', round: 'final', index: 1, home: { kind: 'winner', matchId: 'sf1' }, away: { kind: 'winner', matchId: 'sf2' } },
];

const EIGHT_TEAM: readonly BracketMatchTemplate[] = [
  { id: 'qf1', round: 'quarterfinal', index: 1, home: { kind: 'seed', seed: 1 }, away: { kind: 'seed', seed: 8 } },
  { id: 'qf2', round: 'quarterfinal', index: 2, home: { kind: 'seed', seed: 4 }, away: { kind: 'seed', seed: 5 } },
  { id: 'qf3', round: 'quarterfinal', index: 3, home: { kind: 'seed', seed: 2 }, away: { kind: 'seed', seed: 7 } },
  { id: 'qf4', round: 'quarterfinal', index: 4, home: { kind: 'seed', seed: 3 }, away: { kind: 'seed', seed: 6 } },
  { id: 'sf1', round: 'semifinal', index: 1, home: { kind: 'winner', matchId: 'qf1' }, away: { kind: 'winner', matchId: 'qf2' } },
  { id: 'sf2', round: 'semifinal', index: 2, home: { kind: 'winner', matchId: 'qf3' }, away: { kind: 'winner', matchId: 'qf4' } },
  { id: 'final', round: 'final', index: 1, home: { kind: 'winner', matchId: 'sf1' }, away: { kind: 'winner', matchId: 'sf2' } },
];

const GAMES: readonly GroupGame[] = [
  {
    id: 'charades',
    title: 'Charades Championship',
    summary: 'Act a title. The other side guesses. No props.',
    how: 'Write family titles on scraps if you packed paper, or whisper the category. One player acts for two minutes. The other side guesses. Then switch.',
    players: '4 or more',
    crowds: ['all_ages', 'kids_friendly', 'teens_adults', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'twenty-questions',
    title: 'Twenty Questions',
    summary: 'One player thinks of a person or place. The group has twenty yes-or-no questions.',
    how: 'The thinker may only answer yes or no. A correct guess wins the point. Cap it at twenty questions so the next thinker gets a turn.',
    players: '3 or more',
    crowds: ['all_ages', 'kids_friendly', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'story-chain',
    title: 'Story Chain',
    summary: 'Each person adds one sentence to a story the whole group is telling.',
    how: 'The oldest guest starts with a place and a person. Each next voice adds one sentence and may not erase what came before. End when the story finds a stopping place.',
    players: '3 or more',
    crowds: ['all_ages', 'kids_friendly', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'telephone',
    title: 'Telephone',
    summary: 'A whispered sentence travels the circle and comes back changed.',
    how: 'Sit in a circle. The first player whispers one sentence. Each person passes what they heard. The last player says it aloud, then the first player reveals the original.',
    players: '5 or more',
    crowds: ['all_ages', 'kids_friendly'],
    gear: 'none',
  },
  {
    id: 'name-that-tune',
    title: 'Name That Tune',
    summary: 'Hum a song. The group names it. Keep the volume soft after dark.',
    how: 'One person hums or la-las a tune the family knows. No speakers. The first correct title wins the point. Skip any song the kids should not hear.',
    players: '3 or more',
    crowds: ['all_ages', 'teens_adults', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'trivia-showdown',
    title: 'Reunion Trivia Showdown',
    summary: 'The group writes the questions, then plays them back.',
    how: 'Each family writes five questions about shared history. A host reads them. Teams answer on paper or out loud. The host keeps the score. No outside quiz service is required.',
    players: '4 or more',
    crowds: ['all_ages', 'kids_friendly', 'teens_adults', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'categories',
    title: 'Categories',
    summary: 'A letter and a category. Go around the circle until someone stalls.',
    how: 'Pick a letter and a category such as rivers, cousins, or desserts. Each person names one example that starts with that letter. Repeat answers are out. The player who stalls sits the next letter out.',
    players: '3 or more',
    crowds: ['all_ages', 'kids_friendly', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'wink-murder',
    title: 'Wink Murder',
    summary: 'A quiet living-room game. The winker is out to catch every eye.',
    how: 'One detective leaves the room. Everyone else looks down while a winker is chosen. The detective returns. The winker eliminates players by winking. The detective has three guesses.',
    players: '6 or more',
    crowds: ['teens_adults', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'mafia',
    title: 'Mafia',
    summary: 'A narrator, a village, and one hidden team. Talk it out.',
    how: 'The narrator assigns roles by a tap on the shoulder. Eyes close at night. The village debates by day. Play only with guests who want a bluffing game, and stop while it is still friendly.',
    players: '7 or more',
    crowds: ['teens_adults'],
    gear: 'none',
  },
  {
    id: 'celebrity',
    title: 'Celebrity',
    summary: 'Names the family actually knows, played in three rounds.',
    how: 'Each person writes a few names the group shares. Round one is words. Round two is charades. Round three is one word. Same names every round.',
    players: '6 or more',
    crowds: ['all_ages', 'teens_adults', 'grandparents_friendly'],
    gear: 'paper',
  },
  {
    id: 'spades',
    title: 'Family Spades',
    summary: 'Partnership cards. Bring a deck. Extra guests rotate in.',
    how: 'Four players, two pairs. Bid, then take tricks. A fifth guest keeps score and swaps in after a rubber. The house listing does not promise a deck on site.',
    players: '4, plus a scorekeeper',
    crowds: ['teens_adults'],
    gear: 'cards',
  },
  {
    id: 'hearts',
    title: 'Hearts',
    summary: 'A classic trick game that grandparents already know.',
    how: 'Four players. Hearts and the queen of spades score. Pass three cards at the start of the hand. The low score after a set number of hands wins.',
    players: '4',
    crowds: ['teens_adults', 'grandparents_friendly'],
    gear: 'cards',
  },
  {
    id: 'crazy-eights',
    title: 'Crazy Eights',
    summary: 'A simple shedding game for mixed ages.',
    how: 'Deal seven cards when four play, or five when more join. Match the suit or the rank. An eight is wild. First player out wins the hand.',
    players: '2 to 6',
    crowds: ['all_ages', 'kids_friendly', 'grandparents_friendly'],
    gear: 'cards',
  },
  {
    id: 'spoons',
    title: 'Spoons',
    summary: 'A fast card game. Pack spoons, or wash the ones you borrow.',
    how: 'One fewer spoon than players. Pass cards until someone has four of a kind, then reach for a spoon. Everyone else reaches too. The player left without one takes a letter.',
    players: '4 or more',
    crowds: ['kids_friendly', 'teens_adults'],
    gear: 'cards',
  },
  {
    id: 'red-light-green-light',
    title: 'Red Light, Green Light',
    summary: 'A movement game for outside, and only before quiet hours.',
    how: 'One caller faces away. Green light means step forward. Red light means freeze. Anyone caught moving goes back. Finish outside before quiet hours, then move the next game inside.',
    players: '4 or more',
    crowds: ['all_ages', 'kids_friendly'],
    gear: 'none',
  },
  {
    id: 'pictionary',
    title: 'Pictionary',
    summary: 'Draw the clue. No acting. The team guesses.',
    how: 'Pack paper and a pencil. One player draws without letters or numbers. The team guesses. Sixty seconds. Then the other team draws.',
    players: '4 or more',
    crowds: ['all_ages', 'kids_friendly', 'teens_adults'],
    gear: 'paper',
  },
  {
    id: 'two-truths',
    title: 'Two Truths and a Tale',
    summary: 'Three statements. The group finds the invented one.',
    how: 'Each person shares two true stories and one tale. The group votes. Reveal the tale, then the next person goes. Keep the stories kind.',
    players: '3 or more',
    crowds: ['teens_adults', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'memory-circle',
    title: 'Memory Circle',
    summary: 'A tray of objects the group already packed. Study, cover, recall.',
    how: 'Gather a dozen small objects from what the group brought. Everyone studies them for thirty seconds. Cover the tray. The longest accurate list wins. Put every object back.',
    players: '2 or more',
    crowds: ['all_ages', 'kids_friendly', 'grandparents_friendly'],
    gear: 'none',
  },
  {
    id: 'rock-paper-scissors',
    title: 'Rock Paper Scissors Ladder',
    summary: 'A zero-gear decider when the bracket needs a winner.',
    how: 'Best of three. The winner advances. Ties replay. Use this when a match is stuck and nobody packed cards.',
    players: '2 at a time',
    crowds: ['all_ages', 'kids_friendly', 'teens_adults', 'grandparents_friendly'],
    gear: 'none',
  },
];

const ZONE_BAN: Record<HouseId, RegExp> = {
  river: /pool table|arcade|sauna|hot tub/i,
  ranch: /sauna|heated game garage|stone fireplace|recreation wing|provo river/i,
  lindon: /sauna|hot tub|pool table|arcade|game room|dining table|pergola|heated game garage|brick fireplace/i,
};

const lineCache = new Map<HouseId, string[]>();

let zoneCache: Record<HouseId, PlayZone[]> | null = null;

export function isGameNightHouse(value: unknown): value is GameNightHouse {
  return typeof value === 'string' && (GAME_NIGHT_HOUSES as readonly string[]).includes(value);
}

export function normalizeGameNightHouse(value: unknown): GameNightHouse {
  return isGameNightHouse(value) ? value : 'river';
}

export function gameNightHousesIn(house: GameNightHouse): readonly HouseId[] {
  return gatheringHousesIn(normalizeGameNightHouse(house));
}

export function houseLabel(house: GameNightHouse): string {
  return gatheringHouseLabel(normalizeGameNightHouse(house));
}

export function gameNightStorageKey(house: GameNightHouse): string {
  return `${GAME_NIGHT_STORAGE_PREFIX}:${normalizeGameNightHouse(house)}`;
}

export function normalizeCrowd(value: unknown): CrowdId {
  const found = CROWDS.find((item) => item.id === value);
  return found ? found.id : 'all_ages';
}

export function normalizeBracketSize(value: unknown): BracketSize {
  return value === 8 ? 8 : 4;
}

export function defaultTeamName(seed: number): string {
  return `Team ${seed}`;
}

export function scrubGuestDraft(value: string, limit: number): string {
  const cap = Number.isInteger(limit) && limit > 0 ? limit : 0;
  const stripped = stripSecrets(value).replace(/[\u0000-\u001F\u007F]/g, ' ');
  const trailing = /\s$/.test(stripped);
  let core = stripped.replace(/\s+/g, ' ');
  if (core.startsWith(' ')) core = core.slice(1);
  if (core.length > cap) core = core.slice(0, cap);
  if (!core.trim()) return '';
  if (trailing && !core.endsWith(' ') && core.length < cap) return `${core} `;
  return core;
}

export function scrubGuestLabel(value: string, fallback: string, limit: number): string {
  const cleaned = scrubGuestDraft(value, limit).trim();
  return cleaned || fallback;
}

export function gameNightTextIsPublic(text: string): boolean {
  if (text.includes(DOLLAR)) return false;
  if (/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/.test(text)) return false;
  if (AREA_PREFIXES.some((prefix) => text.includes(`${prefix}-`) || text.includes(`${prefix}.`))) return false;
  if (/\bdoor\s*codes?\b/i.test(text)) return false;
  if (/\bwi-?fi\b/i.test(text) || /\bwifi\b/i.test(text)) return false;
  if (/\bpasswords?\b/i.test(text)) return false;
  if (/\bbook\s+now\b/i.test(text)) return false;
  if (/\binstantly\s+book\b/i.test(text)) return false;
  if (/\binstant\s+book\b/i.test(text)) return false;
  if (/\bpay\s+now\b/i.test(text)) return false;
  if (/\b\d(?:\.\d)?\s*-?\s*stars?\b/i.test(text)) return false;
  return true;
}

export function bracketTemplate(size: BracketSize): readonly BracketMatchTemplate[] {
  return size === 8 ? EIGHT_TEAM : FOUR_TEAM;
}

export function bracketPathLabel(size: BracketSize): string {
  return size === 8 ? 'Quarterfinals, then semifinals, then the final.' : 'Semifinals, then the final.';
}

export function freshGameNight(house: GameNightHouse, size: BracketSize = 4): GameNightState {
  return normalize({
    version: 1,
    house: normalizeGameNightHouse(house),
    eventName: DEFAULT_EVENT_NAME,
    size,
    teams: [],
    winners: {},
    crowd: 'all_ages',
  });
}

export function renameEvent(state: GameNightState, name: string): GameNightState {
  const eventName = scrubGuestDraft(name, EVENT_NAME_LIMIT);
  if (eventName === state.eventName) return state;
  return { ...state, eventName };
}

export function commitEventName(state: GameNightState): GameNightState {
  const eventName = scrubGuestLabel(state.eventName, DEFAULT_EVENT_NAME, EVENT_NAME_LIMIT);
  if (eventName === state.eventName) return state;
  return { ...state, eventName };
}

export function renameTeam(state: GameNightState, teamId: string, name: string): GameNightState {
  if (!state.teams.some((team) => team.id === teamId)) return state;
  const teams = state.teams.map((team) =>
    team.id === teamId ? { ...team, name: scrubGuestDraft(name, TEAM_NAME_LIMIT) } : team,
  );
  if (teams.every((team, index) => team.name === state.teams[index]?.name)) return state;
  return { ...state, teams };
}

export function commitTeamName(state: GameNightState, teamId: string): GameNightState {
  const teams = state.teams.map((team) => {
    if (team.id !== teamId) return team;
    const seed = Number(team.id.slice(1));
    return { ...team, name: scrubGuestLabel(team.name, defaultTeamName(seed), TEAM_NAME_LIMIT) };
  });
  if (teams.every((team, index) => team.name === state.teams[index]?.name)) return state;
  return { ...state, teams };
}

export function resizeBracket(state: GameNightState, size: BracketSize): GameNightState {
  if (state.size === size) return state;
  return normalize({ ...state, size, winners: {} });
}

export function setCrowd(state: GameNightState, crowd: CrowdId): GameNightState {
  const next = normalizeCrowd(crowd);
  if (state.crowd === next) return state;
  return { ...state, crowd: next };
}

export function setMatchWinner(state: GameNightState, matchId: string, teamId: string | null): GameNightState {
  if (!bracketTemplate(state.size).some((match) => match.id === matchId)) return state;
  const winners = { ...state.winners };
  if (teamId === null) delete winners[matchId];
  else winners[matchId] = teamId;
  const next = normalize({ ...state, winners });
  if (sameWinners(state.winners, next.winners)) return state;
  return next;
}

export function projectBracket(state: GameNightState): BracketProjection {
  const clean = normalize(state);
  const template = bracketTemplate(clean.size);
  const matches = template.map((match) => resolveMatch(clean, match));
  const rounds: BracketRoundView[] = [];
  for (const round of ROUNDS) {
    const rows = matches.filter((match) => match.round === round);
    if (rows.length === 0) continue;
    rounds.push({ id: round, label: ROUND_TITLE[round], matches: rows });
  }
  const finalMatch = matches.find((match) => match.id === 'final');
  const champion =
    finalMatch?.winnerId && finalMatch.winnerName
      ? { teamId: finalMatch.winnerId, name: finalMatch.winnerName }
      : null;
  return { rounds, champion };
}

export function stayChampion(state: GameNightState): StayChampion | null {
  return projectBracket(state).champion;
}

export function allGroupGames(): readonly GroupGame[] {
  return GAMES;
}

export function listGroupGames(crowd: CrowdId = 'all_ages'): readonly GroupGame[] {
  const id = normalizeCrowd(crowd);
  return GAMES.filter((game) => game.crowds.includes(id));
}

export function groupGame(id: string): GroupGame | null {
  return GAMES.find((game) => game.id === id) ?? null;
}

export function publishedPlayZones(house: GameNightHouse): PlayZone[] {
  const id = normalizeGameNightHouse(house);
  return gameNightHousesIn(id).flatMap((home) => zonesFor(home).map((zone) => ({ ...zone })));
}

export function publishedTableGear(house: GameNightHouse): readonly string[] {
  const id = normalizeGameNightHouse(house);
  if (id !== 'ranch' && id !== 'together') return [];
  return [cite('ranch', /^Pool table$/), cite('ranch', /^Stand-up arcade$/), cite('ranch', /^Theater seating and a bar$/)];
}

export function gearHonesty(house: GameNightHouse): string {
  const id = normalizeGameNightHouse(house);
  if (id === 'lindon') {
    return 'The Lindon House listing does not name a game room, a pool table, an arcade, a hot tub, or a sauna. Bring any cards you want and play in the living room.';
  }
  if (id === 'river') {
    return 'The River House listing does not name a pool table or an arcade cabinet. Play in the heated game garage, or use a zero-gear game.';
  }
  if (id === 'ranch') {
    return 'The Ranch House listing names a pool table, an arcade cabinet, theater seating, and a bar. The games below do not require them.';
  }
  return 'On this compound the Ranch House listing names a pool table and an arcade cabinet, and the River House listing does not. The Lindon House is not part of this gathering.';
}

export function scopeLead(house: GameNightHouse): string {
  const id = normalizeGameNightHouse(house);
  const zones = publishedPlayZones(id);
  const indoor = zones
    .filter((zone) => zone.kind === 'indoor')
    .map((zone) => zone.title)
    .join(', ');
  const outdoor = zones
    .filter((zone) => zone.kind === 'outdoor')
    .map((zone) => zone.title)
    .join(', ');
  const who =
    id === 'together'
      ? 'This gathering is the River House and the Ranch House. The Lindon House is a separate stay and is not part of it.'
      : houseLabel(id);
  return `${who} Indoor: ${indoor}. Outdoor, before quiet hours: ${outdoor}.`;
}

export function outdoorQuietLine(house: GameNightHouse): string {
  const sentences = [
    ...new Set(
      gameNightHousesIn(house)
        .map((id) => quietHoursSentence(id).trim())
        .filter((sentence) => sentence.length > 0),
    ),
  ];
  const sentence = sentences[0];
  if (!sentence) throw new Error('Published quiet hours are missing.');
  const clock = formatQuietClock(sentence);
  if (!clock.includes(':')) throw new Error('Published quiet hours could not be read.');
  return `Outdoor decks, yards, porches, and riverbank grounds stay quiet from ${clock}. ${sentences.join(' ')}`;
}

export function gatheringBoundary(house: GameNightHouse): string {
  const lines = gameNightHousesIn(house).map((id) => `${houseLabel(id)}: ${partySentence(id)}`);
  return `This tournament is for the group already staying. ${lines.join(' ')}`;
}

export function formatTournamentScoreboard(state: GameNightState): string {
  const clean = normalize(state);
  const view = projectBracket(clean);
  const lines = [
    SCOREBOARD_HEADING,
    houseLabel(clean.house),
    displayEvent(clean),
    clean.size === 8 ? 'Eight-team single elimination' : 'Four-team single elimination',
    bracketPathLabel(clean.size),
    '',
    'Quiet hours',
    outdoorQuietLine(clean.house),
    gatheringBoundary(clean.house),
    '',
    'Play spaces',
    ...publishedPlayZones(clean.house).map((zone) => {
      const where = zone.kind === 'outdoor' ? 'outdoor' : 'indoor';
      return `${zone.title} (${where}, ${zone.houseLabel}) — ${zone.detail}`;
    }),
    '',
    gearHonesty(clean.house),
    '',
  ];
  for (const round of view.rounds) {
    lines.push(round.label);
    for (const match of round.matches) {
      const winner = match.winnerName ? `winner ${match.winnerName}` : 'winner pending';
      lines.push(`${match.label}: ${match.homeName} vs ${match.awayName} — ${winner}`);
    }
    lines.push('');
  }
  lines.push(CHAMPION_LABEL);
  lines.push(view.champion ? view.champion.name : 'Not yet crowned');
  lines.push('');
  lines.push(`Game ideas · ${CROWD_LABEL[clean.crowd]}`);
  for (const game of listGroupGames(clean.crowd)) {
    lines.push(`${game.title} — ${game.summary}`);
  }
  const text = lines.join('\n').trim();
  if (!gameNightTextIsPublic(text)) throw new Error('Game night scoreboard is not public.');
  return text;
}

export function loadGameNight(store: GameNightStore | null | undefined, house: GameNightHouse): GameNightState {
  const id = normalizeGameNightHouse(house);
  if (!store) return freshGameNight(id);
  try {
    const raw = store.getItem(gameNightStorageKey(id));
    if (!raw) return freshGameNight(id);
    return readStored(raw, id) ?? freshGameNight(id);
  } catch {
    return freshGameNight(id);
  }
}

export function saveGameNight(store: GameNightStore | null | undefined, state: GameNightState): boolean {
  if (!store) return false;
  try {
    const clean = normalize(state);
    store.setItem(gameNightStorageKey(clean.house), JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function resetGameNight(store: GameNightStore | null | undefined, house: GameNightHouse): GameNightState {
  const id = normalizeGameNightHouse(house);
  if (store) {
    try {
      store.removeItem(gameNightStorageKey(id));
    } catch {
      // A blocked store still resets the in-memory bracket.
    }
  }
  return freshGameNight(id);
}

function partySentence(house: HouseId): string {
  const stay = houseRules(house).find((rule) => rule.id === 'stay')?.text ?? '';
  const sentence = stay.match(/No parties[^.]*\./)?.[0]?.trim() ?? '';
  if (!sentence) throw new Error(`Published party rule is missing for ${house}.`);
  return sentence;
}

function linesFor(house: HouseId): string[] {
  const cached = lineCache.get(house);
  if (cached) return cached;
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const chunks = [
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.where]),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...stay.notes.map((note) => note.body),
  ];
  const lines: string[] = [];
  for (const chunk of chunks) {
    for (const part of chunk.split(/(?<=\.)\s+/)) {
      const line = part.trim();
      if (line) lines.push(line);
    }
  }
  lineCache.set(house, lines);
  return lines;
}

function cite(house: HouseId, pattern: RegExp): string {
  const found = linesFor(house).find((line) => pattern.test(line));
  if (!found) throw new Error(`Game night is missing a published line for ${house}: ${pattern}`);
  return found;
}

function zonesFor(house: HouseId): readonly PlayZone[] {
  if (!zoneCache) {
    zoneCache = {
      river: buildRiverZones(),
      ranch: buildRanchZones(),
      lindon: buildLindonZones(),
    };
  }
  return zoneCache[house];
}

function buildRiverZones(): PlayZone[] {
  const garageTitle = cite('river', /^A heated game garage$/);
  const garageGear = cite('river', /games and river gear/i);
  const garageAmenity = cite('river', /^Heated game garage$/);
  const wingName = cite('river', /^Recreation Wing$/);
  const wingWhere = cite('river', /^The recreation wing$/);
  const wingRoom = cite('river', /^Recreation room and den$/);
  const greatRoom = cite('river', /^Great room with a fireplace$/);
  const mainFloor = cite('river', /great room with a fireplace, a dining table/i);
  const lodge = cite('river', /^Main Lodge$/);
  const bank = cite('river', /^Provo River frontage$/);
  const cold = cite('river', /cold and fast/i);
  const jackets = cite('river', /life jackets/i);
  const zones = [
    makeZone({
      id: 'river-game-garage',
      house: 'river',
      title: 'Heated game garage',
      citation: garageAmenity,
      kind: 'indoor',
      role: 'play',
      detail: `${garageTitle}. ${garageGear} ${garageAmenity}. Run the bracket in this indoor room.`,
    }),
    makeZone({
      id: 'river-recreation-wing',
      house: 'river',
      title: 'Recreation Wing',
      citation: wingRoom,
      kind: 'indoor',
      role: 'gathering',
      detail: `${wingName}. ${wingWhere}. ${wingRoom}. Split a second round here when the great room is full.`,
    }),
    makeZone({
      id: 'river-main-lodge',
      house: 'river',
      title: 'Main Lodge great room',
      citation: greatRoom,
      kind: 'indoor',
      role: 'gathering',
      detail: `${lodge}. ${greatRoom}. ${mainFloor}`,
    }),
    makeZone({
      id: 'river-riverbank',
      house: 'river',
      title: 'Riverbank grounds',
      citation: bank,
      kind: 'outdoor',
      role: 'grounds',
      detail: `${bank}. ${cold} ${jackets} Move the tournament inside when quiet hours begin.`,
    }),
  ];
  assertZoneCopy('river', zones);
  return zones;
}

function buildRanchZones(): PlayZone[] {
  const gameTitle = cite('ranch', /^A game room for the group$/);
  const gameDetail = cite('ranch', /arcade cabinet/i);
  const lower = cite('ranch', /lower level is the fun one/i);
  const living = cite('ranch', /^The main floor holds the kitchen/i);
  const dining = cite('ranch', /^Dining table for the group$/);
  const yard = cite('ranch', /^Fenced yard and lawn$/);
  const zones = [
    makeZone({
      id: 'ranch-game-room',
      house: 'ranch',
      title: 'Game room',
      citation: gameDetail,
      kind: 'indoor',
      role: 'play',
      detail: `${gameTitle}. ${gameDetail} ${lower}`,
    }),
    makeZone({
      id: 'ranch-main-floor',
      house: 'ranch',
      title: 'Main-floor living room',
      citation: living,
      kind: 'indoor',
      role: 'gathering',
      detail: `${living} ${dining}. Gather here when the game room is mid-round.`,
    }),
    makeZone({
      id: 'ranch-yard',
      house: 'ranch',
      title: 'Fenced yard and lawn',
      citation: yard,
      kind: 'outdoor',
      role: 'grounds',
      detail: `${yard}. Outdoor play ends when quiet hours begin.`,
    }),
  ];
  assertZoneCopy('ranch', zones);
  return zones;
}

function buildLindonZones(): PlayZone[] {
  const hearthStory = cite('lindon', /stone fireplace in the living room/i);
  const hearth = cite('lindon', /^Stone fireplace$/);
  const kitchen = cite('lindon', /^Full kitchen$/);
  const coffee = cite('lindon', /^Coffee and tea station$/);
  const porch = cite('lindon', /^Covered front porch$/);
  const yard = cite('lindon', /^Fenced yard$/);
  const zones = [
    makeZone({
      id: 'lindon-living-room',
      house: 'lindon',
      title: 'Living room by the stone fireplace',
      citation: hearth,
      kind: 'indoor',
      role: 'gathering',
      detail: `${hearth}. ${hearthStory} Cards and charades the group brings belong in this room.`,
    }),
    makeZone({
      id: 'lindon-meal-hub',
      house: 'lindon',
      title: 'Kitchen and coffee station',
      citation: kitchen,
      kind: 'indoor',
      role: 'meal',
      detail: `${kitchen}. ${coffee}. This is the meal hub for the scorecard and a deck the group packs.`,
    }),
    makeZone({
      id: 'lindon-porch',
      house: 'lindon',
      title: 'Covered front porch',
      citation: porch,
      kind: 'outdoor',
      role: 'grounds',
      detail: `${porch}. Step out before quiet hours, then come back to the stone fireplace.`,
    }),
    makeZone({
      id: 'lindon-yard',
      house: 'lindon',
      title: 'Fenced yard',
      citation: yard,
      kind: 'outdoor',
      role: 'grounds',
      detail: `${yard}. Outdoor play stays in the fenced yard and ends when quiet hours begin.`,
    }),
  ];
  assertZoneCopy('lindon', zones);
  return zones;
}

function makeZone(input: Omit<PlayZone, 'houseLabel' | 'quietOutdoor'>): PlayZone {
  const zone: PlayZone = {
    ...input,
    houseLabel: houseLabel(input.house),
    quietOutdoor: input.kind === 'outdoor',
  };
  if (!zone.detail.includes(zone.citation)) {
    throw new Error(`Play zone ${zone.id} dropped its published citation.`);
  }
  if (!gameNightTextIsPublic(zone.detail) || !gameNightTextIsPublic(zone.title)) {
    throw new Error(`Play zone ${zone.id} is not public.`);
  }
  return zone;
}

function assertZoneCopy(house: HouseId, zones: readonly PlayZone[]) {
  const blob = zones.map((zone) => `${zone.title}\n${zone.detail}`).join('\n');
  if (ZONE_BAN[house].test(blob)) {
    throw new Error(`Game night zones for ${house} include a space this stay does not publish for play.`);
  }
  for (const zone of zones) {
    if (zone.kind === 'outdoor' && !zone.quietOutdoor) {
      throw new Error(`Outdoor zone ${zone.id} is missing the quiet-hours flag.`);
    }
  }
}

function normalize(state: GameNightState): GameNightState {
  const house = normalizeGameNightHouse(state.house);
  const size = state.size === 8 ? 8 : 4;
  const teams = Array.from({ length: size }, (_, index) => {
    const seed = index + 1;
    const id = `t${seed}`;
    const existing = state.teams.find((team) => team.id === id);
    return {
      id,
      name: scrubGuestLabel(existing?.name ?? '', defaultTeamName(seed), TEAM_NAME_LIMIT),
    };
  });
  const draft: GameNightState = {
    version: 1,
    house,
    eventName: scrubGuestLabel(state.eventName, DEFAULT_EVENT_NAME, EVENT_NAME_LIMIT),
    size,
    teams,
    winners: {},
    crowd: normalizeCrowd(state.crowd),
  };
  draft.winners = sanitizedWinners(draft, state.winners);
  return draft;
}

function sanitizedWinners(state: GameNightState, proposed: Record<string, string>): Record<string, string> {
  const winners: Record<string, string> = {};
  for (const match of bracketTemplate(state.size)) {
    const pick = proposed[match.id];
    if (!pick) continue;
    const home = resolveSlot(state, match.home, winners);
    const away = resolveSlot(state, match.away, winners);
    if (home && away && (pick === home || pick === away)) winners[match.id] = pick;
  }
  return winners;
}

function resolveSlot(state: GameNightState, slot: BracketSlot, winners: Record<string, string>): string | null {
  if (slot.kind === 'seed') return state.teams[slot.seed - 1]?.id ?? null;
  return winners[slot.matchId] ?? null;
}

function resolveMatch(state: GameNightState, match: BracketMatchTemplate): ResolvedMatch {
  const homeId = resolveSlot(state, match.home, state.winners);
  const awayId = resolveSlot(state, match.away, state.winners);
  const winnerId = state.winners[match.id] ?? null;
  return {
    id: match.id,
    round: match.round,
    roundTitle: ROUND_TITLE[match.round],
    label: matchLabel(match),
    index: match.index,
    homeId,
    awayId,
    homeName: sideName(state, match.home, homeId),
    awayName: sideName(state, match.away, awayId),
    winnerId,
    winnerName: winnerId ? displayTeam(state, winnerId) : null,
  };
}

function sideName(state: GameNightState, slot: BracketSlot, teamId: string | null): string {
  if (teamId) return displayTeam(state, teamId);
  if (slot.kind === 'winner') {
    const feeder = bracketTemplate(state.size).find((match) => match.id === slot.matchId);
    return feeder ? `Winner of ${matchLabel(feeder)}` : 'Winner pending';
  }
  return 'Open seat';
}

function matchLabel(match: BracketMatchTemplate): string {
  if (match.round === 'final') return 'Final';
  return `${ROUND_SINGULAR[match.round]} ${match.index}`;
}

function displayTeam(state: GameNightState, teamId: string): string {
  const team = state.teams.find((item) => item.id === teamId);
  const seed = Number(teamId.slice(1));
  return scrubGuestLabel(team?.name ?? '', defaultTeamName(seed), TEAM_NAME_LIMIT);
}

function displayEvent(state: GameNightState): string {
  return scrubGuestLabel(state.eventName, DEFAULT_EVENT_NAME, EVENT_NAME_LIMIT);
}

function sameWinners(left: Record<string, string>, right: Record<string, string>): boolean {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  return leftKeys.every((key) => left[key] === right[key]);
}

function readStored(raw: string, house: GameNightHouse): GameNightState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (record.version !== 1 || record.house !== house) return null;
  if (record.size !== 4 && record.size !== 8) return null;
  const teams = Array.isArray(record.teams)
    ? record.teams.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as Record<string, unknown>;
        if (typeof row.id !== 'string' || typeof row.name !== 'string') return [];
        return [{ id: row.id, name: row.name }];
      })
    : [];
  const winners: Record<string, string> = {};
  if (record.winners && typeof record.winners === 'object' && !Array.isArray(record.winners)) {
    for (const [key, value] of Object.entries(record.winners as Record<string, unknown>)) {
      if (typeof value === 'string') winners[key] = value;
    }
  }
  return normalize({
    version: 1,
    house,
    eventName: typeof record.eventName === 'string' ? record.eventName : '',
    size: record.size,
    teams,
    winners,
    crowd: normalizeCrowd(record.crowd),
  });
}

function stripSecrets(value: string): string {
  let text = value;
  text = text.replace(/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/g, ' ');
  text = text.replace(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/g, ' ');
  for (const prefix of AREA_PREFIXES) {
    text = text.replace(new RegExp(`\\b${prefix}[-.\\s)]*\\d{3}[-.\\s]*\\d{4}\\b`, 'g'), ' ');
    text = text.replace(new RegExp(`\\b${prefix}\\d{7}\\b`, 'g'), ' ');
  }
  text = text.replace(/\bdoor\s*codes?\b[^.]{0,40}/gi, ' ');
  text = text.replace(/\bwi-?fi\b[^.]{0,48}/gi, ' ');
  text = text.replace(/\bwifi\b[^.]{0,48}/gi, ' ');
  text = text.replace(/\bpasswords?\b[^.]{0,32}/gi, ' ');
  text = text.replace(/\bbook\s+now\b/gi, ' ');
  text = text.replace(/\binstantly\s+book\b/gi, ' ');
  text = text.replace(/\binstant\s+book\b/gi, ' ');
  text = text.replace(/\bpay\s+now\b/gi, ' ');
  text = text.replace(/\b\d(?:\.\d)?\s*-?\s*stars?\b/gi, ' ');
  let guard = 0;
  while (text.includes(DOLLAR) && guard < 12) {
    const at = text.indexOf(DOLLAR);
    let end = at + 1;
    if (text[end] === ' ') end += 1;
    while (end < text.length && /[\d,.]/.test(text[end] ?? '')) end += 1;
    text = `${text.slice(0, at)} ${text.slice(end)}`;
    guard += 1;
  }
  return text;
}
