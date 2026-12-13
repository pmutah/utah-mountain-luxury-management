import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map.ts';
import {
  BREAKOUT_ROOM_MIN,
  PLANNING_NOTE,
  RETREAT_DAYS,
  RETREAT_TEAM_MIN,
  RETREAT_VENUES,
  buildRetreatAgenda,
  planRetreat,
  recommendRetreat,
  retreatDrives,
  retreatProposalBrief,
  retreatTeamMax,
  scrubRetreatCopy,
  venueCapacity,
  type PrivacyPreference,
  type VenueCapacity,
} from './corporate-retreat.ts';
import { houseFacts, houseProfile } from './house-catalog.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { HOLD_REASSURANCE } from './luxury-ux-flow.ts';
import type { HouseId } from './market/types.ts';
import { OUTFITTER_CATALOG, outfitterViolations } from './outfitter-concierge.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const PRIVACY: PrivacyPreference[] = ['open', 'breakouts', 'suites'];
const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const BANNED =
  /\$|door\s*code|doorcode|wi-?fi|password|passcode|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|book now|instantly book|instant book|pay now|confirm booking/i;
const COUNT_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
};

function bedroomsOf(house: HouseId): number {
  return Number(houseFacts(house).find((fact) => fact.label === 'Bedrooms')?.value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function catalogText(house: HouseId): string {
  return JSON.stringify({ profile: houseProfile(house), stay: houseStay(house) }).toLowerCase();
}

function expectedPrivate(house: 'ranch' | 'lindon'): number {
  return houseProfile(house).rooms.filter((room) => {
    if (/bath|whole house/i.test(room.name)) return false;
    if (/living room/i.test(room.name) || /futon/i.test(room.beds)) return false;
    if (/\bbunk/i.test(room.beds)) return false;
    return true;
  }).length;
}

function kingSuitesIn(sentence: string): number | null {
  const words = /([a-z]+)\s+king suites\b/i.exec(sentence);
  if (!words?.[1]) return null;
  return COUNT_WORDS[words[1].toLowerCase()] ?? null;
}

function fitting(team: number, privacy: PrivacyPreference): VenueCapacity[] {
  return RETREAT_VENUES.map((venue) => venueCapacity(venue))
    .filter((capacity) => {
      if (capacity.sleeps < team) return false;
      if (privacy === 'suites' && capacity.privateSuites < team) return false;
      if (privacy === 'breakouts' && capacity.breakoutRooms < BREAKOUT_ROOM_MIN) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.sleeps !== b.sleeps) return a.sleeps - b.sleeps;
      if (a.privateSuites !== b.privateSuites) return b.privateSuites - a.privateSuites;
      if (a.breakoutRooms !== b.breakoutRooms) return b.breakoutRooms - a.breakoutRooms;
      return RETREAT_VENUES.indexOf(a.id) - RETREAT_VENUES.indexOf(b.id);
    });
}

function agendaText(plan: ReturnType<typeof planRetreat>): string {
  return plan.agenda.flatMap((day) => [day.title, ...day.blocks.flatMap((block) => [block.title, block.detail])]).join('\n');
}

test('capacities are the published sleep, bedroom, and together figures', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(retreatTeamMax(), SLEEPS_TOGETHER);
  assert.equal(venueCapacity('river').sleeps, SLEEPS.river);
  assert.equal(venueCapacity('ranch').sleeps, SLEEPS.ranch);
  assert.equal(venueCapacity('lindon').sleeps, SLEEPS.lindon);
  assert.equal(venueCapacity('compound').sleeps, SLEEPS_TOGETHER);
  const unitBedrooms = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0);
  assert.equal(venueCapacity('river').bedrooms, unitBedrooms);
  assert.equal(venueCapacity('river').bedrooms, bedroomsOf('river'));
  assert.equal(venueCapacity('ranch').bedrooms, bedroomsOf('ranch'));
  assert.equal(venueCapacity('lindon').bedrooms, bedroomsOf('lindon'));
  assert.equal(venueCapacity('compound').bedrooms, venueCapacity('river').bedrooms + venueCapacity('ranch').bedrooms);
  assert.equal(venueCapacity('compound').privateSuites, venueCapacity('river').privateSuites + venueCapacity('ranch').privateSuites);
  assert.equal(
    venueCapacity('compound').breakoutRooms,
    venueCapacity('river').breakoutRooms + venueCapacity('ranch').breakoutRooms,
  );
  for (const venue of RETREAT_VENUES) {
    const capacity = venueCapacity(venue);
    assert.ok(capacity.bedrooms >= 1);
    assert.ok(capacity.bedrooms <= capacity.sleeps);
    assert.ok(capacity.privateSuites <= capacity.bedrooms);
    assert.ok(capacity.privateSuites <= capacity.sleeps);
    assert.equal(capacity.breakoutRooms, capacity.spaces.filter((space) => space.role === 'breakout').length);
    assert.equal(capacity.checkIn.length > 0, true);
    assert.equal(capacity.checkOut.length > 0, true);
  }
  assert.equal(venueCapacity('river').place, HOUSE_DESTINATION_QUERY.river);
  assert.equal(venueCapacity('ranch').place, HOUSE_DESTINATION_QUERY.ranch);
  assert.equal(venueCapacity('lindon').place, HOUSE_DESTINATION_QUERY.lindon);
  assert.ok(venueCapacity('compound').place.includes(HOUSE_DESTINATION_QUERY.river));
  assert.ok(venueCapacity('compound').place.includes(HOUSE_DESTINATION_QUERY.ranch));
  assert.equal(venueCapacity('ranch').checkIn, houseStay('ranch').checkIn);
  assert.equal(venueCapacity('river').checkOut, houseStay('river').checkOut);
});

