import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CarpoolCoordinatorStudio } from '../components/CarpoolCoordinatorStudio.tsx';
import { CANYON_LIVE_PORTALS } from './canyon-map.ts';
import {
  CARPOOL_HOUSES,
  CARPOOL_HOUSE_LABEL,
  CARPOOL_STORAGE_PREFIX,
  CARPOOL_STORAGE_VERSION,
  DRIVETRAIN_LABEL,
  EMPTY_ROSTER_LINE,
  MAX_CARPOOL_CHARS,
  MAX_SEATS,
  MIN_SEATS,
  PLAN_TITLE,
  QUIET_HOURS_CLOCK,
  RIVER_EV_CATALOG_LINE,
  RIVER_ON_SITE_CHARGERS,
  STALL_HONESTY,
  UDOT_TRACTION_HREF,
  WINTER_DRIVING_NOTE,
  addCarpoolVehicle,
  assessCarpool,
  carpoolCopyViolations,
  carpoolHintLine,
  carpoolHouses,
  carpoolStorageKey,
  clampPartySize,
  clampSeats,
  defaultCarpoolSeason,
  emptyCarpool,
  evChargingFact,
  isCarpoolHouse,
  loadCarpool,
  overnightCap,
  parkingLinesFor,
  removeCarpoolVehicle,
  resetCarpool,
  saveCarpool,
  scrubCarpoolText,
  withPartySize,
  withSeason,
  type CarpoolDraft,
  type CarpoolHouse,
  type CarpoolStorage,
  type Drivetrain,
} from './carpool-coordinator.ts';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src', 'lib', 'carpool-coordinator.ts');
const ui = read('src', 'components', 'CarpoolCoordinatorStudio.tsx');

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: CarpoolStorage & { data: Record<string, string> } = {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
    removeItem(key) {
      delete data[key];
    },
  };
  return store;
}

function thrownStore(): CarpoolStorage {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
}

function markup(props: { house?: CarpoolHouse } = {}) {
  return renderToStaticMarkup(createElement(CarpoolCoordinatorStudio, props));
}

function plan(house: CarpoolHouse, season: 'winter' | 'warm', partySize: number, vehicles: CarpoolDraft['vehicles'] = []) {
  return assessCarpool({ v: 1, house, season, partySize, vehicles });
}

function add(
  draft: CarpoolDraft,
  fields: {
    id?: string;
    driverLabel?: string;
    vehicleLabel?: string;
    seats?: number;
    drivetrain?: Drivetrain;
    passengerNote?: string;
  },
) {
  const result = addCarpoolVehicle(draft, {
    drivetrain: 'awd_4wd',
    seats: 4,
    ...fields,
  });
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('vehicle was refused');
  return result.draft;
}

test('overnight caps come from SLEEPS and together excludes Lindon', () => {
  assert.equal(SLEEPS.river, 22);
  assert.equal(SLEEPS.ranch, 20);
  assert.equal(SLEEPS.lindon, 12);
  assert.equal(SLEEPS_TOGETHER, 42);
  assert.equal(overnightCap('river'), SLEEPS.river);
  assert.equal(overnightCap('ranch'), SLEEPS.ranch);
  assert.equal(overnightCap('lindon'), SLEEPS.lindon);
  assert.equal(overnightCap('together'), SLEEPS_TOGETHER);
  assert.deepEqual(carpoolHouses('together'), ['river', 'ranch']);
  assert.equal(carpoolHouses('together').includes('lindon'), false);
  assert.deepEqual(carpoolHouses('lindon'), ['lindon']);
  assert.equal(isCarpoolHouse('together'), true);
  assert.equal(isCarpoolHouse('cabin'), false);
  assert.equal(CARPOOL_HOUSE_LABEL.together, 'The River House and the Ranch House');
  assert.equal(lib.includes('sleeps 22'), false);
  assert.equal(lib.includes('sleeps 42'), false);
  assert.equal(ui.includes('sleeps 22'), false);
});

