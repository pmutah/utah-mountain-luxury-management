import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MultiGenMobilityMap } from '../components/MultiGenMobilityMap.tsx';
import { houseProfile } from './house-catalog.ts';
import { houseStay, SLEEPS } from './house-stay.ts';
import {
  MOBILITY_DISCLAIMER,
  MOBILITY_HOUSES,
  MOBILITY_LENSES,
  mobilityGuide,
  mobilityQuestion,
  type MobilityLens,
} from './mobility-guide.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const BANNED =
  /\$\d|\bADA\b|\belevator\b|\bramp\b|\bwheelchair\b|step-free|certified|Book now|Instantly book|pay now|password|door\s*code|starlink|api[_-]?key|sk_live/i;

function read(...parts: string[]): string {
  return readFileSync(join(process.cwd(), ...parts), 'utf8');
}

function brief(house: (typeof MOBILITY_HOUSES)[number], lens: MobilityLens) {
  const guide = mobilityGuide(house);
  const notes = guide.lenses.find((entry) => entry.lens === lens);
  assert.ok(notes, lens);
  return { guide, notes, text: [...notes.points, ...notes.unpublished].join('\n') };
}

test('the guide quotes the published disclaimer, capacity, and parking line', () => {
  for (const house of MOBILITY_HOUSES) {
    const guide = mobilityGuide(house);
    const stay = houseStay(house);
    assert.equal(guide.disclaimer, MOBILITY_DISCLAIMER);
    assert.equal(guide.sleeps, SLEEPS[house]);
    assert.equal(guide.parking, stay.parking);
    assert.equal(guide.arrival, stay.arrival);
    assert.equal(guide.bedroomsLine, stay.bedrooms);
    assert.equal(guide.parkingNote.includes('$'), false);
    const kinds = new Set(guide.zones.map((zone) => zone.kind));
    assert.equal(kinds.has('quiet'), true, house);
    assert.equal(kinds.has('social'), true, house);
    assert.equal(kinds.has('outdoor'), true, house);
    assert.ok(guide.bands.length > 0);
  }
});

test('grandparents follow published main-floor rooms and do not invent a river main-floor king', () => {
  const ranch = brief('ranch', 'grandparents');
  assert.match(ranch.text, /Master bedroom/);
  assert.match(ranch.text, /Main level/);
  assert.match(ranch.text, /Casita/);
  assert.match(ranch.text, /own bath/i);
  assert.match(ranch.text, /Main floor/);
  assert.doesNotMatch(ranch.notes.points.join('\n'), /Basement bedroom|Upstairs guest/);
  const master = ranch.guide.zones.find((zone) => zone.title === 'Master bedroom');
  assert.equal(master?.level, 'Main level');
  assert.equal(master?.lenses.includes('grandparents'), true);
  const casita = ranch.guide.zones.find((zone) => zone.title === 'Casita');
  assert.equal(casita?.level, 'Detached');
  assert.match(casita?.detail ?? '', /own bath/i);

  const lindon = mobilityGuide('lindon');
  for (const name of ['Bedroom 1', 'Bedroom 2', 'Bedroom 3']) {
    const zone = lindon.zones.find((entry) => entry.title === name);
    assert.equal(zone?.level, 'Main level', name);
    assert.equal(zone?.lenses.includes('grandparents'), true, name);
  }
  assert.equal(lindon.zones.find((zone) => zone.title === 'Downstairs suite')?.lenses.includes('grandparents'), false);

  const river = brief('river', 'grandparents');
  assert.match(river.text, /Main Lodge/);
  assert.match(river.text, /Main floor/);
  assert.match(river.text, /does not itemize a king bedroom on the main floor/);
  assert.match(river.text, /over the garage/i);
  const lodge = river.guide.zones.find((zone) => zone.title === 'Main Lodge');
  const garage = river.guide.zones.find((zone) => zone.title === 'Garage Suite');
  assert.equal(lodge?.lenses.includes('grandparents'), true);
  assert.equal(garage?.level, 'Over the garage');
  assert.equal(garage?.lenses.includes('grandparents'), false);
  assert.doesNotMatch(river.text, /main-floor king|step-free|has an elevator/i);
});

test('toddler notes use listed gear, bunks, fences, and published water warnings', () => {
  const ranch = brief('ranch', 'toddlers');
  assert.match(ranch.text, /pack\s*.?\s*n play/i);
  assert.match(ranch.text, /high chair/i);
  assert.match(ranch.text, /fenced yard/i);
  assert.match(ranch.text, /bunk/i);
  assert.match(ranch.text, /Kids with an adult only/);
  const bunk = ranch.guide.zones.find((zone) => zone.title === 'Basement bedroom 2');
  assert.equal(bunk?.lenses.includes('toddlers'), true);
  assert.equal(bunk?.lenses.includes('grandparents'), false);
  assert.match(bunk?.detail ?? '', /same level as the published game space/i);
  assert.match(bunk?.detail ?? '', /not describe these bunks as toddler beds/i);

  const river = brief('river', 'toddlers');
  const riverNote = houseStay('river').notes.find((note) => note.title === 'The river');
  assert.match(river.text, new RegExp(riverNote?.body.slice(0, 24) ?? 'missing'));
  assert.match(river.text, /pack\s*.?\s*n play is not on the published amenity list/i);
  assert.match(river.text, /high chair is not on the published amenity list/i);
  assert.match(river.text, /fenced yard is not on the published amenity list/i);
  assert.match(river.text, /bunks for the kids/i);
  assert.doesNotMatch(river.text, /FlowRider/);

  const lindon = brief('lindon', 'toddlers');
  assert.match(lindon.text, /Fenced yard/);
  assert.match(lindon.text, /across the street/i);
  assert.match(lindon.text, /pack\s*.?\s*n play is not on the published amenity list/i);
  const pool = houseProfile('lindon').highlights.find((highlight) => /aquatic/i.test(highlight.title));
  assert.match(lindon.text, new RegExp(pool?.detail.split(',')[0] ?? 'missing'));
});

