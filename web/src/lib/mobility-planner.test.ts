import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  MOBILITY_ASK_NORA,
  MOBILITY_HONESTY,
  MOBILITY_LENSES,
  MOBILITY_NOTE_TITLE,
  familyMobilityNote,
  mobilityBrief,
  type MobilityLensId,
  type MobilityScope,
} from './mobility-planner.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const SOURCE = readFileSync(new URL('./mobility-planner.ts', import.meta.url), 'utf8');
const CARD = readFileSync(new URL('../components/AccessibilityGuideCard.tsx', import.meta.url), 'utf8');
const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const FOCUSED = ['river', 'ranch', 'lindon', 'together'] as const satisfies readonly MobilityScope[];

const INCH = /\b\d+(?:\.\d+)?\s*(?:inch|inches)\b/i;
const SLOPE = /\b\d+(?:\.\d+)?\s*(?:%|percent)\s*(?:slope|grade)\b|\b1\s*:\s*\d+\b|\bslope\s+of\s+\d+|\bgrade\s+of\s+\d+/i;
const MEASURED_WIDTH = /\b(?:doorway|door|ramp)\s+(?:width|grade|slope)\s+(?:is|of)\s+\d+/i;
const PHONE = /\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b|\b\(\d{3}\)\s*\d{3}[-.\s]\d{4}\b/;
const SECRET = /password|door\s*codes?|wi-?fi/i;
const PRICE = /\$\d/;
const ADA_CLAIM = /wheelchair accessible|ADA[-\s]?compliant|certified accessible|is ADA certified/i;
const STEP_FREE_CLAIM = /is a step-free entrance|step-free entrance is available|fully step-free/i;
const ICE_PROMISE = /roads are ice-free|walkways are ice-free|kept ice-free|will be ice-free|guaranteed clear/i;

