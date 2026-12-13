import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseFacts, houseProfile } from './house-catalog.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  BOOKING_CONFIGS,
  GROUP_PROFILES,
  PRIORITIES,
  PRIORITY_IDS,
  PRIORITY_WEIGHT_MAX,
  VOTE_BALLOT_MAX,
  decideFamilyStay,
  decodeVoteState,
  derivedSleeps,
  emptyVoteState,
  emptyWeights,
  encodeVoteState,
  listCompareOptions,
  normalizeVoteState,
  publicAmenityLines,
  sanitizeVoterName,
  voteShareUrl,
  type CompareOption,
  type FamilyDecision,
  type PriorityId,
  type VoteState,
} from './compare-vote.ts';

const CAPACITY_NUMBERS = [
  ...new Set([
    SLEEPS.river,
    SLEEPS.ranch,
    SLEEPS.lindon,
    SLEEPS_TOGETHER,
    ...RIVER_UNIT_DETAIL.map((unit) => unit.sleeps),
  ]),
];

const PRODUCTION_FILES = [
  join(process.cwd(), 'src', 'lib', 'compare-vote.ts'),
  join(process.cwd(), 'src', 'components', 'CompareVoteStudio.tsx'),
];

function option(id: string): CompareOption {
  const found = listCompareOptions().find((row) => row.id === id);
  assert.ok(found, id);
  return found;
}

function weighted(id: PriorityId, votes: VoteState['votes'] = [], party?: number): FamilyDecision {
  const state: VoteState = { weights: { ...emptyWeights(), [id]: PRIORITY_WEIGHT_MAX }, votes };
  if (party != null) state.party = party;
  return decideFamilyStay(state);
}

function summary(decision: FamilyDecision): string {
  return decision.options
    .map(
      (row) =>
        `${row.option.id} fit=${row.fits} score=${row.decisionScore} trait=${row.traitScore} votes=${row.votes} ski=${row.option.traits.ski} river=${row.option.traits.river} games=${row.option.traits.games} access=${row.option.traits.access} privacy=${row.option.traits.privacy} pool=${row.option.traits.pool} sleeps=${row.option.sleeps}`,
    )
    .join(' || ');
}

function fact(house: HouseId, label: 'Bedrooms' | 'Baths'): number {
  return Number(houseFacts(house).find((row) => row.label === label)?.value);
}

function capacityHits(source: string): string[] {
  const hits: string[] = [];
  const lines = source.split(/\r?\n/);
  for (const value of CAPACITY_NUMBERS) {
    const pattern = new RegExp(`(?<![A-Za-z0-9_.])${value}(?![A-Za-z0-9_])`);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? '';
      if (pattern.test(line)) hits.push(`${value} on line ${index + 1}: ${line.trim()}`);
    }
  }
  return hits;
}

test('sleep counts for the four stays and the River wings come from the published sources', () => {
  const deck = listCompareOptions();
  assert.equal(deck.length, BOOKING_CONFIGS.length + RIVER_UNIT_DETAIL.length);
  assert.equal(option('river').sleeps, SLEEPS.river);
  assert.equal(option('ranch').sleeps, SLEEPS.ranch);
  assert.equal(option('lindon').sleeps, SLEEPS.lindon);
  assert.equal(option('compound').sleeps, SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  const wingSum = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  assert.equal(wingSum, SLEEPS.river);
  for (const unit of RIVER_UNIT_DETAIL) {
    const wing = option(unit.id);
    assert.equal(wing.sleeps, unit.sleeps);
    assert.equal(wing.sleeps, derivedSleeps(unit.id));
    assert.equal(wing.kind, 'wing');
    assert.deepEqual(wing.houses, ['river']);
    assert.deepEqual(wing.units, [unit.id]);
    assert.equal(wing.href, '/houses/river/');
  }
  assert.equal(option('river').href, '/houses/river/');
  assert.equal(option('ranch').href, '/houses/ranch/');
  assert.equal(option('lindon').href, '/houses/lindon/');
  assert.equal(option('compound').href, '/houses/river/');
  assert.equal(option('compound').companionHref, '/houses/ranch/');
  for (const row of deck) assert.equal(row.sleeps, derivedSleeps(row.id));
});

test('bedroom and bath counts are read from the catalog and the stay guide', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = option(house);
    assert.equal(stay.bedrooms, fact(house, 'Bedrooms'));
    assert.equal(stay.baths, fact(house, 'Baths'));
    assert.equal(stay.bedroomNote, houseStay(house).bedrooms);
    assert.equal(stay.setting, houseProfile(house).setting);
    assert.equal(stay.scale, houseProfile(house).scale);
  }
  const compound = option('compound');
  assert.equal(compound.bedrooms, fact('river', 'Bedrooms') + fact('ranch', 'Bedrooms'));
  assert.equal(compound.baths, fact('river', 'Baths') + fact('ranch', 'Baths'));
  assert.match(compound.bedroomNote, /bedroom/i);
  for (const unit of RIVER_UNIT_DETAIL) {
    const wing = option(unit.id);
    const room = houseProfile('river').rooms.find((row) => row.name === unit.name.replace(/^River\s+/, ''));
    assert.ok(room, unit.id);
    assert.match(room.beds, new RegExp(`^${unit.bedrooms} bedroom`));
    assert.match(room.beds, new RegExp(`${unit.baths} bath`));
    assert.equal(wing.bedrooms, unit.bedrooms);
    assert.equal(wing.baths, unit.baths);
  }
});