test('EV chargers follow the catalog: three at the River House, none at Ranch or Lindon', () => {
  const riverItems = houseProfile('river').amenityGroups.flatMap((group) => group.items);
  assert.ok(riverItems.includes('Three EV chargers'));
  assert.match(houseProfile('river').story.join(' '), /three EV chargers/i);
  for (const house of ['ranch', 'lindon'] as const) {
    const blob = [
      ...houseProfile(house).story,
      ...houseProfile(house).amenityGroups.flatMap((group) => group.items),
    ].join('\n');
    assert.equal(/\bEV chargers?\b/i.test(blob), false, house);
  }
  assert.equal(RIVER_EV_CATALOG_LINE, 'Three EV chargers');
  assert.equal(RIVER_ON_SITE_CHARGERS, 3);

  const river = evChargingFact('river');
  assert.equal(river.onSiteChargers, 3);
  assert.equal(river.chargerHouse, 'river');
  assert.match(river.reminder, /3 on-site EV chargers/);
  assert.match(river.reminder, /rotate plugs cleanly/);

  const ranch = evChargingFact('ranch');
  assert.equal(ranch.onSiteChargers, 0);
  assert.equal(ranch.chargerHouse, null);
  assert.match(ranch.reminder, /no on-site EV chargers/);
  assert.match(ranch.reminder, /Utah Valley fast-charge/);
  assert.doesNotMatch(ranch.reminder, /rotate plugs/);

  const lindon = evChargingFact('lindon');
  assert.equal(lindon.onSiteChargers, 0);
  assert.match(lindon.reminder, /no on-site EV chargers/);
  assert.match(lindon.reminder, /Utah Valley fast-charge/);
  assert.match(lindon.reminder, /Residential parking courtesy/);
  assert.doesNotMatch(lindon.reminder, /3 on-site EV chargers/);

  const together = evChargingFact('together');
  assert.equal(together.onSiteChargers, 3);
  assert.equal(together.chargerHouse, 'river');
  assert.match(together.reminder, /3 EV chargers are at the River House, not the Ranch House/);
  assert.match(together.reminder, /rotate plugs cleanly at the River House/);
  assert.match(together.reminder, /Ranch House has no on-site EV chargers/);
  assert.doesNotMatch(together.reminder, /Lindon/);
});

test('the roster starts empty and seat math never invents a car', () => {
  const draft = emptyCarpool('river', 'winter');
  assert.deepEqual(draft.vehicles, []);
  assert.equal(draft.partySize, 1);
  const ready = assessCarpool(draft);
  assert.equal(ready.vehicleCount, 0);
  assert.equal(ready.totalSeats, 0);
  assert.equal(ready.seatsShortfall, 1);
  assert.equal(ready.seatSurplus, 0);
  assert.equal(ready.awdSeats, 0);
  assert.equal(ready.evCount, 0);
  assert.equal(ready.winterAwdFlag, true);
  assert.match(ready.text, /No vehicles yet/);
  assert.doesNotMatch(ready.text, /Alex|Subaru|Outback|Tesla/);
  assert.equal(EMPTY_ROSTER_LINE.includes('actually bringing'), true);
});

test('party size clamps to the published overnight cap', () => {
  assert.equal(clampPartySize('river', 0), 1);
  assert.equal(clampPartySize('river', -4), 1);
  assert.equal(clampPartySize('river', 1.9), 1);
  assert.equal(clampPartySize('river', 22.8), 22);
  assert.equal(clampPartySize('river', 40), SLEEPS.river);
  assert.equal(clampPartySize('ranch', 21), SLEEPS.ranch);
  assert.equal(clampPartySize('lindon', 99), SLEEPS.lindon);
  assert.equal(clampPartySize('together', 100), SLEEPS_TOGETHER);
  assert.equal(clampPartySize('lindon', '8'), 8);
  assert.equal(clampPartySize('river', 'nope'), 1);
  assert.equal(clampPartySize('river', Number.NaN), 1);
  const raised = withPartySize(emptyCarpool('ranch', 'warm'), 50);
  assert.equal(raised.partySize, SLEEPS.ranch);
  const season = withSeason(raised, 'winter');
  assert.equal(season.season, 'winter');
  assert.equal(withSeason(season, 'monsoon').season, 'winter');
});

