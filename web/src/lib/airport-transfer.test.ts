import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS, googleDirectionsUrl } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  AIRPORTS,
  AIRPORT_SEASONS,
  BRIEF_CLOSING,
  BRIEF_TITLE,
  DEFAULT_PARTY,
  MILD_DRIVETRAIN,
  MILD_SEATS_PER_VEHICLE,
  MULTICAR_NOTE,
  NO_PRICE_NOTE,
  PARTY_MAX,
  PLANNING_ESTIMATE_LABEL,
  ROAD_STATUS_HONESTY,
  ROUTE_NOTE_DISCLAIMER,
  STALL_HONESTY,
  TRANSFER_SCOPES,
  WINTER_DRIVETRAIN,
  WINTER_SEATS_PER_VEHICLE,
  airportSeasonForMonth,
  buildGroupFlightPlan,
  claimsRoadIsOpen,
  compareAirports,
  defaultAirportSeason,
  drivetrainGuidance,
  evChargingNote,
  overnightCapacity,
  parkingNotes,
  publishableGuestLine,
  routeUsesCanyon,
  scopeHouses,
  seatsPerVehicle,
  shorterDriveSummary,
  vehicleCountFor,
  type AirportSeason,
  type FlightPlanInput,
  type TransferScope,
} from './airport-transfer.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function origin(id: 'slc' | 'pvu' | 'sundance-origin') {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function plan(input: FlightPlanInput = {}) {
  const result = buildGroupFlightPlan(input);
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.plan;
}

function evItems(house: HouseId): string[] {
  return houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .filter((item) => /\bEV chargers?\b/i.test(item));
}

function winterDrivingNote(): string {
  const place = houseStay('river').nearby.find((item) => item.name === 'Winter driving');
  assert.ok(place);
  return place.note;
}

test('SLC and PVU legs use published minutes, miles, routes, and labels', () => {
  const slc = origin('slc');
  const pvu = origin('pvu');
  const source = read('src', 'lib', 'airport-transfer.ts');
  const figures = new Set<number>();

  for (const house of HOUSES) {
    figures.add(slc.minutesTo[house]);
    figures.add(slc.milesTo[house]);
    figures.add(pvu.minutesTo[house]);
    figures.add(pvu.milesTo[house]);
    assert.ok(pvu.minutesTo[house] < slc.minutesTo[house]);

    const [row] = compareAirports(house);
    assert.ok(row);
    assert.equal(row.house, house);
    assert.equal(row.shorter, 'pvu');
    for (const id of AIRPORTS) {
      const leg = row[id];
      const published = id === 'slc' ? slc : pvu;
      assert.equal(leg.minutes, published.minutesTo[house]);
      assert.equal(leg.miles, published.milesTo[house]);
      assert.equal(leg.route, published.routeTo[house]);
      assert.equal(leg.publishedLabel, published.label);
      assert.equal(leg.code, published.code);
      assert.equal(leg.publishedRouteNote, published.winterNote);
      assert.equal(
        leg.directionsUrl,
        googleDirectionsUrl(published.originQuery, HOUSE_DESTINATION_QUERY[house]),
      );
    }
    assert.equal(routeUsesCanyon(row.slc.route), routeUsesCanyon(row.pvu.route));

    const text = plan({ scope: house, season: 'summer', party: 4 }).text;
    assert.match(text, new RegExp(`${slc.minutesTo[house]} min`));
    assert.match(text, new RegExp(`${pvu.minutesTo[house]} min`));
    assert.match(text, new RegExp(`${slc.milesTo[house]} mi`));
    assert.match(text, new RegExp(`${pvu.milesTo[house]} mi`));
    assert.match(text, new RegExp(escapeRegExp(slc.routeTo[house])));
    assert.match(text, new RegExp(escapeRegExp(pvu.routeTo[house])));
    assert.match(text, new RegExp(escapeRegExp(slc.label)));
    assert.match(text, new RegExp(escapeRegExp(pvu.label)));
    assert.match(text, /Salt Lake City International/);
    assert.match(text, /Provo Municipal/);
    assert.equal(text.includes(houseStay(house).arrival), false);
  }

  for (const figure of figures) {
    assert.equal(new RegExp(`\\b${figure}\\b`).test(source), false, `hardcoded figure ${figure}`);
  }
  assert.equal(source.includes(slc.winterNote), false);
  assert.equal(source.includes(pvu.winterNote), false);
  assert.equal(source.includes(slc.routeTo.river), false);
  assert.equal(source.includes('CANYON_LIVE_PORTALS'), false);
});