test('river private suites follow the published king-suite line, not the wing cards', () => {
  const sentence = houseStay('river').bedrooms ?? '';
  const named = kingSuitesIn(sentence);
  const river = venueCapacity('river');
  const wingCards = houseProfile('river').rooms.filter((room) => !/whole house|bath/i.test(room.name));
  assert.ok(named);
  assert.match(sentence, /\bloft\b/i);
  assert.match(sentence, /king suites/i);
  assert.equal(river.privateSuites, named);
  assert.equal(named, river.bedrooms - 1);
  assert.notEqual(river.privateSuites, wingCards.length);
  assert.ok(river.privateSuites < river.bedrooms);
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.equal(river.name.includes(String(unit.sleeps)), false);
  }
});

test('ranch and lindon private suites are closed bedrooms, not bunks or the futon', () => {
  assert.equal(venueCapacity('ranch').privateSuites, expectedPrivate('ranch'));
  assert.equal(venueCapacity('lindon').privateSuites, expectedPrivate('lindon'));
  const ranchBunks = houseProfile('ranch').rooms.filter((room) => /\bbunk/i.test(room.beds)).length;
  assert.equal(venueCapacity('ranch').bedrooms - venueCapacity('ranch').privateSuites, ranchBunks);
  assert.ok(houseProfile('lindon').rooms.some((room) => /living room/i.test(room.name)));
  assert.equal(venueCapacity('lindon').privateSuites, venueCapacity('lindon').bedrooms);
  assert.ok(venueCapacity('lindon').privateSuites < RETREAT_TEAM_MIN);
});

test('breakout rooms are published gathering spaces', () => {
  for (const house of HOUSES) {
    for (const space of venueCapacity(house).spaces) {
      assert.ok(catalogText(house).includes(space.evidence.toLowerCase()), space.evidence);
    }
  }
  const river = venueCapacity('river');
  const ranch = venueCapacity('ranch');
  const lindon = venueCapacity('lindon');
  assert.match(river.plenary, /great room/i);
  assert.match(ranch.plenary, /living room/i);
  assert.match(lindon.plenary, /living room/i);
  assert.ok(river.spaces.some((space) => space.evidence === 'office'));
  assert.ok(river.spaces.some((space) => space.evidence === 'den'));
  assert.ok(river.spaces.some((space) => space.evidence === 'recreation room'));
  assert.ok(river.spaces.some((space) => space.evidence === 'game garage'));
  assert.ok(ranch.spaces.some((space) => space.evidence === 'game room'));
  assert.ok(ranch.spaces.some((space) => space.evidence === 'casita'));
  assert.ok(river.breakoutRooms >= BREAKOUT_ROOM_MIN);
  assert.ok(ranch.breakoutRooms >= BREAKOUT_ROOM_MIN);
  assert.ok(lindon.breakoutRooms < BREAKOUT_ROOM_MIN);
  assert.match(venueCapacity('compound').plenary, /great room/i);
  assert.match(venueCapacity('compound').plenary, /living room/i);
});

