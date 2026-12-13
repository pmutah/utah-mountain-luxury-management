import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS } from './canyon-map.ts';
import { diningSpotById } from './canyon-dining.ts';
import { houseProfile } from './house-catalog.ts';
import {
  PARTY_SIZES,
  PROVISION_ANCHORS,
  PROVISION_ANCHOR_LINE,
  PROVISION_LIST_CLOSING,
  PROVISION_LIST_HEADING,
  PROVISION_MISSIONS,
  PROVISION_STOPS,
  SUNDAY_HOURS_REMINDER,
  anchorMinutes,
  buildProvisionList,
  filterProvisionStops,
  googleMapsSearchUrl,
  provisionStopById,
} from './canyon-provisions.ts';
import type { HouseId } from './market/types.ts';
import type { PartySize, ProvisionHouse, ProvisionMission } from './canyon-provisions.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const houses: HouseId[] = ['ranch', 'lindon', 'river'];
const scopes: ProvisionHouse[] = ['river', 'ranch', 'lindon', 'together'];

const pin = (id: string) => {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, `missing canyon pin ${id}`);
  return row;
};

const stop = (id: string) => {
  const row = provisionStopById(id);
  assert.ok(row, `missing provision stop ${id}`);
  return row;
};

const ids = (house: ProvisionHouse | undefined, mission: ProvisionMission, party: PartySize) =>
  filterProvisionStops({ house, mission, party }).map((row) => row.id);

test('the Sunday reminder is the seasonal hours sentence, word for word', () => {
  assert.equal(
    SUNDAY_HOURS_REMINDER,
    'Hours change seasonally and many Utah Valley shops close or shorten hours on Sundays — confirm before driving',
  );
  assert.match(SUNDAY_HOURS_REMINDER, /Sundays/);
  assert.match(SUNDAY_HOURS_REMINDER, /confirm before driving/);
  assert.match(PROVISION_ANCHOR_LINE, /Riverwoods/);
  assert.match(PROVISION_ANCHOR_LINE, /Orem/);
  assert.match(PROVISION_ANCHOR_LINE, /Heber/);
  assert.match(PROVISION_ANCHOR_LINE, /no store prices/);
});

test('missions, parties, and stops stay unique and every errand has a party', () => {
  assert.deepEqual(PROVISION_MISSIONS, [
    'morning-coffee',
    'full-house-groceries',
    'trail-picnic',
    'dietary-organic',
    'winter-cabin-stocking',
  ]);
  assert.deepEqual(PARTY_SIZES, ['couple', 'family', 'large-reunion']);
  const stopIds = PROVISION_STOPS.map((row) => row.id);
  assert.equal(new Set(stopIds).size, stopIds.length);
  assert.equal(PROVISION_STOPS.length, 9);

  for (const row of PROVISION_STOPS) {
    assert.equal(row.sundayNote, SUNDAY_HOURS_REMINDER);
    assert.match(row.mapsQuery, /\w/);
    assert.equal(provisionStopById(row.id), row);
    let packs = 0;
    for (const mission of PROVISION_MISSIONS) {
      for (const party of PARTY_SIZES) {
        const items = row.picks[mission]?.[party];
        if (!items) continue;
        packs += 1;
        assert.ok(items.length >= 2, `${row.id} ${mission} ${party}`);
        for (const item of items) assert.equal(item.length > 0, true);
      }
    }
    assert.ok(packs > 0, row.id);
  }

  for (const mission of PROVISION_MISSIONS) {
    for (const party of PARTY_SIZES) {
      const rows = filterProvisionStops({ mission, party });
      assert.ok(rows.length > 0, `${mission} ${party}`);
      for (const row of rows) {
        assert.ok(row.picks[mission]?.[party], `${row.id} should pack ${mission} for ${party}`);
      }
    }
  }
});