test('together compares the Ranch House and the River House', () => {
  assert.deepEqual(scopeHouses('together'), ['ranch', 'river']);
  assert.deepEqual(scopeHouses('lindon'), ['lindon']);
  assert.equal(overnightCapacity('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);

  const rows = compareAirports('together');
  assert.deepEqual(rows.map((row) => row.house), ['ranch', 'river']);
  const text = plan({ scope: 'together', season: 'fall', party: 10 }).text;
  assert.match(text, /The Ranch House and the River House/);
  assert.match(text, /Shorter published drive/);
  assert.match(shorterDriveSummary(rows), /shorter drive for every house/);
  assert.match(shorterDriveSummary(rows), /Not a fare comparison/);
  assert.equal(text.includes('The Lindon House'), false);
  for (const house of ['ranch', 'river'] as const) {
    const slc = origin('slc');
    const pvu = origin('pvu');
    const minuteGap = Math.abs(slc.minutesTo[house] - pvu.minutesTo[house]);
    const mileGap = Math.abs(slc.milesTo[house] - pvu.milesTo[house]);
    assert.match(text, new RegExp(`${minuteGap} min and ${mileGap} mi`));
  }
});

test('vehicle counts use four winter seats and six SUV or minivan seats', () => {
  assert.equal(WINTER_SEATS_PER_VEHICLE, 4);
  assert.equal(MILD_SEATS_PER_VEHICLE, 6);
  assert.ok(WINTER_SEATS_PER_VEHICLE < MILD_SEATS_PER_VEHICLE);
  assert.equal(seatsPerVehicle('winter'), WINTER_SEATS_PER_VEHICLE);
  for (const season of ['spring', 'summer', 'fall'] as const) {
    assert.equal(seatsPerVehicle(season), MILD_SEATS_PER_VEHICLE);
  }

  assert.equal(vehicleCountFor(1, 'winter'), 1);
  assert.equal(vehicleCountFor(WINTER_SEATS_PER_VEHICLE, 'winter'), 1);
  assert.equal(vehicleCountFor(WINTER_SEATS_PER_VEHICLE + 1, 'winter'), 2);
  assert.equal(vehicleCountFor(DEFAULT_PARTY, 'winter'), 2);
  assert.equal(vehicleCountFor(WINTER_SEATS_PER_VEHICLE * 2 + 1, 'winter'), 3);
  assert.equal(vehicleCountFor(MILD_SEATS_PER_VEHICLE, 'summer'), 1);
  assert.equal(vehicleCountFor(MILD_SEATS_PER_VEHICLE + 1, 'summer'), 2);
  assert.equal(vehicleCountFor(MILD_SEATS_PER_VEHICLE + 1, 'spring'), 2);
  assert.equal(vehicleCountFor(MILD_SEATS_PER_VEHICLE + 1, 'fall'), 2);
  assert.equal(vehicleCountFor(1, 'summer'), 1);

  const winterFive = plan({ scope: 'river', season: 'winter', party: WINTER_SEATS_PER_VEHICLE + 1 });
  const summerFour = plan({ scope: 'ranch', season: 'summer', party: WINTER_SEATS_PER_VEHICLE });
  assert.equal(winterFive.vehicles, 2);
  assert.match(winterFive.seating, /2 vehicles/);
  assert.match(winterFive.seating, /AWD or 4WD vehicle/);
  assert.match(winterFive.text, new RegExp(escapeRegExp(MULTICAR_NOTE)));
  assert.equal(summerFour.vehicles, 1);
  assert.match(summerFour.seating, /1 vehicle for 4 guests/);
  assert.match(summerFour.seating, /standard SUV or minivan/);
  assert.equal(summerFour.text.includes(MULTICAR_NOTE), false);
  assert.match(summerFour.seating, /not a rental price/);
  assert.match(winterFive.seating, /not a stall count/);
});

test('a party over the published capacity still gets vehicles and no extra beds', () => {
  assert.ok(PARTY_MAX > SLEEPS_TOGETHER);
  const riverOver = plan({ scope: 'river', season: 'summer', party: SLEEPS.river + 1 });
  assert.match(riverOver.capacityNote, new RegExp(`Published overnight capacity is ${SLEEPS.river}`));
  assert.match(riverOver.capacityNote, /over that capacity/);
  assert.match(riverOver.capacityNote, /does not add beds/);
  assert.equal(riverOver.vehicles, vehicleCountFor(SLEEPS.river + 1, 'summer'));

  const riverFit = plan({ scope: 'river', season: 'winter', party: SLEEPS.river });
  assert.match(riverFit.capacityNote, /fits/);
  assert.equal(/over that capacity/.test(riverFit.capacityNote), false);

  const lindonOver = plan({ scope: 'lindon', season: 'spring', party: SLEEPS.lindon + 1 });
  assert.match(lindonOver.capacityNote, /over that capacity/);
  const togetherFit = plan({ scope: 'together', season: 'fall', party: SLEEPS_TOGETHER });
  assert.match(togetherFit.capacityNote, new RegExp(`Published overnight capacity is ${SLEEPS_TOGETHER}`));
  assert.match(togetherFit.capacityNote, /fits/);
});

test('invalid party sizes are refused', () => {
  for (const party of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, PARTY_MAX + 1]) {
    const result = buildGroupFlightPlan({ scope: 'river', season: 'winter', party });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /whole number/);
  }
  const fallback = plan({ scope: 'lindon', party: undefined });
  assert.equal(fallback.party, DEFAULT_PARTY);
  assert.equal(fallback.season, defaultAirportSeason());
  assert.equal(fallback.scope, 'lindon');
});

