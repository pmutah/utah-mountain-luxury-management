import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Reservation } from './api.ts';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import { addDays } from './market/dates.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  ENERGY_LOOKAHEAD_DAYS,
  FREEZE_GUARD_F,
  buildEnergySchedule,
  classifyComfortDay,
  energyBrief,
  inferEnergySeason,
  isEnergyStay,
  type ComfortDayFacts,
  type EnergyHouseId,
  type EnergySchedule,
  type EnergySeason,
} from './energy-schedules.ts';

const TODAY = '2026-12-12';
const THROUGH = '2026-12-25';

const LIB = readFileSync(new URL('./energy-schedules.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/EnergyScheduleDesk.tsx', import.meta.url), 'utf8');

function stay(partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>): Reservation {
  return {
    guestName: 'Casey Hale',
    guestEmail: 'casey@example.com',
    guestPhone: '801-555-0199',
    payout: 4200,
    source: 'Direct',
    note: 'door code 4481 and wifi password. Saved $80 and 12 kWh.',
    confirmationCode: 'HM-SECRET',
    ...partial,
  };
}

function run(
  rows: Reservation[] = [],
  options?: { season?: EnergySeason; hideLindon?: boolean; house?: 'all' | EnergyHouseId; todayIso?: string },
): EnergySchedule {
  return buildEnergySchedule(rows, { todayIso: TODAY, ...options });
}

function on(schedule: EnergySchedule, house: EnergyHouseId, date: string) {
  const day = schedule.days.find((item) => item.house === house && item.date === date);
  assert.ok(day, `${house} ${date}`);
  return day;
}

function blob(schedule: EnergySchedule): string {
  return [
    schedule.brief,
    schedule.freezeBanner,
    schedule.readOnlyNote,
    ...schedule.days.flatMap((day) => [day.headline, ...day.actions.map((action) => action.label)]),
    ...schedule.cards.flatMap((card) => [card.place, card.todayHeadline, ...card.actions.map((action) => action.label)]),
    ...schedule.alerts.map((alert) => alert.text),
  ].join('\n');
}

function facts(partial: Partial<ComfortDayFacts>): ComfortDayFacts {
  return {
    occupiedTonight: false,
    occupiedLastNight: false,
    checkoutToday: false,
    checkInToday: false,
    checkInTomorrow: false,
    vacantNights: 0,
    ...partial,
  };
}

test('comfort class keeps guests out of eco and requires two eco-candidate nights', () => {
  const guest = classifyComfortDay(facts({ occupiedTonight: true, occupiedLastNight: true, vacantNights: 9 }));
  assert.equal(guest.mode, 'guest_occupied');
  assert.equal(guest.ecoSafe, false);

  const arrival = classifyComfortDay(facts({ occupiedTonight: true, checkInToday: true, occupiedLastNight: false }));
  assert.equal(arrival.mode, 'pre_arrival_prep');
  assert.equal(arrival.ecoSafe, false);

  const tomorrow = classifyComfortDay(facts({ checkInTomorrow: true, vacantNights: 1 }));
  assert.equal(tomorrow.mode, 'pre_arrival_prep');
  assert.equal(tomorrow.ecoSafe, false);

  const quick = classifyComfortDay(
    facts({ occupiedTonight: true, occupiedLastNight: true, checkoutToday: true, checkInToday: true, vacantNights: 4 }),
  );
  assert.equal(quick.mode, 'turnover_day');
  assert.equal(quick.ecoSafe, false);

  const short = classifyComfortDay(facts({ checkoutToday: true, vacantNights: 1 }));
  assert.equal(short.mode, 'turnover_day');
  assert.equal(short.ecoSafe, false);

  const leaving = classifyComfortDay(facts({ checkoutToday: true, vacantNights: 2 }));
  assert.equal(leaving.mode, 'turnover_day');
  assert.equal(leaving.ecoSafe, true);

  const eco = classifyComfortDay(facts({ vacantNights: 2 }));
  assert.equal(eco.mode, 'vacant_eco_window');
  assert.equal(eco.ecoSafe, true);

  const oneNight = classifyComfortDay(facts({ vacantNights: 1 }));
  assert.equal(oneNight.mode, 'pre_arrival_prep');
  assert.equal(oneNight.ecoSafe, false);
});

