import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseRules } from './house-rules.ts';
import { houseCheckout, houseStay } from './house-stay.ts';
import { spaAmenitiesFor } from './turnover-vault.ts';
import {
  DEPARTURE_FORGOT,
  DEPARTURE_STORAGE_KEY,
  buildDeparturePlan,
  checkoutConfirmationNote,
  departureProgress,
  departureSpaKinds,
  isDeparturePublic,
  loadDepartureChecks,
  resolveDepartureWing,
  saveDepartureChecks,
  toggleDepartureCheck,
  type DepartureStorage,
  type DepartureWing,
} from './departure-assistant.ts';
import type { HouseId } from './market/types.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const;
const WINGS = ['whole', 'main', 'rec', 'garage'] as const;
const LEAK = /door\s*code|wi-?fi|password|\$|(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|\b\d{3}-\d{3}-\d{4}\b/i;

function labels(house: HouseId, wing?: string | null): string[] {
  return buildDeparturePlan({ house, wing }).items.map((item) => item.label);
}

function memory(initial: string | null = null) {
  let value = initial;
  const keys: string[] = [];
  const store: DepartureStorage & { raw: () => string | null; keys: () => string[] } = {
    getItem(key: string) {
      return key === DEPARTURE_STORAGE_KEY ? value : null;
    },
    setItem(key: string, next: string) {
      keys.push(key);
      if (key === DEPARTURE_STORAGE_KEY) value = next;
    },
    raw: () => value,
    keys: () => keys,
  };
  return store;
}

test('every house keeps its published checkout steps and the 11:00 AM clock', () => {
  for (const house of HOUSES) {
    const plan = buildDeparturePlan({ house });
    assert.equal(plan.checkOutClock, '11:00 AM');
    assert.equal(plan.checkOutClock, houseStay(house).checkOut);
    for (const step of houseCheckout(house)) {
      assert.ok(plan.items.some((item) => item.label === step && item.source === 'stay-guide' && item.published === step), step);
    }
  }
  for (const wing of WINGS) {
    const plan = buildDeparturePlan({ house: 'river', wing });
    for (const step of houseCheckout('river')) {
      assert.ok(plan.items.some((item) => item.label === step), `${wing} missing ${step}`);
    }
    assert.equal(plan.checkOutClock, '11:00 AM');
  }
  assert.equal(resolveDepartureWing('ranch', 'garage'), null);
  assert.equal(resolveDepartureWing('lindon', 'main'), null);
  assert.equal(resolveDepartureWing('river', 'rec'), 'rec');
  assert.equal(resolveDepartureWing('river', 'nope'), 'whole');
  assert.equal(buildDeparturePlan({ house: 'river' }).wing, 'whole');
  assert.equal(buildDeparturePlan({ house: 'river', wing: 'main' }).placeName, 'The River House — Main Lodge');
  assert.equal(buildDeparturePlan({ house: 'river', wing: 'rec' }).placeName, 'The River House — Recreation Wing');
  assert.equal(buildDeparturePlan({ house: 'river', wing: 'garage' }).placeName, 'The River House — Garage Suite');
  assert.equal(buildDeparturePlan({ house: 'ranch', wing: 'garage' }).placeName, 'The Ranch House');
  assert.deepEqual(labels('ranch', 'garage'), labels('ranch'));
  assert.deepEqual(labels('lindon', 'main'), labels('lindon'));
});

test('hot tub and sauna checks follow the published house and the River wing', () => {
  const mapKind = (amenity: 'hot_tub' | 'sauna'): 'hot-tub' | 'sauna' => (amenity === 'hot_tub' ? 'hot-tub' : 'sauna');
  for (const house of HOUSES) {
    const wings: Array<DepartureWing | undefined> = house === 'river' ? [...WINGS] : [undefined];
    for (const wing of wings) {
      const expected = spaAmenitiesFor(house, house === 'river' ? wing ?? 'whole' : 'whole').map(mapKind);
      assert.deepEqual(departureSpaKinds(house, wing), expected, `${house} ${wing ?? 'house'}`);
    }
  }

  const riverAmenities = houseProfile('river').amenityGroups.flatMap((group) => group.items);
  assert.ok(riverAmenities.includes('Hot tub'));
  assert.ok(riverAmenities.includes('Barrel sauna'));
  assert.equal(houseCheckout('river').some((step) => /hot tub|sauna/i.test(step)), false);
  assert.match(houseRules('ranch').map((rule) => rule.text).join('\n'), /hot tub cover/i);
  assert.equal(/hot tub|sauna/i.test(houseRules('lindon').map((rule) => rule.text).join('\n')), false);
  assert.equal(/hot tub|\bsauna\b/i.test(houseProfile('lindon').amenityGroups.flatMap((group) => group.items).join('\n')), false);

  for (const wing of ['whole', 'main'] as const) {
    const plan = buildDeparturePlan({ house: 'river', wing });
    const cover = plan.items.find((item) => item.label === 'Cover the hot tub.');
    const sauna = plan.items.find((item) => item.label === 'Turn the barrel sauna off.');
    assert.ok(cover);
    assert.equal(cover?.source, 'amenity');
    assert.equal(cover?.published, 'Hot tub');
    assert.ok(sauna);
    assert.equal(sauna?.source, 'amenity');
    assert.equal(sauna?.published, 'Barrel sauna');
    assert.equal(plan.items.some((item) => item.label === 'Put the hot tub cover back on.'), false);
  }

  for (const wing of ['rec', 'garage'] as const) {
    const text = labels('river', wing).join('\n');
    assert.equal(/hot tub|\bsauna\b/i.test(text), false, wing);
    assert.match(text, /Only toilet paper goes in the toilets/);
  }

  const ranch = buildDeparturePlan({ house: 'ranch' });
  const ranchTub = ranch.items.filter((item) => /hot tub/i.test(item.label));
  assert.deepEqual(
    ranchTub.map((item) => item.label),
    ['Put the hot tub cover back on.'],
  );
  assert.equal(ranchTub[0]?.source, 'stay-guide');
  assert.equal(/sauna/i.test(labels('ranch').join('\n')), false);
  assert.equal(/hot tub|\bsauna\b/i.test(labels('lindon').join('\n')), false);
  assert.equal(labels('river', 'whole').filter((label) => !houseCheckout('river').includes(label)).join('|'), 'Cover the hot tub.|Turn the barrel sauna off.');
  assert.deepEqual(
    labels('river', 'garage').filter((label) => !houseCheckout('river').includes(label)),
    [],
  );
});

test('checklist lines stay inside the published guide and reject secrets', () => {
  assert.equal(isDeparturePublic('Cover the hot tub.'), true);
  assert.equal(isDeparturePublic('Checkout is 11:00 AM.'), true);
  assert.equal(isDeparturePublic('door code 4481'), false);
  assert.equal(isDeparturePublic('The Wi-Fi password is alpine'), false);
  assert.equal(isDeparturePublic('Call 801-555-0199'), false);
  assert.equal(isDeparturePublic('A $149 fee'), false);
  assert.equal(isDeparturePublic(''), false);

  for (const house of HOUSES) {
    const rules = houseRules(house).map((rule) => rule.text);
    const amenities = houseProfile(house).amenityGroups.flatMap((group) => group.items);
    const wings: Array<DepartureWing | undefined> = house === 'river' ? [...WINGS] : [undefined];
    for (const wing of wings) {
      const plan = buildDeparturePlan({ house, wing });
      const reminderIds = new Set<string>(DEPARTURE_FORGOT.map((item) => item.id));
      for (const item of plan.items) {
        assert.equal(reminderIds.has(item.id), false);
        assert.equal(LEAK.test(item.label), false, item.label);
        assert.equal(LEAK.test(item.published), false, item.published);
        if (item.source === 'stay-guide') assert.ok(houseCheckout(house).includes(item.published));
        if (item.source === 'house-rule') assert.ok(rules.some((rule) => rule.includes(item.published.replace(/\.$/, ''))));
        if (item.source === 'amenity') assert.ok(amenities.includes(item.published), item.published);
      }
    }
  }
});

test('progress math ignores unknown ids and reminders', () => {
  const plan = buildDeparturePlan({ house: 'lindon' });
  assert.equal(plan.items.length, 5);
  assert.deepEqual(departureProgress(plan.items, []), {
    completedCount: 0,
    totalCount: 5,
    percent: 0,
    readyToDepart: false,
  });
  const two = plan.items.slice(0, 2).map((item) => item.id);
  assert.deepEqual(departureProgress(plan.items, [...two, two[0]!, 'not-a-step', ...DEPARTURE_FORGOT.map((item) => item.id)]), {
    completedCount: 2,
    totalCount: 5,
    percent: 40,
    readyToDepart: false,
  });
  assert.deepEqual(departureProgress(plan.items, plan.items.map((item) => item.id)), {
    completedCount: 5,
    totalCount: 5,
    percent: 100,
    readyToDepart: true,
  });
  const river = buildDeparturePlan({ house: 'river', wing: 'whole' });
  assert.equal(river.items.length, houseCheckout('river').length + 2);
  assert.equal(departureProgress(river.items, [river.items[0]!.id]).percent, Math.round(100 / river.items.length));
  assert.deepEqual(departureProgress([], ['x']), {
    completedCount: 0,
    totalCount: 0,
    percent: 0,
    readyToDepart: false,
  });
  assert.deepEqual(toggleDepartureCheck(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleDepartureCheck(['a', 'b'], 'a'), ['b']);
  assert.deepEqual(toggleDepartureCheck(['a'], ' '), ['a']);
});

test('departure checks round-trip per stay and survive a bad store', () => {
  const whole = buildDeparturePlan({
    house: 'river',
    wing: 'whole',
    checkOutDate: '2026-12-04',
    guestName: 'Ada Lovelace',
  });
  const garage = buildDeparturePlan({
    house: 'river',
    wing: 'garage',
    checkOutDate: '2026-12-04',
    guestName: 'Ada Lovelace',
  });
  assert.equal(whole.stayKey, 'river:whole:2026-12-04:ada-lovelace');
  assert.notEqual(whole.stayKey, garage.stayKey);
  assert.equal(whole.guestName, 'Ada Lovelace');
  assert.equal(buildDeparturePlan({ house: 'ranch', guestName: 'door code 9999' }).guestName, null);
  assert.equal(buildDeparturePlan({ house: 'ranch', checkOutDate: '2026-02-31' }).checkOutDate, null);

  const store = memory();
  saveDepartureChecks(store, whole.stayKey, [whole.items[0]!.id, whole.items[0]!.id, '  second  ']);
  assert.deepEqual(store.keys(), [DEPARTURE_STORAGE_KEY]);
  assert.equal(store.raw()?.includes(DEPARTURE_STORAGE_KEY), false);
  assert.deepEqual(loadDepartureChecks(store, whole.stayKey), [whole.items[0]!.id, 'second']);
  saveDepartureChecks(store, garage.stayKey, ['garage-step']);
  assert.deepEqual(loadDepartureChecks(store, whole.stayKey), [whole.items[0]!.id, 'second']);
  assert.deepEqual(loadDepartureChecks(store, garage.stayKey), ['garage-step']);
  saveDepartureChecks(store, garage.stayKey, []);
  assert.deepEqual(loadDepartureChecks(store, garage.stayKey), []);

  assert.deepEqual(loadDepartureChecks(memory('not-json'), 'stay'), []);
  assert.deepEqual(loadDepartureChecks(memory('[]'), 'stay'), []);
  assert.deepEqual(loadDepartureChecks(memory('null'), 'stay'), []);
  assert.deepEqual(loadDepartureChecks(memory('{"stay":"nope"}'), 'stay'), []);
  assert.deepEqual(loadDepartureChecks(memory(JSON.stringify({ stay: [1, false, ' ok ', 'ok', ''] })), 'stay'), ['ok']);
  assert.deepEqual(loadDepartureChecks(memory(), 'stay'), []);
  assert.deepEqual(loadDepartureChecks(memory('{}'), '   '), []);

  const blocked: DepartureStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('full');
    },
  };
  assert.deepEqual(loadDepartureChecks(blocked, 'stay'), []);
  assert.doesNotThrow(() => saveDepartureChecks(blocked, 'stay', ['a']));
  const repaired = memory('{');
  saveDepartureChecks(repaired, 'stay', ['a']);
  assert.deepEqual(loadDepartureChecks(repaired, 'stay'), ['a']);
  saveDepartureChecks(undefined, 'stay', ['a']);
  assert.deepEqual(loadDepartureChecks(undefined, 'stay'), []);
});