test('EV chargers stay on the River House catalog line', () => {
  const listed = evItems('river');
  assert.ok(listed.length > 0);
  assert.equal(listed.includes('Three EV chargers'), true);
  assert.deepEqual(evItems('ranch'), []);
  assert.deepEqual(evItems('lindon'), []);

  const source = read('src', 'lib', 'airport-transfer.ts');
  for (const item of listed) assert.equal(source.includes(item), false);

  const river = evChargingNote('river');
  const ranch = evChargingNote('ranch');
  const lindon = evChargingNote('lindon');
  const together = evChargingNote('together');
  for (const item of listed) {
    assert.match(river, new RegExp(escapeRegExp(item)));
    assert.match(together, new RegExp(escapeRegExp(item)));
    assert.equal(ranch.includes(item), false);
    assert.equal(lindon.includes(item), false);
  }
  assert.match(river, /The River House catalog lists/);
  assert.match(river, /does not add chargers beyond that catalog line/);
  assert.match(ranch, /The Ranch House catalog does not list an EV charger/);
  assert.match(ranch, /does not add one/);
  assert.match(lindon, /The Lindon House catalog does not list an EV charger/);
  assert.match(together, /The Ranch House catalog does not list an EV charger/);
  assert.equal(/does not list an EV charger/.test(river), false);
  assert.equal(/Three EV chargers/i.test(ranch), false);
  assert.equal(/Three EV chargers/i.test(lindon), false);
  assert.equal(ranch.includes('The River House'), false);
  assert.equal(lindon.includes('The River House'), false);

  const riverPlan = plan({ scope: 'river', season: 'summer', party: 6 });
  const ranchPlan = plan({ scope: 'ranch', season: 'winter', party: 6 });
  const story = houseProfile('river').story.find((sentence) => /barrel sauna/i.test(sentence));
  assert.ok(story);
  assert.equal(riverPlan.text.includes(story), false);
  assert.match(riverPlan.text, /Three EV chargers/);
  assert.equal(/Three EV chargers/i.test(ranchPlan.text), false);
  assert.match(ranchPlan.text, /does not list an EV charger/);
});