test('drive minutes come from the canyon pins and the airport origins', () => {
  const sundance = CANYON_PINS.find((pin) => pin.id === 'sundance');
  const vivian = CANYON_PINS.find((pin) => pin.id === 'vivian');
  const slc = TRAVEL_ORIGINS.find((origin) => origin.id === 'slc');
  assert.ok(sundance && vivian && slc);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const drives = option(house).drives;
    assert.equal(drives.find((drive) => drive.id === 'sundance')?.minutes, sundance.minutes[house]);
    assert.equal(drives.find((drive) => drive.id === 'vivian')?.minutes, vivian.minutes[house]);
    assert.equal(drives.find((drive) => drive.id === 'slc')?.minutes, slc.minutesTo[house]);
  }
  const compound = option('compound');
  assert.equal(
    compound.drives.find((drive) => drive.id === 'sundance')?.minutes,
    Math.min(sundance.minutes.river, sundance.minutes.ranch),
  );
  assert.equal(
    compound.drives.find((drive) => drive.id === 'vivian')?.minutes,
    Math.min(vivian.minutes.river, vivian.minutes.ranch),
  );
  const detail = compound.drives.find((drive) => drive.id === 'slc')?.detail ?? '';
  assert.match(detail, /River/);
  assert.match(detail, /Ranch/);
  assert.equal(option('main-lodge').drives.find((drive) => drive.id === 'sundance')?.minutes, sundance.minutes.river);
});

test('amenity lines are catalog copy with network credentials and rates left off', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const catalog = houseProfile(house).amenityGroups.flatMap((group) => group.items);
    const lines = publicAmenityLines(house);
    assert.ok(lines.length > 0, house);
    for (const line of lines) assert.ok(catalog.includes(line), line);
    assert.ok(lines.every((line) => !/wi-?fi/i.test(line)));
    assert.ok(lines.every((line) => !line.includes('$')));
  }
  const ranchCatalog = houseProfile('ranch').amenityGroups.flatMap((group) => group.items);
  assert.ok(ranchCatalog.some((line) => /wi-?fi/i.test(line)));
  assert.ok(option('ranch').amenities.some((line) => /game|arcade|pool table/i.test(line)));
  assert.ok(option('lindon').amenities.some((line) => /aquatic/i.test(line)));
  assert.ok(option('river').amenities.some((line) => /river/i.test(line)));
  assert.ok(option('recreation-wing').amenities.some((line) => /game|recreation/i.test(line)));
  assert.ok(option('compound').amenities.length >= option('river').amenities.length);
});

test('traits stay on a 0 to 100 scale and the recreation wing outranks the garage for games', () => {
  for (const row of listCompareOptions()) {
    for (const priority of PRIORITIES) {
      const score = row.traits[priority.id];
      assert.ok(score >= 0 && score <= 100, `${row.id} ${priority.id} ${score}`);
    }
  }
  const lindon = option('lindon');
  const ranch = option('ranch');
  const river = option('river');
  assert.ok(lindon.mainFloorRooms > ranch.mainFloorRooms);
  assert.ok(ranch.mainFloorRooms > river.mainFloorRooms);
  assert.equal(lindon.traits.access, 100);
  assert.ok(option('recreation-wing').traits.games > option('garage-suite').traits.games);
  assert.ok(option('compound').traits.games > ranch.traits.games);
  assert.ok(option('compound').traits.privacy > river.traits.privacy);
  assert.ok(river.traits.ski > ranch.traits.ski);
  assert.ok(river.traits.river > lindon.traits.river);
  assert.ok(lindon.traits.pool > river.traits.pool);
});

test('a ski-weighted family picks the River House', () => {
  const decision = weighted('ski');
  assert.equal(decision.mode, 'weighted');
  assert.equal(decision.winner?.option.id, 'river', summary(decision));
  assert.equal(decision.winner?.option.href, '/houses/river/');
  assert.equal(decision.winner?.option.sleeps, SLEEPS.river);
  const minutes = decision.winner?.option.drives.find((drive) => drive.id === 'sundance')?.minutes;
  assert.ok(minutes != null);
  assert.match(decision.winner?.reasons.join(' ') ?? '', new RegExp(String(minutes)));
});

