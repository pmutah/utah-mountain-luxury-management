import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MorningCoffeeGuide } from '../components/MorningCoffeeGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  CAPTAIN_LIMIT,
  COCOA_PACKETS_PER_CHILD,
  COFFEE_DRINKERS_PER_CREAMER,
  DRINK_COUNT_MAX,
  GUESTS_PER_PASTRY_DOZEN,
  HOT_DRINKS_PER_MILK_CARTON,
  MORNING_COFFEE_STORAGE_PREFIX,
  MORNING_HOUSES,
  MORNING_PLANS,
  MORNING_SEASONS,
  MORNING_SHEET_HEADING,
  MORNING_SUNDAY_NOTICE,
  MUGS_PER_BREW_BATCH,
  MUGS_PER_GROUND_CUP,
  TEA_BAGS_PER_GUEST,
  clampDrinkCount,
  createMorningCoffee,
  estimateMorningSupplies,
  loadMorningCoffee,
  morningCoffeeStorageKey,
  morningScope,
  morningSleeps,
  planMorningCoffee,
  resetMorningCoffee,
  sanitizeMorningText,
  saveMorningCoffee,
  seasonFromMonth,
  textViolations,
  type MorningCoffeePlan,
  type MorningCoffeeStorage,
  type MorningHouse,
  type MorningPlan,
  type MorningSeason,
} from './morning-coffee.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const DOLLAR = String.fromCharCode(36);
const PHONE = ['801', '555', '0199'].join('-');

