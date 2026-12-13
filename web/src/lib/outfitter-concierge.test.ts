import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  OUTFITTER_CATALOG,
  OUTFITTER_CONCIERGE_EVENT,
  OUTFITTER_HONESTY,
  OUTFITTER_MAX_NIGHTS,
  filterExperiences,
  formatOutfitterBrief,
  groceryList,
  outfitterConciergeEvent,
  outfitterNoraPrompt,
  outfitterPublicCopy,
  outfitterViolations,
  plannedGrillNights,
  plannedSmoresNights,
  resolveOutfitterHouse,
  type GroceryPlan,
} from './outfitter-concierge.ts';

const REQUIRED_TITLES = [
  'Private Chef Dinner',
  'Harmons Grocery Pre-Stocking Checklist',
  'Morning Espresso & Pastry Drop',
  'Sundance Ski & Snowboard Fitting',
  'Guided Backcountry/Snowshoeing',
  'Après-Ski Sauna & Cold-Plunge Ritual',
  'Provo River Guided Fly-Fishing',
  'Vivian Park Rafting & Tubing',
  'Deer Creek Wake-Surf / Pontoon Charter',
  'Lindon Aquatics Day Pass Planning',
  'Provo River Parkway E-Bikes',
  'Sundance Zipline & Scenic Lift',
  'Alpine Loop Guided Photo Tour',
  'Horseback Riding',
];

const RIVER_ORDER = [
  'provo-fly-fishing',
  'sauna-cold-plunge',
  'parkway-ebikes',
  'vivian-rafting',
  'sundance-ski-fit',
  'backcountry-snowshoe',
  'deer-creek-charter',
  'sundance-zipline',
  'harmons-grocery',
  'private-chef',
  'espresso-pastry',
  'alpine-loop-photo',
  'horseback',
  'pergola-bbq',
  'family-game-night',
  'utah-lake',
  'lindon-aquatics',
];

const RANCH_ORDER = [
  'pergola-bbq',
  'family-game-night',
  'harmons-grocery',
  'private-chef',
  'espresso-pastry',
  'horseback',
  'alpine-loop-photo',
  'sundance-ski-fit',
  'sundance-zipline',
  'parkway-ebikes',
  'deer-creek-charter',
  'backcountry-snowshoe',
  'vivian-rafting',
  'provo-fly-fishing',
  'sauna-cold-plunge',
  'lindon-aquatics',
  'utah-lake',
];

const LINDON_ORDER = [
  'lindon-aquatics',
  'utah-lake',
  'harmons-grocery',
  'private-chef',
  'espresso-pastry',
  'family-game-night',
  'horseback',
  'alpine-loop-photo',
  'parkway-ebikes',
  'deer-creek-charter',
  'sundance-ski-fit',
  'sundance-zipline',
  'pergola-bbq',
  'backcountry-snowshoe',
  'vivian-rafting',
  'provo-fly-fishing',
  'sauna-cold-plunge',
];

const HOUSES = ['river', 'ranch', 'lindon'] as const;