test('a river-access weighting also picks the River House', () => {
  const decision = weighted('river');
  assert.equal(decision.winner?.option.id, 'river', summary(decision));
  assert.match(decision.winner?.reasons.join(' ') ?? '', /Vivian Park/);
});

test('a game-room weighting picks River and Ranch together', () => {
  const decision = weighted('games');
  assert.equal(decision.winner?.option.id, 'compound', summary(decision));
  assert.equal(decision.winner?.option.sleeps, SLEEPS_TOGETHER);
  assert.equal(decision.winner?.option.companionHref, '/houses/ranch/');
  const ranch = decision.options.find((row) => row.option.id === 'ranch');
  const lindon = decision.options.find((row) => row.option.id === 'lindon');
  assert.ok(ranch && lindon);
  assert.ok(ranch.traitScore > lindon.traitScore);
});

test('a main-floor weighting picks the Lindon House', () => {
  const decision = weighted('access');
  assert.equal(decision.winner?.option.id, 'lindon', summary(decision));
  assert.equal(decision.winner?.option.href, '/houses/lindon/');
  assert.match(decision.winner?.reasons.join(' ') ?? '', /main-level/);
});

test('a privacy weighting picks the two-house stay', () => {
  const decision = weighted('privacy');
  assert.equal(decision.winner?.option.id, 'compound', summary(decision));
  assert.ok((decision.winner?.option.houses.length ?? 0) > 1);
});

test('a pool weighting keeps Lindon ahead even when every vote names the River House', () => {
  const votes = [
    { name: 'Ada', choice: 'river' as const },
    { name: 'Ben', choice: 'river' as const },
    { name: 'Cam', choice: 'river' as const },
  ];
  const decision = weighted('pool', votes);
  assert.equal(decision.ballots, votes.length);
  assert.equal(decision.winner?.option.id, 'lindon', summary(decision));
  assert.equal(decision.options.find((row) => row.option.id === 'river')?.votes, votes.length);
  const profile = GROUP_PROFILES.find((row) => row.id === 'aquatics');
  assert.ok(profile);
  const fromProfile = decideFamilyStay({ weights: profile.weights, votes: [] });
  assert.equal(fromProfile.winner?.option.id, 'lindon', summary(fromProfile));
});

test('a party larger than every single house is sent to River and Ranch together', () => {
  const party = SLEEPS.river + 1;
  assert.ok(party <= SLEEPS_TOGETHER);
  const decision = weighted('ski', [], party);
  assert.equal(decision.winner?.option.id, 'compound', summary(decision));
  assert.equal(decision.options[0]?.option.id, 'compound');
  assert.ok(decision.options.slice(1).every((row) => !row.fits));
  assert.match(decision.options.find((row) => row.option.id === 'river')?.reasons.join(' ') ?? '', /short of a party/);
});

test('a party larger than River and Ranch together has no winning stay', () => {
  const decision = decideFamilyStay({ ...emptyVoteState(), party: SLEEPS_TOGETHER + 1 });
  assert.equal(decision.winner, null);
  assert.ok(decision.options.every((row) => !row.fits));
});

test('with the weights left at zero, the tally follows the family votes', () => {
  const decision = decideFamilyStay({
    weights: emptyWeights(),
    votes: [
      { name: 'Ada', choice: 'lindon' },
      { name: 'Ben', choice: 'lindon' },
      { name: 'Cam', choice: 'lindon' },
      { name: 'Dee', choice: 'river' },
    ],
  });
  assert.equal(decision.mode, 'votes');
  assert.equal(decision.winner?.option.id, 'lindon', summary(decision));
  assert.equal(decision.winner?.votes, 3);
  assert.match(decision.winner?.reasons.join(' ') ?? '', /3 of 4/);
});