test('drive minutes are the published canyon pins and dining spots, never a new guess', () => {
  const source = read('src', 'lib', 'canyon-provisions.ts');
  assert.equal(/\b(ranch|lindon|river):\s*\d+/.test(source), false);

  assert.deepEqual(anchorMinutes('river-house'), pin('vivian').minutes);
  assert.deepEqual(anchorMinutes('ranch-house'), pin('ranch').minutes);
  assert.deepEqual(anchorMinutes('lindon-house'), pin('lindon').minutes);
  assert.deepEqual(anchorMinutes('riverwoods'), pin('riverwoods').minutes);
  assert.deepEqual(anchorMinutes('orem'), diningSpotById('harmons-orem')?.minutes);
  assert.deepEqual(anchorMinutes('heber'), diningSpotById('smiths-heber')?.minutes);
  assert.deepEqual([...PROVISION_ANCHORS], [
    'river-house',
    'ranch-house',
    'lindon-house',
    'riverwoods',
    'orem',
    'heber',
  ]);

  assert.equal(stop('vivian-park').anchor, 'river-house');
  assert.equal(stop('harmons-riverwoods').anchor, 'riverwoods');
  assert.equal(stop('harmons-orem').anchor, 'orem');
  assert.equal(stop('smiths-heber').anchor, 'heber');
  assert.equal(stop('eliane').anchor, null);
  assert.equal(stop('costco-lehi').anchor, null);
  assert.equal(stop('sundance-deli').anchor, null);

  assert.deepEqual(stop('vivian-park').minutes, pin('vivian').minutes);
  assert.deepEqual(stop('bridal-veil').minutes, pin('bridal').minutes);
  assert.deepEqual(stop('deer-creek').minutes, pin('deercreek').minutes);
  assert.deepEqual(stop('harmons-riverwoods').minutes, pin('riverwoods').minutes);
  assert.deepEqual(stop('eliane').minutes, diningSpotById('eliane')?.minutes);
  assert.deepEqual(stop('sundance-deli').minutes, diningSpotById('sundance-deli')?.minutes);
  assert.deepEqual(stop('sundance-deli').minutes, pin('sundance').minutes);
  assert.deepEqual(stop('harmons-orem').minutes, diningSpotById('harmons-orem')?.minutes);
  assert.deepEqual(stop('costco-lehi').minutes, diningSpotById('costco-lehi')?.minutes);
  assert.deepEqual(stop('smiths-heber').minutes, diningSpotById('smiths-heber')?.minutes);

  assert.equal(stop('eliane').minutes.river, pin('lindon').minutes.river);
  assert.equal(stop('harmons-riverwoods').mapsQuery, pin('riverwoods').mapsQuery);
  assert.equal(stop('eliane').mapsQuery, diningSpotById('eliane')?.mapsQuery);
  assert.equal(stop('harmons-orem').driveAnchor, diningSpotById('harmons-orem')?.driveAnchor);
  assert.ok(stop('bridal-veil').note.includes(pin('bridal').note));
  assert.ok(stop('vivian-park').note.includes(pin('vivian').note));
  assert.ok(stop('deer-creek').note.includes(pin('deercreek').note));
  assert.ok(stop('harmons-riverwoods').note.includes(pin('riverwoods').note));
  assert.match(stop('eliane').note, /Croissants/);

  for (const house of houses) {
    assert.ok(stop('smiths-heber').minutes[house] > pin('deercreek').minutes[house], house);
  }
});

test('mission and party filters keep the matching errands', () => {
  assert.deepEqual(ids('river', 'morning-coffee', 'couple'), ['sundance-deli', 'eliane']);
  assert.deepEqual(ids('lindon', 'morning-coffee', 'couple'), ['eliane', 'sundance-deli']);
  assert.deepEqual(ids('river', 'morning-coffee', 'large-reunion'), ['sundance-deli', 'harmons-riverwoods']);
  assert.equal(ids('river', 'morning-coffee', 'large-reunion').includes('eliane'), false);

  assert.equal(ids('lindon', 'full-house-groceries', 'couple').includes('costco-lehi'), false);
  assert.equal(ids('lindon', 'full-house-groceries', 'couple').includes('smiths-heber'), false);
  assert.ok(ids('lindon', 'full-house-groceries', 'family').includes('smiths-heber'));
  assert.equal(ids('lindon', 'full-house-groceries', 'family').includes('costco-lehi'), false);
  assert.ok(ids('lindon', 'full-house-groceries', 'large-reunion').includes('costco-lehi'));

  assert.deepEqual(ids('river', 'dietary-organic', 'couple'), ['harmons-riverwoods']);
  assert.deepEqual(ids('river', 'dietary-organic', 'family'), ['harmons-riverwoods', 'harmons-orem']);
  assert.deepEqual(ids('lindon', 'dietary-organic', 'family'), ['harmons-orem', 'harmons-riverwoods']);
  assert.deepEqual(ids('river', 'dietary-organic', 'large-reunion'), ['harmons-orem']);

  assert.deepEqual(ids('river', 'trail-picnic', 'couple'), ['vivian-park', 'bridal-veil', 'eliane']);
  assert.equal(ids('river', 'trail-picnic', 'couple').includes('deer-creek'), false);
  assert.ok(ids('river', 'trail-picnic', 'family').includes('deer-creek'));
  assert.equal(ids('river', 'trail-picnic', 'large-reunion').includes('eliane'), false);

  assert.equal(ids('river', 'winter-cabin-stocking', 'couple').includes('costco-lehi'), false);
  assert.equal(ids('river', 'winter-cabin-stocking', 'couple').includes('smiths-heber'), false);
  assert.ok(ids('river', 'winter-cabin-stocking', 'large-reunion').includes('costco-lehi'));
  assert.ok(ids('river', 'winter-cabin-stocking', 'large-reunion').includes('smiths-heber'));

  const coupleCoffee = buildProvisionList({ house: 'river', mission: 'morning-coffee', party: 'couple' });
  const reunionCoffee = buildProvisionList({ house: 'river', mission: 'morning-coffee', party: 'large-reunion' });
  assert.match(coupleCoffee.text, /Two coffees/);
  assert.match(coupleCoffee.text, /Eliane French Bakery/);
  assert.equal(/Coffee for the drivers/.test(coupleCoffee.text), false);
  assert.match(reunionCoffee.text, /Coffee for the drivers/);
  assert.equal(/Eliane French Bakery/.test(reunionCoffee.text), false);

  const coupleGroceries = buildProvisionList({ house: 'ranch', mission: 'full-house-groceries', party: 'couple' });
  const reunionGroceries = buildProvisionList({
    house: 'ranch',
    mission: 'full-house-groceries',
    party: 'large-reunion',
  });
  assert.equal(/Costco/.test(coupleGroceries.text), false);
  assert.match(reunionGroceries.text, /Costco/);
  assert.match(reunionGroceries.text, /Produce for the reunion table|Dinner for the group/);
});