test('a finished checkout note tells Nora the house is ready', () => {
  const plan = buildDeparturePlan({
    house: 'lindon',
    checkOutDate: '2026-12-04',
    guestName: 'Ada',
  });
  const note = checkoutConfirmationNote(plan, plan.items.map((item) => item.id));
  assert.equal(
    note,
    [
      'Checkout confirmation for Nora',
      'The Lindon House',
      'Guest: Ada',
      'Checkout date: December 4, 2026',
      'Checkout is 11:00 AM.',
      '',
      "We've checked out.",
      'Departure list: 5 of 5 complete.',
      'Housekeeping can start the turnaround if the family left ahead of schedule.',
      '',
      'Done before leaving:',
      ...houseCheckout('lindon').map((step) => `- ${step}`),
      '',
      'Late checkout requests depend on same-day turnaround availability.',
      'This note does not book a later leave.',
    ].join('\n'),
  );
  assert.equal(LEAK.test(note), false);
  assert.equal(/hot tub|\bsauna\b|chargers|ski passes/i.test(note), false);
});

test('an open checkout note stays honest and drops secrets', () => {
  const open = buildDeparturePlan({ house: 'lindon' });
  const waiting = checkoutConfirmationNote(open, []);
  assert.match(waiting, /Checkout is still in progress/);
  assert.match(waiting, /Departure list: 0 of 5 complete/);
  assert.match(waiting, /The house is not ready for turnaround yet/);
  assert.match(waiting, /Late checkout requests depend on same-day turnaround availability/);
  assert.equal(waiting.includes("We've checked out."), false);
  assert.match(waiting, /Still open:\n- Start the dishwasher\./);

  const river = buildDeparturePlan({ house: 'river', wing: 'whole', guestName: 'Wi-Fi password alpine $40 801-555-0199' });
  assert.equal(river.guestName, null);
  const riverNote = checkoutConfirmationNote(river, river.items.map((item) => item.id));
  assert.match(riverNote, /We've checked out/);
  assert.match(riverNote, /Cover the hot tub/);
  assert.match(riverNote, /Turn the barrel sauna off/);
  assert.match(riverNote, /The River House — Whole house/);
  assert.equal(LEAK.test(riverNote), false);
  assert.equal(/801|alpine|\$/.test(riverNote), false);

  const garage = checkoutConfirmationNote(buildDeparturePlan({ house: 'river', wing: 'garage' }), []);
  assert.match(garage, /Only toilet paper/);
  assert.equal(/hot tub|\bsauna\b/i.test(garage), false);

  const ranch = checkoutConfirmationNote(buildDeparturePlan({ house: 'ranch', checkOutDate: 'not-a-date' }), []);
  assert.match(ranch, /Put the hot tub cover back on/);
  assert.equal(/sauna/i.test(ranch), false);
  assert.equal(ranch.includes('Checkout date:'), false);
  assert.equal(LEAK.test(ranch), false);
});

test('the departure card is a mobile checkout control for Nora', () => {
  const ui = readFileSync(new URL('../components/DepartureCheckoutAssistant.tsx', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('./departure-assistant.ts', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="departure-checkout-assistant"/);
  assert.match(ui, /We've Checked Out/);
  assert.match(ui, /Forgot anything\?/);
  assert.match(ui, /plan\.reminders/);
  assert.match(ui, /role="progressbar"/);
  assert.match(ui, /strokeDasharray/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /var\(--uml-ink\)/);
  assert.match(ui, /var\(--uml-muted\)/);
  assert.match(ui, /var\(--uml-success\)/);
  assert.match(ui, /localStorage/);
  assert.match(ui, /min-h-\[44px\]/);
  assert.match(lib, /uml-departure-checklist-v1/);
  assert.equal(/door\s*code|wi-?fi|password|\$\d|\b\d{3}-\d{3}-\d{4}\b/i.test(ui), false);
  const libProse = lib.replace(/const SECRET = \/[^/]+\//, '');
  assert.equal(/door\s*code|wi-?fi|password|\$\d|\b\d{3}-\d{3}-\d{4}\b/i.test(libProse), false);
});