test('vote state round-trips through the hash and rejects a broken fragment', () => {
  const state: VoteState = {
    weights: { ...emptyWeights(), ski: PRIORITY_WEIGHT_MAX, access: 2, pool: 3 },
    votes: [
      { name: 'Ada Louw', choice: 'river' },
      { name: 'José ~ * &', choice: 'garage-suite' },
    ],
    party: 3,
  };
  const encoded = encodeVoteState(state);
  assert.equal(encoded.startsWith('cv1.w='), true);
  assert.equal(encoded.includes('#'), false);
  assert.equal(encoded.includes('$'), false);
  const decoded = decodeVoteState(`#${encoded}`);
  assert.deepEqual(decoded, normalizeVoteState(state));

  const clamped = decodeVoteState('cv1.w=9.0.0.0.0.-1');
  assert.equal(clamped?.weights.ski, PRIORITY_WEIGHT_MAX);
  assert.equal(clamped?.weights.pool, 0);
  assert.equal(PRIORITY_IDS.length, clamped ? Object.keys(clamped.weights).length : 0);

  const oversized = decodeVoteState(`cv1.w=0.0.0.0.0.0&g=${SLEEPS_TOGETHER + 1}`);
  assert.equal(oversized?.party, SLEEPS_TOGETHER + 1);

  const skipped = decodeVoteState('cv1.w=0.0.0.0.0.0&v=Ada*not-a-house~*river');
  assert.deepEqual(skipped?.votes, []);

  const phone = encodeVoteState({ weights: emptyWeights(), votes: [{ name: '801-555-0199', choice: 'ranch' }] });
  assert.equal(decodeVoteState(phone)?.votes.length, 0);
  assert.equal(sanitizeVoterName('Pat $500'), 'Pat 500');
  assert.equal(sanitizeVoterName('Pat 801-555-0199'), 'Pat');

  const many = Array.from({ length: VOTE_BALLOT_MAX + 1 }, (_, index) => ({
    name: `Household ${index}`,
    choice: 'ranch' as const,
  }));
  assert.equal(encodeVoteState({ weights: emptyWeights(), votes: many }).split('~').length, VOTE_BALLOT_MAX);
  assert.equal(decodeVoteState(encodeVoteState({ weights: emptyWeights(), votes: many }))?.votes.length, VOTE_BALLOT_MAX);

  assert.equal(decodeVoteState(''), null);
  assert.equal(decodeVoteState('#houses'), null);
  assert.equal(decodeVoteState('cv1.w=0.0.0'), null);
  assert.equal(decodeVoteState('cv1.w=x.0.0.0.0.0'), null);
  assert.equal(decodeVoteState('cv1.w=0.0.0.0.0.0&w=1.0.0.0.0.0'), null);
  assert.equal(decodeVoteState('cv1.w=0.0.0.0.0.0&g=many'), null);
});

test('a share link keeps the fragment on the house page', () => {
  const state = normalizeVoteState({
    weights: { ...emptyWeights(), games: PRIORITY_WEIGHT_MAX },
    votes: [{ name: 'Ada', choice: 'compound' }],
  });
  const url = voteShareUrl(state, 'https://utahmountainluxury.com/houses/');
  assert.match(url, /^https:\/\/utahmountainluxury.com\/houses\/#cv1\.w=/);
  assert.deepEqual(decodeVoteState(new URL(url).hash), state);
});

test('the engine and the studio do not hardcode sleep counts, rates, secrets, or instant booking', () => {
  const sources = PRODUCTION_FILES.map((file) => readFileSync(file, 'utf8'));
  const combined = sources.join('\n');
  for (const [index, source] of sources.entries()) {
    assert.deepEqual(capacityHits(source), [], PRODUCTION_FILES[index]);
  }
  assert.doesNotMatch(combined, /\$\d/);
  assert.doesNotMatch(combined, /wifi|wi-fi|password|door code/i);
  assert.doesNotMatch(combined, /instant(?:ly)?\s+book|book now|pay now|reserve now/i);

  const blob = JSON.stringify(listCompareOptions());
  assert.doesNotMatch(blob, /\$/);
  assert.doesNotMatch(blob, /wi-?fi|password|door code/i);
  assert.doesNotMatch(blob, /\d{3}-\d{3}-\d{4}/);
  assert.doesNotMatch(blob, /instant(?:ly)?\s+book|book now|pay now|reserve now/i);

  const decision = decideFamilyStay(emptyVoteState());
  const copy = JSON.stringify(decision);
  assert.doesNotMatch(copy, /\$\d|book now|instant book/i);
});

test('the studio is an editorial deck with the family-vote root and a house-page link', () => {
  const ui = readFileSync(join(process.cwd(), 'src', 'components', 'CompareVoteStudio.tsx'), 'utf8');
  assert.match(ui, /data-bot="compare-vote-studio"/);
  assert.match(ui, /data-bot="compare-winner-link"/);
  assert.match(ui, /data-bot="compare-vote-copy"/);
  assert.match(ui, /data-bot=\{`compare-priority-\$\{priority\.id\}`\}/);
  assert.match(ui, /data-bot="compare-party"/);
  assert.match(ui, /data-bot="compare-vote-add"/);
  for (const token of ['--uml-bg', '--uml-card', '--uml-line', '--uml-ink', '--uml-muted', '--uml-gold', '--uml-glacier']) {
    assert.match(ui, new RegExp(token.replaceAll('-', '\\-')));
  }
  assert.match(ui, /voteShareUrl/);
  assert.match(ui, /decideFamilyStay/);
  assert.doesNotMatch(ui, /\$\d|book now|instant book/i);
});