class MemoryStore implements MorningCoffeeStorage {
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

function spoken(plan: MorningCoffeePlan): string {
  return [
    plan.sheet,
    plan.label,
    plan.corridorIntro,
    plan.secondaryTip,
    plan.pacing,
    plan.planCue,
    plan.seasonCue,
    plan.quietReminder,
    plan.customNote,
    ...plan.stationPieces.flatMap((piece) => [piece.title, piece.detail]),
    ...plan.stops.flatMap((stop) => [stop.label, stop.corridor, stop.query, stop.url, stop.honesty]),
  ].join('\n');
}

function page(props: { house?: MorningHouse; month?: number } = {}): string {
  return renderToStaticMarkup(createElement(MorningCoffeeGuide, props));
}

test('month maps to winter, summer, and shoulder', () => {
  const expected: Record<number, MorningSeason> = {
    1: 'winter',
    2: 'winter',
    3: 'winter',
    4: 'shoulder',
    5: 'shoulder',
    6: 'summer',
    7: 'summer',
    8: 'summer',
    9: 'shoulder',
    10: 'shoulder',
    11: 'shoulder',
    12: 'winter',
  };
  for (const month of Object.keys(expected).map(Number)) {
    assert.equal(seasonFromMonth(month), expected[month], String(month));
    assert.equal(planMorningCoffee({ month }).season, expected[month], String(month));
  }
  assert.equal(seasonFromMonth(undefined), 'shoulder');
  assert.equal(seasonFromMonth(0), 'shoulder');
  assert.equal(seasonFromMonth(13), 'shoulder');
  assert.equal(seasonFromMonth(1.5), 'shoulder');
  assert.equal(planMorningCoffee({ season: 'summer', month: 1 }).season, 'summer');
  assert.deepEqual(MORNING_SEASONS, ['winter', 'summer', 'shoulder']);
});

test('headcount quantities clamp and follow the cup ratios', () => {
  assert.equal(DRINK_COUNT_MAX, 40);
  assert.equal(MUGS_PER_GROUND_CUP, 8);
  assert.equal(MUGS_PER_BREW_BATCH, 10);
  assert.equal(TEA_BAGS_PER_GUEST, 2);
  assert.equal(COCOA_PACKETS_PER_CHILD, 2);
  assert.equal(HOT_DRINKS_PER_MILK_CARTON, 8);
  assert.equal(COFFEE_DRINKERS_PER_CREAMER, 12);
  assert.equal(GUESTS_PER_PASTRY_DOZEN, 12);

  assert.equal(clampDrinkCount(-4), 0);
  assert.equal(clampDrinkCount(41), 40);
  assert.equal(clampDrinkCount(40), 40);
  assert.equal(clampDrinkCount(0), 0);
  assert.equal(clampDrinkCount(2.9), 2);
  assert.equal(clampDrinkCount('15'), 15);
  assert.equal(clampDrinkCount('15.5'), 0);
  assert.equal(clampDrinkCount('nope'), 0);
  assert.equal(clampDrinkCount(Number.NaN), 0);

  const counts = { regularCoffee: 17, decafOrTea: 3, hotCocoaKids: 5, craftSodaRun: 4 };
  const slow = estimateMorningSupplies(counts, 'slow_lodge_brunch');
  assert.equal(slow.groundCoffeeCups, 3);
  assert.equal(slow.teaBags, 6);
  assert.equal(slow.cocoaPackets, 10);
  assert.equal(slow.milkCartons, 4);
  assert.equal(slow.creamerCartons, 2);
  assert.equal(slow.pastryDozens, 3);
  assert.equal(slow.craftSodaEach, 4);
  assert.equal(slow.brewBatches, 2);

  const early = estimateMorningSupplies(counts, 'early_ski_or_trail');
  assert.equal(early.groundCoffeeCups, 4);
  assert.equal(early.brewBatches, 2);

  const none = estimateMorningSupplies(
    { regularCoffee: 0, decafOrTea: 0, hotCocoaKids: 0, craftSodaRun: 0 },
    'early_ski_or_trail',
  );
  assert.deepEqual(none, {
    groundCoffeeCups: 0,
    teaBags: 0,
    cocoaPackets: 0,
    milkCartons: 0,
    creamerCartons: 0,
    pastryDozens: 0,
    craftSodaEach: 0,
    brewBatches: 0,
  });

  const capped = planMorningCoffee({
    house: 'lindon',
    counts: { regularCoffee: 80, decafOrTea: -2, hotCocoaKids: 3.2, craftSodaRun: '9' },
  });
  assert.equal(capped.supplies.groundCoffeeCups, Math.ceil(DRINK_COUNT_MAX / MUGS_PER_GROUND_CUP));
  assert.deepEqual(capped.segments.map((segment) => segment.count), [40, 0, 3, 9]);
  assert.match(capped.sheet, /Cups of ground coffee: 5/);
  assert.doesNotMatch(capped.sheet, new RegExp(`\\${DOLLAR}`));
});

test('station copy stays on the published house', () => {
  const river = spoken(planMorningCoffee({ house: 'river', morningPlan: 'early_ski_or_trail', month: 1 }));
  const ranch = spoken(planMorningCoffee({ house: 'ranch', morningPlan: 'valley_bakery_run', month: 6 }));
  const lindon = spoken(planMorningCoffee({ house: 'lindon', morningPlan: 'sunday_quiet_morning', month: 10 }));
  const together = spoken(planMorningCoffee({ house: 'together', morningPlan: 'slow_lodge_brunch', month: 7 }));

  assert.match(river, /Main Lodge kitchen and great room/);
  assert.match(river, /Recreation Wing secondary kitchen/);
  assert.match(river, /Riverside morning grounds/);
  assert.match(river, /river frontage/);
  assert.match(river, /US-189/);
  assert.match(river, /Sundance/);
  assert.match(river, /Orem/);
  assert.match(river, /Heber/);
  assert.match(river, /Midway/);
  assert.match(river, /cozy/);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /casita/i);
  assert.doesNotMatch(river, /stone fireplace/i);

  assert.match(ranch, /Main floor kitchen and living room/);
  assert.match(ranch, /Detached casita/);
  assert.match(ranch, /kitchenette/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /Lindon/);
  assert.match(ranch, /Pleasant Grove/);
  assert.match(ranch, /Orem/);
  assert.match(ranch, /craft-soda|dirty-soda|dirty soda/i);
  assert.doesNotMatch(ranch, /sauna/i);
  assert.doesNotMatch(ranch, /riverfront|river frontage/i);
  assert.doesNotMatch(ranch, /EV charger/i);
  assert.doesNotMatch(ranch, /Recreation Wing/i);

  assert.match(lindon, /Kitchen and coffee station/);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /Covered front porch/);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /Pleasant Grove/);
  assert.match(lindon, /donut/i);
  assert.doesNotMatch(lindon, /hot tub/i);
  assert.doesNotMatch(lindon, /sauna/i);
  assert.doesNotMatch(lindon, /casita/i);
  assert.doesNotMatch(lindon, /Recreation Wing/i);

  assert.match(together, /Main Lodge kitchen and great room/);
  assert.match(together, /Detached casita/);
  assert.match(together, /Recreation Wing/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /Provo Canyon River House/);
  assert.doesNotMatch(together, /lindon/i);
  assert.doesNotMatch(together, /stone fireplace/i);
  assert.doesNotMatch(together, /Covered front porch/i);
  assert.deepEqual(morningScope('together'), ['river', 'ranch']);
  assert.equal(morningSleeps('river'), SLEEPS.river);
  assert.equal(morningSleeps('ranch'), SLEEPS.ranch);
  assert.equal(morningSleeps('lindon'), SLEEPS.lindon);
  assert.equal(morningSleeps('together'), SLEEPS_TOGETHER);

  for (const house of MORNING_HOUSES) {
    const anchor = house === 'together' ? 'river' : house;
    const plan = planMorningCoffee({ house, counts: { regularCoffee: 8, decafOrTea: 1, hotCocoaKids: 1, craftSodaRun: 1 } });
    assert.equal(plan.quietHours, quietHoursSentence(anchor));
    assert.equal(plan.quietClock, '10:00 PM \u2013 6:00 AM');
    assert.match(plan.quietReminder, /until quiet hours end/i);
    assert.equal(plan.sleeps, morningSleeps(house));
  }
});

