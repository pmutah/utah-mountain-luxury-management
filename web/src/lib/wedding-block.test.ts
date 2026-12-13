import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { eventHoldLine, houseRules, quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  WEDDING_ROLES,
  WEDDING_VENUES,
  blankParty,
  driveMinutes,
  housesForScope,
  lodgingCapacity,
  lodgingSlots,
  planWedding,
  sampleParty,
  slotsForScope,
  venuesByProximity,
  weddingHonestyNote,
  type LodgingScope,
  type WeddingParty,
  type WeddingPlan,
  type WeddingVenueId,
} from './wedding-block.ts';

const SCOPES: LodgingScope[] = ['river', 'ranch', 'lindon', 'compound'];
const VENUES: WeddingVenueId[] = ['sundance', 'aspen-grove', 'thanksgiving-point', 'provo-canyon'];
const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

const FORBIDDEN =
  /\$\s?\d|door\s*code|wi-?fi|password|\b801\b|book now|instantly book|confirm booking|pay now|we will charge/i;

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function origin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8').replace(/^.*\bUNSAFE\b.*$/gm, '');
}

function partyGuests(party: WeddingParty): number {
  return WEDDING_ROLES.reduce((sum, role) => sum + party[role.id], 0);
}

function assertWithinCaps(scope: LodgingScope, plan: WeddingPlan) {
  assert.equal(plan.capacity, lodgingCapacity(scope));
  assert.ok(plan.assignedGuests <= plan.capacity);
  assert.equal(plan.assignedGuests + plan.unassignedGuests, plan.guests);
  assert.equal(
    plan.assignments.reduce((sum, row) => sum + row.guests, 0),
    plan.assignedGuests,
  );
  for (const slot of slotsForScope(scope)) {
    const rows = plan.assignments.filter((row) => row.slotId === slot.id);
    const guests = rows.reduce((sum, row) => sum + row.guests, 0);
    const held = rows.reduce((sum, row) => sum + row.heldBeds, 0);
    assert.ok(guests + held <= slot.sleeps, `${slot.id} ${guests}+${held} > ${slot.sleeps}`);
    assert.ok(guests <= slot.sleeps, slot.id);
  }
  for (const house of housesForScope(scope)) {
    const guests = plan.assignments.filter((row) => row.house === house).reduce((sum, row) => sum + row.guests, 0);
    assert.ok(guests <= SLEEPS[house], house);
  }
  if (scope === 'compound') assert.equal(plan.assignments.some((row) => row.house === 'lindon'), false);
  for (const row of plan.assignments) {
    assert.ok(row.guests > 0);
    assert.ok(row.guests <= row.placeSleeps);
    assert.ok(row.heldBeds >= 0);
  }
}

