import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { decodeRoomAssignments } from './room-planner.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  buildTripIcs,
  decodeTripBrief,
  encodeTripBrief,
  formatTripBriefText,
  recommendTripPlan,
  TRIP_INPUT_LIMITS,
  type TripMatch,
  type TripPlan,
  type TripPlannerInput,
} from './trip-planner.ts';

const CAPACITY_NUMBERS = [
  ...new Set([
    SLEEPS.river,
    SLEEPS.ranch,
    SLEEPS.lindon,
    SLEEPS_TOGETHER,
    ...RIVER_UNIT_DETAIL.map((unit) => unit.sleeps),
  ]),
];

function dump(plan: TripPlan): string {
  return plan.matches.map((match) => `${match.id} score ${match.score} cap ${match.capacity}`).join(' || ');
}

function capacityOf(match: TripMatch): number {
  if (match.kind === 'compound') return SLEEPS_TOGETHER;
  if (match.kind === 'house') return SLEEPS[match.house];
  return match.units.reduce((sum, id) => sum + (RIVER_UNIT_DETAIL.find((unit) => unit.id === id)?.sleeps ?? 0), 0);
}

function assertDerived(plan: TripPlan) {
  assert.equal(plan.guests, plan.input.adults + plan.input.children);
  let previous = Number.POSITIVE_INFINITY;
  for (const match of plan.matches) {
    assert.ok(match.score <= previous, dump(plan));
    previous = match.score;
    assert.ok(match.capacity >= plan.guests, match.id);
    assert.equal(match.capacity, capacityOf(match), match.id);
    assert.equal(match.itinerary.length, 3);
    assert.ok(match.reasons.length >= 2);
    assert.ok(match.href.startsWith(`/houses/${match.house}`), match.href);
    if (match.kind === 'river-wing') {
      assert.ok(match.units.length > 0);
      assert.ok(match.units.length < RIVER_UNIT_DETAIL.length);
    }
    if (match.kind === 'compound') {
      assert.deepEqual(match.houses, ['river', 'ranch']);
      assert.equal(match.house, 'river');
      assert.ok(match.companionHref?.startsWith('/houses/ranch'));
    }
  }
}

function assertRoomLink(match: TripMatch) {
  const url = new URL(match.href, 'http://localhost');
  const encoded = url.searchParams.get('rooms');
  assert.ok(encoded, match.href);
  const decoded = decodeRoomAssignments(encoded, match.kind === 'compound' ? match.rooms.filter((room) => room.unitId) : match.rooms);
  const room = (match.kind === 'compound' ? match.rooms.filter((room) => room.unitId) : match.rooms)[0];
  assert.ok(room);
  assert.equal(decoded[room.id], match.assignments[room.id]);
}

function capacityHits(source: string): string[] {
  const stripped = source.replace(/\/\/ input-ceilings:[\s\S]*?\/\/ end-input-ceilings/g, '');
  const hits: string[] = [];
  const lines = stripped.split(/\r?\n/);
  for (const value of CAPACITY_NUMBERS) {
    const pattern = new RegExp(`(?<![A-Za-z0-9_.])${value}(?![A-Za-z0-9_])`);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? '';
      if (pattern.test(line)) hits.push(`${value} on line ${index + 1}: ${line.trim()}`);
    }
  }
  return hits;
}

test('a small family of 6 lands on Lindon or a River wing', () => {
  const plan = recommendTripPlan({
    occasion: 'family-reunion',
    adults: 6,
    children: 0,
    dogs: 0,
    grandparents: false,
    season: 'summer',
    vibes: [],
  });
  assertDerived(plan);
  assert.equal(plan.guests, 6);
  const top = plan.top;
  assert.ok(top, dump(plan));
  assert.ok(top.kind === 'river-wing' || top.house === 'lindon', dump(plan));
  assert.ok(!(top.kind === 'house' && top.house === 'river'), dump(plan));
  assert.ok(!(top.kind === 'house' && top.house === 'ranch'), dump(plan));
  assertRoomLink(top);
});