test('the desk looks fourteen days ahead and ignores dates that are not stays', () => {
  const schedule = run([
    stay({ id: 'bad-order', propertyId: 'ranch', checkIn: '2026-12-20', checkOut: '2026-12-12' }),
    stay({ id: 'zero', propertyId: 'ranch', checkIn: TODAY, checkOut: TODAY }),
    stay({ id: 'cabin', propertyId: 'cabin', checkIn: TODAY, checkOut: '2026-12-20' }),
    stay({ id: 'blank-dates', propertyId: 'ranch', checkIn: '', checkOut: '2026-12-20' }),
  ]);
  assert.equal(schedule.lookaheadDays, ENERGY_LOOKAHEAD_DAYS);
  assert.equal(ENERGY_LOOKAHEAD_DAYS, 14);
  assert.equal(schedule.todayIso, TODAY);
  assert.equal(schedule.through, THROUGH);
  assert.equal(schedule.through, addDays(TODAY, 13));
  assert.equal(schedule.days.length, 42);
  assert.equal(schedule.days[0]?.date, TODAY);
  assert.equal(schedule.days.filter((day) => day.house === 'ranch').at(-1)?.date, THROUGH);
  assert.equal(on(schedule, 'ranch', TODAY).mode, 'vacant_eco_window');
  assert.deepEqual(schedule.counts.byHouse, { river: 14, ranch: 14, lindon: 14 });
});

test('blank and confirmed statuses count, and cancelled, blocked, and declined stays do not', () => {
  assert.equal(isEnergyStay(undefined), true);
  assert.equal(isEnergyStay(''), true);
  assert.equal(isEnergyStay('  '), true);
  assert.equal(isEnergyStay('Confirmed'), true);
  assert.equal(isEnergyStay('cancelled'), false);
  assert.equal(isEnergyStay('Canceled'), false);
  assert.equal(isEnergyStay(' blocked '), false);
  assert.equal(isEnergyStay('Declined'), false);

  const schedule = run(
    [
      stay({ id: 'cancel', propertyId: 'ranch', checkIn: '2026-12-01', checkOut: '2026-12-30', status: 'cancelled' }),
      stay({ id: 'us', propertyId: 'ranch', checkIn: '2026-12-01', checkOut: '2026-12-30', status: 'canceled' }),
      stay({ id: 'block', propertyId: 'river', checkIn: '2026-12-01', checkOut: '2026-12-30', status: 'blocked' }),
      stay({ id: 'no', propertyId: 'lindon', checkIn: '2026-12-01', checkOut: '2026-12-30', status: 'declined' }),
      stay({ id: 'live', propertyId: 'ranch', checkIn: '2026-12-01', checkOut: '2026-12-30', status: ' ' }),
    ],
    { house: 'ranch' },
  );
  assert.equal(on(schedule, 'ranch', TODAY).mode, 'guest_occupied');
  const river = run(
    [stay({ id: 'block', propertyId: 'river', checkIn: '2026-12-01', checkOut: '2026-12-30', status: 'blocked' })],
    { house: 'river' },
  );
  assert.equal(on(river, 'river', TODAY).mode, 'vacant_eco_window');
});

test('season follows the month unless the desk overrides it', () => {
  assert.equal(inferEnergySeason('2026-01-15'), 'winter');
  assert.equal(inferEnergySeason('2026-02-28'), 'winter');
  assert.equal(inferEnergySeason('2026-12-12'), 'winter');
  assert.equal(inferEnergySeason('2026-04-01'), 'spring');
  assert.equal(inferEnergySeason('2026-07-04'), 'summer');
  assert.equal(inferEnergySeason('2026-10-02'), 'fall');
  assert.equal(run([], { todayIso: '2026-07-04' }).season, 'summer');
  assert.equal(run([]).season, 'winter');
  assert.equal(run([], { season: 'summer' }).season, 'summer');
  assert.equal(run([], { todayIso: '2026-07-04', season: 'monsoon' as EnergySeason }).season, 'summer');
  const shoulder = run([], { season: 'fall', house: 'ranch' });
  assert.equal(shoulder.freezeBanner, '');
  assert.doesNotMatch(blob(shoulder), /\b55\b/);
});