test('seats clamp from 1 to 15 and drivetrains stay on the published set', () => {
  assert.equal(MIN_SEATS, 1);
  assert.equal(MAX_SEATS, 15);
  assert.equal(clampSeats(0), 1);
  assert.equal(clampSeats(15), 15);
  assert.equal(clampSeats(16), 15);
  assert.equal(clampSeats(4.8), 4);
  assert.equal(clampSeats('9'), 9);
  assert.equal(clampSeats('many'), 1);
  const refused = addCarpoolVehicle(emptyCarpool('river', 'winter'), {
    driverLabel: 'Alex',
    drivetrain: 'awd',
    seats: 4,
  });
  assert.equal(refused.ok, false);
  const blank = addCarpoolVehicle(emptyCarpool('river', 'winter'), {
    driverLabel: '   ',
    vehicleLabel: '',
    drivetrain: 'fwd_rwd',
    seats: 4,
  });
  assert.equal(blank.ok, false);
});

test('AWD seats count AWD and electric AWD, and winter flags a shortfall', () => {
  let draft = emptyCarpool('river', 'winter');
  draft = withPartySize(draft, 8);
  draft = add(draft, { id: 'awd', driverLabel: 'Alex', vehicleLabel: 'Outback', seats: 4, drivetrain: 'awd_4wd' });
  draft = add(draft, { id: 'evawd', driverLabel: 'Sam', vehicleLabel: 'Ioniq', seats: 2, drivetrain: 'ev_awd' });
  draft = add(draft, { id: 'fwd', driverLabel: 'Jo', vehicleLabel: 'Camry', seats: 3, drivetrain: 'fwd_rwd' });
  draft = add(draft, { id: 'ev2', driverLabel: 'Riley', vehicleLabel: 'Leaf', seats: 2, drivetrain: 'ev_2wd', passengerNote: 'Skis' });
  const winter = assessCarpool(draft);
  assert.equal(winter.totalSeats, 11);
  assert.equal(winter.seatsShortfall, 0);
  assert.equal(winter.seatSurplus, 3);
  assert.equal(winter.awdSeats, 6);
  assert.equal(winter.awdShortfall, 2);
  assert.equal(winter.winterAwdFlag, true);
  assert.equal(winter.evCount, 2);
  assert.match(winter.awdMessage, /short by 2/);
  assert.match(winter.awdMessage, /UDOT traction-law/);
  assert.match(winter.awdMessage, /Sundance ski run/);
  assert.match(winter.evReminder, /2 electric vehicles/);
  assert.match(winter.evReminder, /rotate plugs cleanly/);
  assert.equal(winter.text.includes('Leaf'), true);
  assert.equal(DRIVETRAIN_LABEL.ev_2wd, 'Electric 2WD');

  const covered = assessCarpool(withPartySize(draft, 6));
  assert.equal(covered.winterAwdFlag, false);
  assert.equal(covered.awdShortfall, 0);
  assert.match(covered.awdMessage, /cover this party/);

  const warm = assessCarpool({ ...draft, season: 'warm' });
  assert.equal(warm.winterAwdFlag, false);
  assert.equal(warm.awdShortfall, 2);
  assert.match(warm.awdMessage, /Warm season does not raise the winter AWD flag/);
  assert.equal(warm.evCount, 2);
});

