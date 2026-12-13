import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BackyardGrillPlanner } from '../components/BackyardGrillPlanner.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  BACKYARD_GRILL_STORAGE_PREFIX,
  CAPTAIN_LIMIT,
  CLASSIC_BUNS_PER_ADULT,
  CLASSIC_BUNS_PER_KID,
  CLASSIC_MAINS_PER_ADULT,
  CLASSIC_MAINS_PER_KID,
  FAJITA_MAINS_PER_ADULT,
  FAJITA_MAINS_PER_KID,
  FAJITA_TORTILLAS_PER_GUEST,
  GRILL_CHECKS,
  GRILL_HOUSES,
  GRILL_MENUS,
  GRILL_ROLES,
  GRILL_SHEET_HEADING,
  GRILL_SUNDAY_NOTICE,
  GUESTS_PER_FOIL_SHEET,
  GUESTS_PER_ICE_BAG,
  GUESTS_PER_SIDE_TRAY,
  GUESTS_PER_TONG,
  GUESTS_PER_VEGGIE_SIDE_TRAY,
  MOUNTAIN_FOIL_PER_GUEST,
  SKEWERS_PER_GUEST,
  VEGGIE_PITAS_PER_GUEST,
  clampGrillCount,
  createBackyardGrill,
  emptyGrillSupplies,
  estimateGrillSupplies,
  grillScope,
  grillSleeps,
  grillStorageKey,
  loadBackyardGrill,
  planBackyardGrill,
  resetBackyardGrill,
  sanitizeGrillText,
  saveBackyardGrill,
  textViolations,
  type BackyardGrillPlan,
  type BackyardGrillStorage,
  type GrillHouse,
  type GrillMenuId,
} from './backyard-grill.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const DOLLAR = String.fromCharCode(36);
const PHONE = ['801', '555', '0199'].join('-');
const CLOCK = '10:00 PM \u2013 6:00 AM';

class MemoryStore implements BackyardGrillStorage {
  readonly items = new Map<string, string>();
  fail = false;

  getItem(key: string): string | null {
    if (this.fail) throw new Error('storage blocked');
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.fail) throw new Error('storage blocked');
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    if (this.fail) throw new Error('storage blocked');
    this.items.delete(key);
  }
}

function spoken(plan: BackyardGrillPlan): string {
  return [
    plan.sheet,
    plan.label,
    plan.stagingIntro,
    plan.groceryIntro,
    plan.fireSafety,
    plan.quietReminder,
    plan.checklistIntro,
    plan.overnightNote,
    plan.menuCue,
    plan.note,
    ...plan.staging.flatMap((piece) => [piece.title, piece.detail]),
    ...plan.stops.flatMap((stop) => [stop.label, stop.corridor, stop.query, stop.url, stop.honesty]),
    ...plan.roles.flatMap((role) => [role.label, role.name]),
    ...plan.checks.map((check) => check.label),
  ].join('\n');
}

function page(props: { house?: GrillHouse } = {}): string {
  return renderToStaticMarkup(createElement(BackyardGrillPlanner, props));
}