test('winter guidance recommends AWD, cites UDOT, and does not promise the road', () => {
  const guide = drivetrainGuidance('winter', 'river');
  const sundance = origin('sundance-origin');
  const driving = winterDrivingNote();
  assert.equal(guide.kind, 'awd-4wd');
  assert.match(guide.headline, /strongly recommended/);
  assert.match(guide.body, /AWD or 4WD is strongly recommended/);
  assert.match(guide.body, /US-189/);
  assert.match(guide.body, /Sundance/);
  assert.match(guide.body, /UDOT/);
  assert.match(guide.body, /traction law/);
  assert.equal(claimsRoadIsOpen(guide.body), false);
  assert.equal(/\bopen\b/i.test(guide.body), false);
  assert.equal(/\bopen\b/i.test(guide.routeContext), false);
  assert.ok(guide.citations.some((line) => line.includes(sundance.winterNote)));
  assert.ok(guide.citations.some((line) => line.includes(driving)));
  assert.ok(guide.citations.some((line) => line.includes(houseStay('river').arrival)));
  assert.equal(claimsRoadIsOpen(guide.citations.join('\n')), false);
  assert.equal(claimsRoadIsOpen(sundance.winterNote), false);
  assert.equal(claimsRoadIsOpen(origin('slc').winterNote), false);
  assert.equal(claimsRoadIsOpen('Keep the canyon road clear for plows in winter.'), false);

  const text = plan({ scope: 'river', season: 'winter', party: 8 }).text;
  assert.match(text, new RegExp(escapeRegExp(WINTER_DRIVETRAIN)));
  assert.match(text, new RegExp(escapeRegExp(ROAD_STATUS_HONESTY)));
  assert.match(text, new RegExp(escapeRegExp(ROUTE_NOTE_DISCLAIMER)));
  assert.match(text, new RegExp(escapeRegExp(origin('slc').winterNote)));
  assert.match(text, /canyon highway/);
  assert.equal(claimsRoadIsOpen(text), false);
  assert.equal(/\b(?:is|are|remains|stays)\s+open\b/i.test(text), false);
  assert.equal(/\bis passable\b/i.test(text), false);
  assert.equal(/\broad is clear\b/i.test(text), false);
  assert.match(text, /canyon road clear for plows/);
});

test('spring, summer, and fall recommend a standard SUV or minivan', () => {
  const sundance = origin('sundance-origin').winterNote;
  const driving = winterDrivingNote();
  for (const season of ['spring', 'summer', 'fall'] as const satisfies readonly AirportSeason[]) {
    const guide = drivetrainGuidance(season, 'river');
    assert.equal(guide.kind, 'suv-minivan');
    assert.equal(guide.body, MILD_DRIVETRAIN);
    assert.match(guide.body, /standard SUV or minivan/);
    assert.equal(guide.routeContext, '');
    assert.deepEqual(guide.citations, []);
    assert.equal(/strongly recommended/.test(guide.body), false);
    assert.equal(/traction law/.test(guide.body), false);
    assert.equal(/AWD|4WD/.test(guide.body), false);

    const text = plan({ scope: 'river', season, party: 6 }).text;
    assert.match(text, /standard SUV or minivan/);
    assert.equal(text.includes(sundance), false);
    assert.equal(text.includes(driving), false);
    assert.equal(text.includes(houseStay('river').arrival), false);
    assert.equal(/strongly recommended/.test(text), false);
    assert.equal(/traction law/.test(text), false);
    assert.equal(/AWD|4WD/.test(text), false);
    assert.match(text, new RegExp(escapeRegExp(ROUTE_NOTE_DISCLAIMER)));
    assert.match(text, /Road status is not stated here/);
  }
});