test('house drive order follows that house, and together uses Ranch or River', () => {
  assert.deepEqual(ids('river', 'full-house-groceries', 'large-reunion'), [
    'harmons-riverwoods',
    'harmons-orem',
    'smiths-heber',
    'costco-lehi',
  ]);
  assert.deepEqual(ids('lindon', 'full-house-groceries', 'large-reunion'), [
    'harmons-orem',
    'harmons-riverwoods',
    'costco-lehi',
    'smiths-heber',
  ]);
  const togetherGroceries = filterProvisionStops({
    house: 'together',
    mission: 'full-house-groceries',
    party: 'large-reunion',
  });
  assert.deepEqual(
    new Set(togetherGroceries.slice(0, 2).map((row) => row.id)),
    new Set(['harmons-orem', 'harmons-riverwoods']),
  );
  assert.equal(
    Math.min(togetherGroceries[0]!.minutes.ranch, togetherGroceries[0]!.minutes.river),
    Math.min(togetherGroceries[1]!.minutes.ranch, togetherGroceries[1]!.minutes.river),
  );
  assert.ok((togetherGroceries[0]?.name ?? '').localeCompare(togetherGroceries[1]?.name ?? '') <= 0);
  assert.deepEqual(
    togetherGroceries.slice(2).map((row) => row.id),
    ['costco-lehi', 'smiths-heber'],
  );
  assert.ok(
    ids('river', 'full-house-groceries', 'large-reunion').indexOf('smiths-heber') <
      ids('river', 'full-house-groceries', 'large-reunion').indexOf('costco-lehi'),
  );
  assert.ok(
    ids('together', 'full-house-groceries', 'large-reunion').indexOf('costco-lehi') <
      ids('together', 'full-house-groceries', 'large-reunion').indexOf('smiths-heber'),
  );

  assert.deepEqual(ids('river', 'morning-coffee', 'couple'), ['sundance-deli', 'eliane']);
  assert.deepEqual(ids('together', 'morning-coffee', 'couple'), ['eliane', 'sundance-deli']);
  assert.deepEqual(ids('lindon', 'morning-coffee', 'couple'), ['eliane', 'sundance-deli']);

  assert.deepEqual(ids('river', 'trail-picnic', 'family'), [
    'vivian-park',
    'bridal-veil',
    'deer-creek',
    'sundance-deli',
    'eliane',
  ]);
  assert.deepEqual(ids('lindon', 'trail-picnic', 'family'), [
    'eliane',
    'bridal-veil',
    'vivian-park',
    'sundance-deli',
    'deer-creek',
  ]);
  assert.deepEqual(ids('lindon', 'trail-picnic', 'large-reunion'), [
    'bridal-veil',
    'vivian-park',
    'sundance-deli',
    'deer-creek',
  ]);

  assert.deepEqual(ids('river', 'winter-cabin-stocking', 'couple'), ['sundance-deli', 'harmons-riverwoods']);
  assert.deepEqual(ids('lindon', 'winter-cabin-stocking', 'couple'), ['harmons-riverwoods', 'sundance-deli']);

  for (const house of [...scopes, undefined] as const) {
    for (const mission of PROVISION_MISSIONS) {
      const rows = filterProvisionStops({ house, mission, party: 'family' });
      for (let index = 1; index < rows.length; index += 1) {
        const previous = rows[index - 1]!;
        const current = rows[index]!;
        const gap =
          (house ? rows[index]!.minutes[house === 'together' ? 'river' : house] : 0) -
          (house ? rows[index - 1]!.minutes[house === 'together' ? 'river' : house] : 0);
        if (house && house !== 'together') {
          assert.ok(current.minutes[house] >= previous.minutes[house], `${house} ${mission} ${current.id}`);
        }
        if (house === 'together') {
          const previousKey = Math.min(previous.minutes.ranch, previous.minutes.river);
          const currentKey = Math.min(current.minutes.ranch, current.minutes.river);
          assert.ok(currentKey >= previousKey, `together ${mission} ${current.id}`);
        }
        if (!house) {
          const previousKey = Math.min(previous.minutes.ranch, previous.minutes.lindon, previous.minutes.river);
          const currentKey = Math.min(current.minutes.ranch, current.minutes.lindon, current.minutes.river);
          assert.ok(currentKey >= previousKey);
        }
        if (gap === 0 && house && house !== 'together' && current.minutes[house] === previous.minutes[house]) {
          assert.ok(previous.name.localeCompare(current.name) <= 0);
        }
      }
    }
  }

  const ranch = filterProvisionStops({ house: 'ranch', mission: 'full-house-groceries', party: 'large-reunion' });
  assert.equal(ranch[0]?.minutes.ranch, ranch[1]?.minutes.ranch);
  assert.ok((ranch[0]?.name ?? '').localeCompare(ranch[1]?.name ?? '') <= 0);
  assert.deepEqual(ranch.slice(2).map((row) => row.id), ['costco-lehi', 'smiths-heber']);
});