function line(plan: GroceryPlan, id: string) {
  const found = plan.lines.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

function groupsOf(house: HouseId): string[] {
  const seen: string[] = [];
  for (const item of groceryList(house, 4, 2).lines) {
    if (!seen.includes(item.group)) seen.push(item.group);
  }
  return seen;
}

test('catalog covers the Utah wish list without duplicate ids', () => {
  const ids = OUTFITTER_CATALOG.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(OUTFITTER_CATALOG.length, 17);
  const titles = OUTFITTER_CATALOG.map((item) => item.title);
  for (const title of REQUIRED_TITLES) assert.ok(titles.includes(title), title);
  for (const item of OUTFITTER_CATALOG) {
    assert.ok(item.summary.length > 20);
    assert.ok(item.coordination.length > 20);
    assert.match(item.coordination, /after/i);
    assert.ok(['culinary', 'winter', 'water', 'mountain'].includes(item.category));
  }
  assert.equal(filterExperiences('ranch', 'winter').length, 3);
  assert.equal(filterExperiences('river', 'water').length, 5);
  assert.equal(filterExperiences('lindon', 'culinary').every((item) => item.category === 'culinary'), true);
  assert.equal(filterExperiences('river', 'mountain').some((item) => item.category === 'water'), false);
});

test('house order leads with the stay that fits that house', () => {
  assert.deepEqual(filterExperiences('river').map((item) => item.id), RIVER_ORDER);
  assert.deepEqual(filterExperiences('ranch').map((item) => item.id), RANCH_ORDER);
  assert.deepEqual(filterExperiences('lindon').map((item) => item.id), LINDON_ORDER);
  assert.deepEqual(filterExperiences('river').slice(0, 2).map((item) => item.id), ['provo-fly-fishing', 'sauna-cold-plunge']);
  assert.equal(filterExperiences('river')[0].title, 'Provo River Guided Fly-Fishing');
  assert.equal(filterExperiences('river')[1].title, 'Après-Ski Sauna & Cold-Plunge Ritual');
  assert.deepEqual(filterExperiences('ranch').slice(0, 2).map((item) => item.id), ['pergola-bbq', 'family-game-night']);
  assert.deepEqual(filterExperiences('lindon').slice(0, 2).map((item) => item.id), ['lindon-aquatics', 'utah-lake']);
  assert.equal(filterExperiences('ranch', 'culinary')[0].title, 'Pergola BBQ Night');
  assert.equal(filterExperiences('lindon', 'water')[0].title, 'Lindon Aquatics Day Pass Planning');
  assert.equal(filterExperiences('river', 'mountain')[0].id, 'parkway-ebikes');
  assert.deepEqual(
    filterExperiences('river', 'winter').map((item) => item.id),
    ['sauna-cold-plunge', 'sundance-ski-fit', 'backcountry-snowshoe'],
  );
  for (const house of HOUSES) {
    const ids = filterExperiences(house).map((item) => item.id).sort();
    assert.deepEqual(ids, OUTFITTER_CATALOG.map((item) => item.id).sort());
  }
});

test('grocery quantities scale with party, nights, and house', () => {
  const river = groceryList('river', 4, 2);
  assert.equal(line(river, 'eggs').count, 16);
  assert.equal(line(river, 'eggs').pack, '1 dozen plus 4 eggs');
  assert.equal(line(river, 'coffee').count, 16);
  assert.equal(line(river, 'coffee').pack, '1 bag');
  assert.equal(line(river, 'water').count, 4);
  assert.equal(line(river, 'grill-protein').count, 4);
  assert.equal(line(river, 'graham').count, 8);
  assert.equal(line(groceryList('river', 6, 2), 'eggs').pack, '2 dozen');
  assert.equal(line(groceryList('river', 8, 2), 'coffee').pack, '2 bags');

  const small = groceryList('ranch', 2, 2);
  const big = groceryList('ranch', 4, 4);
  assert.equal(line(big, 'eggs').count, line(small, 'eggs').count * 4);
  assert.equal(line(big, 'grill-protein').count, line(small, 'grill-protein').count * 4);

  assert.equal(line(groceryList('river', 3, 1), 'water').count, 3);
  assert.equal(line(groceryList('river', 3, 6), 'water').count, 3);
  assert.equal(line(groceryList('river', 9, 6), 'water').count, 9);

  assert.equal(plannedGrillNights('ranch', 5), 5);
  assert.equal(plannedGrillNights('river', 5), 3);
  assert.equal(plannedGrillNights('lindon', 5), 2);
  assert.equal(plannedSmoresNights('river', 4), 2);
  assert.equal(plannedSmoresNights('lindon', 4), 1);
  assert.equal(plannedSmoresNights('lindon', 5), 2);
  assert.equal(line(groceryList('ranch', 4, 5), 'grill-protein').count, 20);
  assert.equal(line(groceryList('river', 4, 5), 'grill-protein').count, 12);
  assert.equal(line(groceryList('lindon', 4, 5), 'grill-protein').count, 8);

  assert.deepEqual(groupsOf('river'), ['coffee', 'breakfast', 'snacks', 'smores', 'grill']);
  assert.deepEqual(groupsOf('ranch'), ['grill', 'smores', 'breakfast', 'snacks', 'coffee']);
  assert.deepEqual(groupsOf('lindon'), ['snacks', 'breakfast', 'coffee', 'grill', 'smores']);
});

test('party size stays inside the published sleep count', () => {
  for (const house of HOUSES) {
    assert.equal(groceryList(house, 4, 2).sleeps, houseStay(house).sleeps);
    assert.equal(groceryList(house, 4, 2).clamped, false);
  }
  const lindon = groceryList('lindon', 40, 2);
  assert.equal(lindon.guests, houseStay('lindon').sleeps);
  assert.equal(lindon.clamped, true);
  assert.match(lindon.clampNote ?? '', /sleeps \(12\)/);
  assert.equal(line(lindon, 'eggs').count, 12 * 2 * 2);

  const long = groceryList('ranch', 4, 100);
  assert.equal(long.nights, OUTFITTER_MAX_NIGHTS);
  assert.equal(long.clamped, true);
  assert.equal(line(long, 'eggs').count, 4 * OUTFITTER_MAX_NIGHTS * 2);

  const empty = groceryList('river', Number.NaN, -3);
  assert.equal(empty.guests, 1);
  assert.equal(empty.nights, 1);
  assert.equal(empty.clamped, true);

  assert.match(groceryList('river', 4, 2).intro, /Vivian Park/);
  assert.match(groceryList('ranch', 4, 2).intro, /Lindon/);
  assert.match(groceryList('lindon', 2, 2).intro, /BYU/);
});

test('brief is a pasteable wish list in house order', () => {
  const brief = formatOutfitterBrief('The River House', ['sauna-cold-plunge', 'provo-fly-fishing'], 8, 3);
  assert.match(brief, /House: The River House/);
  assert.match(brief, /Party: 8 guests, 3 nights/);
  assert.match(brief, /Arrive 4:00 PM/);
  assert.match(brief, /Harmons/);
  assert.match(brief, new RegExp(OUTFITTER_HONESTY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const fly = brief.indexOf('Provo River Guided Fly-Fishing');
  const sauna = brief.indexOf('Après-Ski Sauna & Cold-Plunge Ritual');
  assert.ok(fly >= 0 && sauna > fly);
  assert.match(brief, /Paste this into your reserve note or a family group text\.$/);
  assert.equal(/adjusted/i.test(brief), false);

  const ranch = formatOutfitterBrief('The Ranch House', ['family-game-night', 'pergola-bbq'], 4, 2);
  assert.ok(ranch.indexOf('Pergola BBQ Night') < ranch.indexOf('Family Game Night'));
  assert.match(ranch, /S'mores/);

  const eggsOnly = formatOutfitterBrief('The Ranch House', ['pergola-bbq'], 4, 2, { groceryIds: ['eggs'] });
  assert.match(eggsOnly, /Eggs:/);
  assert.equal(/\bCoffee\b/.test(eggsOnly), false);
  assert.equal(eggsOnly.includes('Marshmallows'), false);

  const cleared = formatOutfitterBrief('The River House', ['provo-fly-fishing'], 1, 1, { groceryIds: [] });
  assert.match(cleared, /No grocery lines kept/);
  assert.match(cleared, /1 guest, 1 night/);

  const empty = formatOutfitterBrief('The Ranch House', [], 5, 2);
  assert.match(empty, /No experiences selected yet/);
  assert.match(empty, /Harmons grocery list/);

  const unknownId = formatOutfitterBrief('Lindon House', ['not-a-real-outing', 'lindon-aquatics'], 2, 2);
  assert.equal(unknownId.includes('not-a-real-outing'), false);
  assert.match(unknownId, /Lindon Aquatics Day Pass Planning/);

  const dupes = formatOutfitterBrief('The River House', ['provo-fly-fishing', 'provo-fly-fishing'], 2, 1);
  assert.equal(dupes.split('Provo River Guided Fly-Fishing').length - 1, 1);

  const over = formatOutfitterBrief('The Lindon House', [], 40, 2);
  assert.match(over, /12 guests/);
  assert.match(over, /sleeps \(12\)/);
  assert.match(over, /160 eggs|48 eggs/);
  assert.match(over, /48 eggs/);

  const loose = formatOutfitterBrief('A cabin', ['private-chef'], 100, 2);
  assert.match(loose, /Private Chef Dinner/);
  assert.match(loose, /40 guests/);
  assert.match(loose, /not tied to a published sleep count/);
  assert.equal(loose.includes('Arrive'), false);
  assert.match(loose, /160 eggs/);

  assert.equal(formatOutfitterBrief('   ', [], 2, 2).includes('House: Your house'), true);
  assert.equal(resolveOutfitterHouse('The Ranch House'), 'ranch');
  assert.equal(resolveOutfitterHouse('Lindon'), 'lindon');
  assert.equal(resolveOutfitterHouse('River'), 'river');
  assert.equal(resolveOutfitterHouse('Harmons at Riverwoods'), null);

  const prompt = outfitterNoraPrompt('The River House', ['provo-fly-fishing'], 4, 2);
  assert.match(prompt, /Do not invent prices/);
  assert.match(prompt, /Provo River Guided Fly-Fishing/);
});

test('guardrails reject prices, payment prompts, phones, and secrets', () => {
  const copy = outfitterPublicCopy();
  assert.deepEqual(outfitterViolations(copy), []);
  assert.equal(/guaranteed/i.test(copy), false);
  assert.equal(/\binstant/i.test(copy), false);
  assert.equal(/checkout/i.test(copy), false);
  assert.equal(/book now/i.test(copy), false);
  assert.equal(/instantly book/i.test(copy), false);
  assert.equal(/pay now/i.test(copy), false);
  assert.equal(copy.includes(String.fromCharCode(36)), false);

  assert.ok(outfitterViolations(`Total ${String.fromCharCode(36)}40`).includes('dollar'));
  assert.ok(outfitterViolations(['Book', 'now'].join(' ')).includes('book-now'));
  assert.ok(outfitterViolations(['Instantly', 'book'].join(' ')).includes('instantly-book'));
  assert.ok(outfitterViolations(['Pay', 'now'].join(' ')).includes('pay-now'));
  assert.ok(outfitterViolations('Call 801-555-0100 today').includes('phone'));
  assert.ok(outfitterViolations(['The wifi ', 'word'].join('pass')).includes('secret'));
  assert.ok(outfitterViolations(['door', 'code'].join(' ') + ' 4455').includes('secret'));

  const libSource = readFileSync(new URL('./outfitter-concierge.ts', import.meta.url), 'utf8');
  const uiSource = readFileSync(new URL('../components/OutfitterConcierge.tsx', import.meta.url), 'utf8');
  const production = `${libSource}\n${uiSource}`;
  assert.deepEqual(outfitterViolations(production), []);
  assert.equal(outfitterViolations('from ' + String.fromCharCode(36) + '{label}').includes('dollar'), false);
  assert.equal(/book now/i.test(production), false);
  assert.equal(/instantly book/i.test(production), false);
  assert.equal(/pay now/i.test(production), false);
  assert.equal(/password/i.test(production), false);
  assert.equal(/wifi|wi-fi/i.test(production), false);
  assert.equal(/door\s*code/i.test(production), false);
  assert.equal(/guaranteed/i.test(production), false);
  assert.match(uiSource, /data-bot="outfitter-concierge"/);
  assert.match(uiSource, /data-bot="outfitter-copy"/);
  assert.match(uiSource, /data-bot="outfitter-ask-nora"/);
  assert.match(uiSource, /Copy Concierge Wishlist/);
  assert.match(uiSource, /Ask Nora About These/);
  assert.match(uiSource, /outfitterConciergeEvent/);
  assert.match(libSource, /uml:open-concierge/);
  assert.match(libSource, /CustomEvent/);
  assert.equal(OUTFITTER_CONCIERGE_EVENT, 'uml:open-concierge');

  const event = outfitterConciergeEvent('Hello from the wish list');
  assert.equal(event.type, 'uml:open-concierge');
  assert.equal(event.detail.prompt, 'Hello from the wish list');
});