test('a ski crew of 14 with ski and sauna lands on the River House', () => {
  const plan = recommendTripPlan({
    occasion: 'ski-trip',
    adults: 14,
    children: 0,
    dogs: 0,
    grandparents: false,
    season: 'winter',
    vibes: ['sundance-ski', 'hot-tub-sauna'],
  });
  assertDerived(plan);
  assert.equal(plan.top?.kind, 'house', dump(plan));
  assert.equal(plan.top?.house, 'river', dump(plan));
  assert.equal(plan.top?.id, 'river', dump(plan));
  assert.equal(plan.top?.track, 'ski-sauna');
  assert.equal(plan.top?.capacity, SLEEPS.river);
  assert.ok(plan.top.light);
  assert.ok(plan.runnerUp);
  assertRoomLink(plan.top);

  const text = formatTripBriefText(plan, 'https://wilhite-portfolio.pages.dev/#trip=example');
  assert.match(text, /Family Trip Brief/);
  assert.match(text, new RegExp(plan.top.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, /Day 1/);
  assert.match(text, /Alpenglow/);
  assert.match(text, /3-day itinerary/);
  assert.match(text, new RegExp(plan.top.rooms[0]!.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, /does not hold dates or quote a rate/);
  assert.match(text, /Shareable link:/);
  assert.doesNotMatch(text, /\$\d/);
  assert.doesNotMatch(text, /book now|instantly book|pay now/i);

  const ics = buildTripIcs(plan);
  assert.ok(ics);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /VEVENT/);
  assert.doesNotMatch(ics, /\$\d/);
  assert.doesNotMatch(ics, /book now|instantly book|pay now/i);
});

test('a wedding group of 16 with a game room lands on the Ranch House', () => {
  const plan = recommendTripPlan({
    occasion: 'wedding-weekend',
    adults: 16,
    children: 0,
    dogs: 0,
    grandparents: true,
    season: 'fall',
    vibes: ['game-room'],
  });
  assertDerived(plan);
  assert.equal(plan.guests, 16);
  assert.equal(plan.top?.kind, 'house', dump(plan));
  assert.equal(plan.top?.house, 'ranch', dump(plan));
  assert.equal(plan.top?.capacity, SLEEPS.ranch);
  assert.equal(plan.top?.track, 'reunion-celebration');
  const top = plan.top;
  assert.ok(top);
  assert.match(`${top.rooms[0]?.name} ${top.rooms[0]?.where} ${top.rooms[0]?.beds}`, /main/i);
  assert.match(`${top.rooms[0]?.name} ${top.rooms[0]?.beds}`, /king/i);
  assert.equal(top.assignments[top.rooms[0]!.id], 'Hosts / Organizers');
  assert.equal(top.assignments[top.rooms[1]!.id], 'Grandparents');
  assert.match(top.reasons.join(' '), /grandparent/i);
  assertRoomLink(top);
});

test('a reunion of 28 lands on the River and Ranch compound', () => {
  const plan = recommendTripPlan({
    occasion: 'family-reunion',
    adults: 28,
    children: 0,
    dogs: 0,
    grandparents: false,
    season: 'fall',
    vibes: [],
  });
  assertDerived(plan);
  assert.ok(plan.guests > SLEEPS.river);
  assert.ok(plan.guests <= SLEEPS_TOGETHER);
  assert.equal(plan.top?.kind, 'compound', dump(plan));
  assert.equal(plan.top?.capacity, SLEEPS_TOGETHER);
  assert.equal(plan.matches.length, 1);
  const text = formatTripBriefText(plan);
  assert.match(text, /River House/);
  assert.match(text, /Ranch House/);
  assert.match(text, /Companion house:/);
  assert.doesNotMatch(text, /\$\d/);
});

test('a party larger than both houses together has no stay', () => {
  const plan = recommendTripPlan({
    occasion: 'family-reunion',
    adults: TRIP_INPUT_LIMITS.adults.max,
    children: TRIP_INPUT_LIMITS.children.max,
    dogs: TRIP_INPUT_LIMITS.dogs.max,
    grandparents: false,
    season: 'summer',
    vibes: [],
  });
  assert.ok(plan.guests > SLEEPS_TOGETHER);
  assert.equal(plan.top, null);
  assert.equal(plan.matches.length, 0);
  assert.equal(buildTripIcs(plan), null);
  const text = formatTripBriefText(plan);
  assert.match(text, /River House/);
  assert.match(text, /Ranch House/);
  assert.doesNotMatch(text, /Top match:/);
  assert.doesNotMatch(text, /\$\d/);
});

test('trip brief links round-trip the party, including a hash and an encoded copy', () => {
  const input: TripPlannerInput = {
    occasion: 'wedding-weekend',
    adults: 14,
    children: 2,
    dogs: 1,
    grandparents: true,
    season: 'fall',
    checkIn: '2026-06-18',
    checkOut: '2026-06-21',
    vibes: ['game-room', 'hot-tub-sauna'],
  };
  const encoded = encodeTripBrief(input);
  assert.equal(encoded.includes('{'), false);
  assert.equal(encoded.includes('$'), false);
  assert.deepEqual(decodeTripBrief(encoded), input);
  assert.deepEqual(decodeTripBrief(`#trip=${encoded}`), input);
  assert.deepEqual(decodeTripBrief(`trip=${encodeURIComponent(encoded)}`), input);
  assert.equal(decodeTripBrief(''), null);
  assert.equal(decodeTripBrief(null), null);
  assert.equal(decodeTripBrief('1|zz|6|0|0|0|u|||'), null);

  const backwards = recommendTripPlan({ ...input, checkIn: '2026-06-21', checkOut: '2026-06-18' });
  assert.equal(backwards.input.checkIn, '2026-06-21');
  assert.equal('checkOut' in backwards.input, false);
});

test('planner source derives capacities and never sells or quotes a rate', () => {
  const files = ['src/lib/trip-planner.ts', 'src/components/TripPlannerWizard.tsx'];
  for (const rel of files) {
    const source = readFileSync(join(process.cwd(), rel), 'utf8');
    assert.doesNotMatch(source, /\$\s*\d/);
    assert.doesNotMatch(source, /book now|instantly book|pay now/i);
    assert.doesNotMatch(source, /door\s*code|wi-?fi\s*password|gate\s*code/i);
    assert.deepEqual(capacityHits(source), [], `${rel}\n${capacityHits(source).join('\n')}`);
  }

  const engine = readFileSync(join(process.cwd(), 'src/lib/trip-planner.ts'), 'utf8');
  assert.match(engine, /SLEEPS_TOGETHER/);
  assert.match(engine, /RIVER_UNIT_DETAIL/);
  assert.match(engine, /from '\.\/house-stay'/);

  const wizard = readFileSync(join(process.cwd(), 'src/components/TripPlannerWizard.tsx'), 'utf8');
  assert.match(wizard, /data-bot="trip-planner-wizard"/);
  assert.match(wizard, /Open House with Dates & Room Plan →/);
  assert.match(wizard, /Copy Family Trip Brief/);
  assert.match(wizard, /Copy Shareable Link/);
  assert.match(wizard, /Download \.ics Calendar/);
  assert.match(wizard, /Your Tailored Utah Mountain Luxury Brief/);
});