test('sleep caps come from SLEEPS and headcount clamps with an overnight reminder', () => {
  const lib = read('src', 'lib', 'backyard-grill.ts');
  const ui = read('src', 'components', 'BackyardGrillPlanner.tsx');
  assert.match(lib, /import \{ SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.match(lib, /quietHoursSentence/);
  assert.doesNotMatch(lib, /sleeps\s+\d+/i);
  assert.doesNotMatch(ui, /sleeps\s+\d+/i);
  assert.doesNotMatch(lib, /\b(?:12|20|22|42)\b/);
  assert.doesNotMatch(ui, /\b(?:12|20|22|42)\b/);
  assert.doesNotMatch(lib, /10:00 PM/);

  assert.equal(grillSleeps('river'), SLEEPS.river);
  assert.equal(grillSleeps('ranch'), SLEEPS.ranch);
  assert.equal(grillSleeps('lindon'), SLEEPS.lindon);
  assert.equal(grillSleeps('together'), SLEEPS_TOGETHER);
  assert.deepEqual(grillScope('together'), ['river', 'ranch']);
  assert.deepEqual(grillScope('lindon'), ['lindon']);

  assert.equal(clampGrillCount(-4, grillSleeps('river')), 0);
  assert.equal(clampGrillCount(2.9, grillSleeps('river')), 2);
  assert.equal(clampGrillCount('4', grillSleeps('river')), 4);
  assert.equal(clampGrillCount('4.5', grillSleeps('river')), 0);
  assert.equal(clampGrillCount('nope', grillSleeps('ranch')), 0);
  assert.equal(clampGrillCount(Number.NaN, grillSleeps('ranch')), 0);
  assert.equal(clampGrillCount(grillSleeps('lindon') + 3, grillSleeps('lindon')), SLEEPS.lindon);
  assert.equal(clampGrillCount(SLEEPS_TOGETHER + 4, grillSleeps('together')), SLEEPS_TOGETHER);

  const capped = planBackyardGrill({
    house: 'lindon',
    adults: SLEEPS.lindon + 9,
    kids: 0,
    menu: 'classic_burgers_dogs',
  });
  assert.equal(capped.adults, SLEEPS.lindon);
  assert.equal(capped.kids, 0);
  assert.equal(capped.sleeps, SLEEPS.lindon);
  assert.equal(capped.overOvernight, false);
  assert.match(capped.overnightNote, /fits the published overnight count/);
  assert.match(capped.overnightNote, new RegExp(String(SLEEPS.lindon)));
  assert.equal(capped.supplies.mainPortions, SLEEPS.lindon * CLASSIC_MAINS_PER_ADULT);

  const over = planBackyardGrill({
    house: 'lindon',
    adults: SLEEPS.lindon,
    kids: 1,
    menu: 'classic_burgers_dogs',
  });
  assert.equal(over.adults, SLEEPS.lindon);
  assert.equal(over.kids, 1);
  assert.equal(over.headcount, SLEEPS.lindon + 1);
  assert.equal(over.overOvernight, true);
  assert.match(over.overnightNote, /above the published overnight count/);
  assert.match(over.overnightNote, new RegExp(String(SLEEPS.lindon)));
  assert.match(over.sheet, /above the published overnight count/);
  assert.match(over.sheet, /Plan the plates for everyone eating/);

  const together = planBackyardGrill({ house: 'together', adults: SLEEPS_TOGETHER, kids: 1 });
  assert.equal(together.adults, SLEEPS_TOGETHER);
  assert.equal(together.kids, 1);
  assert.equal(together.sleeps, SLEEPS_TOGETHER);
  assert.equal(together.overOvernight, true);
  assert.match(together.overnightNote, new RegExp(String(SLEEPS_TOGETHER)));

  const fit = planBackyardGrill({ house: 'river', adults: 2, kids: 1 });
  assert.equal(fit.overOvernight, false);
  assert.equal(fit.sleeps, SLEEPS.river);
  assert.match(fit.overnightNote, new RegExp(String(SLEEPS.river)));
});

test('portion counts scale and never include a price', () => {
  const adults = 4;
  const kids = 2;
  const people = adults + kids;
  const classic = estimateGrillSupplies(adults, kids, 'classic_burgers_dogs');
  assert.equal(classic.bunsOrTortillas, adults * CLASSIC_BUNS_PER_ADULT + kids * CLASSIC_BUNS_PER_KID);
  assert.equal(classic.mainPortions, adults * CLASSIC_MAINS_PER_ADULT + kids * CLASSIC_MAINS_PER_KID);
  assert.equal(classic.foilSheets, Math.ceil(people / GUESTS_PER_FOIL_SHEET));
  assert.equal(classic.tongs, Math.ceil(people / GUESTS_PER_TONG));
  assert.equal(classic.skewers, 0);
  assert.equal(classic.iceBags, Math.ceil(people / GUESTS_PER_ICE_BAG));
  assert.equal(classic.fuelChecks, 1);
  assert.equal(classic.sideDishTrays, Math.ceil(people / GUESTS_PER_SIDE_TRAY));

  const doubled = estimateGrillSupplies(adults * 2, kids * 2, 'classic_burgers_dogs');
  assert.equal(doubled.bunsOrTortillas, classic.bunsOrTortillas * 2);
  assert.equal(doubled.mainPortions, classic.mainPortions * 2);
  assert.equal(doubled.iceBags, classic.iceBags * 2);
  assert.equal(doubled.sideDishTrays, classic.sideDishTrays * 2);
  assert.equal(doubled.tongs, Math.ceil((people * 2) / GUESTS_PER_TONG));
  assert.equal(doubled.fuelChecks, 1);

  const mountain = estimateGrillSupplies(adults, kids, 'mountain_steak_trout');
  const mountainDouble = estimateGrillSupplies(adults * 2, kids * 2, 'mountain_steak_trout');
  assert.equal(mountain.bunsOrTortillas, 0);
  assert.equal(mountain.mainPortions, people);
  assert.equal(mountain.foilSheets, people * MOUNTAIN_FOIL_PER_GUEST);
  assert.equal(mountain.skewers, 0);
  assert.equal(mountainDouble.foilSheets, mountain.foilSheets * 2);
  assert.equal(mountainDouble.mainPortions, mountain.mainPortions * 2);

  const fajita = estimateGrillSupplies(adults, kids, 'grilled_fajita_taco');
  const fajitaDouble = estimateGrillSupplies(adults * 2, kids * 2, 'grilled_fajita_taco');
  assert.equal(fajita.bunsOrTortillas, people * FAJITA_TORTILLAS_PER_GUEST);
  assert.equal(fajita.mainPortions, adults * FAJITA_MAINS_PER_ADULT + kids * FAJITA_MAINS_PER_KID);
  assert.equal(fajita.skewers, people * SKEWERS_PER_GUEST);
  assert.equal(fajitaDouble.bunsOrTortillas, fajita.bunsOrTortillas * 2);
  assert.equal(fajitaDouble.mainPortions, fajita.mainPortions * 2);
  assert.equal(fajitaDouble.skewers, fajita.skewers * 2);

  const veggie = estimateGrillSupplies(adults, kids, 'veggie_mediterranean');
  assert.equal(veggie.bunsOrTortillas, people * VEGGIE_PITAS_PER_GUEST);
  assert.equal(veggie.mainPortions, people);
  assert.equal(veggie.skewers, people * SKEWERS_PER_GUEST);
  assert.equal(veggie.sideDishTrays, Math.ceil(people / GUESTS_PER_VEGGIE_SIDE_TRAY));
  assert.ok(veggie.sideDishTrays > classic.sideDishTrays);

  for (const menu of GRILL_MENUS) {
    assert.deepEqual(estimateGrillSupplies(0, 0, menu), emptyGrillSupplies());
    assert.deepEqual(estimateGrillSupplies(-2, Number.NaN, menu), emptyGrillSupplies());
  }

  const planned = planBackyardGrill({
    house: 'ranch',
    adults,
    kids,
    menu: 'classic_burgers_dogs',
    note: `Total ${DOLLAR}40`,
  });
  assert.match(planned.sheet, new RegExp(`Main portions: ${classic.mainPortions}`));
  assert.match(planned.sheet, /Buns or tortillas:/);
  assert.match(planned.sheet, /Foil sheets:/);
  assert.match(planned.sheet, /Tongs:/);
  assert.match(planned.sheet, /Skewers: 0/);
  assert.match(planned.sheet, /Ice bags:/);
  assert.match(planned.sheet, /Propane or fuel checks: 1/);
  assert.match(planned.sheet, /Side-dish trays:/);
  assert.match(planned.sheet, /No prices/i);
  assert.equal(planned.sheet.includes(DOLLAR), false);
  assert.equal(planned.note, 'Total');
  assert.equal(JSON.stringify(planned.supplies).includes(DOLLAR), false);
});

test('staging stays on the published house and together excludes Lindon', () => {
  const river = spoken(planBackyardGrill({ house: 'river', adults: 4, kids: 2, menu: 'mountain_steak_trout' }));
  const ranch = spoken(planBackyardGrill({ house: 'ranch', adults: 4, kids: 2, menu: 'classic_burgers_dogs' }));
  const lindon = spoken(planBackyardGrill({ house: 'lindon', adults: 4, kids: 2, menu: 'grilled_fajita_taco' }));
  const together = spoken(planBackyardGrill({ house: 'together', adults: 6, kids: 2, menu: 'veggie_mediterranean' }));

  assert.equal(planBackyardGrill({ house: 'river' }).staging.length, 3);
  assert.equal(planBackyardGrill({ house: 'ranch' }).staging.length, 3);
  assert.equal(planBackyardGrill({ house: 'lindon' }).staging.length, 3);
  assert.equal(planBackyardGrill({ house: 'together' }).staging.length, 6);

  assert.match(river, /Main Lodge kitchen/);
  assert.match(river, /Recreation Wing kitchen staging/);
  assert.match(river, /river frontage/i);
  assert.match(river, /riverside/i);
  assert.match(river, /moving river water/i);
  assert.match(river, /watch kids near the bank/i);
  assert.match(river, /canyon wildlife/i);
  assert.match(river, /Provo Canyon River House/);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /fenced lawn/i);
  assert.doesNotMatch(river, /casita/i);
  assert.doesNotMatch(river, /Utah Mountain Ranch/);
  assert.doesNotMatch(river, /barbecue grill/i);
  assert.doesNotMatch(river, /covered front porch/i);

  assert.match(ranch, /main floor kitchen/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /kitchenette/i);
  assert.match(ranch, /fenced lawn/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /timber pergola/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /glass/i);
  assert.match(ranch, /Utah Mountain Ranch/);
  assert.doesNotMatch(ranch, /\bsauna\b/i);
  assert.doesNotMatch(ranch, /riverfront|river frontage/i);
  assert.doesNotMatch(ranch, /moving river water/i);
  assert.doesNotMatch(ranch, /EV charger/i);
  assert.doesNotMatch(ranch, /Recreation Wing/i);
  assert.doesNotMatch(ranch, /Main Lodge/i);
  assert.doesNotMatch(ranch, /canyon wildlife/i);

  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /covered front porch/i);
  assert.match(lindon, /kitchen and coffee station/i);
  assert.match(lindon, /coffee and tea station/i);
  assert.match(lindon, /Lindon House/);
  assert.doesNotMatch(lindon, /hot tub/i);
  assert.doesNotMatch(lindon, /\bsauna\b/i);
  assert.doesNotMatch(lindon, /casita/i);
  assert.doesNotMatch(lindon, /Recreation Wing/i);
  assert.doesNotMatch(lindon, /river frontage|riverfront/i);
  assert.doesNotMatch(lindon, /Main Lodge/i);

  assert.match(together, /Main Lodge kitchen/);
  assert.match(together, /Recreation Wing/);
  assert.match(together, /detached casita/i);
  assert.match(together, /timber pergola/i);
  assert.match(together, /fenced lawn/i);
  assert.match(together, /Provo Canyon River House/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /River House \+ Utah Mountain Ranch/);
  assert.match(together, /moving river water/i);
  assert.doesNotMatch(together, /lindon/i);
  assert.doesNotMatch(together, /barbecue grill/i);
  assert.doesNotMatch(together, /covered front porch/i);
  assert.doesNotMatch(together, /\bsauna\b/i);
  assert.doesNotMatch(together, /EV charger/i);

  for (const house of GRILL_HOUSES) {
    const text = spoken(planBackyardGrill({ house, adults: 3, kids: 1 }));
    assert.doesNotMatch(text, /\bsauna\b/i);
    assert.doesNotMatch(text, /EV charger/i);
    assert.equal(text.includes(DOLLAR), false);
    assert.equal(text.includes(PHONE), false);
  }
});