test('the Sunday hours notice is on every sheet and Sunday morning stays in the house', () => {
  assert.match(MORNING_SUNDAY_NOTICE, /Sunday/);
  assert.match(MORNING_SUNDAY_NOTICE, /shorter hours/);
  assert.match(MORNING_SUNDAY_NOTICE, /Saturday evening/);
  assert.doesNotMatch(MORNING_SUNDAY_NOTICE, /\d{1,2}:\d{2}|\$|801-|435-/);

  for (const house of MORNING_HOUSES) {
    for (const morningPlan of MORNING_PLANS) {
      const plan = planMorningCoffee({ house, morningPlan });
      assert.equal(plan.sundayNotice, MORNING_SUNDAY_NOTICE);
      assert.match(plan.sheet, new RegExp(MORNING_SUNDAY_NOTICE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.equal(plan.sundayMorning, morningPlan === 'sunday_quiet_morning');
      assert.ok(plan.stops.length > 0, `${house} ${morningPlan}`);
    }
  }

  const sunday = planMorningCoffee({ house: 'ranch', morningPlan: 'sunday_quiet_morning' });
  assert.match(sunday.planCue, /Saturday evening/);
  assert.match(sunday.planCue, /drink at the house/i);
  const bakery = planMorningCoffee({ house: 'lindon', morningPlan: 'valley_bakery_run' });
  assert.equal(bakery.sundayMorning, false);
  assert.match(bakery.sheet, /Saturday evening/);
});

test('captain notes lose prices, phones, secrets, booking words, and cross-house amenities', () => {
  const priced = `${DOLLAR}18`;
  const river = sanitizeMorningText(`Walk the fenced yard then ${priced} and call ${PHONE}. Book now.`, 'river', 240);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /Book now/i);
  assert.equal(river.includes(DOLLAR), false);
  assert.equal(river.includes(PHONE), false);

  const ranch = sanitizeMorningText('Meet at the sauna on the riverfront near the EV charger. Instantly book.', 'ranch', 240);
  assert.doesNotMatch(ranch, /sauna|riverfront|EV charger|Instantly book/i);

  const lindon = sanitizeMorningText('hot tub and sauna. pay now. wifi password spruce. door code 4481.', 'lindon', 240);
  assert.doesNotMatch(lindon, /hot tub|sauna|pay now|wifi|password|door code/i);

  const together = sanitizeMorningText('Leave bags at the Lindon House. we will charge. rated 5 stars.', 'together', 240);
  assert.doesNotMatch(together, /lindon|we will charge|stars/i);

  assert.equal(sanitizeMorningText('Book now', 'river', 48), '');
  assert.equal(sanitizeMorningText('Thermoses by the door', 'ranch', 240), 'Thermoses by the door');
  assert.ok(textViolations('Book now', 'river').includes('booking'));
  assert.ok(textViolations(`Call ${PHONE}`, 'lindon').includes('phone'));
  assert.equal(sanitizeMorningText('A'.repeat(80), 'river', CAPTAIN_LIMIT).length, CAPTAIN_LIMIT);

  const sheet = planMorningCoffee({
    house: 'lindon',
    captainName: 'Book now Nora',
    customNote: `wifi password alpine ${priced} ${PHONE}`,
  });
  assert.doesNotMatch(sheet.sheet, /Book now|wifi|password|Instantly book|pay now/i);
  assert.equal(sheet.sheet.includes(DOLLAR), false);
  assert.equal(sheet.sheet.includes(PHONE), false);
  assert.match(sheet.sheet, /Captain: Nora/);
});

test('corridor links are map searches without phones, prices, addresses, or hours', () => {
  for (const house of MORNING_HOUSES) {
    for (const morningPlan of MORNING_PLANS as readonly MorningPlan[]) {
      const plan = planMorningCoffee({ house, morningPlan });
      for (const stop of plan.stops) {
        assert.match(stop.url, /^https:\/\/www\.google\.com\/maps\/search\/\?/);
        assert.match(stop.url, /(?:\?|&)api=1(?:&|$)/);
        assert.match(stop.url, /query=/);
        assert.equal(stop.query.includes(DOLLAR), false);
        assert.equal(/\d/.test(stop.query), false);
        assert.equal(stop.query.includes(PHONE.slice(0, 3)), false);
        assert.doesNotMatch(stop.label, /\d{1,2}:\d{2}|\bAM\b|\bPM\b|\$|star rating|menu/i);
        assert.doesNotMatch(stop.query, /\b(?:st|street|ave|avenue|rd|road)\b/i);
        assert.match(stop.honesty, /No hours/);
        assert.equal(stop.url.includes('143 '), false);
        assert.equal(stop.url.includes('270 '), false);
      }
      assert.doesNotMatch(plan.sheet, /Book now|Instantly book|pay now|we will charge/i);
      assert.equal(plan.sheet.includes(PHONE), false);
    }
  }
});

test('each house keeps its own morning sheet and ignores corrupt JSON', () => {
  const store = new MemoryStore();
  const river = createMorningCoffee({
    house: 'river',
    morningPlan: 'early_ski_or_trail',
    season: 'winter',
    counts: { regularCoffee: 6, decafOrTea: 2, hotCocoaKids: 1, craftSodaRun: 0 },
    captainName: 'Ada',
    customNote: 'Thermoses by the door',
  });
  const ranch = createMorningCoffee({
    house: 'ranch',
    morningPlan: 'valley_bakery_run',
    season: 'summer',
    counts: { regularCoffee: 2, decafOrTea: 0, hotCocoaKids: 0, craftSodaRun: 3 },
    captainName: 'Jules',
    customNote: 'Donuts for the lawn',
  });
  saveMorningCoffee(store, river);
  saveMorningCoffee(store, ranch);

  assert.equal(morningCoffeeStorageKey('river'), `${MORNING_COFFEE_STORAGE_PREFIX}:river`);
  assert.equal(morningCoffeeStorageKey('ranch'), 'uml-morning-coffee-v1:ranch');
  assert.notEqual(store.items.get(morningCoffeeStorageKey('river')), store.items.get(morningCoffeeStorageKey('ranch')));

  const loadedRiver = loadMorningCoffee(store, 'river', 7);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.draft.captainName, 'Ada');
  assert.equal(loadedRiver.draft.season, 'winter');
  assert.equal(loadedRiver.draft.morningPlan, 'early_ski_or_trail');
  assert.equal(loadedRiver.draft.counts.regularCoffee, 6);
  assert.equal(loadedRiver.draft.customNote, 'Thermoses by the door');

  const loadedRanch = loadMorningCoffee(store, 'ranch');
  assert.equal(loadedRanch.draft.captainName, 'Jules');
  assert.equal(loadedRanch.draft.counts.craftSodaRun, 3);

  const riverKey = morningCoffeeStorageKey('river');
  for (const raw of ['{', 'null', '[]', '{"v":2,"house":"river"}', '{"v":1,"house":"ranch","captainName":"Ada"}']) {
    store.items.set(riverKey, raw);
    const broken = loadMorningCoffee(store, 'river', 1);
    assert.equal(broken.saved, false);
    assert.equal(broken.draft.captainName, '');
    assert.equal(broken.draft.season, 'winter');
  }

  store.items.set(riverKey, 'x'.repeat(20001));
  assert.equal(loadMorningCoffee(store, 'river').saved, false);

  store.fail = true;
  assert.doesNotThrow(() => saveMorningCoffee(store, river));
  assert.equal(loadMorningCoffee(store, 'river').saved, false);
  assert.equal(resetMorningCoffee(store, 'river', 6).season, 'summer');

  store.fail = false;
  saveMorningCoffee(store, river);
  assert.equal(resetMorningCoffee(store, 'river', 8).captainName, '');
  assert.equal(store.items.has(riverKey), false);
  assert.equal(loadMorningCoffee(store, 'ranch').draft.captainName, 'Jules');
});