test('a guest night holds comfort and never opens an eco setback', () => {
  const schedule = run(
    [stay({ id: 'in', propertyId: 'ranch', checkIn: '2026-12-01', checkOut: '2026-12-20' })],
    { house: 'ranch' },
  );
  const day = on(schedule, 'ranch', TODAY);
  assert.equal(day.mode, 'guest_occupied');
  assert.equal(day.ecoSafe, false);
  assert.equal(day.freezeGuard, false);
  assert.equal(day.fullHouseShutdown, false);
  assert.match(day.headline, /Hold full comfort/);
  assert.match(day.headline, /Do not use an eco setback/);
  assert.doesNotMatch(day.headline, /vacant eco window is open|eco setback is safe|Recommend a vacant eco/i);
  assert.doesNotMatch(day.actions.map((action) => action.label).join('\n'), /\b55\b|Recommend a vacant eco/i);
  assert.equal(on(schedule, 'ranch', '2026-12-19').mode, 'guest_occupied');
  assert.equal(on(schedule, 'ranch', '2026-12-20').mode, 'turnover_day');
  assert.equal(on(schedule, 'ranch', '2026-12-21').mode, 'vacant_eco_window');
});

test('arrival today or tomorrow after vacant nights is prep, not an eco window', () => {
  const schedule = run(
    [stay({ id: 'in', propertyId: 'ranch', checkIn: '2026-12-13', checkOut: '2026-12-16' })],
    { house: 'ranch' },
  );
  const eve = on(schedule, 'ranch', TODAY);
  const arrival = on(schedule, 'ranch', '2026-12-13');
  assert.equal(eve.mode, 'pre_arrival_prep');
  assert.equal(eve.ecoSafe, false);
  assert.equal(eve.freezeGuard, false);
  assert.match(eve.headline, /Warm the house before arrival/);
  assert.match(eve.actions.map((action) => action.label).join('\n'), /hot tub under a pergola/i);
  assert.match(eve.actions.map((action) => action.label).join('\n'), /winter driveway/);
  assert.match(eve.actions.map((action) => action.label).join('\n'), /canyon cold snap/i);
  assert.equal(arrival.mode, 'pre_arrival_prep');
  assert.equal(on(schedule, 'ranch', '2026-12-14').mode, 'guest_occupied');
  assert.equal(on(schedule, 'ranch', '2026-12-15').mode, 'guest_occupied');
  assert.doesNotMatch(blob(schedule), /sauna|EV charger/i);
});

test('one vacant night before arrival is too short to eco; two eco-candidate nights are not', () => {
  const short = run(
    [
      stay({ id: 'out', propertyId: 'ranch', checkIn: '2026-12-10', checkOut: '2026-12-14' }),
      stay({ id: 'in', propertyId: 'ranch', checkIn: '2026-12-16', checkOut: '2026-12-20' }),
    ],
    { house: 'ranch' },
  );
  const gap = on(short, 'ranch', '2026-12-14');
  assert.equal(gap.mode, 'turnover_day');
  assert.equal(gap.ecoSafe, false);
  assert.match(gap.headline, /too short for an eco setback/);
  assert.equal(on(short, 'ranch', '2026-12-15').mode, 'pre_arrival_prep');
  assert.equal(on(short, 'ranch', '2026-12-16').mode, 'pre_arrival_prep');

  const longer = run(
    [
      stay({ id: 'out', propertyId: 'ranch', checkIn: '2026-12-10', checkOut: '2026-12-14' }),
      stay({ id: 'in', propertyId: 'ranch', checkIn: '2026-12-17', checkOut: '2026-12-20' }),
    ],
    { house: 'ranch' },
  );
  const leave = on(longer, 'ranch', '2026-12-14');
  assert.equal(leave.mode, 'turnover_day');
  assert.equal(leave.ecoSafe, true);
  assert.equal(leave.freezeGuard, true);
  assert.match(leave.headline, /After departure, a vacant eco window is open/);
  assert.match(leave.headline, /55°F/);
  assert.match(leave.headline, /winter driveway/);
  assert.equal(on(longer, 'ranch', '2026-12-15').mode, 'vacant_eco_window');
  assert.equal(on(longer, 'ranch', '2026-12-16').mode, 'pre_arrival_prep');
});