test('the stocking list carries the heading, Sunday line, and encoded Google Maps search links', () => {
  assert.equal(
    googleMapsSearchUrl('Bridal Veil Falls, Provo Canyon, UT'),
    'https://www.google.com/maps/search/?api=1&query=Bridal+Veil+Falls%2C+Provo+Canyon%2C+UT',
  );
  const smithsQuery = "Smith's Marketplace, Heber";
  const smithsParams = new URLSearchParams({ api: '1', query: smithsQuery });
  assert.equal(googleMapsSearchUrl(smithsQuery), `https://www.google.com/maps/search/?${smithsParams}`);
  assert.match(smithsParams.toString(), /Smith%27s/);
  assert.match(smithsParams.toString(), /%2C/);
  assert.match(smithsParams.toString(), /\+/);

  const riverPicnic = buildProvisionList({ house: 'river', mission: 'trail-picnic', party: 'couple' });
  assert.equal(riverPicnic.disclaimer, SUNDAY_HOURS_REMINDER);
  assert.equal(riverPicnic.heading, PROVISION_LIST_HEADING);
  assert.equal(riverPicnic.setting, houseProfile('river').setting);
  assert.match(riverPicnic.setting ?? '', /Vivian Park/);
  assert.match(riverPicnic.kitchen ?? '', /two kitchens/i);
  assert.match(riverPicnic.kitchen ?? '', /no grocery at Vivian Park/i);
  assert.ok(riverPicnic.text.startsWith(SUNDAY_HOURS_REMINDER));
  assert.ok(riverPicnic.text.includes(PROVISION_LIST_HEADING));
  assert.ok(riverPicnic.text.endsWith(PROVISION_LIST_CLOSING));
  assert.ok(riverPicnic.text.lastIndexOf(SUNDAY_HOURS_REMINDER) > riverPicnic.text.indexOf(PROVISION_LIST_HEADING));
  assert.match(riverPicnic.text, /US-189 Mile 6\.5/);
  assert.match(riverPicnic.text, /Bridal\+Veil\+Falls%2C\+Provo\+Canyon%2C\+UT/);
  assert.match(riverPicnic.text, /House Stocking & Coffee Run List/);

  const lindon = buildProvisionList({ house: 'lindon', mission: 'morning-coffee', party: 'couple' });
  assert.match(lindon.text, /Exit 273/);
  assert.match(lindon.text, /coffee and tea station/);
  assert.match(lindon.setting ?? '', /Aquatics Center/);

  const ranch = buildProvisionList({ house: 'ranch', mission: 'morning-coffee', party: 'family' });
  assert.match(ranch.text, /Center Street/);
  assert.match(ranch.kitchen ?? '', /coffee maker/);

  const together = buildProvisionList({ house: 'together', mission: 'morning-coffee', party: 'couple' });
  assert.match(together.text, /The Ranch House and the River House/);
  assert.match(together.setting ?? '', /Vivian Park/);
  assert.match(together.kitchen ?? '', /coffee maker/);
  assert.match(together.kitchen ?? '', /two kitchens/i);
  assert.equal(/coffee and tea station/.test(together.kitchen ?? ''), false);
  assert.match(together.text, /shorter planning drive of the Ranch House and the River House/);

  for (const house of scopes) {
    for (const mission of PROVISION_MISSIONS) {
      for (const party of PARTY_SIZES) {
        const list = buildProvisionList({ house, mission, party });
        assert.ok(list.text.includes(SUNDAY_HOURS_REMINDER), `${house} ${mission} ${party}`);
        assert.ok(list.text.includes(PROVISION_LIST_HEADING));
        assert.ok(list.text.includes(PROVISION_ANCHOR_LINE));
        assert.ok(list.text.includes('https://www.google.com/maps/search/?api=1&query='));
        for (const row of list.stops) {
          assert.ok(list.text.includes(googleMapsSearchUrl(row.mapsQuery)), row.id);
        }
      }
    }
  }

  const unscoped = buildProvisionList();
  assert.equal(unscoped.house, null);
  assert.equal(unscoped.setting, null);
  assert.equal(unscoped.kitchen, null);
  assert.match(unscoped.text, /closest house/);
  assert.ok(unscoped.text.startsWith(SUNDAY_HOURS_REMINDER));
});