function pin(id: string) {
  const found = CANYON_PINS.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

function amenity(house: HouseId, pattern: RegExp): string {
  for (const group of houseProfile(house).amenityGroups) {
    const item = group.items.find((entry) => pattern.test(entry));
    if (item) return item;
  }
  throw new Error(`missing amenity ${house} ${pattern}`);
}

function sentence(house: HouseId, pattern: RegExp): string {
  const found = houseProfile(house)
    .story.flatMap((paragraph) => paragraph.split(/(?<=[.!?])\s+/))
    .map((line) => line.trim())
    .find((line) => pattern.test(line));
  assert.ok(found, `${house} ${pattern}`);
  return found;
}

function cards(house: MobilityScope | undefined, id: MobilityLensId) {
  const lens = mobilityBrief(house).lenses.find((item) => item.id === id);
  assert.ok(lens, id);
  return lens;
}

function text(house: MobilityScope | undefined, id: MobilityLensId): string {
  const lens = cards(house, id);
  return [lens.summary, ...lens.houses.flatMap((card) => [card.name, ...card.points, ...card.gaps])].join('\n');
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

test('four lenses compare River, Ranch, Lindon, and River + Ranch', () => {
  assert.deepEqual(
    MOBILITY_LENSES.map((lens) => lens.id),
    ['grandparents-stairs', 'strollers-toddlers', 'paved-outings', 'winter-footing'],
  );
  assert.deepEqual(
    MOBILITY_LENSES.map((lens) => lens.label),
    ['Grandparents & Stairs', 'Strollers & Toddlers', 'Paved Outings', 'Winter Footing'],
  );
  const portfolio = mobilityBrief();
  assert.equal(portfolio.stayLabel, 'River, Ranch, Lindon, and River + Ranch');
  assert.equal(portfolio.honesty, MOBILITY_HONESTY);
  assert.equal(portfolio.askNora, MOBILITY_ASK_NORA);
  for (const lens of portfolio.lenses) {
    assert.deepEqual(
      lens.houses.map((house) => house.id),
      ['river', 'ranch', 'lindon', 'together'],
    );
    for (const house of lens.houses) {
      assert.ok(house.points.length > 0, `${lens.id} ${house.id}`);
    }
  }
  assert.match(portfolio.note, new RegExp(MOBILITY_NOTE_TITLE));
});

test('a focused stay keeps that house, and River + Ranch is one combined card', () => {
  for (const house of HOUSES) {
    for (const lens of MOBILITY_LENSES) {
      assert.deepEqual(
        cards(house, lens.id).houses.map((item) => item.id),
        [house],
      );
    }
  }
  for (const lens of MOBILITY_LENSES) {
    assert.deepEqual(
      cards('together', lens.id).houses.map((item) => item.id),
      ['together'],
    );
  }
  assert.equal(familyMobilityNote('river').includes('The Ranch House'), false);
  assert.equal(familyMobilityNote('river').includes('The Lindon House'), false);
  assert.equal(familyMobilityNote('ranch').includes('The River House'), false);
  assert.equal(familyMobilityNote('ranch').includes('The Lindon House'), false);
  assert.equal(familyMobilityNote('lindon').includes('The River House'), false);
  assert.equal(familyMobilityNote('lindon').includes('The Ranch House'), false);
});

test('Ranch grandparents and toddlers use the published casita, main floor, pack n play, and high chair', () => {
  const casita = houseProfile('ranch').rooms.find((room) => room.name === 'Casita');
  const master = houseProfile('ranch').rooms.find((room) => room.name === 'Master bedroom');
  assert.ok(casita?.note);
  assert.ok(master?.note);
  const grandparents = text('ranch', 'grandparents-stairs');
  assert.equal(grandparents.includes(casita.note), true);
  assert.equal(grandparents.includes(master.note), true);
  assert.equal(grandparents.includes(sentence('ranch', /main floor holds the kitchen/i)), true);
  assert.match(grandparents, /upper level/i);
  assert.match(grandparents, /does not say the main-floor master opens into its own bath/);
  assert.match(grandparents, /is not a step-free entrance/);

  const pack = amenity('ranch', /pack\s*.\s*n\s*play/i);
  const chair = amenity('ranch', /\bhigh chair\b/i);
  const yard = amenity('ranch', /fenced yard/i);
  const stroller = cards('ranch', 'strollers-toddlers').houses[0];
  assert.ok(stroller);
  const points = stroller.points.join('\n');
  const gaps = stroller.gaps.join('\n');
  assert.equal(points.includes(pack), true);
  assert.equal(points.includes(chair), true);
  assert.equal(points.includes(yard), true);
  assert.match(points, /Comfort and family/);
  assert.match(points, /paved Provo River Parkway/);
  assert.match(points, /Bridal Veil Falls/);
  assert.equal(/does not name a pack/i.test(gaps), false);
  assert.equal(/does not name a high chair/i.test(gaps), false);
  assert.equal(/does not name a fenced yard/i.test(gaps), false);
  const hot = houseStay('ranch').notes.find((note) => note.title === 'Hot tub');
  assert.ok(hot);
  assert.equal(points.includes(hot.body), true);
  for (const room of houseProfile('ranch').rooms.filter((item) => /bunk/i.test(`${item.beds} ${item.note ?? ''}`))) {
    assert.equal(gaps.includes(room.name), true);
  }
  assert.match(gaps, /does not describe these bunks as toddler beds/);
});

test('Lindon keeps main-floor living, a fenced yard, and no unpublished toddler gear', () => {
  const living = houseProfile('lindon').rooms.find((room) => room.name === 'Living room');
  const downstairs = houseProfile('lindon').rooms.find((room) => room.name === 'Downstairs suite');
  assert.ok(living);
  assert.ok(downstairs?.note);
  const grandparents = text('lindon', 'grandparents-stairs');
  assert.match(grandparents, /main-floor living/);
  assert.equal(grandparents.includes(living.beds), true);
  assert.equal(grandparents.includes(living.where), true);
  assert.equal(grandparents.includes(downstairs.note), true);
  assert.equal(grandparents.includes(sentence('lindon', /stone fireplace in the living room/i)), true);
  assert.match(grandparents, /main-level bedrooms/);
  const mainBeds = houseProfile('lindon').rooms.filter((room) => /bedroom/i.test(room.name) && room.where === 'Main level');
  assert.equal(mainBeds.length, 3);
  for (const room of mainBeds) assert.equal(grandparents.includes(room.name), true);
  assert.match(grandparents, /does not say which room opens into the main-level bath/);

  const yard = amenity('lindon', /fenced yard/i);
  const stroller = cards('lindon', 'strollers-toddlers').houses[0];
  assert.ok(stroller);
  const points = stroller.points.join('\n');
  const gaps = stroller.gaps.join('\n');
  assert.equal(points.includes(yard), true);
  assert.match(points, /Outside list/);
  assert.equal(points.includes(sentence('lindon', /across the street/i)), true);
  const aquatics = houseProfile('lindon').highlights.find((item) => /aquatics/i.test(item.title));
  assert.ok(aquatics);
  assert.equal(points.includes(aquatics.detail), true);
  assert.match(points, /A street is part of that published walk/);
  assert.match(points, /paved Provo River Parkway/);
  assert.match(points, /Bridal Veil Falls/);
  assert.match(gaps, /does not name a pack/i);
  assert.match(gaps, /does not name a high chair/i);
  assert.equal(/fenced yard/i.test(gaps), false);
  assert.equal(points.includes(amenity('ranch', /pack\s*.\s*n\s*play/i)), false);
});

test('River wings come from RIVER_UNIT_DETAIL and the main floor is not a bedroom', () => {
  const grandparents = cards('river', 'grandparents-stairs').houses[0];
  assert.ok(grandparents);
  const body = [...grandparents.points, ...grandparents.gaps].join('\n');
  assert.equal(body.includes(sentence('river', /main floor is one open room/i)), true);
  assert.equal(body.includes(sentence('river', /second kitchen in the recreation wing/i)), true);
  assert.match(grandparents.gaps.join('\n'), /does not name a bedroom on the main floor/);
  assert.doesNotMatch(body, /there is a bedroom on the main floor/i);
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.equal(body.includes(unit.name), true);
    assert.equal(body.includes(`sleeps ${unit.sleeps}`), true);
    const room = houseProfile('river').rooms.find((item) => item.name === unit.name.replace(/^River\s+/, ''));
    assert.ok(room);
    assert.equal(body.includes(room.where), true);
    assert.equal(body.includes(unit.airbnbListingId), false);
  }
  assert.match(body, /Over the garage/);
  assert.match(body, /does not treat it as a main-floor room/);

  const stroller = cards('river', 'strollers-toddlers').houses[0];
  assert.ok(stroller);
  const points = stroller.points.join('\n');
  const gaps = stroller.gaps.join('\n');
  assert.match(points, /paved Provo River Parkway/);
  assert.match(points, /Bridal Veil Falls/);
  const water = houseStay('river').notes.find((note) => note.title === 'The river');
  assert.ok(water);
  assert.equal(points.includes(water.body), true);
  assert.equal(points.includes(amenity('ranch', /pack\s*.\s*n\s*play/i)), false);
  assert.equal(points.includes(amenity('ranch', /\bhigh chair\b/i)), false);
  assert.equal(points.includes(amenity('lindon', /fenced yard/i)), false);
  assert.match(gaps, /does not name a pack/i);
  assert.match(gaps, /does not name a high chair/i);
  assert.match(gaps, /does not name a fenced yard/i);
  assert.match(gaps, /Guardrail and ladder details are not published/);
});

test('paved outings quote the canyon pin and each house guest guide', () => {
  const bridal = pin('bridal');
  const vivian = pin('vivian');
  assert.match(bridal.note, /paved Provo River Parkway/);
  for (const house of HOUSES) {
    const paved = text(house, 'paved-outings');
    assert.equal(paved.includes(bridal.note), true);
    assert.equal(paved.includes(bridal.corridor), true);
    assert.equal(paved.includes(`${bridal.minutes[house]} minutes`), true);
    const parkway = houseStay(house).nearby.find((item) => item.name === 'Provo River Parkway');
    const falls = houseStay(house).nearby.find((item) => item.name === 'Bridal Veil Falls');
    assert.ok(parkway);
    assert.ok(falls);
    assert.equal(paved.includes(parkway.note), true);
    assert.equal(paved.includes(falls.note), true);
    assert.match(paved, /does not promise a clear trail in snow/);
  }
  assert.equal(text('river', 'paved-outings').includes(vivian.note), true);
  assert.equal(text('river', 'paved-outings').includes(sentence('river', /paved river trail/i)), true);
  assert.equal(text('ranch', 'paved-outings').includes(vivian.note), false);
  assert.equal(text('lindon', 'paved-outings').includes(vivian.note), false);
  const together = text('together', 'paved-outings');
  assert.equal(together.includes(bridal.note), true);
  assert.equal(together.includes(`${bridal.minutes.river} minutes`), true);
  assert.equal(together.includes(`${bridal.minutes.ranch} minutes`), true);
  assert.equal(together.includes(vivian.note), true);
  assert.equal(together.includes('The Lindon House'), false);
});

test('winter footing quotes ice, plows, and traction footwear without an ice-free promise', () => {
  const driving = houseStay('river').nearby.find((item) => item.name === 'Winter driving');
  const slc = TRAVEL_ORIGINS.find((item) => item.id === 'slc');
  const ridge = TRAVEL_ORIGINS.find((item) => item.id === 'sundance-origin');
  assert.ok(driving);
  assert.ok(slc);
  assert.ok(ridge);
  for (const house of FOCUSED) {
    const winter = text(house, 'winter-footing');
    assert.equal(winter.includes(driving.note), true);
    assert.equal(winter.includes(slc.winterNote), true);
    assert.equal(winter.includes(ridge.winterNote), true);
    assert.match(winter, /Wear traction footwear/);
    assert.match(winter, /does not promise ice-free roads or walkways/);
    assert.match(winter, /can ice up at night/);
    assert.match(winter, /kept plowed by UDOT/);
    assert.doesNotMatch(winter, ICE_PROMISE);
    assert.equal(count(familyMobilityNote(house), driving.note), 1);
  }
  const river = text('river', 'winter-footing');
  assert.equal(river.includes(houseStay('river').arrival), true);
  assert.equal(river.includes(houseStay('river').parking), true);
  for (const house of ['ranch', 'lindon'] as const) {
    const winter = text(house, 'winter-footing');
    assert.match(winter, /arrival and parking do not publish a winter ice line/);
    assert.equal(winter.includes(houseStay(house).arrival), false);
  }
  const together = text('together', 'winter-footing');
  assert.match(together, /The Ranch House arrival and parking do not publish a winter ice line/);
  assert.equal(together.includes(houseStay('river').arrival), true);
  assert.equal(together.includes('The Lindon House'), false);
});

test('every note refuses ADA certification and asks Nora before a hold', () => {
  for (const house of [undefined, ...FOCUSED]) {
    const note = familyMobilityNote(house);
    assert.equal(note.startsWith(MOBILITY_NOTE_TITLE), true);
    assert.equal(count(note, 'formal ADA certification'), 1);
    assert.equal(note.includes(MOBILITY_HONESTY), true);
    assert.equal(note.includes(MOBILITY_ASK_NORA), true);
    assert.match(note, /does not claim ADA compliance/);
    assert.match(note, /ask Nora before you hold/);
    assert.doesNotMatch(note, ADA_CLAIM);
    assert.doesNotMatch(note, STEP_FREE_CLAIM);
    assert.match(note, /is not a step-free entrance/);
    assert.match(note, /No doorway width, entrance step count, or step count between levels is published/);
  }
});

test('notes and source invent no inches, slopes, prices, phones, or secrets', () => {
  const notes = [familyMobilityNote(), ...FOCUSED.map((house) => familyMobilityNote(house))];
  const blobs = [SOURCE, CARD, ...notes];
  for (const blob of blobs) {
    assert.doesNotMatch(blob, INCH);
    assert.doesNotMatch(blob, SLOPE);
    assert.doesNotMatch(blob, MEASURED_WIDTH);
    assert.doesNotMatch(blob, PHONE);
    assert.doesNotMatch(blob, SECRET);
    assert.doesNotMatch(blob, PRICE);
    assert.doesNotMatch(blob, ADA_CLAIM);
  }
  for (const note of notes) {
    assert.doesNotMatch(note, /%/);
    assert.doesNotMatch(note, /\$/);
    assert.doesNotMatch(note, /\b1\s*:\s*\d+\b/);
  }
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.equal(familyMobilityNote().includes(unit.airbnbListingId), false);
  }
  assert.match(SOURCE, /from '\.\/house-catalog'/);
  assert.match(SOURCE, /from '\.\/house-stay'/);
  assert.match(SOURCE, /from '\.\/canyon-map'/);
  assert.match(SOURCE, /RIVER_UNIT_DETAIL/);
  assert.doesNotMatch(SOURCE, /801[-.\s]/);
});