test('a same-day turn holds guest comfort', () => {
  const schedule = run(
    [
      stay({ id: 'out', propertyId: 'ranch', checkIn: '2026-12-10', checkOut: '2026-12-14' }),
      stay({ id: 'in', propertyId: 'ranch', checkIn: '2026-12-14', checkOut: '2026-12-18' }),
    ],
    { house: 'ranch' },
  );
  const day = on(schedule, 'ranch', '2026-12-14');
  assert.equal(day.mode, 'turnover_day');
  assert.equal(day.ecoSafe, false);
  assert.equal(day.freezeGuard, false);
  assert.match(day.headline, /Quick turn/);
  assert.match(day.headline, /Do not use an eco setback/);
  assert.doesNotMatch(`${day.headline}\n${day.actions.map((action) => action.label).join('\n')}`, /\b55\b/);
  assert.equal(on(schedule, 'ranch', '2026-12-15').mode, 'guest_occupied');
});

test('a check-in just outside the window still preps the last day', () => {
  const schedule = run(
    [stay({ id: 'later', propertyId: 'ranch', checkIn: '2026-12-26', checkOut: '2026-12-28' })],
    { house: 'ranch' },
  );
  assert.equal(on(schedule, 'ranch', '2026-12-24').mode, 'vacant_eco_window');
  assert.equal(on(schedule, 'ranch', THROUGH).mode, 'pre_arrival_prep');
  assert.equal(schedule.days.some((day) => day.date === '2026-12-26'), false);
});

test('winter vacant eco windows hold a 55°F floor and name canyon cold snaps on Ranch and River', () => {
  assert.equal(FREEZE_GUARD_F, 55);
  const schedule = run([]);
  assert.equal(schedule.counts.ecoWindows, 42);
  assert.equal(schedule.counts.guestOccupied, 0);
  const river = on(schedule, 'river', TODAY);
  const ranch = on(schedule, 'ranch', TODAY);
  const lindon = on(schedule, 'lindon', TODAY);
  assert.equal(river.mode, 'vacant_eco_window');
  assert.equal(river.fullHouseShutdown, true);
  assert.equal(river.freezeGuard, true);
  assert.equal(river.ecoSafe, true);
  assert.match(river.headline, /Provo Canyon cold snaps/);
  assert.match(river.headline, /55°F/);
  assert.match(river.actions.map((action) => action.label).join('\n'), /hot tub, barrel sauna, and three EV chargers/i);
  assert.match(ranch.headline, /Canyon cold snaps/);
  assert.match(ranch.headline, /winter driveway/);
  assert.match(ranch.headline, /55°F/);
  assert.match(lindon.headline, /valley interior/);
  assert.match(lindon.headline, /55°F/);
  assert.match(schedule.freezeBanner, /Never let pipes drop below 55°F/);
  assert.match(schedule.freezeBanner, /River House and Ranch House/);
  assert.match(schedule.freezeBanner, /Lindon House/);
  assert.match(schedule.brief, /Pergola hot tub stays on the ranch plan/);
  assert.doesNotMatch(blob(run([], { house: 'ranch' })), /sauna|EV charger/i);
  assert.doesNotMatch(blob(run([], { house: 'lindon' })), /hot tub|sauna|septic|EV charger|Provo Canyon|canyon cold snap/i);
});

