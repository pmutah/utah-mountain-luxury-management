import assert from 'node:assert/strict';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay, SLEEPS } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  binderQrModules,
  binderQrSvg,
  binderText,
  buildWelcomeBinder,
  readStayToken,
  stayAppUrl,
  STAY_LINK_NOTE,
  type RiverWingMode,
} from './welcome-binder.ts';

const SECRET = /door\s*code|wi-?fi|password/i;
const PHONE = /(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}\b/;
const PAGES = 'https://wilhite-portfolio.pages.dev';

function unit(id: 'main-lodge' | 'recreation-wing' | 'garage-suite') {
  const found = RIVER_UNIT_DETAIL.find((row) => row.id === id);
  assert.ok(found);
  return found;
}

function text(house: HouseId, wing?: RiverWingMode, stayToken?: string): string {
  return binderText(buildWelcomeBinder({ house, wing, stayToken }));
}

function cardLines(house: HouseId, kind: 'bedside' | 'quick-start' | 'quiet-hours', wing?: RiverWingMode): string {
  const found = buildWelcomeBinder({ house, wing }).cards.find((card) => card.kind === kind);
  if (!found) return '';
  return [found.title, ...found.sections.flatMap((section) => [section.heading, ...section.lines]), found.footnote].join('\n');
}

test('the stay mark keeps the three finder squares', () => {
  const modules = binderQrModules(`${PAGES}/stay/abc`);
  const size = modules.length;
  assert.equal(modules.every((row) => row.length === size), true);
  assert.equal(size % 2, 1);
  assert.equal(modules[0]?.[0], true);
  assert.equal(modules[0]?.[6], true);
  assert.equal(modules[0]?.[7], false);
  assert.equal(modules[3]?.[3], true);
  assert.equal(modules[1]?.[1], false);
  assert.equal(modules[0]?.[size - 1], true);
  assert.equal(modules[size - 1]?.[0], true);
});