test('room beds are derived from SLEEPS, SLEEPS_TOGETHER, and the river wings', () => {
  assert.equal(lodgingCapacity('river'), SLEEPS.river);
  assert.equal(lodgingCapacity('ranch'), SLEEPS.ranch);
  assert.equal(lodgingCapacity('lindon'), SLEEPS.lindon);
  assert.equal(lodgingCapacity('compound'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);

  for (const house of HOUSES) {
    const slots = lodgingSlots(house);
    assert.equal(
      slots.reduce((sum, slot) => sum + slot.sleeps, 0),
      SLEEPS[house],
    );
    assert.equal(slots.some((slot) => /^baths?$/i.test(slot.name)), false);
    for (const slot of slots) {
      assert.ok(slot.sleeps > 0);
      assert.ok(slot.sleeps <= SLEEPS[house]);
    }
  }

  assert.equal(lodgingSlots('river').length, RIVER_UNIT_DETAIL.length);
  for (const unit of RIVER_UNIT_DETAIL) {
    const slot = lodgingSlots('river').find((item) => item.id === `river:${unit.id}`);
    assert.equal(slot?.name, unit.name);
    assert.equal(slot?.sleeps, unit.sleeps);
  }
  assert.equal(
    slotsForScope('compound').reduce((sum, slot) => sum + slot.sleeps, 0),
    SLEEPS_TOGETHER,
  );
  assert.ok(lodgingSlots('ranch').some((slot) => slot.name === 'Casita'));
  assert.ok(lodgingSlots('lindon').some((slot) => slot.name === 'Downstairs suite'));

  const lib = source('src/lib/wedding-block.ts');
  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(lib, /from '\.\/house-catalog'/);
  assert.match(lib, /from '\.\/house-rules'/);
  assert.match(lib, /from '\.\/canyon-map'/);
  assert.doesNotMatch(lib, /sleeps \d{2}/i);
  assert.doesNotMatch(lib, /together sleep \d/);
  assert.doesNotMatch(lib, /river:\s*\d{2}/);
});

test('a full party fits and one extra guest stays unassigned', () => {
  for (const scope of SCOPES) {
    const party = sampleParty(scope);
    assert.equal(partyGuests(party), lodgingCapacity(scope));
    const plan = planWedding({ scope, venue: 'sundance', party });
    assert.equal(plan.fits, true);
    assert.equal(plan.assignedGuests, lodgingCapacity(scope));
    assert.equal(plan.unassignedGuests, 0);
    assert.equal(
      plan.assignments.reduce((sum, row) => sum + row.heldBeds, 0),
      0,
    );
    assertWithinCaps(scope, plan);

    const overflow = { ...party, out_of_town_family: party.out_of_town_family + 1 };
    const over = planWedding({ scope, venue: 'thanksgiving-point', party: overflow });
    assert.equal(over.fits, false);
    assert.equal(over.guests, lodgingCapacity(scope) + 1);
    assert.equal(over.assignedGuests, lodgingCapacity(scope));
    assert.equal(over.unassignedGuests, 1);
    assert.match(over.overflowNote, /not assigned/);
    assertWithinCaps(scope, over);
  }

  const empty = planWedding({ scope: 'ranch', venue: 'provo-canyon', party: blankParty() });
  assert.equal(empty.fits, false);
  assert.equal(empty.assignments.length, 0);
  assert.match(empty.overflowNote, /Add the overnight guests/);

  const invalid = planWedding({
    scope: 'river',
    venue: 'sundance',
    party: { ...sampleParty('river'), couple_suite: 1.5 },
  });
  assert.equal(invalid.fits, false);
  assert.equal(invalid.assignments.length, 0);
  assert.match(invalid.overflowNote, /whole number/);
});

test('the couple suite uses a published private room when the rest of the house is empty', () => {
  const party = blankParty();
  party.couple_suite = 2;
  const ranch = planWedding({ scope: 'ranch', venue: 'sundance', party });
  const lindon = planWedding({ scope: 'lindon', venue: 'aspen-grove', party });
  const river = planWedding({ scope: 'river', venue: 'provo-canyon', party });
  assert.equal(ranch.assignments.length, 1);
  assert.equal(ranch.assignments[0]?.place, 'Casita');
  assert.equal(lindon.assignments[0]?.place, 'Downstairs suite');
  assert.equal(river.assignments[0]?.place, 'River Garage Suite');
  for (const plan of [ranch, lindon, river]) {
    const row = plan.assignments[0];
    assert.ok(row);
    assert.equal(row.guests, 2);
    assert.equal(row.guests + row.heldBeds, row.placeSleeps);
    assert.equal(plan.fits, true);
    assertWithinCaps(plan.scope, plan);
  }
});

test('venues sort by published canyon and travel planning drives', () => {
  const sundance = pin('sundance');
  const bridal = pin('bridal');
  const point = origin('siliconslopes');
  for (const house of HOUSES) {
    assert.equal(driveMinutes('sundance', house), sundance.minutes[house]);
    assert.equal(driveMinutes('provo-canyon', house), bridal.minutes[house]);
    assert.equal(driveMinutes('thanksgiving-point', house), point.minutesTo[house]);
    const climb = driveMinutes('aspen-grove', house) - driveMinutes('sundance', house);
    assert.ok(climb > 0);
    assert.equal(driveMinutes('aspen-grove', 'river') - driveMinutes('sundance', 'river'), climb);
  }

  for (const scope of SCOPES) {
    const sorted = venuesByProximity(scope);
    assert.deepEqual(
      sorted.map((venue) => venue.id),
      VENUES.slice().sort((a, b) => {
        const minutes = (id: WeddingVenueId) => Math.min(...housesForScope(scope).map((house) => driveMinutes(id, house)));
        return minutes(a) - minutes(b) || a.localeCompare(b);
      }),
    );
    const minutes = sorted.map((venue) => venue.minutes);
    assert.deepEqual(minutes, minutes.slice().sort((a, b) => a - b));
    for (const venue of sorted) {
      const closest = venue.drives.reduce((best, drive) => (drive.minutes < best.minutes ? drive : best));
      assert.equal(venue.leadHouse, closest.house);
      assert.equal(venue.minutes, closest.minutes);
      assert.match(venue.source, /not live traffic/i);
      assert.equal(
        venue.drives.every((drive) => housesForScope(scope).includes(drive.house)),
        true,
      );
    }
  }

  const compound = venuesByProximity('compound');
  assert.equal(compound.find((venue) => venue.id === 'sundance')?.leadHouse, 'river');
  assert.equal(compound.find((venue) => venue.id === 'thanksgiving-point')?.leadHouse, 'ranch');
  assert.deepEqual(
    WEDDING_VENUES.map((venue) => venue.name),
    ['Sundance Resort', 'Aspen Grove', 'Thanksgiving Point', 'Provo Canyon'],
  );
});

test('the weekend schedule quotes check-in, shuttle minutes, and the house rules', () => {
  for (const scope of SCOPES) {
    const plan = planWedding({ scope, venue: 'sundance', party: sampleParty(scope) });
    const friday = plan.schedule.find((block) => block.id === 'friday-welcome');
    const morning = plan.schedule.find((block) => block.id === 'saturday-morning');
    const shuttle = plan.schedule.find((block) => block.id === 'saturday-shuttle');
    const sunday = plan.schedule.find((block) => block.id === 'sunday-farewell');
    const rules = plan.schedule.find((block) => block.id === 'house-rules');
    assert.ok(friday && morning && shuttle && sunday && rules);
    assert.match(`${friday.title} ${friday.detail}`, /welcome dinner/i);
    assert.match(`${friday.title} ${friday.detail}`, /check-in/i);
    assert.match(`${morning.title} ${morning.detail}`, /hair and makeup/i);
    assert.match(morning.title, /morning light/i);
    assert.match(morning.detail, /quiet hours/i);
    assert.match(shuttle.title, /shuttle/i);
    assert.match(shuttle.detail, /not live traffic/i);
    assert.match(`${sunday.title} ${sunday.detail}`, /farewell brunch/i);
    assert.match(`${sunday.title} ${sunday.detail}`, /checkout/i);
    assert.equal(rules.detail, plan.honestyNote);
    assert.equal(rules.title, 'House rules and event approval');
    assert.match(plan.honestyNote, /does not approve an event/);
    assert.match(plan.honestyNote, /published house rules/);
    assert.ok(plan.brief.includes(plan.honestyNote));

    for (const house of housesForScope(scope)) {
      assert.match(friday.detail, new RegExp(houseStay(house).checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(sunday.detail, new RegExp(houseStay(house).checkOut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      const quiet = quietHoursSentence(house);
      const stay = houseRules(house).find((rule) => rule.id === 'stay')?.text ?? '';
      assert.ok(plan.honestyNote.includes(quiet), house);
      assert.ok(plan.honestyNote.includes(stay), house);
      assert.ok(plan.honestyNote.includes(eventHoldLine(house)), house);
      assert.match(shuttle.detail, new RegExp(`${driveMinutes('sundance', house)} minutes`));
    }
  }

  const river = weddingHonestyNote('river');
  assert.match(river, /written approval/);
  const ranch = weddingHonestyNote('ranch');
  assert.match(ranch, /does not take a party/);
  const compound = weddingHonestyNote('compound');
  assert.match(compound, /written approval/);
  assert.match(compound, /The Ranch House does not take a party/);
  assert.equal(compound.includes('The Lindon House does not take a party'), false);
});

test('briefs and studio copy carry no prices, secrets, or forbidden booking phrases', () => {
  for (const scope of SCOPES) {
    for (const venue of VENUES) {
      const plan = planWedding({ scope, venue, party: sampleParty(scope) });
      assert.doesNotMatch(plan.brief, FORBIDDEN);
      assert.doesNotMatch(plan.honestyNote, FORBIDDEN);
      assert.doesNotMatch(plan.capacityLine, FORBIDDEN);
      for (const block of plan.schedule) {
        assert.doesNotMatch(`${block.title} ${block.time} ${block.detail}`, FORBIDDEN);
      }
      assert.match(plan.brief, /Wedding weekend lodging brief/);
      assert.match(plan.brief, new RegExp(String(plan.capacity)));
    }
    const extra = sampleParty(scope);
    extra.bridal_party += 3;
    const overflow = planWedding({ scope, venue: 'aspen-grove', party: extra });
    assert.doesNotMatch(overflow.brief, FORBIDDEN);
  }

  const blank = planWedding({ scope: 'lindon', venue: 'provo-canyon', party: blankParty() });
  assert.doesNotMatch(blank.brief, FORBIDDEN);
  assert.match(blank.brief, /Bridal Veil Falls/);

  const resort = planWedding({ scope: 'river', venue: 'sundance', party: sampleParty('river') });
  const grove = planWedding({ scope: 'river', venue: 'aspen-grove', party: sampleParty('river') });
  assert.match(resort.brief, /Sundance Mountain Resort/);
  assert.match(grove.brief, /not its own canyon-table row/);
  assert.ok(
    (grove.venues.find((venue) => venue.id === 'aspen-grove')?.minutes ?? 0) >
      (resort.venues.find((venue) => venue.id === 'sundance')?.minutes ?? 0),
  );

  const lib = source('src/lib/wedding-block.ts');
  const ui = source('src/components/WeddingBlockStudio.tsx');
  assert.doesNotMatch(lib, FORBIDDEN);
  assert.doesNotMatch(ui, FORBIDDEN);
  assert.match(ui, /data-bot="wedding-block-studio"/);
  assert.match(ui, /house\?: HouseId \| 'compound'/);
  assert.match(ui, /plan\.venues\.map/);
  assert.match(ui, /wedding-venue-/);
  assert.match(ui, /wedding-role-/);
  assert.match(ui, /data-bot="wedding-copy-brief"/);
  assert.match(ui, /wedding-honesty/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /Copy wedding lodging brief/);
  assert.doesNotMatch(ui, /sleeps \d{2}/i);
  assert.match(ui, /plan\.capacity/);
});