test('summer Lindon prep is a valley AC pre-cool, with no canyon amenities and no freeze floor', () => {
  const published = houseProfile('lindon').amenityGroups.some((group) =>
    group.items.some((item) => /air conditioning/i.test(item)),
  );
  assert.equal(published, true);
  assert.equal(
    houseProfile('lindon').amenityGroups.some((group) => group.items.some((item) => /hot tub|sauna/i.test(item))),
    false,
  );
  const schedule = run(
    [stay({ id: 'in', propertyId: 'lindon', checkIn: '2026-12-13', checkOut: '2026-12-16' })],
    { house: 'lindon', season: 'summer' },
  );
  const day = on(schedule, 'lindon', TODAY);
  assert.equal(day.mode, 'pre_arrival_prep');
  assert.equal(day.freezeGuard, false);
  assert.match(day.headline, /Valley AC pre-cool before arrival/);
  assert.doesNotMatch(blob(schedule), /\b55\b|hot tub|sauna|septic|EV charger|canyon cold snap|pergola/i);
  assert.equal(schedule.freezeBanner, '');
});

test('River prep checks the published hot tub, barrel sauna, EV chargers, and septic wings', () => {
  const items = houseProfile('river').amenityGroups.flatMap((group) => group.items);
  assert.ok(items.some((item) => item === 'Hot tub'));
  assert.ok(items.some((item) => item === 'Barrel sauna'));
  assert.ok(items.some((item) => item === 'Three EV chargers'));
  assert.ok(houseStay('river').notes.some((note) => /septic/i.test(note.title)));
  const schedule = run(
    [stay({ id: 'in', propertyId: 'river', checkIn: '2026-12-13', checkOut: '2026-12-16' })],
    { house: 'river' },
  );
  const labels = on(schedule, 'river', TODAY).actions.map((action) => action.label).join('\n');
  assert.match(labels, /Check the hot tub/);
  assert.match(labels, /Check the barrel sauna/);
  assert.match(labels, /Check the three EV chargers/);
  assert.match(blob(schedule), /on septic/i);
  assert.match(blob(schedule), /main lodge, recreation wing, and garage suite/i);
  for (const wing of on(schedule, 'river', TODAY).wings) assert.equal(wing.mode, 'pre_arrival_prep');
});

test('one occupied River wing blocks a full-house shutdown', () => {
  const schedule = run(
    [
      stay({
        id: 'main',
        propertyId: 'river',
        units: ['main-lodge'],
        checkIn: '2026-12-01',
        checkOut: '2026-12-30',
      }),
    ],
    { house: 'river' },
  );
  const day = on(schedule, 'river', TODAY);
  assert.equal(day.mode, 'guest_occupied');
  assert.equal(day.fullHouseShutdown, false);
  assert.deepEqual(day.occupiedWings, ['main']);
  assert.deepEqual(day.vacantEcoWings, ['rec', 'garage']);
  assert.equal(day.wings.find((wing) => wing.wing === 'main')?.mode, 'guest_occupied');
  assert.equal(day.wings.find((wing) => wing.wing === 'rec')?.mode, 'vacant_eco_window');
  assert.equal(day.wings.find((wing) => wing.wing === 'garage')?.mode, 'vacant_eco_window');
  assert.match(day.headline, /Do not shut down the whole house/);
  assert.match(day.headline, /Main Lodge stays on comfort/);
  assert.match(day.headline, /Eco setback only on Recreation Wing and Garage Suite/);
  assert.match(day.headline, /55°F/);
  assert.match(day.actions.map((action) => action.label).join('\n'), /Do not eco-setback an occupied wing/);
  assert.equal(schedule.alerts.some((alert) => alert.tone === 'partial'), true);
  assert.match(schedule.brief, /Do not shut down the whole house/);
  assert.equal(schedule.cards[0]?.fullHouseShutdown, false);
});