test('the stay mark is a deterministic SVG with no linked image', () => {
  const url = `${PAGES}/stay/river-stay`;
  const first = binderQrSvg(url);
  const second = binderQrSvg(url);
  assert.equal(first, second);
  assert.notEqual(first, binderQrSvg(`${PAGES}/stay/ranch-stay`));
  assert.match(first, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.equal(/<image\b|href\s*=|xlink:/i.test(first), false);
  const foreign = first.replaceAll('http://www.w3.org/2000/svg', '');
  assert.equal(/https?:\/\//.test(foreign), false);
  const width = Number(first.match(/width="(\d+)"/)?.[1]);
  const height = Number(first.match(/height="(\d+)"/)?.[1]);
  assert.equal(width, height);
  assert.ok(width > 0);
  assert.ok((first.match(/<rect /g) ?? []).length > 20);
  assert.throws(() => binderQrSvg('x'.repeat(400)));
});

test('a stay token is read from the link and a digit code is refused', () => {
  const hex = 'ab'.repeat(16);
  assert.equal(readStayToken(hex), hex);
  assert.equal(readStayToken(`${PAGES}/stay/${hex}/preferences`), hex);
  assert.equal(readStayToken('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'), 'aaaaaaaabbbbccccddddeeeeeeeeeeee');
  assert.equal(readStayToken('1234'), null);
  assert.equal(readStayToken('12345678'), null);
  assert.equal(readStayToken('password1'), null);
  assert.equal(readStayToken('guest-wifi'), null);
  assert.equal(readStayToken('call-801-555-0199'), null);
  assert.equal(stayAppUrl({ stayToken: '12345678' }), `${PAGES}/stay/`);
  assert.equal(stayAppUrl({ stayToken: hex }), `${PAGES}/stay/${hex}`);
  const bedside = buildWelcomeBinder({ house: 'lindon', stayToken: 'river-stay' }).cards.find((card) => card.kind === 'bedside');
  assert.equal(bedside?.qrUrl, `${PAGES}/stay/river-stay`);
  assert.equal(bedside?.qrSvg, binderQrSvg(`${PAGES}/stay/river-stay`));
  assert.equal(bedside?.qrSvg?.includes('river-stay'), false);
  const refused = buildWelcomeBinder({ house: 'ranch', stayToken: '1234' });
  assert.equal(refused.cards.find((card) => card.kind === 'bedside')?.qrUrl, `${PAGES}/stay/`);
  assert.equal(binderText(refused).includes('1234'), false);
});

test('a foreign origin cannot retarget the mark', () => {
  assert.equal(stayAppUrl({ origin: 'https://evil.example', stayToken: 'river-stay' }), `${PAGES}/stay/river-stay`);
  assert.equal(stayAppUrl({ origin: 'javascript:alert(1)', stayToken: 'river-stay' }), `${PAGES}/stay/river-stay`);
  assert.equal(stayAppUrl({ origin: PAGES, stayToken: 'call-801-555-0199' }).includes('801'), false);
});

test('every house prints the clocks, quiet hours, checkout, and the stay-link note', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(house);
    const binder = buildWelcomeBinder({ house });
    const plain = binderText(binder);
    assert.match(plain, /Quiet hours 10 PM to 6 AM/);
    assert.match(plain, new RegExp(`Check-in is ${stay.checkIn.replace(/[.]/g, '\\.')}`));
    assert.match(plain, new RegExp(`Checkout is ${stay.checkOut.replace(/[.]/g, '\\.')}`));
    assert.equal(stay.checkIn, '4:00 PM');
    assert.equal(stay.checkOut, '11:00 AM');
    for (const step of stay.checkout) assert.ok(plain.includes(step), `${house} missing ${step}`);
    assert.match(plain, /No smoking indoors/);
    assert.match(plain, /A pet fee applies per stay/);
    assert.match(plain, /Ask Nora is inside the private stay app/);
    for (const card of binder.cards) {
      assert.equal(card.footnote, STAY_LINK_NOTE);
      assert.match(card.footnote, /\/stay\/:token\//);
      assert.match(card.footnote, /time-gated/);
    }
    const bedside = binder.cards.find((card) => card.kind === 'bedside');
    assert.ok(bedside?.qrSvg);
    assert.equal(binder.cards.filter((card) => card.qrSvg).length, 1);
  }
});

test('heat cards follow the published amenities and never invent a sauna', () => {
  const river = buildWelcomeBinder({ house: 'river' });
  const ranch = buildWelcomeBinder({ house: 'ranch' });
  const lindon = buildWelcomeBinder({ house: 'lindon' });
  assert.deepEqual(river.heat, ['hot-tub', 'sauna', 'fire-pit']);
  assert.equal(river.cards.find((card) => card.kind === 'quick-start')?.title, 'Hot tub, Sauna & Fire pit quick start');
  assert.match(binderText(river), /barrel sauna|sauna/i);
  assert.match(binderText(river), /fire pit/i);
  assert.deepEqual(ranch.heat, ['hot-tub', 'fire-pit']);
  const ranchQuick = ranch.cards.find((card) => card.kind === 'quick-start');
  assert.equal(ranchQuick?.title, 'Hot tub & Fire pit quick start');
  assert.equal(/sauna/i.test(ranchQuick?.title ?? ''), false);
  assert.equal(/sauna/i.test(binderText(ranch)), false);
  assert.match(binderText(ranch), /Gas fire pit with seating/);
  assert.equal(lindon.heat.length, 0);
  assert.equal(lindon.cards.some((card) => card.kind === 'quick-start'), false);
  assert.equal(lindon.cards.map((card) => card.kind).join(','), 'bedside,quiet-hours');
  assert.equal(/hot tub|\bsauna\b|fire pit/i.test(binderText(lindon)), false);
  assert.match(binderText(lindon), /Aquatics Center|Stone fireplace/);
});

test('ranch tub rules stay on the ranch', () => {
  const ranch = binderText(buildWelcomeBinder({ house: 'ranch' }));
  const river = binderText(buildWelcomeBinder({ house: 'river' }));
  assert.match(ranch, /No glass in or near the tub/);
  assert.match(ranch, /Kids with an adult only/);
  assert.match(ranch, /Put the hot tub cover back on/);
  assert.match(ranch, /pergola/i);
  assert.equal(/No glass in or near the tub/.test(river), false);
  assert.equal(river.includes('Put the hot tub cover back on.'), false);
  assert.equal(/pergola/i.test(river), false);
  assert.equal(/Vivian Park/.test(ranch), false);
  assert.equal(/barrel sauna/i.test(ranch), false);
  assert.equal(/written approval/.test(ranch), false);
});

test('river water and septic stay on the river', () => {
  const river = binderText(buildWelcomeBinder({ house: 'river' }));
  const ranch = binderText(buildWelcomeBinder({ house: 'ranch' }));
  const lindon = binderText(buildWelcomeBinder({ house: 'lindon' }));
  assert.match(river, /cold and fast/);
  assert.match(river, /Only toilet paper/);
  assert.match(river, /written approval/);
  assert.equal(/cold and fast|Only toilet paper|septic/i.test(ranch), false);
  assert.equal(/cold and fast|Only toilet paper|septic/i.test(lindon), false);
  assert.equal(/Aquatics Center|casita/i.test(river), false);
});

test('the whole River card names every part and the house sleep count', () => {
  const whole = buildWelcomeBinder({ house: 'river', wing: 'whole' });
  const plain = binderText(whole);
  assert.equal(whole.wing, 'whole');
  assert.equal(whole.placeName, 'The River House');
  assert.match(plain, new RegExp(`Sleeps ${SLEEPS.river}\\.`));
  assert.match(plain, /Nine bedrooms/);
  for (const row of RIVER_UNIT_DETAIL) assert.ok(plain.includes(row.name), row.name);
  assert.equal(plain.includes('These are outside on the River House grounds.'), false);
});

test('each River wing card stays inside that wing', () => {
  const mainUnit = unit('main-lodge');
  const recUnit = unit('recreation-wing');
  const garageUnit = unit('garage-suite');
  const mainRoom = houseProfile('river').rooms.find((room) => room.name === 'Main Lodge');
  const recRoom = houseProfile('river').rooms.find((room) => room.name === 'Recreation Wing');
  const garageRoom = houseProfile('river').rooms.find((room) => room.name === 'Garage Suite');
  assert.ok(mainRoom && recRoom && garageRoom);

  const main = text('river', 'main');
  assert.match(main, new RegExp(mainUnit.name));
  assert.match(main, new RegExp(`Sleeps ${mainUnit.sleeps}\\.`));
  assert.match(main, /great room/i);
  assert.ok(main.includes(mainRoom.where));
  assert.equal(main.includes(`Sleeps ${SLEEPS.river}.`), false);
  assert.equal(/Nine bedrooms/.test(main), false);
  assert.equal(/Garage Suite|Recreation Wing/.test(main), false);

  const rec = text('river', 'rec');
  assert.match(rec, new RegExp(recUnit.name));
  assert.match(rec, new RegExp(`Sleeps ${recUnit.sleeps}\\.`));
  assert.match(rec, /second kitchen/i);
  assert.match(rec, /Recreation room/i);
  assert.ok(rec.includes(recRoom.where));
  assert.equal(/great room/i.test(rec), false);
  assert.equal(/Main Lodge|Garage Suite/.test(rec), false);
  assert.equal(rec.includes(`Sleeps ${SLEEPS.river}.`), false);

  const garage = text('river', 'garage');
  assert.match(garage, new RegExp(garageUnit.name));
  assert.match(garage, new RegExp(`Sleeps ${garageUnit.sleeps}\\.`));
  assert.match(garage, /game garage/i);
  assert.ok(garage.includes(garageRoom.where));
  assert.ok(garage.includes(garageRoom.beds));
  assert.equal(/great room|second kitchen|Main Lodge|Recreation Wing/i.test(garage), false);
  assert.equal(garage.includes(`Sleeps ${SLEEPS.river}.`), false);
  assert.equal(/Nine bedrooms/.test(garage), false);
});

test('a River part still prints the house sauna on the grounds, not inside another wing', () => {
  const garage = buildWelcomeBinder({ house: 'river', wing: 'garage' });
  const plain = binderText(garage);
  assert.deepEqual(garage.heat, ['hot-tub', 'sauna', 'fire-pit']);
  assert.match(plain, /These are outside on the River House grounds/);
  assert.match(plain, /sauna/i);
  assert.match(plain, /fire pit/i);
  assert.equal(/sauna inside/i.test(plain), false);
  assert.match(cardLines('river', 'bedside', 'main'), /great room/i);
  assert.equal(/game garage/i.test(cardLines('river', 'bedside', 'main')), false);
});

test('a wing request on the ranch or Lindon does not invent a River part', () => {
  const ranch = buildWelcomeBinder({ house: 'ranch', wing: 'garage' });
  const lindon = buildWelcomeBinder({ house: 'lindon', wing: 'main' });
  assert.equal(ranch.wing, null);
  assert.equal(lindon.wing, null);
  assert.equal(ranch.placeName, 'The Ranch House');
  assert.equal(lindon.placeName, 'The Lindon House');
  const plain = `${binderText(ranch)}\n${binderText(lindon)}`;
  assert.equal(/Garage Suite|Main Lodge|Recreation Wing|River House/i.test(plain), false);
  assert.equal(buildWelcomeBinder({ house: 'river' }).wing, 'whole');
  assert.equal(buildWelcomeBinder({ house: 'river', wing: 'rec' }).wing, 'rec');
  assert.equal(buildWelcomeBinder({ house: 'lindon', style: 'nope' }).style, 'alpine');
  assert.equal(buildWelcomeBinder({ house: 'lindon', style: 'glacier' }).style, 'glacier');
});

test('card style does not change the words', () => {
  const alpine = binderText(buildWelcomeBinder({ house: 'ranch', style: 'alpine', stayToken: 'river-stay' }));
  const snow = binderText(buildWelcomeBinder({ house: 'ranch', style: 'snow', stayToken: 'river-stay' }));
  const glacier = binderText(buildWelcomeBinder({ house: 'ranch', style: 'glacier', stayToken: 'river-stay' }));
  assert.equal(alpine, snow);
  assert.equal(alpine, glacier);
});

test('no binder prints a price, a private phone, a door code, or Wi-Fi', () => {
  const wings: RiverWingMode[] = ['whole', 'main', 'rec', 'garage'];
  const houses: HouseId[] = ['river', 'ranch', 'lindon'];
  for (const house of houses) {
    for (const wing of wings) {
      const binder = buildWelcomeBinder({ house, wing, stayToken: 'river-stay', origin: 'https://evil.example/phish' });
      const plain = binderText(binder);
      assert.equal(plain.includes('$'), false, plain);
      assert.equal(plain.includes('149'), false);
      assert.equal(SECRET.test(plain), false, plain);
      assert.equal(PHONE.test(plain), false, plain);
      assert.match(plain, new RegExp(STAY_LINK_NOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      const urls = plain.match(/https?:\/\/\S+/g) ?? [];
      assert.ok(urls.length > 0);
      for (const url of urls) assert.match(url, new RegExp(`^${PAGES.replace(/[.]/g, '\\.')}/stay/`));
      for (const card of binder.cards) {
        const prose = [card.kicker, card.title, card.footnote, ...card.sections.flatMap((section) => [section.heading, ...section.lines])].join('\n');
        assert.equal(/\b\d{4,}\b/.test(prose), false, prose);
        assert.equal(/https?:\/\//.test(prose), false, prose);
        if (card.qrSvg) {
          assert.equal(/<image\b|href\s*=/i.test(card.qrSvg), false);
          assert.equal(SECRET.test(card.qrSvg), false);
        }
      }
    }
  }
});