test('the guide and every list stay free of prices, secrets, phones, and instant booking', () => {
  const lists = scopes.flatMap((house) =>
    PROVISION_MISSIONS.flatMap((mission) => PARTY_SIZES.map((party) => buildProvisionList({ house, mission, party }).text)),
  );
  const blob = [
    read('src', 'lib', 'canyon-provisions.ts'),
    read('src', 'components', 'CanyonProvisionsGuide.tsx'),
    ...lists,
    buildProvisionList().text,
  ].join('\n');

  assert.equal(/\$\d/.test(blob), false, 'a price slipped into the guide');
  assert.equal(/\b\d+\.\d{2}\b/.test(blob), false);
  assert.equal(/\b\d\.\d\s*\/\s*5\b/.test(blob), false);
  assert.equal(/\b(rating|ratings|stars?|reviews?)\b/i.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\b(wi-?fi|door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instant book|reserve now|pay now|book instantly)\b/i.test(blob), false);
  assert.equal(/we'll book|we will book/i.test(blob), false);
});

test('the guide component exposes filters, maps jumps, the Sunday line, and copy', () => {
  const component = read('src', 'components', 'CanyonProvisionsGuide.tsx');
  assert.match(component, /data-bot="canyon-provisions-guide"/);
  assert.match(component, /data-bot="canyon-provisions-disclaimer"/);
  assert.match(component, /data-bot="canyon-provisions-maps"/);
  assert.match(component, /data-bot="canyon-provisions-copy"/);
  assert.match(component, /data-bot="canyon-provisions-list"/);
  assert.match(component, /data-bot="canyon-provisions-sunday"/);
  assert.match(component, /Copy Provisioning List/);
  assert.match(component, /Google Maps/);
  assert.match(component, /House Stocking & Coffee Run List/);
  assert.match(component, /SUNDAY_HOURS_REMINDER/);
  assert.match(component, /googleMapsSearchUrl/);
  assert.match(component, /provisionSortLine/);
  assert.match(component, /var\(--uml-/);
  assert.match(component, /font-display/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(component), false);
  assert.equal(
    /\b(bg|text|border|fill|stroke)-(white|black|slate|gray|zinc|neutral|emerald|red|green|blue|amber|yellow)-/.test(
      component,
    ),
    false,
  );
  assert.equal(/Book now|instant book/i.test(component), false);
  for (const mission of PROVISION_MISSIONS) {
    assert.match(component, new RegExp(`canyon-provisions-mission-\\$\\{id\\}|canyon-provisions-mission-`));
    assert.ok(mission);
  }
  assert.match(component, /canyon-provisions-mission-\$\{id\}/);
  assert.match(component, /canyon-provisions-party-\$\{id\}/);
});