test('the closest published fit is the smallest house that still meets privacy', () => {
  for (const privacy of PRIVACY) {
    for (let team = RETREAT_TEAM_MIN; team <= SLEEPS_TOGETHER; team += 1) {
      const ranked = fitting(team, privacy);
      const recommendation = recommendRetreat(team, privacy);
      assert.equal(recommendation.venue, ranked[0]?.id ?? null, `${privacy} ${team}`);
      assert.deepEqual(
        recommendation.alternates,
        ranked.slice(1).map((capacity) => capacity.id),
        `${privacy} ${team}`,
      );
      assert.equal(recommendation.fits.length, RETREAT_VENUES.length);
      if (recommendation.capacity) {
        assert.ok(recommendation.capacity.sleeps >= team);
        if (privacy === 'suites') assert.ok(recommendation.capacity.privateSuites >= team);
        if (privacy === 'breakouts') assert.ok(recommendation.capacity.breakoutRooms >= BREAKOUT_ROOM_MIN);
      }
    }
  }
});

test('a team larger than every single house uses River and Ranch together', () => {
  const largestSingle = Math.max(SLEEPS.river, SLEEPS.ranch, SLEEPS.lindon);
  assert.ok(largestSingle + 1 <= SLEEPS_TOGETHER);
  const recommendation = recommendRetreat(largestSingle + 1, 'open');
  assert.equal(recommendation.venue, 'compound');
  assert.equal(recommendation.capacity?.sleeps, SLEEPS_TOGETHER);
  for (const house of HOUSES) assert.ok(SLEEPS[house] < largestSingle + 1);
});

test('breakout privacy skips a house without two published breakout rooms', () => {
  const lindon = venueCapacity('lindon');
  if (lindon.breakoutRooms < BREAKOUT_ROOM_MIN) {
    assert.notEqual(recommendRetreat(RETREAT_TEAM_MIN, 'breakouts').venue, 'lindon');
    const skipped = recommendRetreat(RETREAT_TEAM_MIN, 'breakouts').fits.find((fit) => fit.venue === 'lindon');
    assert.equal(skipped?.ok, false);
  }
});

test('suite privacy skips a house that cannot give each leader a private bedroom', () => {
  const lindon = venueCapacity('lindon');
  if (lindon.privateSuites < RETREAT_TEAM_MIN) {
    assert.notEqual(recommendRetreat(RETREAT_TEAM_MIN, 'suites').venue, 'lindon');
  }
  const ranch = venueCapacity('ranch');
  const river = venueCapacity('river');
  if (ranch.privateSuites < river.privateSuites && ranch.privateSuites + 1 <= river.privateSuites) {
    const recommendation = recommendRetreat(ranch.privateSuites + 1, 'suites');
    assert.notEqual(recommendation.venue, 'ranch');
    assert.equal(recommendation.venue, 'river');
    assert.ok((recommendation.capacity?.privateSuites ?? 0) >= ranch.privateSuites + 1);
  }
});

test('teams outside the studio range are refused', () => {
  assert.equal(recommendRetreat(RETREAT_TEAM_MIN - 1, 'open').venue, null);
  assert.equal(recommendRetreat(1.5, 'breakouts').venue, null);
  assert.equal(recommendRetreat(Number.NaN, 'suites').venue, null);
  const overflow = recommendRetreat(SLEEPS_TOGETHER + 1, 'open');
  assert.equal(overflow.venue, null);
  assert.match(overflow.reason, new RegExp(String(SLEEPS_TOGETHER)));
  const plan = planRetreat({ teamSize: SLEEPS_TOGETHER + 1, days: 2, privacy: 'open', company: 'Northwind' });
  assert.equal(plan.agenda.length, 0);
  assert.match(plan.brief, /No agenda is attached/);
  assert.match(plan.brief, /Zero platform fee/);
});