test('fire safety and quiet hours are on every cookout', () => {
  for (const house of GRILL_HOUSES) {
    const plan = planBackyardGrill({ house, adults: 3, kids: 1, menu: 'classic_burgers_dogs' });
    const anchor = house === 'together' ? 'river' : house;
    assert.equal(plan.quietHours.includes(quietHoursSentence(anchor)), true);
    if (house === 'together') assert.equal(plan.quietHours.includes(quietHoursSentence('ranch')), true);
    assert.equal(plan.quietClock, CLOCK);
    assert.match(plan.fireSafety, /UtahFireInfo\.gov/);
    assert.match(plan.fireSafety, /canyon and county fire restrictions/i);
    assert.match(plan.fireSafety, /open charcoal or outdoor flames/i);
    assert.match(plan.fireSafety, /propane/i);
    assert.match(plan.fireSafety, /valves/i);
    assert.match(plan.fireSafety, /safe clearance/i);
    assert.match(plan.fireSafety, /timber/i);
    assert.match(plan.fireSafety, /porch siding/i);
    assert.match(plan.fireSafety, /fully cooled ash/i);
    assert.match(plan.fireSafety, /metal containers/i);
    assert.match(plan.quietReminder, /outdoor cooking and music/i);
    assert.match(plan.quietReminder, new RegExp(CLOCK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(plan.checklistIntro, /Pre-grill and post-grill/i);
    assert.match(plan.checklistIntro, /propane valve off/i);
    assert.match(plan.checklistIntro, /lid closed/i);
    assert.match(plan.checklistIntro, /wildlife food put away/i);
    assert.match(plan.sheet, /UtahFireInfo\.gov/);
    assert.match(plan.sheet, new RegExp(CLOCK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(plan.sheet, /Propane valve off: not yet/);
    assert.match(plan.sheet, /Lid closed: not yet/);
    assert.match(plan.sheet, /Wildlife food and trash put away: not yet/);
    assert.equal(plan.sheet.includes(DOLLAR), false);
    assert.doesNotMatch(plan.sheet, /Book now|Instantly book|pay now|we will charge/i);
  }
});

test('captain notes lose phones, prices, codes, and booking words', () => {
  const priced = `${DOLLAR}18`;
  const river = sanitizeGrillText(`Walk the fenced yard then ${priced} and call ${PHONE}. Book now.`, 'river', 240);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /Book now/i);
  assert.equal(river.includes(DOLLAR), false);
  assert.equal(river.includes(PHONE), false);

  const ranch = sanitizeGrillText('Meet at the sauna on the riverfront near the EV charger. Instantly book.', 'ranch', 240);
  assert.doesNotMatch(ranch, /sauna|riverfront|EV charger|Instantly book/i);

  const lindon = sanitizeGrillText('hot tub and sauna. pay now. wifi password spruce. door code 4481.', 'lindon', 240);
  assert.doesNotMatch(lindon, /hot tub|sauna|pay now|wifi|password|door code|4481/i);

  const together = sanitizeGrillText("Leave bags at the Lindon House. we will charge. rated 5 stars.", 'together', 240);
  assert.doesNotMatch(together, /lindon|we will charge|stars/i);

  const emailed = sanitizeGrillText('ada@example.com', 'river', CAPTAIN_LIMIT);
  assert.equal(emailed, '');
  assert.equal(sanitizeGrillText('Book now', 'river', CAPTAIN_LIMIT), '');
  assert.equal(sanitizeGrillText('Foil in the kitchen drawer', 'ranch', 240), 'Foil in the kitchen drawer');
  assert.equal(sanitizeGrillText('A'.repeat(80), 'river', CAPTAIN_LIMIT).length, CAPTAIN_LIMIT);

  assert.ok(textViolations('Book now', 'river').includes('booking'));
  assert.ok(textViolations(`Call ${PHONE}`, 'lindon').includes('phone'));
  assert.ok(textViolations(priced, 'ranch').includes('price'));
  assert.ok(textViolations('12 dollars', 'river').includes('price'));
  assert.ok(textViolations('ada@example.com', 'together').includes('email'));
  assert.ok(textViolations('wifi password', 'lindon').includes('secret'));
  assert.ok(textViolations('door code 4481', 'ranch').includes('secret'));
  assert.ok(textViolations('fenced yard', 'river').includes('cross-house'));
  assert.ok(textViolations('rated 5 stars', 'ranch').includes('rating'));
  assert.ok(textViolations('Lindon House', 'together').includes('cross-house'));

  const sheet = planBackyardGrill({
    house: 'lindon',
    adults: 2,
    kids: 1,
    roles: { grill_captain: { name: `Book now Nora ${PHONE}`, ready: true } },
    checks: { propane_valve_off: true, lid_closed: true },
    note: `wifi password alpine ${priced} ada@example.com door code 4481`,
  });
  assert.equal(sheet.roles[0]?.name, 'Nora');
  assert.equal(sheet.roles[0]?.ready, true);
  assert.match(sheet.sheet, /Grill captain: Nora \(ready\)/);
  assert.match(sheet.sheet, /Propane valve off: yes/);
  assert.match(sheet.sheet, /Lid closed: yes/);
  assert.doesNotMatch(sheet.sheet, /Book now|wifi|password|door code|4481|ada@example|Instantly book|pay now|we will charge/i);
  assert.equal(sheet.sheet.includes(DOLLAR), false);
  assert.equal(sheet.sheet.includes(PHONE), false);
  assert.deepEqual(GRILL_ROLES, [
    'grill_captain',
    'salad_and_sides',
    'buns_and_condiments',
    'drinks_and_ice',
    'cleanup_and_valve_check',
  ]);
  assert.deepEqual(GRILL_CHECKS, ['propane_valve_off', 'lid_closed', 'wildlife_food_put_away', 'quiet_hours_by_10']);
});

test('grocery links are map searches with the Sunday hours note', () => {
  assert.match(GRILL_SUNDAY_NOTICE, /Sunday/);
  assert.match(GRILL_SUNDAY_NOTICE, /shorten hours/);
  assert.match(GRILL_SUNDAY_NOTICE, /Utah Valley/);
  assert.match(GRILL_SUNDAY_NOTICE, /Heber/);
  assert.doesNotMatch(GRILL_SUNDAY_NOTICE, /\d{1,2}:\d{2}|801-|435-/);
  assert.equal(GRILL_SUNDAY_NOTICE.includes(DOLLAR), false);

  for (const house of GRILL_HOUSES) {
    for (const menu of GRILL_MENUS as readonly GrillMenuId[]) {
      const plan = planBackyardGrill({ house, menu, adults: 2, kids: 1 });
      assert.equal(plan.sundayNotice, GRILL_SUNDAY_NOTICE);
      assert.match(plan.sheet, /Sunday/);
      assert.match(plan.groceryIntro, /Utah Valley/);
      assert.match(plan.groceryIntro, /Heber/);
      assert.match(plan.groceryIntro, /price/i);
      assert.match(plan.groceryIntro, /phone number/i);
      assert.equal(plan.stops.length, 4);
      assert.ok(plan.stops.some((stop) => /Utah Valley/i.test(stop.corridor) && /grocery/i.test(stop.label)));
      assert.ok(plan.stops.some((stop) => /Utah Valley/i.test(stop.label) && /butcher/i.test(stop.label)));
      assert.ok(plan.stops.some((stop) => /Heber/i.test(stop.corridor) && /grocery/i.test(stop.label)));
      assert.ok(plan.stops.some((stop) => /Heber/i.test(stop.label) && /butcher/i.test(stop.label)));
      for (const stop of plan.stops) {
        assert.match(stop.url, /^https:\/\/www\.google\.com\/maps\/search\/\?/);
        assert.match(stop.url, /(?:\?|&)api=1(?:&|$)/);
        assert.match(stop.url, /query=/);
        assert.equal(/\d/.test(stop.query), false);
        assert.equal(stop.query.includes(DOLLAR), false);
        assert.equal(stop.query.includes(PHONE.slice(0, 3)), false);
        assert.doesNotMatch(stop.query, /\b(?:st|street|ave|avenue|rd|road)\b/i);
        assert.match(stop.honesty, /No phone number and no price/);
      }
      assert.equal(plan.sheet.includes(DOLLAR), false);
      assert.doesNotMatch(plan.sheet, /Book now|Instantly book|pay now|we will charge/i);
    }
  }
});

test('each house keeps its own sheet and ignores corrupt JSON', () => {
  const store = new MemoryStore();
  const river = createBackyardGrill({
    house: 'river',
    menu: 'mountain_steak_trout',
    adults: 6,
    kids: 2,
    roles: {
      grill_captain: { name: 'Ada', ready: true },
      salad_and_sides: { name: 'Bo', ready: false },
    },
    checks: { propane_valve_off: true, wildlife_food_put_away: true },
    note: 'Foil in the kitchen drawer',
  });
  const ranch = createBackyardGrill({
    house: 'ranch',
    menu: 'veggie_mediterranean',
    adults: 3,
    kids: 1,
    roles: { drinks_and_ice: { name: 'Jules', ready: true } },
    note: 'Ice in the cooler',
  });
  saveBackyardGrill(store, river);
  saveBackyardGrill(store, ranch);

  assert.equal(grillStorageKey('river'), `${BACKYARD_GRILL_STORAGE_PREFIX}:river`);
  assert.equal(grillStorageKey('ranch'), 'uml-backyard-grill-v1:ranch');
  assert.equal(grillStorageKey('lindon'), 'uml-backyard-grill-v1:lindon');
  assert.equal(grillStorageKey('together'), 'uml-backyard-grill-v1:together');
  assert.notEqual(store.items.get(grillStorageKey('river')), store.items.get(grillStorageKey('ranch')));

  const loadedRiver = loadBackyardGrill(store, 'river');
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.draft.menu, 'mountain_steak_trout');
  assert.equal(loadedRiver.draft.adults, 6);
  assert.equal(loadedRiver.draft.kids, 2);
  assert.equal(loadedRiver.draft.roles.grill_captain.name, 'Ada');
  assert.equal(loadedRiver.draft.roles.grill_captain.ready, true);
  assert.equal(loadedRiver.draft.roles.salad_and_sides.name, 'Bo');
  assert.equal(loadedRiver.draft.roles.salad_and_sides.ready, false);
  assert.equal(loadedRiver.draft.checks.propane_valve_off, true);
  assert.equal(loadedRiver.draft.checks.wildlife_food_put_away, true);
  assert.equal(loadedRiver.draft.checks.lid_closed, false);
  assert.equal(loadedRiver.draft.note, 'Foil in the kitchen drawer');

  const loadedRanch = loadBackyardGrill(store, 'ranch');
  assert.equal(loadedRanch.saved, true);
  assert.equal(loadedRanch.draft.menu, 'veggie_mediterranean');
  assert.equal(loadedRanch.draft.roles.drinks_and_ice.name, 'Jules');
  assert.equal(loadedRanch.draft.roles.drinks_and_ice.ready, true);
  assert.equal(loadedRanch.draft.note, 'Ice in the cooler');

  const riverKey = grillStorageKey('river');
  for (const raw of ['{', 'null', '[]', '"river"', '{"v":2,"house":"river"}', '{"v":1,"house":"ranch","note":"Ada"}']) {
    store.items.set(riverKey, raw);
    const broken = loadBackyardGrill(store, 'river');
    assert.equal(broken.saved, false, raw);
    assert.equal(broken.draft.note, '');
    assert.equal(broken.draft.adults, 0);
    assert.equal(broken.draft.menu, 'classic_burgers_dogs');
  }

  store.items.set(riverKey, 'x'.repeat(100000));
  assert.equal(loadBackyardGrill(store, 'river').saved, false);

  store.fail = true;
  assert.doesNotThrow(() => saveBackyardGrill(store, river));
  assert.equal(loadBackyardGrill(store, 'river').saved, false);
  assert.equal(resetBackyardGrill(store, 'river').adults, 0);

  store.fail = false;
  saveBackyardGrill(store, river);
  assert.equal(resetBackyardGrill(store, 'river').roles.grill_captain.name, '');
  assert.equal(store.items.has(riverKey), false);
  assert.equal(loadBackyardGrill(store, 'ranch').draft.roles.drinks_and_ice.name, 'Jules');
});

test('the planner renders for every house without booking language', () => {
  const ui = read('src', 'components', 'BackyardGrillPlanner.tsx');
  assert.match(ui, /export type BackyardGrillPlannerProps = \{ house\?: HouseId \| 'together' \}/);
  assert.match(ui, /export function BackyardGrillPlanner/);
  assert.match(ui, /data-bot="backyard-grill-planner"/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /:focus-visible/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /window\.localStorage/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /var\(--uml-glacier\)/);
  assert.match(ui, /Copy Cookout Sheet/);
  assert.doesNotMatch(ui, /Book now|Instantly book|pay now|we will charge/);
  assert.doesNotMatch(ui, /sleeps\s+\d+/i);

  const river = page({ house: 'river' });
  const ranch = page({ house: 'ranch' });
  const lindon = page({ house: 'lindon' });
  const together = page({ house: 'together' });
  const chooser = page({});

  for (const html of [river, ranch, lindon, together, chooser]) {
    assert.match(html, /data-bot="backyard-grill-planner"/);
    assert.match(html, /role="img"/);
    assert.match(html, /<title[^>]*>Cookout readiness and plate mix/);
    assert.match(html, /var\(--uml-gold\)/);
    assert.match(html, /var\(--uml-glacier\)/);
    assert.match(html, /Copy Cookout Sheet/);
    assert.match(html, />Reset</);
    assert.match(html, /data-bot="backyard-grill-sunday"/);
    assert.match(html, /shorten hours/);
    assert.match(html, /UtahFireInfo\.gov/);
    assert.match(html, /10:00 PM/);
    assert.match(html, /6:00 AM/);
    assert.match(html, /Grill captain/);
    assert.match(html, /Salad and sides/);
    assert.match(html, /Buns and condiments/);
    assert.match(html, /Drinks and ice/);
    assert.match(html, /Cleanup and valve check/);
    assert.match(html, /Propane valve off/);
    assert.match(html, /Lid closed/);
    assert.match(html, /Wildlife food/);
    assert.match(html, /Open map search/);
    assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?/);
    assert.match(html, new RegExp(GRILL_SHEET_HEADING));
    assert.doesNotMatch(html, /Book now|Instantly book|pay now|we will charge/i);
    assert.equal(html.includes(PHONE), false);
    assert.equal(html.includes(DOLLAR), false);
  }

  assert.match(river, /data-house="river"/);
  assert.match(river, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(river, /data-over="no"/);
  assert.match(river, /Main Lodge kitchen/);
  assert.match(river, /Recreation Wing kitchen staging/);
  assert.match(river, /moving river water/);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /data-bot="backyard-grill-house-lindon"/);

  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, new RegExp(`data-sleeps="${SLEEPS.ranch}"`));
  assert.match(ranch, /Detached casita prep hub|detached casita/i);
  assert.match(ranch, /timber pergola/i);
  assert.doesNotMatch(ranch, /sauna|riverfront|river frontage|EV charger/i);

  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, new RegExp(`data-sleeps="${SLEEPS.lindon}"`));
  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /covered front porch/i);
  assert.doesNotMatch(lindon, /hot tub|sauna/i);

  assert.match(together, /data-house="together"/);
  assert.match(together, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));
  assert.match(together, /Recreation Wing/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.doesNotMatch(together, /lindon/i);

  assert.match(chooser, /data-house="river"/);
  assert.match(chooser, /data-bot="backyard-grill-house-lindon"/);
  assert.match(chooser, /data-bot="backyard-grill-house-ranch"/);
  assert.match(chooser, /data-bot="backyard-grill-menu-classic_burgers_dogs"/);
  assert.match(chooser, /Adults/);
  assert.match(chooser, /Kids/);
});