test('teen hangouts match the published game rooms and the aquatics center', () => {
  const riverHighlight = houseProfile('river').highlights.find((highlight) => /game garage/i.test(highlight.title));
  assert.match(brief('river', 'teens-kids').text, new RegExp(riverHighlight?.title ?? 'missing'));
  assert.match(brief('river', 'teens-kids').text, new RegExp(riverHighlight?.detail ?? 'missing'));
  const ranchHighlight = houseProfile('ranch').highlights.find((highlight) => /game room/i.test(highlight.title));
  const ranchText = brief('ranch', 'teens-kids').text;
  assert.match(ranchText, /pool table/i);
  assert.match(ranchText, /arcade/i);
  assert.match(ranchText, new RegExp(ranchHighlight?.title ?? 'missing'));
  const lindon = brief('lindon', 'teens-kids');
  assert.match(lindon.text, /FlowRider/);
  assert.match(lindon.text, /Lazy river/);
  assert.match(lindon.text, /No in-house game room is on the published amenity list/);
});

test('remote work lists Wi-Fi, workspace, and EV charging only where published', () => {
  const river = brief('river', 'remote-work');
  assert.match(river.text, /Dedicated workspace/);
  assert.match(river.text, /Fast Wi-Fi/);
  assert.match(river.text, /EV charger/);
  assert.match(river.text, /A vehicle count is not published/);
  assert.match(river.text, new RegExp(houseStay('river').parking.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const ranch = brief('ranch', 'remote-work');
  assert.match(ranch.text, /Fast Wi-Fi/);
  assert.match(ranch.text, /Park in the driveway/);
  assert.equal(/EV charger/i.test(ranch.notes.points.join('\n')), false);
  assert.match(ranch.text, /EV charging is not on the published amenity list/);
  assert.match(ranch.text, /dedicated office or workspace is not named/i);

  const lindon = brief('lindon', 'remote-work');
  assert.match(lindon.text, /Park in the driveway/);
  assert.match(lindon.text, /Wi-Fi is not named on the published amenity list/);
  assert.equal(/Dedicated workspace/i.test(lindon.notes.points.join('\n')), false);
  assert.equal(/EV charger/i.test(lindon.notes.points.join('\n')), false);
});

test('river wing cards stay tied to the unit table', () => {
  const zones = mobilityGuide('river').zones;
  for (const unit of RIVER_UNIT_DETAIL) {
    const title = unit.name.replace(/^River /, '');
    const zone = zones.find((entry) => entry.title === title);
    assert.ok(zone, title);
    assert.match(zone.detail, new RegExp(`Sleeps ${unit.sleeps}`));
    assert.match(zone.detail, new RegExp(`${unit.bedrooms} bedroom`));
  }
  assert.equal(zones.some((zone) => zone.title === 'Whole house'), false);
});

test('rendered map, questions, and source files make no access, price, booking, or secret claims', () => {
  const blob = MOBILITY_HOUSES.map((house) => {
    const guide = mobilityGuide(house);
    const questions = MOBILITY_LENSES.map((lens) => mobilityQuestion(house, lens.id)).join('\n');
    return `${JSON.stringify(guide)}\n${questions}`;
  }).join('\n');
  assert.equal(BANNED.test(blob), false, blob.match(BANNED)?.[0]);

  for (const house of MOBILITY_HOUSES) {
    const html = renderToStaticMarkup(createElement(MultiGenMobilityMap, { house }));
    assert.match(html, /data-bot="multigen-mobility-map"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /Grandparents &amp; Older Adults/);
    assert.match(html, /Toddlers &amp; Little Kids/);
    assert.match(html, /Teens &amp; Active Crew/);
    assert.match(html, /Remote Work &amp; Arrival/);
    assert.match(html, /href="#rooms"/);
    assert.match(html, /Ask Nora/);
    assert.match(html, /Published floor-level &amp; family-fit guide/);
    assert.match(html, /data-kind="quiet"/);
    assert.match(html, /data-kind="social"/);
    assert.match(html, /data-kind="outdoor"/);
    assert.equal(BANNED.test(html), false, html.match(BANNED)?.[0]);
  }

  const lib = read('src', 'lib', 'mobility-guide.ts');
  const ui = read('src', 'components', 'MultiGenMobilityMap.tsx');
  assert.equal(BANNED.test(lib), false, lib.match(BANNED)?.[0]);
  assert.equal(BANNED.test(ui), false, ui.match(BANNED)?.[0]);
  assert.doesNotMatch(lib, /\bsleeps\s+\d+/i);
  assert.doesNotMatch(ui, /\bsleeps\s+\d+/i);
  assert.match(lib, /houseProfile/);
  assert.match(lib, /houseStay/);
  assert.match(lib, /SLEEPS/);
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(ui, /data-bot="multigen-mobility-map"/);
  assert.match(ui, /#rooms/);
  assert.match(ui, /multigen-ask-nora/);
  assert.match(ui, /var\(--uml-/);
  assert.doesNotMatch(ui, /#[0-9a-fA-F]{3,8}/);
  assert.deepEqual(
    MOBILITY_LENSES.map((lens) => lens.label),
    ['Grandparents & Older Adults', 'Toddlers & Little Kids', 'Teens & Active Crew', 'Remote Work & Arrival'],
  );
});
