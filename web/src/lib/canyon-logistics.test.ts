import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import {
  AIRPORT_EXIT_MINUTES,
  CLOCK_MINUTES_PER_DAY,
  ESTIMATE_LABEL,
  GROCERY_STOPS,
  HEBER_FROM_RIVER_MINUTES,
  PUBLISHED_LABEL,
  ROAD_HONESTY,
  SKI_BOOT_MINUTES,
  SKI_LEAD_MINUTES,
  WINTER_DRIVE_BUFFER_MINUTES,
  WINTER_GEAR,
  buildArrivalPlan,
  claimsRoadIsOpen,
  evChargingGuide,
  formatClock,
  formatGroupChat,
  guestSafeLine,
  parseClock,
  planSkiDay,
  publishableLine,
  winterCanyonAdvisory,
  type ArrivalMode,
  type GroceryStopId,
} from './canyon-logistics.ts';
import { houseStay } from './house-stay.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const;
const MODES = ['slc', 'pvu', 'drive'] as const;
const GROCERIES = ['none', 'harmons-orem', 'costco-lehi', 'smiths-heber', 'trader-joes-orem'] as const;

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

function origin(mode: 'slc' | 'pvu') {
  const code = mode === 'slc' ? 'SLC' : 'PVU';
  const row = TRAVEL_ORIGINS.find((item) => item.code === code);
  assert.ok(row, code);
  return row;
}

function built(
  house: (typeof HOUSES)[number],
  mode: ArrivalMode,
  clock: string,
  grocery: GroceryStopId,
  winter: boolean,
  checkIn?: string,
) {
  const result = buildArrivalPlan({ house, mode, clock, grocery, winter, checkIn });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.plan;
}

test('clocks parse 12-hour and 24-hour times', () => {
  assert.equal(parseClock(''), null);
  assert.equal(parseClock('noon'), null);
  assert.equal(parseClock('25:00'), null);
  assert.equal(parseClock('13:60'), null);
  assert.equal(parseClock('4:00 PM'), 16 * 60);
  assert.equal(parseClock('12:00 AM'), 0);
  assert.equal(parseClock('12:00 PM'), 12 * 60);
  assert.equal(parseClock('00:15'), 15);
  assert.equal(parseClock('14:10'), 14 * 60 + 10);
  assert.equal(formatClock(0), '12:00 AM');
  assert.equal(formatClock(12 * 60), '12:00 PM');
  assert.equal(formatClock(15 * 60 + 5), '3:05 PM');
  assert.equal(parseClock(formatClock(parseClock('11:40')!)), parseClock('11:40'));
  for (const house of HOUSES) {
    assert.equal(parseClock(houseStay(house).checkIn), parseClock('4:00 PM'));
  }
});

test('published lines drop secrets, prices, sleep counts, and road promises', () => {
  assert.equal(guestSafeLine('door code 1234'), null);
  assert.equal(guestSafeLine('Wi-Fi password alpine'), null);
  assert.equal(guestSafeLine('Book now for $400'), null);
  assert.equal(guestSafeLine('Instant book this house'), null);
  assert.equal(guestSafeLine('Reserve now'), null);
  assert.equal(guestSafeLine('Sleeps 9 tonight'), null);
  assert.equal(guestSafeLine('Call 801-555-0100 tonight'), null);
  assert.equal(publishableLine('US-189 is open today'), null);
  assert.equal(publishableLine('the canyon is open'), null);
  assert.equal(publishableLine('the road is clear'), null);
  assert.equal(claimsRoadIsOpen('remains open to Sundance'), true);
  assert.equal(claimsRoadIsOpen(ROAD_HONESTY), false);
  assert.equal(claimsRoadIsOpen('Keep the canyon road clear for plows in winter.'), false);
  assert.equal(guestSafeLine('AWD or 4WD in winter.'), 'AWD or 4WD in winter.');
});