test('guest text drops plates, phones, emails, secrets, prices, and booking phrases', () => {
  assert.equal(scrubCarpoolText("Mom's Outback"), "Mom's Outback");
  assert.equal(scrubCarpoolText('Canyon via US-189'), 'Canyon via US-189');
  assert.equal(scrubCarpoolText('Alex 801-555-0199'), 'Alex');
  assert.equal(scrubCarpoolText('Meet at 435-555-0199'), 'Meet at');
  assert.equal(scrubCarpoolText('Alex 8015550199'), 'Alex');
  assert.equal(scrubCarpoolText('(801) 555-0199'), '');
  assert.equal(scrubCarpoolText('guest@example.com rides'), 'rides');
  assert.equal(scrubCarpoolText('door code 4821'), '');
  assert.equal(scrubCarpoolText('wifi password spruce'), '');
  assert.equal(scrubCarpoolText('pay $40 now'), '');
  assert.equal(scrubCarpoolText('Book now'), '');
  assert.equal(scrubCarpoolText('Instantly book the van'), 'the van');
  assert.equal(scrubCarpoolText('1ABC234'), '');
  assert.equal(scrubCarpoolText('ABC1234'), '');
  assert.equal(scrubCarpoolText('Subaru ABC1234'), 'Subaru');
  assert.equal(scrubCarpoolText('license plate 1ABC234'), '');
  assert.equal(scrubCarpoolText(42), '');
  assert.equal(carpoolCopyViolations('A clean canyon note').length, 0);
  assert.ok(carpoolCopyViolations('Call 801-555-0199').includes('phone-801'));
  assert.ok(carpoolCopyViolations('fee $12').length > 0);

  const dirty = add(emptyCarpool('lindon', 'warm'), {
    driverLabel: 'Alex 801-555-0199',
    vehicleLabel: 'ABC1234',
    passengerNote: 'wifi password spruce',
    drivetrain: 'fwd_rwd',
    seats: 4,
  });
  const ready = assessCarpool(dirty);
  assert.equal(ready.vehicles[0]?.driverLabel, 'Alex');
  assert.equal(ready.vehicles[0]?.vehicleLabel, '');
  assert.equal(ready.vehicles[0]?.passengerNote, '');
  assert.equal(ready.text.includes('801-'), false);
  assert.equal(ready.text.includes('ABC1234'), false);
  assert.equal(ready.text.includes('spruce'), false);
});

test('parking, quiet hours, and winter traction stay on the published lines', () => {
  assert.equal(houseStay('river').parking, 'Park in the driveway and garage. Keep the canyon road clear for plows in winter.');
  assert.equal(houseStay('ranch').parking, 'Park in the driveway. Please do not block neighbors.');
  assert.equal(houseStay('lindon').parking, 'Park in the driveway.');
  assert.equal(
    houseStay('river').nearby.find((place) => place.name === 'Winter driving')?.note,
    WINTER_DRIVING_NOTE,
  );
  assert.match(WINTER_DRIVING_NOTE, /AWD or 4WD with good tires from November to April/);
  assert.equal(quietHoursSentence('river'), quietHoursSentence('ranch'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('lindon'));
  assert.equal(QUIET_HOURS_CLOCK, '10:00 PM \u2013 6:00 AM');
  assert.equal(lib.includes('10:00 PM'), false);
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === 'udot-canyon');
  assert.ok(portal);
  assert.equal(UDOT_TRACTION_HREF, portal.href);
  assert.match(portal.detail, /traction laws/);

  const river = parkingLinesFor('river').join('\n');
  assert.match(river, /Park in the driveway and garage/);
  assert.match(river, /Parking for a crowd/);
  assert.doesNotMatch(river, /\b\d+\s+stalls?\b/i);
  const ranch = parkingLinesFor('ranch').join('\n');
  assert.match(ranch, /Please do not block neighbors/);
  assert.match(ranch, /Large driveway/);
  assert.match(ranch, /Garage/);
  assert.doesNotMatch(ranch, /\d+\s*(?:ft|feet|bays?)/i);
  const lindon = parkingLinesFor('lindon').join('\n');
  assert.match(lindon, /Park in the driveway/);
  assert.match(lindon, /Off-street parking/);

  const hint = carpoolHintLine();
  assert.match(hint, /Consolidate vehicles/);
  assert.match(hint, /10:00 PM \u2013 6:00 AM/);
  assert.match(hint, /Neighbor parking courtesy/);

  const riverPlan = plan('river', 'winter', 4);
  assert.match(riverPlan.tractionNote, /November to April/);
  assert.match(riverPlan.tractionNote, /US-189/);
  assert.match(riverPlan.tractionNote, /does not report live road status/);
  assert.match(riverPlan.text, /Sundance Mountain Resort/);
  assert.match(riverPlan.text, /Your home mountain/);
  assert.equal(riverPlan.stallHonesty, STALL_HONESTY);
  assert.doesNotMatch(riverPlan.text, /stall count is \d|driveway is \d|bay/i);

  const ranchPlan = plan('ranch', 'winter', 4);
  assert.match(ranchPlan.sundanceLines.join(' '), /closest ski hill/i);
  assert.match(ranchPlan.text, /Please do not block neighbors/);
  assert.doesNotMatch(ranchPlan.evReminder, /rotate plugs/);

  const together = plan('together', 'warm', 4);
  assert.match(together.text, /not the Ranch House/);
  assert.doesNotMatch(together.text, /Lindon House|Harcliff|Aquatics/);
  assert.match(together.text, /Quiet hours/);
  assert.equal(together.text.includes(QUIET_HOURS_CLOCK), true);
});