test('a whole-house River stay keeps every wing in guest comfort', () => {
  const schedule = run(
    [stay({ id: 'whole', propertyId: 'river-house', checkIn: '2026-12-01', checkOut: '2026-12-30' })],
    { house: 'river' },
  );
  const day = on(schedule, 'river', TODAY);
  assert.equal(day.mode, 'guest_occupied');
  assert.equal(day.fullHouseShutdown, false);
  assert.deepEqual(day.occupiedWings, ['main', 'rec', 'garage']);
  assert.deepEqual(day.vacantEcoWings, []);
  assert.equal(day.wings.every((wing) => wing.mode === 'guest_occupied'), true);
  assert.doesNotMatch(day.headline, /Do not shut down the whole house/);
  assert.match(day.headline, /Do not use an eco setback/);
});

test('a garage-only stay leaves the other wings in an eco window', () => {
  const schedule = run(
    [
      stay({
        id: 'garage',
        propertyId: 'river:garage-suite',
        checkIn: '2026-12-01',
        checkOut: '2026-12-30',
      }),
    ],
    { house: 'river' },
  );
  const day = on(schedule, 'river', TODAY);
  assert.deepEqual(day.occupiedWings, ['garage']);
  assert.deepEqual(day.vacantEcoWings, ['main', 'rec']);
  assert.match(day.headline, /Garage Suite stays on comfort/);
  assert.match(day.headline, /Do not shut down the whole house/);
  assert.equal(day.fullHouseShutdown, false);
});

test('hideLindon drops Lindon from houses, counts, days, alerts, and the brief', () => {
  const schedule = run(
    [
      stay({ id: 'lindon', propertyId: 'lindon', checkIn: '2026-12-01', checkOut: '2026-12-30' }),
      stay({ id: 'ranch', propertyId: 'ranch', checkIn: '2026-12-13', checkOut: '2026-12-15' }),
    ],
    { hideLindon: true, house: 'lindon' },
  );
  assert.equal(schedule.hideLindon, true);
  assert.equal(schedule.house, 'all');
  assert.deepEqual(schedule.houses, ['river', 'ranch']);
  assert.equal(schedule.days.some((day) => day.house === 'lindon'), false);
  assert.equal(schedule.cards.some((card) => card.house === 'lindon'), false);
  assert.equal(schedule.alerts.some((alert) => alert.house === 'lindon'), false);
  assert.equal('lindon' in schedule.counts.byHouse, false);
  assert.equal(schedule.counts.byHouse.river, 14);
  assert.equal(schedule.counts.byHouse.ranch, 14);
  const packed = JSON.stringify({
    houses: schedule.houses,
    days: schedule.days,
    cards: schedule.cards,
    alerts: schedule.alerts,
    counts: schedule.counts,
    brief: schedule.brief,
    banner: schedule.freezeBanner,
  });
  assert.equal(packed.toLowerCase().includes('lindon'), false);
  assert.equal(on(schedule, 'ranch', TODAY).mode, 'pre_arrival_prep');
  assert.equal(on(schedule, 'river', TODAY).mode, 'vacant_eco_window');
});

test('the house filter limits days, counts, and the brief', () => {
  const schedule = run(
    [
      stay({ id: 'river', propertyId: 'river', checkIn: '2026-12-01', checkOut: '2026-12-30' }),
      stay({ id: 'ranch', propertyId: 'ranch', checkIn: '2026-12-01', checkOut: '2026-12-30' }),
    ],
    { house: 'ranch' },
  );
  assert.equal(schedule.house, 'ranch');
  assert.deepEqual(schedule.houses, ['ranch']);
  assert.equal(schedule.days.length, 14);
  assert.equal(schedule.days.every((day) => day.house === 'ranch'), true);
  assert.equal(schedule.counts.guestOccupied, 14);
  assert.doesNotMatch(schedule.brief, /River House|Lindon House/);
  assert.match(schedule.brief, /Ranch House/);
});