test('an explicit house is used only when that house fits', () => {
  const openRanch = planRetreat({ teamSize: RETREAT_TEAM_MIN, days: 2, privacy: 'open', venue: 'ranch' });
  assert.equal(openRanch.venue, 'ranch');
  assert.match(openRanch.brief, /casita/i);
  const forcedRiver = planRetreat({ teamSize: RETREAT_TEAM_MIN, days: 3, privacy: 'open', venue: 'river' });
  assert.equal(forcedRiver.venue, 'river');
  assert.match(forcedRiver.brief, /Closest published fit/);
  assert.notEqual(forcedRiver.recommendation.venue, 'river');
  const tooSmall = planRetreat({ teamSize: SLEEPS_TOGETHER, days: 2, privacy: 'open', venue: 'lindon' });
  assert.equal(tooSmall.venue, 'compound');
  const breakoutLindon = planRetreat({ teamSize: RETREAT_TEAM_MIN, days: 3, privacy: 'breakouts', venue: 'lindon' });
  assert.notEqual(breakoutLindon.venue, 'lindon');
  assert.equal(breakoutLindon.venue, recommendRetreat(RETREAT_TEAM_MIN, 'breakouts').venue);
});

test('drive buffers match the canyon map and stay labeled as planning figures', () => {
  const slopes = TRAVEL_ORIGINS.find((origin) => origin.id === 'siliconslopes');
  const provo = TRAVEL_ORIGINS.find((origin) => origin.id === 'byu');
  const sundanceOrigin = TRAVEL_ORIGINS.find((origin) => origin.id === 'sundance-origin');
  const sundancePin = CANYON_PINS.find((pin) => pin.id === 'sundance');
  const vivian = CANYON_PINS.find((pin) => pin.id === 'vivian');
  assert.ok(slopes && provo && sundanceOrigin && sundancePin && vivian);
  assert.match(slopes.label, /Silicon Slopes/);
  assert.match(slopes.label, /Lehi/);
  assert.match(provo.label, /Provo/);
  for (const house of HOUSES) {
    assert.equal(sundanceOrigin.minutesTo[house], sundancePin.minutes[house]);
    const drives = retreatDrives(house);
    assert.equal(drives.find((drive) => drive.id === 'silicon-slopes')?.minutes, slopes.minutesTo[house]);
    assert.equal(drives.find((drive) => drive.id === 'silicon-slopes')?.miles, slopes.milesTo[house]);
    assert.equal(drives.find((drive) => drive.id === 'provo')?.minutes, provo.minutesTo[house]);
    assert.equal(drives.find((drive) => drive.id === 'sundance')?.minutes, sundanceOrigin.minutesTo[house]);
    assert.equal(drives.find((drive) => drive.id === 'sundance')?.miles, sundanceOrigin.milesTo[house]);
    assert.equal(drives.find((drive) => drive.id === 'provo-river')?.minutes, vivian.minutes[house]);
    assert.equal(drives.find((drive) => drive.id === 'provo-river')?.miles, null);
    assert.equal(drives.some((drive) => drive.id === 'shuttle'), false);
    for (const drive of drives) {
      assert.equal(drive.note, PLANNING_NOTE);
      assert.match(drive.note, /not live traffic/i);
      assert.ok(drive.minutes >= 0);
    }
  }
  const compound = retreatDrives('compound');
  assert.equal(compound.find((drive) => drive.id === 'silicon-slopes')?.minutes, slopes.minutesTo.river);
  assert.equal(compound.find((drive) => drive.id === 'silicon-slopes-ranch')?.minutes, slopes.minutesTo.ranch);
  assert.equal(compound.find((drive) => drive.id === 'shuttle')?.minutes, vivian.minutes.ranch);
  assert.match(compound.find((drive) => drive.id === 'shuttle')?.label ?? '', /Ranch/);
  assert.match(compound.find((drive) => drive.id === 'shuttle')?.label ?? '', /River/);
});