test('SLC timelines use published minutes, miles, and routes', () => {
  const slc = origin('slc');
  for (const house of HOUSES) {
    const plan = built(house, 'slc', '11:40', 'none', false, '2026-08-14');
    assert.equal(plan.publishedDriveMinutes, slc.minutesTo[house]);
    assert.equal(plan.miles, slc.milesTo[house]);
    assert.equal(plan.route, slc.routeTo[house]);
    assert.equal(plan.exitMinutes, AIRPORT_EXIT_MINUTES.slc);
    assert.equal(plan.totalMinutes, AIRPORT_EXIT_MINUTES.slc + slc.minutesTo[house]);
    const drive = plan.steps.find((step) => step.id === 'drive');
    assert.ok(drive);
    assert.equal(drive.source, 'published');
    assert.equal(drive.durationMinutes, slc.minutesTo[house]);
    assert.match(drive.detail, new RegExp(PUBLISHED_LABEL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.equal(plan.checkInTiming, 'before');
    assert.equal(plan.arrivalDayOffset, 0);
    const start = parseClock('11:40')!;
    assert.equal(plan.arrivalMinute, (start + plan.totalMinutes) % CLOCK_MINUTES_PER_DAY);
    assert.match(plan.directionsUrl ?? '', /google\.com\/maps/);
    assert.equal(plan.winter, null);
  }
});

test('PVU timelines use published minutes and a shorter exit buffer', () => {
  const pvu = origin('pvu');
  for (const house of HOUSES) {
    const plan = built(house, 'pvu', '11:40', 'none', false);
    assert.equal(plan.publishedDriveMinutes, pvu.minutesTo[house]);
    assert.equal(plan.miles, pvu.milesTo[house]);
    assert.equal(plan.route, pvu.routeTo[house]);
    assert.equal(plan.exitMinutes, AIRPORT_EXIT_MINUTES.pvu);
    assert.ok(plan.exitMinutes < AIRPORT_EXIT_MINUTES.slc);
    assert.equal(plan.totalMinutes, AIRPORT_EXIT_MINUTES.pvu + pvu.minutesTo[house]);
    const late = built(house, 'pvu', '15:30', 'none', false);
    assert.equal(late.checkInTiming, 'after');
  }
  const overnight = built('river', 'slc', '23:30', 'none', false);
  assert.equal(overnight.arrivalDayOffset, 1);
  assert.equal(overnight.checkInTiming, 'after');
});

test('grocery buffers are labeled estimates added on top of the published drive', () => {
  assert.deepEqual(
    GROCERY_STOPS.map((stop) => stop.id),
    ['harmons-orem', 'costco-lehi', 'smiths-heber', 'trader-joes-orem'],
  );
  const vivian = CANYON_PINS.find((pin) => pin.id === 'vivian');
  const woods = CANYON_PINS.find((pin) => pin.id === 'riverwoods');
  assert.ok(vivian && woods);
  const smiths = GROCERY_STOPS.find((stop) => stop.id === 'smiths-heber');
  const harmons = GROCERY_STOPS.find((stop) => stop.id === 'harmons-orem');
  assert.ok(smiths && harmons);
  for (const house of HOUSES) {
    const oneWay = vivian.minutes[house] + HEBER_FROM_RIVER_MINUTES;
    assert.equal(smiths.driveToHouseMinutes[house], oneWay);
    assert.equal(smiths.extraDriveMinutes.slc[house], oneWay * 2);
    assert.equal(smiths.extraDriveMinutes.pvu[house], oneWay * 2);
    assert.notEqual(harmons.extraDriveMinutes.slc[house], woods.minutes[house]);
    assert.notEqual(harmons.driveToHouseMinutes[house], woods.minutes[house]);
  }
  for (const stop of GROCERY_STOPS) {
    assert.match(stop.note, /Planning estimate/);
    assert.equal(claimsRoadIsOpen(stop.note), false);
    for (const mode of ['slc', 'pvu'] as const) {
      for (const house of HOUSES) {
        const extra = stop.extraDriveMinutes[mode][house];
        const hop = stop.driveToHouseMinutes[house];
        assert.ok(extra > 0 && extra < 120, `${stop.id} ${mode} ${house} extra ${extra}`);
        assert.ok(hop > 0 && hop < 120);
        assert.ok(stop.dwellMinutes > 0 && stop.dwellMinutes < 120);
      }
    }
  }

  const slc = origin('slc');
  for (const house of HOUSES) {
    for (const grocery of GROCERIES) {
      if (grocery === 'none') continue;
      const plan = built(house, 'slc', '11:40', grocery, false);
      const stop = GROCERY_STOPS.find((item) => item.id === grocery);
      assert.ok(stop);
      const extra = stop.extraDriveMinutes.slc[house];
      assert.equal(
        plan.totalMinutes,
        AIRPORT_EXIT_MINUTES.slc + slc.minutesTo[house] + extra + stop.dwellMinutes,
      );
      const road = plan.steps.find((step) => step.id === 'grocery-road');
      const shop = plan.steps.find((step) => step.id === 'grocery-shop');
      assert.ok(road && shop);
      assert.equal(road.source, 'estimate');
      assert.equal(road.durationMinutes, extra);
      assert.match(road.detail, new RegExp(ESTIMATE_LABEL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.equal(plan.steps.find((step) => step.id === 'drive')?.durationMinutes, slc.minutesTo[house]);
      assert.ok(plan.directLabel);
      assert.notEqual(plan.directLabel, plan.arrivalLabel);
    }
  }

  const harmonsPlan = built('river', 'slc', '11:40', 'harmons-orem', false);
  const road = harmonsPlan.steps.find((step) => step.id === 'grocery-road');
  assert.ok(road);
  assert.match(road.detail, new RegExp(woods.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(road.detail, new RegExp(`${woods.minutes.river} min`));
  assert.notEqual(road.durationMinutes, woods.minutes.river);
});

test('drive mode does not invent an airport leg', () => {
  const plain = built('ranch', 'drive', '11:40', 'none', false);
  assert.equal(plain.publishedDriveMinutes, null);
  assert.equal(plain.miles, null);
  assert.equal(plain.route, null);
  assert.equal(plain.directionsUrl, null);
  assert.equal(plain.exitMinutes, null);
  assert.equal(plain.totalMinutes, 0);
  assert.equal(plain.etaKnown, false);
  assert.equal(plain.checkInTiming, 'unknown');
  assert.match(plain.steps[0]?.detail ?? '', /No airport leg/);
  assert.equal(plain.steps.some((step) => step.source === 'published'), false);

  const stop = GROCERY_STOPS.find((item) => item.id === 'costco-lehi');
  assert.ok(stop);
  const withStop = built('river', 'drive', '11:40', 'costco-lehi', false);
  assert.equal(withStop.publishedDriveMinutes, null);
  assert.equal(withStop.totalMinutes, stop.dwellMinutes + stop.driveToHouseMinutes.river);
  assert.equal(withStop.etaKnown, true);
  assert.equal(withStop.steps.some((step) => step.id === 'drive'), false);

  const bad = buildArrivalPlan({ house: 'river', mode: 'slc', clock: 'noon', grocery: 'none', winter: false });
  assert.equal(bad.ok, false);
});

test('group chat names published check-in and keeps the direct route', () => {
  const plan = built('river', 'slc', '11:40', 'harmons-orem', true, '2026-08-14');
  const ski = planSkiDay({ house: 'river', targetClock: '9:00 AM', renting: true, winter: true });
  assert.equal(ski.ok, true);
  if (!ski.ok) return;
  const share = formatGroupChat(plan, ski.plan);
  const stay = houseStay('river');
  assert.equal(share.includes(stay.checkIn), true);
  assert.equal(share.includes(stay.checkOut), true);
  assert.match(share, /Check-in date: 2026-08-14/);
  assert.match(share, /Published planning time/);
  assert.match(share, /Three EV chargers/);
  assert.match(share, /udottraffic\.utah\.gov/);
  assert.match(share, /Chains/);
  assert.doesNotMatch(share, /Arrival plan withheld/);
  assert.equal(claimsRoadIsOpen(share), false);
  assert.equal(plan.checkInSentence.includes(stay.checkIn), true);
});

test('ski-day lead times follow the Sundance pin and the rental choice', () => {
  const pin = CANYON_PINS.find((item) => item.id === 'sundance');
  const fromResort = TRAVEL_ORIGINS.find((item) => item.id === 'sundance-origin');
  assert.ok(pin && fromResort);
  const target = '9:00 AM';
  const plans = Object.fromEntries(
    HOUSES.map((house) => {
      const result = planSkiDay({ house, targetClock: target, renting: true, winter: true });
      assert.equal(result.ok, true);
      if (!result.ok) throw new Error(result.reason);
      return [house, result.plan];
    }),
  );
  assert.ok(plans.river.dressMinute > plans.ranch.dressMinute);
  assert.ok(plans.ranch.dressMinute > plans.lindon.dressMinute);
  for (const house of HOUSES) {
    const plan = plans[house];
    assert.equal(plan.publishedDriveMinutes, pin.minutes[house]);
    assert.equal(plan.miles, fromResort.milesTo[house]);
    assert.equal(plan.routeHome, fromResort.routeTo[house]);
    assert.equal(plan.leadMinutes, SKI_LEAD_MINUTES.rental);
    assert.equal(plan.bootUpMinutes, SKI_BOOT_MINUTES.rental);
    assert.equal(plan.winterBufferMinutes, WINTER_DRIVE_BUFFER_MINUTES);
    assert.equal(
      plan.minutesBeforeOnSnow,
      plan.bootUpMinutes + plan.publishedDriveMinutes + plan.winterBufferMinutes + plan.leadMinutes,
    );
    assert.equal(plan.onSnowMinute, parseClock(target));
    assert.equal(plan.dressDayOffset, 0);
    assert.equal(plan.dressMinute, parseClock(target)! - plan.minutesBeforeOnSnow);
    assert.equal(plan.steps.find((step) => step.id === 'canyon')?.source, 'published');
    assert.equal(plan.steps.find((step) => step.id === 'winter-buffer')?.durationMinutes, WINTER_DRIVE_BUFFER_MINUTES);
    assert.match(plan.directionsUrl, /Sundance/);
    assert.match(plan.morningNote, /reverse/);
    const drive = plan.drives.find((item) => item.house === house);
    assert.equal(drive?.minutes, pin.minutes[house]);
  }

  const rental = plans.river;
  const own = planSkiDay({ house: 'river', targetClock: target, renting: false, winter: true });
  const fair = planSkiDay({ house: 'river', targetClock: target, renting: true, winter: false });
  assert.equal(own.ok, true);
  assert.equal(fair.ok, true);
  if (!own.ok || !fair.ok) return;
  assert.ok(rental.minutesBeforeOnSnow > own.plan.minutesBeforeOnSnow);
  assert.equal(own.plan.leadMinutes, SKI_LEAD_MINUTES.own);
  assert.equal(own.plan.bootUpMinutes, SKI_BOOT_MINUTES.own);
  assert.equal(fair.plan.winterBufferMinutes, 0);
  assert.equal(fair.plan.steps.some((step) => step.id === 'winter-buffer'), false);
  assert.equal(rental.minutesBeforeOnSnow, fair.plan.minutesBeforeOnSnow + WINTER_DRIVE_BUFFER_MINUTES);
  assert.match(rental.rentalGuide ?? '', /rentals at the base/);
  const riverNote = houseStay('river').nearby.find((place) => place.name === 'Sundance Mountain Resort')?.note ?? '';
  assert.match(riverNote, /rentals at the base/i);
  const ranch = planSkiDay({ house: 'ranch', targetClock: target, renting: false, winter: false });
  assert.equal(ranch.ok, true);
  if (ranch.ok) {
    const valley = houseStay('ranch').nearby.find((place) => place.name === 'Sundance Mountain Resort');
    assert.equal(ranch.plan.houseGuide, valley?.note ?? null);
  }

  const wrapped = planSkiDay({ house: 'lindon', targetClock: '1:00 AM', renting: true, winter: true });
  assert.equal(wrapped.ok, true);
  if (wrapped.ok) {
    assert.equal(wrapped.plan.dressDayOffset, -1);
    assert.match(wrapped.plan.steps[0]?.detail ?? '', /day before/);
    const onSnow = parseClock('1:00 AM')!;
    assert.equal(wrapped.plan.dressMinute, onSnow - wrapped.plan.minutesBeforeOnSnow + CLOCK_MINUTES_PER_DAY);
  }
  const bad = planSkiDay({ house: 'river', targetClock: 'sunrise', renting: false, winter: false });
  assert.equal(bad.ok, false);
});

test('winter copy points at UDOT and never claims the road is passable', () => {
  const alpine = CANYON_LIVE_PORTALS.find((portal) => portal.id === 'alpine-loop');
  const udot = CANYON_LIVE_PORTALS.find((portal) => portal.id === 'udot-canyon');
  assert.ok(alpine && udot);
  assert.equal(claimsRoadIsOpen(alpine.detail), true);
  for (const house of HOUSES) {
    for (const mode of MODES) {
      const advisory = winterCanyonAdvisory(house, mode);
      const blob = JSON.stringify(advisory);
      assert.equal(claimsRoadIsOpen(blob), false);
      assert.equal(blob.includes(alpine.detail), false);
      assert.equal(advisory.udotHref, udot.href);
      assert.match(advisory.status, /unknown until you check UDOT/);
      assert.match(advisory.honesty, /UDOT/);
      assert.match(advisory.traction, /does not know if a restriction is posted/);
      assert.equal(advisory.gear.length, WINTER_GEAR.length);
      assert.ok(advisory.portals.some((portal) => portal.href === alpine.href));
      const snow = built(house, mode, '11:40', 'none', true);
      const fair = built(house, mode, '11:40', 'none', false);
      assert.equal(snow.totalMinutes, fair.totalMinutes);
      assert.equal(snow.arrivalMinute, fair.arrivalMinute);
      assert.ok(snow.winter);
      assert.match(snow.winter.airportNote, mode === 'slc' ? /plowed/ : mode === 'pvu' ? /Breeze/ : /no airport route note/);
    }
  }
  const river = winterCanyonAdvisory('river', 'slc');
  assert.match(river.localNote, /AWD or 4WD in winter/);
  assert.match(river.sundanceNote, /snow tires/);
  const lindon = winterCanyonAdvisory('lindon', 'drive');
  assert.match(lindon.localNote, /does not describe the driveway/);
});

test('EV charging follows the catalog and does not invent a Lindon or Ranch charger', () => {
  const river = evChargingGuide('river');
  const ranch = evChargingGuide('ranch');
  const lindon = evChargingGuide('lindon');
  assert.equal(river.onSite, true);
  assert.ok(river.publishedAmenities.includes('Three EV chargers'));
  assert.match(river.summary, /Three EV chargers/);
  assert.doesNotMatch(river.summary, /does not list an EV charger/);
  assert.equal(ranch.onSite, false);
  assert.equal(lindon.onSite, false);
  assert.match(ranch.summary, /Ranch House catalog does not list an EV charger/);
  assert.match(lindon.summary, /Lindon House catalog does not list an EV charger/);
  assert.match(lindon.summary, /Off-street parking/);
  assert.match(ranch.summary, /Large driveway/);
  assert.equal(ranch.publishedAmenities.length, 0);
  assert.equal(lindon.publishedAmenities.length, 0);
  assert.doesNotMatch(lindon.summary, /Three EV/);
  assert.doesNotMatch(`${ranch.summary} ${lindon.summary}`, /stall count of \d|network rate|\$/);
});

test('every plan refuses road promises, prices, secrets, and instant-booking copy', () => {
  for (const house of HOUSES) {
    for (const mode of MODES) {
      for (const grocery of GROCERIES) {
        for (const winter of [false, true]) {
          const plan = built(house, mode, '11:40', grocery, winter, '2026-08-14');
          const ski = winter
            ? planSkiDay({ house, targetClock: '9:00 AM', renting: winter, winter: true })
            : null;
          assert.equal(ski === null || ski.ok, true);
          const share = formatGroupChat(plan, ski && ski.ok ? ski.plan : null);
          const blob = `${JSON.stringify(plan)}\n${share}`;
          assert.equal(claimsRoadIsOpen(blob), false, `${house} ${mode} ${grocery} winter=${winter}`);
          assert.doesNotMatch(blob, /\$/);
          assert.doesNotMatch(blob, /instant book/i);
          assert.doesNotMatch(blob, /book now/i);
          assert.doesNotMatch(blob, /reserve now/i);
          assert.doesNotMatch(blob, /door code/i);
          assert.doesNotMatch(blob, /wi-fi|wifi/i);
          assert.doesNotMatch(blob, /password/i);
          assert.doesNotMatch(blob, /sleeps\s+\d+/i);
          assert.doesNotMatch(blob, /\b\d{3}-\d{3}-\d{4}\b/);
          assert.doesNotMatch(share, /Arrival plan withheld/);
          if (mode === 'drive') assert.match(share, /No airport leg/);
          else assert.match(share, /Published planning time/);
          if (winter) assert.match(share, /udottraffic\.utah\.gov/);
          else assert.doesNotMatch(share, /Chains in the trunk/);
        }
      }
    }
  }
});

test('planner source and the desk stay free of prices, secrets, and sleep counts', () => {
  const files = ['src/lib/canyon-logistics.ts', 'src/components/CanyonLogisticsDesk.tsx'];
  for (const file of files) {
    const src = read(file);
    assert.doesNotMatch(src, /\$\s*\d/);
    assert.doesNotMatch(src, /instant book/i);
    assert.doesNotMatch(src, /book now/i);
    assert.doesNotMatch(src, /door code/i);
    assert.doesNotMatch(src, /wi-fi/i);
    assert.doesNotMatch(src, /wifi/i);
    assert.doesNotMatch(src, /password/i);
    assert.doesNotMatch(src, /SLEEPS/);
    assert.doesNotMatch(src, /sleeps\s+\d+/i);
    assert.doesNotMatch(src, /\b\d{3}-\d{3}-\d{4}\b/);
    assert.doesNotMatch(src, /river:\s*2[245]\b/);
    assert.doesNotMatch(src, /house === 'river' \? 2[245]/);
  }
  const desk = read('src/components/CanyonLogisticsDesk.tsx');
  assert.match(desk, /data-bot="canyon-logistics-desk"/);
  assert.match(desk, /var\(--uml-ink\)/);
  assert.match(desk, /var\(--uml-gold\)/);
  assert.match(desk, /var\(--uml-gold-ink\)/);
  assert.match(desk, /var\(--uml-muted\)/);
  assert.match(desk, /var\(--uml-line\)/);
  assert.match(desk, /var\(--uml-surface-input\)/);
  assert.match(desk, /uml-panel/);
  assert.match(desk, /house: HouseId/);
  assert.match(desk, /checkIn\?: string/);
  assert.doesNotMatch(desk, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(desk, /bg-white|text-black|text-white/);
  assert.doesNotMatch(desk, /HouseSite|HouseListing|App\.tsx/);
});