test('the season default follows the November-to-April winter window in Denver', () => {
  assert.equal(defaultCarpoolSeason(new Date('2026-12-12T18:00:00Z')), 'winter');
  assert.equal(defaultCarpoolSeason(new Date('2026-04-15T18:00:00Z')), 'winter');
  assert.equal(defaultCarpoolSeason(new Date('2026-05-15T18:00:00Z')), 'warm');
  assert.equal(defaultCarpoolSeason(new Date('2026-07-15T18:00:00Z')), 'warm');
  assert.equal(defaultCarpoolSeason(new Date('2026-11-02T18:00:00Z')), 'winter');
});

test('storage is per house and tolerates corrupt or blocked payloads', () => {
  assert.equal(CARPOOL_STORAGE_PREFIX, 'uml-carpool-coordinator-v1');
  assert.equal(CARPOOL_STORAGE_VERSION, 1);
  for (const house of CARPOOL_HOUSES) {
    assert.equal(carpoolStorageKey(house), `uml-carpool-coordinator-v1:${house}`);
  }

  const store = memory();
  let river = withPartySize(withSeason(emptyCarpool('river', 'winter'), 'winter'), 6);
  river = add(river, { id: 'car-1', driverLabel: 'Alex', vehicleLabel: 'Outback', seats: 5, drivetrain: 'awd_4wd' });
  saveCarpool(store, river);
  saveCarpool(store, add(withPartySize(emptyCarpool('ranch', 'warm'), 3), {
    driverLabel: 'Sam',
    vehicleLabel: 'Van',
    seats: 6,
    drivetrain: 'fwd_rwd',
  }));
  assert.equal(loadCarpool(store, 'river').vehicles[0]?.vehicleLabel, 'Outback');
  assert.equal(loadCarpool(store, 'river').partySize, 6);
  assert.equal(loadCarpool(store, 'river').season, 'winter');
  assert.equal(loadCarpool(store, 'ranch').vehicles[0]?.driverLabel, 'Sam');
  assert.equal(loadCarpool(store, 'lindon').vehicles.length, 0);
  assert.equal(store.data['uml-carpool-coordinator-v1:river']?.includes('$'), false);
  assert.equal(store.data['uml-carpool-coordinator-v1:river']?.includes('Lindon House'), false);

  const removed = removeCarpoolVehicle(loadCarpool(store, 'river'), 'car-1');
  assert.equal(removed.vehicles.length, 0);
  assert.equal(removeCarpoolVehicle(removed, 'missing').vehicles.length, 0);

  store.data['uml-carpool-coordinator-v1:river'] = '{';
  assert.equal(loadCarpool(store, 'river').vehicles.length, 0);
  store.data['uml-carpool-coordinator-v1:river'] = JSON.stringify({ v: 1, house: 'ranch', partySize: 4, season: 'winter', vehicles: [] });
  assert.equal(loadCarpool(store, 'river').house, 'river');
  assert.equal(loadCarpool(store, 'river').vehicles.length, 0);
  store.data['uml-carpool-coordinator-v1:river'] = JSON.stringify({ v: 2, house: 'river', partySize: 4, season: 'winter', vehicles: [] });
  assert.equal(loadCarpool(store, 'river').partySize, 1);
  store.data['uml-carpool-coordinator-v1:lindon'] = JSON.stringify({
    v: 1,
    house: 'lindon',
    partySize: 99,
    season: 'monsoon',
    vehicles: [
      { id: 'x', driverLabel: 'Pat $20', vehicleLabel: 'ABC1234', seats: 40, drivetrain: 'ev_awd', passengerNote: 'door code 9999' },
      { id: 'bad', driverLabel: 'No', drivetrain: 'tracks', seats: 2 },
      { driverLabel: 'Quinn', vehicleLabel: 'Truck', seats: 4, drivetrain: 'awd_4wd' },
    ],
  });
  const lindon = loadCarpool(store, 'lindon');
  assert.equal(lindon.partySize, SLEEPS.lindon);
  assert.equal(lindon.season === 'winter' || lindon.season === 'warm', true);
  assert.equal(lindon.vehicles.length, 2);
  assert.equal(lindon.vehicles[0]?.driverLabel, 'Pat');
  assert.equal(lindon.vehicles[0]?.vehicleLabel, '');
  assert.equal(lindon.vehicles[0]?.seats, 15);
  assert.equal(lindon.vehicles[0]?.passengerNote, '');
  assert.equal(lindon.vehicles[1]?.driverLabel, 'Quinn');

  store.data['uml-carpool-coordinator-v1:ranch'] = 'x'.repeat(MAX_CARPOOL_CHARS + 1);
  assert.equal(loadCarpool(store, 'ranch').vehicles.length, 0);

  assert.equal(loadCarpool(thrownStore(), 'river').house, 'river');
  assert.equal(loadCarpool(undefined, 'ranch').partySize, 1);
  assert.doesNotThrow(() => saveCarpool(thrownStore(), emptyCarpool('river', 'warm')));
  assert.doesNotThrow(() => saveCarpool(undefined, emptyCarpool('river', 'warm')));
  const cleared = resetCarpool(store, 'together');
  assert.equal(cleared.vehicles.length, 0);
  assert.equal(cleared.house, 'together');
  assert.equal(Object.prototype.hasOwnProperty.call(store.data, carpoolStorageKey('together')), false);
  assert.deepEqual(resetCarpool(thrownStore(), 'lindon').vehicles, []);
  assert.equal(PLAN_TITLE, 'Group Carpool & AWD Plan');
});