test('valley airport routes are not described as the canyon drive', () => {
  for (const house of ['ranch', 'lindon'] as const) {
    const [row] = compareAirports(house);
    assert.ok(row);
    assert.equal(routeUsesCanyon(row.slc.route), false);
    assert.equal(routeUsesCanyon(row.pvu.route), false);
    const guide = drivetrainGuidance('winter', house);
    assert.match(guide.routeContext, /do not use US-189/);
    assert.match(guide.routeContext, /not a valley-driveway rule/);
    assert.equal(/canyon highway/.test(guide.routeContext), false);
    assert.equal(guide.citations.some((line) => line.includes(winterDrivingNote())), false);
    assert.equal(plan({ scope: house, season: 'winter', party: 4 }).text.includes(houseStay(house).arrival), false);
  }

  const river = drivetrainGuidance('winter', 'river');
  assert.match(river.routeContext, /The River House/);
  assert.match(river.routeContext, /canyon highway/);
  assert.equal(/do not use US-189/.test(river.routeContext), false);
  assert.equal(routeUsesCanyon(compareAirports('river')[0]!.slc.route), true);

  const together = drivetrainGuidance('winter', 'together');
  assert.match(together.routeContext, /The River House/);
  assert.match(together.routeContext, /canyon highway/);
  assert.match(together.routeContext, /The Ranch House/);
  assert.match(together.routeContext, /do not use US-189/);

  const lindon = plan({ scope: 'lindon', season: 'summer', party: 4 });
  assert.equal(lindon.text.includes('15 minutes'), false);
  assert.equal(lindon.text.includes('45 minutes'), false);
  assert.match(lindon.text, new RegExp(`${origin('slc').minutesTo.lindon} min`));
  const ranch = plan({ scope: 'ranch', season: 'winter', party: 4 });
  assert.equal(ranch.text.includes('about 45 minutes'), false);
  assert.match(ranch.text, new RegExp(`${origin('slc').minutesTo.ranch} min`));
});

test('parking quotes the guest guide and does not invent a stall count', () => {
  const ranchCatalog = houseProfile('ranch').amenityGroups.find((group) => group.title === 'Parking');
  assert.ok(ranchCatalog);
  const ranch = parkingNotes('ranch')[0];
  assert.ok(ranch);
  assert.equal(ranch.guide, houseStay('ranch').parking);
  for (const item of ranchCatalog.items) assert.ok(ranch.catalog.includes(item));

  const river = parkingNotes('river')[0];
  assert.ok(river);
  assert.equal(river.guide, houseStay('river').parking);
  assert.ok(river.catalog.includes('Parking for a crowd'));
  assert.equal(river.catalog.some((item) => /game garage|EV charger|sauna/i.test(item)), false);

  const lindon = parkingNotes('lindon')[0];
  assert.ok(lindon);
  assert.equal(lindon.guide, houseStay('lindon').parking);
  assert.ok(lindon.catalog.includes('Off-street parking'));
  assert.equal(lindon.catalog.includes('Fenced yard'), false);

  for (const scope of TRANSFER_SCOPES) {
    const text = plan({ scope, season: 'winter', party: 8 }).text;
    assert.match(text, new RegExp(escapeRegExp(STALL_HONESTY)));
    assert.equal(/\b\d+\s+(stalls|spaces|spots|cars)\b/i.test(text), false);
    for (const house of scopeHouses(scope)) {
      assert.match(text, new RegExp(escapeRegExp(houseStay(house).parking)));
      assert.match(text, new RegExp(`check-in ${escapeRegExp(houseStay(house).checkIn)}`));
      assert.match(text, new RegExp(`check-out ${escapeRegExp(houseStay(house).checkOut)}`));
    }
  }
});