test('the guide renders for every house without booking language', () => {
  const lib = read('src', 'lib', 'morning-coffee.ts');
  const ui = read('src', 'components', 'MorningCoffeeGuide.tsx');
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /quietHoursSentence/);
  assert.match(lib, /from '\.\/house-stay'/);
  assert.doesNotMatch(lib, /10:00 PM/);
  assert.doesNotMatch(lib, /sleeps\s+\d+/i);
  assert.doesNotMatch(lib, /Book now|Instantly book|pay now|we will charge/);
  assert.doesNotMatch(ui, /Book now|Instantly book|pay now|we will charge/);
  assert.doesNotMatch(ui, /sleeps\s+\d+/i);
  assert.match(ui, /data-bot="morning-coffee-guide"/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /:focus-visible/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /window\.localStorage/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /var\(--uml-glacier\)/);

  const river = page({ house: 'river', month: 1 });
  const ranch = page({ house: 'ranch', month: 6 });
  const lindon = page({ house: 'lindon', month: 10 });
  const together = page({ house: 'together', month: 7 });
  const chooser = page({});

  for (const html of [river, ranch, lindon, together, chooser]) {
    assert.match(html, /data-bot="morning-coffee-guide"/);
    assert.match(html, /role="img"/);
    assert.match(html, /<title[^>]*>Drink mix breakdown/);
    assert.match(html, /var\(--uml-gold\)/);
    assert.match(html, /var\(--uml-glacier\)/);
    assert.match(html, /Copy Morning Sheet/);
    assert.match(html, /data-bot="morning-coffee-sunday"/);
    assert.match(html, /Saturday evening/);
    assert.match(html, new RegExp(MORNING_SHEET_HEADING.replace('&', '&amp;')));
    assert.doesNotMatch(html, /Book now|Instantly book|pay now|we will charge/i);
    assert.equal(html.includes(PHONE), false);
    assert.equal(html.includes(DOLLAR), false);
  }

  assert.match(river, /data-house="river"/);
  assert.match(river, /data-season="winter"/);
  assert.match(river, /data-month="1"/);
  assert.match(river, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(river, /Main Lodge kitchen and great room/);
  assert.doesNotMatch(river, /fenced yard/i);

  assert.match(ranch, /data-season="summer"/);
  assert.match(ranch, /Detached casita/);
  assert.doesNotMatch(ranch, /sauna|riverfront|river frontage|EV charger/i);

  assert.match(lindon, /data-season="shoulder"/);
  assert.match(lindon, /stone fireplace/);
  assert.doesNotMatch(lindon, /hot tub|sauna/i);

  assert.match(together, /data-house="together"/);
  assert.match(together, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));
  assert.match(together, /Recreation Wing/);
  assert.doesNotMatch(together, /lindon/i);

  assert.match(chooser, /data-house="river"/);
  assert.match(chooser, /data-bot="morning-house-lindon"/);
});