test('every offsite length combines strategy, drive buffers, both outings, and a private chef', () => {
  const chef = OUTFITTER_CATALOG.find((item) => item.id === 'private-chef');
  const sundance = CANYON_PINS.find((pin) => pin.id === 'sundance');
  const fishing = houseStay('river').nearby.find((place) => /fly fishing the provo river/i.test(place.name));
  assert.ok(chef && sundance && fishing);
  for (const venue of RETREAT_VENUES) {
    for (const days of RETREAT_DAYS) {
      for (const privacy of PRIVACY) {
        const agenda = buildRetreatAgenda({ venue, days, privacy, teamSize: RETREAT_TEAM_MIN });
        assert.equal(agenda.length, days, `${venue} ${days} ${privacy}`);
        assert.deepEqual(
          agenda.map((day) => day.day),
          RETREAT_DAYS.includes(days) ? Array.from({ length: days }, (_, index) => index + 1) : [],
        );
        const text = agenda.flatMap((day) => [day.title, ...day.blocks.flatMap((block) => [block.title, block.detail])]).join('\n');
        const kinds = new Set(agenda.flatMap((day) => day.blocks.map((block) => block.kind)));
        assert.ok(kinds.has('strategy'), text);
        assert.ok(kinds.has('drive'), text);
        assert.ok(kinds.has('outing'), text);
        assert.ok(kinds.has('dinner'), text);
        assert.match(text, /Silicon Slopes/);
        assert.match(text, /Lehi/);
        assert.match(text, /Provo/);
        assert.match(text, /planning figure/i);
        assert.match(text, /Sundance/);
        assert.match(text, /Provo River/);
        assert.match(text, /private chef/i);
        const dinners = agenda.flatMap((day) => day.blocks).filter((block) => block.kind === 'dinner');
        assert.equal(dinners.length, days === 4 ? 2 : 1);
        for (const day of agenda) {
          assert.ok(day.blocks.length > 0);
          for (const block of day.blocks) {
            assert.ok(block.title.length > 0);
            assert.ok(block.detail.length > 0);
          }
        }
      }
    }
  }
  for (const venue of RETREAT_VENUES) {
    const capacity = venueCapacity(venue);
    const plan = planRetreat({ teamSize: RETREAT_TEAM_MIN, days: 3, privacy: 'open', venue });
    assert.equal(plan.venue, venue);
    const text = JSON.stringify(plan.agenda);
    assert.match(text, new RegExp(escapeRegExp(capacity.checkIn)));
    assert.match(text, new RegExp(escapeRegExp(capacity.checkOut)));
  }
  const sample = planRetreat({ teamSize: RETREAT_TEAM_MIN, days: 3, privacy: 'open', venue: 'river' });
  assert.ok(sample.brief.includes(sundance.note));
  assert.ok(sample.brief.includes(fishing.name));
  assert.ok(sample.brief.includes(chef.summary));
  assert.ok(sample.brief.includes(chef.coordination));
});

test('the proposal brief is the same string the planner returns', () => {
  const input = { teamSize: RETREAT_TEAM_MIN, days: 4 as const, privacy: 'suites' as const, company: 'Northwind', venue: 'river' as const };
  const plan = planRetreat(input);
  assert.equal(retreatProposalBrief(input), plan.brief);
  if (venueCapacity('river').privateSuites >= RETREAT_TEAM_MIN) {
    assert.equal(plan.venue, 'river');
    assert.ok(plan.brief.includes(venueCapacity('river').scale));
    assert.ok(plan.brief.includes(HOUSE_DESTINATION_QUERY.river));
  }
  for (const day of plan.agenda) {
    assert.ok(plan.brief.includes(day.title));
    for (const block of plan.agenda.flatMap((item) => item.blocks)) assert.ok(plan.brief.includes(block.title));
  }
});