test('the brief is read-only and does not carry guest identity, savings, or entry secrets', () => {
  const schedule = run([
    stay({
      id: 'poison',
      propertyId: 'ranch',
      checkIn: '2026-12-01',
      checkOut: '2026-12-30',
      guestName: 'Ada Lovelace',
      guestEmail: 'ada@example.com',
      guestPhone: '801-555-0144',
      payout: 8800,
      note: 'door code 9988 wifi password hunter2 $440 and 40 kWh',
    }),
  ]);
  assert.equal(schedule.readOnly, true);
  assert.equal(schedule.changesThermostats, false);
  assert.equal(schedule.quotesUtilitySavings, false);
  assert.equal(schedule.freezeFloorF, 55);
  assert.match(schedule.readOnlyNote, /does not remotely change thermostats/i);
  assert.match(schedule.readOnlyNote, /does not fabricate kilowatt-hour or utility-dollar savings/i);
  assert.equal(schedule.brief, energyBrief(schedule));
  assert.match(schedule.brief, /^14-DAY ECO & PRE-ARRIVAL READINESS BRIEF\n/);
  assert.ok(schedule.brief.endsWith('\n'));
  const packed = blob(schedule);
  assert.equal(packed.includes('Ada'), false);
  assert.equal(packed.includes('Lovelace'), false);
  assert.equal(packed.includes('casey@'), false);
  assert.equal(packed.includes('ada@'), false);
  assert.equal(packed.includes('801-'), false);
  assert.equal(packed.includes('9988'), false);
  assert.equal(packed.includes('hunter2'), false);
  assert.equal(packed.includes('8800'), false);
  assert.equal(packed.includes('4200'), false);
  assert.doesNotMatch(packed, /\$|\bkWh\b|door\s*code|wi-?fi|password|HM-SECRET/i);
  for (const unit of RIVER_UNIT_DETAIL) assert.equal(packed.includes(unit.airbnbListingId), false);
});

test('the engine stays free of DOM, network, and guest fields', () => {
  assert.match(LIB, /house-catalog/);
  assert.match(LIB, /house-stay/);
  assert.match(LIB, /RIVER_UNIT_DETAIL/);
  assert.match(LIB, /FREEZE_GUARD_F = 55/);
  assert.doesNotMatch(LIB, /guestName|guestEmail|guestPhone|payout|confirmationCode|surveyToken/);
  assert.doesNotMatch(LIB, /\b(document|localStorage|navigator|fetch|react)\b/);
  assert.doesNotMatch(LIB, /device (online|offline|telemetry)|current setpoint/);
});

test('the desk is an Alpine Pine and Fresh Snow read-only comfort schedule', () => {
  assert.match(DESK, /data-bot="energy-schedule-desk"/);
  assert.match(DESK, /data-themes="alpine-pine fresh-snow"/);
  assert.match(DESK, /Alpine Pine · Fresh Snow/);
  assert.match(DESK, /font-display/);
  assert.match(DESK, /--uml-/);
  assert.match(DESK, /focus-visible/);
  assert.match(DESK, /prefers-reduced-motion/);
  assert.match(DESK, /data-bot="energy-copy-brief"/);
  assert.match(DESK, /data-bot="energy-brief"/);
  assert.match(DESK, /data-bot="energy-freeze-banner"/);
  assert.match(DESK, /data-bot="energy-house-card"/);
  assert.match(DESK, /data-bot="energy-day-plan"/);
  assert.match(DESK, /data-bot="energy-house-all"/);
  assert.match(DESK, /data-bot=\{`energy-house-\$\{id\}`\}/);
  assert.match(DESK, /data-bot=\{`energy-season-\$\{id\}`\}/);
  assert.match(DESK, /river: 'River'/);
  assert.match(DESK, /ranch: 'Ranch'/);
  assert.match(DESK, /lindon: 'Lindon'/);
  assert.match(DESK, /data-read-only="yes"/);
  assert.match(DESK, /data-changes-thermostats="no"/);
  assert.match(DESK, /data-quotes-savings="no"/);
  assert.match(DESK, /14-Day Eco & Pre-Arrival Readiness Brief/);
  assert.match(DESK, /hideLindon/);
  assert.match(DESK, /visibleEnergyHouses/);
  assert.match(DESK, /\.select\(/);
  assert.match(DESK, /<textarea/);
  assert.doesNotMatch(DESK, /\$\d|kWh|801-|door\s*code|password|guestName/);
  assert.doesNotMatch(DESK, /\bfetch\s*\(|localStorage/);
});