test('River + Ranch keeps both houses and does not borrow Lindon gear', () => {
  const grandparents = text('together', 'grandparents-stairs');
  const stroller = text('together', 'strollers-toddlers');
  const vivian = pin('vivian');
  assert.match(grandparents, /River \+ Ranch is two houses/);
  assert.equal(grandparents.includes(`${vivian.minutes.ranch} minutes`), true);
  assert.equal(grandparents.includes('River Garage Suite'), true);
  const casita = houseProfile('ranch').rooms.find((room) => room.name === 'Casita');
  assert.ok(casita?.note);
  assert.equal(grandparents.includes(casita.note), true);
  assert.equal(grandparents.includes('The Lindon House'), false);
  assert.equal(stroller.includes(amenity('ranch', /pack\s*.\s*n\s*play/i)), true);
  assert.equal(stroller.includes(amenity('ranch', /\bhigh chair\b/i)), true);
  assert.match(stroller, /The River House listing does not name a pack/);
  assert.match(stroller, /The River House listing does not name a fenced yard/);
  assert.equal(stroller.includes('The Lindon House'), false);
  assert.equal(stroller.includes('on the Outside list'), false);
});

test('the card is a token-matched companion with lens tabs and a copyable note', () => {
  assert.match(CARD, /data-bot="accessibility-guide-card"/);
  assert.match(CARD, /Copy Readiness Note/);
  assert.match(CARD, /data-bot="accessibility-copy-note"/);
  assert.match(CARD, /data-bot="accessibility-readiness-note"/);
  assert.match(CARD, /data-bot="accessibility-ada-honesty"/);
  assert.match(CARD, /MOBILITY_LENSES\.map/);
  assert.match(CARD, /accessibility-lens-\$\{item\.id\}/);
  assert.match(CARD, /\{item\.label\}/);
  for (const token of ['--uml-ink', '--uml-muted', '--uml-gold', '--uml-gold-ink', '--uml-line', '--uml-card', '--uml-bg', '--uml-shadow']) {
    assert.match(CARD, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(CARD, /html\[data-theme="snow"\]/);
  assert.match(CARD, /familyMobilityNote|mobilityBrief/);
  assert.equal(familyMobilityNote('ranch').split('\n')[0], MOBILITY_NOTE_TITLE);
});