test('brief copy has direct-hold terms and no price, secret, or instant-book language', () => {
  for (const privacy of PRIVACY) {
    for (let team = RETREAT_TEAM_MIN; team <= SLEEPS_TOGETHER; team += 1) {
      for (const days of RETREAT_DAYS) {
        const plan = planRetreat({ teamSize: team, days, privacy, company: 'Northwind' });
        const label = `${privacy} ${team} ${days} ${plan.venue}`;
        assert.equal(outfitterViolations(plan.brief).join(','), '', label);
        assert.doesNotMatch(plan.brief, BANNED, label);
        assert.match(plan.brief, /Zero platform fee/, label);
        assert.match(plan.brief, /Single invoice/, label);
        assert.match(plan.brief, /30-minute hold/i, label);
        assert.match(plan.brief, /no card upfront/i, label);
        assert.ok(plan.brief.includes(HOLD_REASSURANCE), label);
        assert.match(plan.brief, /does not quote a price/i, label);
        assert.match(plan.brief, /does not confirm a stay/i, label);
        for (const unit of RIVER_UNIT_DETAIL) assert.equal(plan.brief.includes(unit.airbnbListingId), false, unit.id);
        if (plan.venue) {
          const text = agendaText(plan);
          assert.match(text, /planning figure/i, label);
          assert.equal(plan.agenda.length, days, label);
        } else {
          assert.equal(plan.agenda.length, 0, label);
        }
      }
    }
  }
});

test('a poisoned company name cannot put a price, phone, or booking phrase in the brief', () => {
  const poisoned = 'Acme $2,400 call 801-555-0199 Book now Wi-Fi password door code';
  const cleaned = scrubRetreatCopy(poisoned);
  assert.doesNotMatch(cleaned, BANNED);
  assert.match(cleaned, /Acme/);
  assert.doesNotMatch(cleaned, /2,400/);
  assert.doesNotMatch(cleaned, /801/);
  const plan = planRetreat({
    teamSize: RETREAT_TEAM_MIN,
    days: 3,
    privacy: 'open',
    company: poisoned,
  });
  assert.match(plan.company, /^Acme\b/);
  assert.doesNotMatch(plan.brief, BANNED);
  assert.doesNotMatch(plan.brief, /2,400/);
  assert.doesNotMatch(plan.brief, /801/);
  assert.match(plan.brief, /Company: Acme/);
  assert.equal(scrubRetreatCopy('   '), '');
});

test('source derives capacities from the published modules and stays on the theme tokens', () => {
  const lib = readFileSync(new URL('./corporate-retreat.ts', import.meta.url), 'utf8');
  const view = readFileSync(new URL('../components/CorporateRetreatStudio.tsx', import.meta.url), 'utf8');
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(lib, /houseProfile/);
  assert.match(lib, /houseFacts/);
  assert.match(lib, /CANYON_PINS/);
  assert.match(lib, /TRAVEL_ORIGINS/);
  assert.match(lib, /king suites/);
  assert.match(lib, /OUTFITTER_CATALOG/);
  assert.match(lib, /HOLD_REASSURANCE/);
  assert.doesNotMatch(lib, /\b(?:12|20|22|42)\b/);
  assert.doesNotMatch(lib, /privateSuites\s*=\s*\d+/);
  assert.doesNotMatch(lib, /sleeps\s+\d+/i);
  assert.doesNotMatch(view, /\b(?:12|20|22|42)\b/);
  assert.match(view, /data-bot="corporate-retreat-studio"/);
  assert.match(view, /data-bot="corporate-retreat-copy"/);
  assert.match(view, /data-bot="corporate-retreat-team"/);
  assert.match(view, /from '\.\.\/lib\/corporate-retreat'/);
  assert.match(view, /planRetreat/);
  assert.match(view, /--uml-/);
  assert.match(view, /prefers-reduced-motion/);
  assert.match(view, /data-theme="snow"/);
  assert.doesNotMatch(view, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(`${lib}\n${view}`, /\$\d/);
  assert.doesNotMatch(view, /book now|instantly book|pay now|door\s*code|wi-?fi/i);
});