test('guest lines drop prices, secrets, phones, and road promises', () => {
  assert.equal(publishableGuestLine('door code 1234'), null);
  assert.equal(publishableGuestLine('Wi-Fi password alpine'), null);
  assert.equal(publishableGuestLine('Book now for $400'), null);
  assert.equal(publishableGuestLine('Instant book this house'), null);
  assert.equal(publishableGuestLine('Reserve now'), null);
  assert.equal(publishableGuestLine('Call 801-555-0100 tonight'), null);
  assert.equal(publishableGuestLine('Call (801) 555-0100'), null);
  assert.equal(publishableGuestLine('US-189 is open today'), null);
  assert.equal(publishableGuestLine('the canyon is open'), null);
  assert.equal(publishableGuestLine('the road is clear'), null);
  assert.equal(publishableGuestLine('SR-92 remains open to Sundance'), null);
  assert.equal(claimsRoadIsOpen('US-189 is passable'), true);
  assert.equal(publishableGuestLine('AWD or 4WD in winter.'), 'AWD or 4WD in winter.');
  assert.equal(
    publishableGuestLine('Keep the canyon road clear for plows in winter.'),
    'Keep the canyon road clear for plows in winter.',
  );
});

test('briefs and source stay free of prices, secrets, phones, and booking language', () => {
  const texts = TRANSFER_SCOPES.flatMap((scope) =>
    AIRPORT_SEASONS.flatMap((season) =>
      [1, WINTER_SEATS_PER_VEHICLE + 1, DEFAULT_PARTY].map(
        (party) => plan({ scope: scope as TransferScope, season, party }).text,
      ),
    ),
  );
  const source = read('src', 'lib', 'airport-transfer.ts');
  const component = read('src', 'components', 'AirportTransferStudio.tsx');
  const blob = [...texts, source, component].join('\n');

  assert.match(blob, new RegExp(escapeRegExp(PLANNING_ESTIMATE_LABEL)));
  assert.match(blob, new RegExp(escapeRegExp(NO_PRICE_NOTE)));
  assert.equal(/\$\d/.test(blob), false);
  assert.equal(/\$[^\{]/.test(source), false);
  assert.equal(/\b\d\.\d\s*\/\s*5\b/.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\bwi-?fi\b/i.test(blob), false);
  assert.equal(/\b(door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instant book|reserve now|pay now|book instantly)\b/i.test(blob), false);
  assert.equal(/\b(we'll book|we will book)\b/i.test(blob), false);
  assert.equal(/\btoday\b/i.test(blob), false);
  assert.equal(/\bopen\b/i.test(source), false);
  assert.equal(/\bopen\b/i.test(component), false);
  assert.equal(/\b(?:is|are|remains|stays)\s+open\b/i.test(blob), false);
  assert.equal(/\bis passable\b/i.test(blob), false);
  assert.equal(/remains open/i.test(blob), false);
  for (const text of texts) assert.equal(claimsRoadIsOpen(text), false);
});

test('the studio exposes the comparator, party estimator, callouts, and copy control', () => {
  const component = read('src', 'components', 'AirportTransferStudio.tsx');
  assert.match(component, /data-bot="airport-transfer-studio"/);
  assert.match(component, /house\?: HouseId \| 'together'/);
  assert.match(component, /initialSeason\?: 'winter' \| 'spring' \| 'summer' \| 'fall'/);
  assert.match(component, /data-bot="airport-transfer-copy"/);
  assert.match(component, /data-bot="airport-transfer-brief"/);
  assert.match(component, /data-bot="airport-transfer-party"/);
  assert.match(component, /data-bot="airport-winter-awd"/);
  assert.match(component, /data-bot="airport-mild-drive"/);
  assert.match(component, /data-bot="airport-ev"/);
  assert.match(component, /data-bot="airport-vehicles"/);
  assert.match(component, /data-bot="airport-multicar"/);
  assert.match(component, /data-bot="airport-parking"/);
  assert.match(component, /data-bot="airport-honesty"/);
  assert.match(component, /data-bot="airport-prices"/);
  assert.match(component, /data-bot="airport-shorter-summary"/);
  assert.match(component, /airport-card-\$\{id\}/);
  assert.match(component, /airport-season-\$\{id\}/);
  assert.match(component, /airport-house-\$\{id\}/);
  assert.match(component, /Copy Travel Brief/);
  assert.match(component, /Salt Lake City International/);
  assert.match(component, /Provo Municipal/);
  assert.match(component, /from '\.\.\/lib\/airport-transfer'/);
  assert.equal(component.includes('canyon-logistics'), false);
  assert.match(component, /var\(--uml-/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(component), false);
  assert.equal(
    /\b(bg|text|border|fill|stroke)-(white|black|slate|gray|zinc|neutral|emerald|red|green|blue|amber|yellow)-/.test(
      component,
    ),
    false,
  );
  assert.equal(/\bbook now\b/i.test(component), false);
});

test('default season follows the guest guide November through April window', () => {
  const driving = winterDrivingNote();
  assert.match(driving, /November to April/);
  for (const month of [11, 12, 1, 2, 3, 4]) assert.equal(airportSeasonForMonth(month), 'winter');
  assert.equal(airportSeasonForMonth(5), 'spring');
  assert.equal(airportSeasonForMonth(6), 'summer');
  assert.equal(airportSeasonForMonth(8), 'summer');
  assert.equal(airportSeasonForMonth(9), 'fall');
  assert.equal(airportSeasonForMonth(10), 'fall');
  assert.throws(() => airportSeasonForMonth(0), /1-12/);
  assert.throws(() => airportSeasonForMonth(13), /1-12/);
  assert.equal(defaultAirportSeason(new Date('2026-11-15T18:00:00Z')), 'winter');
  assert.equal(defaultAirportSeason(new Date('2026-04-10T18:00:00Z')), 'winter');
  assert.equal(defaultAirportSeason(new Date('2026-05-10T18:00:00Z')), 'spring');
  assert.equal(defaultAirportSeason(new Date('2026-07-20T18:00:00Z')), 'summer');
  assert.equal(defaultAirportSeason(new Date('2026-10-05T18:00:00Z')), 'fall');
  assert.equal(defaultAirportSeason(new Date('2026-12-12T18:00:00Z')), 'winter');
  assert.equal(defaultAirportSeason(new Date('2026-01-15T18:00:00Z')), 'winter');
});

test('the group chat brief is stable and labeled as a planning estimate', () => {
  const input = { scope: 'river' as const, season: 'winter' as const, party: DEFAULT_PARTY };
  const first = plan(input);
  const second = plan(input);
  assert.equal(first.text, second.text);
  assert.ok(first.text.startsWith(BRIEF_TITLE));
  assert.ok(first.text.endsWith(BRIEF_CLOSING));
  assert.match(first.text, /Group Flight & Carpool Plan/);
  assert.match(first.text, new RegExp(escapeRegExp(PLANNING_ESTIMATE_LABEL)));
  assert.match(first.text, /not live traffic/);
  assert.match(first.text, /family group chat/);
  assert.match(first.text, /no airfare and no rental prices/);
  assert.match(first.text, /does not place a reservation/);
  assert.match(first.text, /Season: Winter/);
  assert.match(first.text, /The River House/);
  const slc = origin('slc');
  const pvu = origin('pvu');
  const minuteGap = Math.abs(slc.minutesTo.river - pvu.minutesTo.river);
  const mileGap = Math.abs(slc.milesTo.river - pvu.milesTo.river);
  assert.equal(
    first.comparisons[0]?.summary,
    `The River House: PVU is the shorter published drive by ${minuteGap} min and ${mileGap} mi. ${PLANNING_ESTIMATE_LABEL} Not a fare comparison.`,
  );
  assert.match(first.text, /Maps: https:\/\/www\.google\.com\/maps\/dir\//);
});