test('duplicate ids are renamed and a full roster refuses another car', () => {
  let renamed = emptyCarpool('lindon', 'warm');
  renamed = add(renamed, { id: 'car-1', driverLabel: 'Alex', vehicleLabel: 'One', seats: 1, drivetrain: 'awd_4wd' });
  renamed = add(renamed, { id: 'car-1', driverLabel: 'Sam', vehicleLabel: 'Two', seats: 1, drivetrain: 'fwd_rwd' });
  assert.equal(renamed.vehicles.length, 2);
  assert.notEqual(renamed.vehicles[0]?.id, renamed.vehicles[1]?.id);

  let full = emptyCarpool('lindon', 'warm');
  for (let index = 0; index < SLEEPS.lindon; index += 1) {
    full = add(full, {
      driverLabel: `Driver ${index + 1}`,
      vehicleLabel: 'Car',
      seats: 1,
      drivetrain: 'awd_4wd',
    });
  }
  assert.equal(full.vehicles.length, SLEEPS.lindon);
  const capped = addCarpoolVehicle(full, { driverLabel: 'Extra', vehicleLabel: 'Extra', seats: 1, drivetrain: 'ev_2wd' });
  assert.equal(capped.ok, false);
});

test('the studio source stays editorial and the first paint is an empty roster', () => {
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.match(ui, /data-bot="carpool-coordinator-studio"/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /html\[data-theme="snow"\]/);
  assert.match(ui, /loadCarpool\(window\.localStorage/);
  assert.match(ui, /saveCarpool\(window\.localStorage/);
  assert.match(ui, /resetCarpool\(window\.localStorage/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /<textarea/);
  assert.match(ui, /Copy Group Carpool & AWD Plan/);
  assert.match(ui, /data-bot="carpool-reset"/);
  assert.match(ui, /data-bot="carpool-copy"/);
  const withoutPrices = (source: string) => source.replace(/\$\{/g, '').replace(/\\\$/g, '');
  assert.equal(withoutPrices(ui).includes('$'), false);
  assert.equal(withoutPrices(lib).includes('$'), false);
  assert.equal(ui.includes('801-'), false);
  assert.equal(ui.includes('435-'), false);
  assert.equal(lib.includes('801-'), false);
  assert.equal(lib.includes('435-'), false);
  assert.doesNotMatch(ui, /book now|instantly book|pay now|door\s*code|wi-?fi|password|\bstalls?\b|\brating\b/i);

  const season = defaultCarpoolSeason();
  for (const house of CARPOOL_HOUSES) {
    const html = markup({ house });
    assert.match(html, /data-bot="carpool-coordinator-studio"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, new RegExp(`data-season="${season}"`));
    assert.match(html, /data-vehicles="0"/);
    assert.match(html, /data-themes="alpine-pine fresh-snow"/);
    assert.match(html, /No vehicles yet/);
    assert.match(html, /does not publish a stall count/);
    assert.match(html, /10:00 PM/);
    assert.match(html, /Neighbor parking courtesy/);
    assert.match(html, /Copy Group Carpool &amp; AWD Plan|Copy Group Carpool & AWD Plan/);
    assert.match(html, new RegExp(`data-sleeps="${overnightCap(house)}"`));
    assert.doesNotMatch(html, /\$|801-|435-|Book now|Instantly book|pay now|door code|password/i);
    const visible = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'");
    assert.deepEqual(
      carpoolCopyViolations(visible).filter((hit) => hit !== 'length'),
      [],
    );
  }

  const river = markup({ house: 'river' });
  assert.match(river, /3 on-site EV chargers/);
  assert.match(river, /rotate plugs cleanly/);
  assert.match(river, /Park in the driveway and garage/);
  assert.match(river, /Parking for a crowd/);
  assert.match(river, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(river, /data-chargers="3"/);
  assert.match(river, /Your home mountain/);
  if (season === 'winter') {
    assert.match(river, /data-awd-flag="yes"/);
    assert.match(river, /Winter AWD seats are short/);
  } else {
    assert.match(river, /data-awd-flag="no"/);
    assert.match(river, /Warm season does not raise/);
  }

  const ranch = markup({ house: 'ranch' });
  assert.match(ranch, /no on-site EV chargers/);
  assert.match(ranch, /Utah Valley fast-charge/);
  assert.match(ranch, /Please do not block neighbors/);
  assert.doesNotMatch(ranch, /rotate plugs/);
  assert.match(ranch, new RegExp(`data-sleeps="${SLEEPS.ranch}"`));

  const lindon = markup({ house: 'lindon' });
  assert.match(lindon, /no on-site EV chargers/);
  assert.match(lindon, /Residential parking courtesy/);
  assert.match(lindon, /Off-street parking/);
  assert.doesNotMatch(lindon, /3 on-site EV chargers/);
  assert.doesNotMatch(lindon, /Vivian Park/);
  assert.match(lindon, new RegExp(`data-sleeps="${SLEEPS.lindon}"`));

  const together = markup({ house: 'together' });
  assert.match(together, /not the Ranch House/);
  assert.match(together, /3 EV chargers are at the River House/);
  assert.match(together, /Please do not block neighbors/);
  assert.match(together, /data-bot="carpool-house-lindon"/);
  const planHtml = together.slice(together.indexOf('data-bot="carpool-plan"'));
  assert.doesNotMatch(planHtml, /Lindon House|Harcliff|Aquatics/);
  assert.match(together, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));

  const unset = markup();
  assert.match(unset, /data-house="river"/);
  for (const house of CARPOOL_HOUSES) {
    assert.match(unset, new RegExp(`data-bot="carpool-house-${house}"`));
  }
});
