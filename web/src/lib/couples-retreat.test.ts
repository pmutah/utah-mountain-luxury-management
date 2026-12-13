import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CouplesRetreatGuide } from '../components/CouplesRetreatGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  COUPLES_HOUSES,
  COUPLES_HOUSE_LABEL,
  COUPLES_RETREAT_STORAGE_PREFIX,
  COUPLES_SEASONS,
  COUPLES_SHEET_HEADING,
  COUPLES_STORAGE_MAX,
  COUPLES_SUNDAY_NOTICE,
  COUPLES_THEMES,
  couplesCopyIssues,
  couplesRetreatStorageKey,
  couplesSleeps,
  createCouplesRetreat,
  loadCouplesRetreat,
  planCouplesRetreat,
  resetCouplesRetreat,
  sanitizeCouplesText,
  saveCouplesRetreat,
  seasonFromMonth,
  type CouplesHouse,
  type CouplesPlan,
  type CouplesRetreatStorage,
  type CouplesSeason,
} from './couples-retreat.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const DOLLAR = String.fromCharCode(36);
const PHONE = ['801', '555', '0199'].join('-');
const QUIET_CLOCK = `10:00 PM ${String.fromCharCode(0x2013)} 6:00 AM`;

class MemoryStore implements CouplesRetreatStorage {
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

function spoken(plan: CouplesPlan): string {
  return [
    plan.sheet,
    plan.label,
    plan.milestone,
    plan.note,
    plan.quietHours,
    plan.quietClock,
    ...plan.capacity,
    ...plan.highlights,
    ...plan.days.flatMap((day) => [day.title, day.body]),
    ...plan.checklist.flatMap((item) => [item.label, item.detail]),
    ...plan.stops.flatMap((stop) => [stop.label, stop.query, stop.url, stop.honesty]),
  ].join('\n');
}

function page(props: { house?: CouplesHouse; month?: number } = {}): string {
  return renderToStaticMarkup(createElement(CouplesRetreatGuide, props));
}

function everyPlan(house: CouplesHouse, check: (plan: CouplesPlan) => void): void {
  for (const theme of COUPLES_THEMES) {
    for (const season of COUPLES_SEASONS) {
      const plan = planCouplesRetreat({ house, theme, season, milestone: 'Anniversary', note: 'Sunset photos' });
      assert.deepEqual(couplesCopyIssues(plan), [], `${house} ${theme} ${season}`);
      check(plan);
    }
  }
}

test('month maps to winter, spring, summer, and autumn', () => {
  const expected: Record<number, CouplesSeason> = {
    1: 'winter',
    2: 'winter',
    3: 'spring',
    4: 'spring',
    5: 'spring',
    6: 'summer',
    7: 'summer',
    8: 'summer',
    9: 'autumn',
    10: 'autumn',
    11: 'autumn',
    12: 'winter',
  };
  for (const month of Object.keys(expected).map(Number)) {
    assert.equal(seasonFromMonth(month), expected[month], String(month));
    assert.equal(planCouplesRetreat({ month }).season, expected[month], String(month));
  }
  assert.equal(seasonFromMonth(undefined), 'autumn');
  assert.equal(seasonFromMonth(0), 'autumn');
  assert.equal(seasonFromMonth(13), 'autumn');
  assert.equal(seasonFromMonth(1.5), 'autumn');
  assert.equal(planCouplesRetreat({ season: 'summer', month: 1 }).season, 'summer');
  assert.deepEqual(COUPLES_SEASONS, ['winter', 'spring', 'summer', 'autumn']);
});

test('sleep counts are read from SLEEPS and SLEEPS_TOGETHER', () => {
  const lib = read('src', 'lib', 'couples-retreat.ts');
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(couplesSleeps('river'), SLEEPS.river);
  assert.equal(couplesSleeps('ranch'), SLEEPS.ranch);
  assert.equal(couplesSleeps('lindon'), SLEEPS.lindon);
  assert.equal(couplesSleeps('together'), SLEEPS_TOGETHER);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /from '\.\/house-stay'/);
  assert.doesNotMatch(lib, /sleeps\s+\d+/i);
  assert.doesNotMatch(lib, /10:00 PM/);
  assert.doesNotMatch(lib, /4:00 PM/);
  assert.doesNotMatch(lib, /11:00 AM/);
  for (const house of COUPLES_HOUSES) {
    const plan = planCouplesRetreat({ house });
    assert.equal(plan.sleeps, couplesSleeps(house));
    assert.match(plan.sheet, new RegExp(String(couplesSleeps(house))));
  }
  const together = planCouplesRetreat({ house: 'together' });
  assert.match(together.sheet, new RegExp(`The Provo Canyon River House sleeps ${SLEEPS.river}`));
  assert.match(together.sheet, new RegExp(`Utah Mountain Ranch sleeps ${SLEEPS.ranch}`));
  assert.match(together.sheet, new RegExp(`Together they sleep ${SLEEPS_TOGETHER}`));
});

test('river plans stay on the river house', () => {
  const winter = planCouplesRetreat({ house: 'river', theme: 'mountain_wellness', season: 'winter' });
  const summer = planCouplesRetreat({ house: 'river', theme: 'mountain_wellness', season: 'summer' });
  const dining = planCouplesRetreat({ house: 'river', theme: 'canyon_dining_and_art', season: 'winter' });
  assert.notEqual(winter.days[0]?.body, summer.days[0]?.body);
  assert.notEqual(winter.days[1]?.body, dining.days[1]?.body);
  everyPlan('river', (plan) => {
    const text = spoken(plan);
    assert.match(text, /Provo Canyon River House/);
    assert.match(text, /Vivian Park/);
    assert.match(text, /Provo River/);
    assert.match(text, /hot tub/i);
    assert.match(text, /barrel sauna/i);
    assert.match(text, /Main Lodge/);
    assert.match(text, /Alpine Loop/);
    assert.match(text, /Sundance/);
    assert.match(text, /swimwear/i);
    assert.doesNotMatch(text, /fenced\s+(?:yard|lawn)/i);
    assert.doesNotMatch(text, /pool table/i);
    assert.doesNotMatch(text, /\bcasita\b/i);
    assert.doesNotMatch(text, /\bpergola\b/i);
    assert.doesNotMatch(text, /Utah Mountain Ranch|Lindon House|\blindon\b/i);
    if (plan.season === 'spring') assert.match(text, /cold and fast/);
  });
});

test('ranch plans stay on the pergola, casita, and brick fireplace', () => {
  const ski = planCouplesRetreat({ house: 'ranch', theme: 'winter_fireside_ski', season: 'winter' });
  const drives = planCouplesRetreat({ house: 'ranch', theme: 'scenic_drives_and_trails', season: 'autumn' });
  assert.notEqual(ski.days[1]?.body, drives.days[1]?.body);
  everyPlan('ranch', (plan) => {
    const text = spoken(plan);
    assert.match(text, /Utah Mountain Ranch/);
    assert.match(text, /pergola/i);
    assert.match(text, /hot tub/i);
    assert.match(text, /brick fireplace/i);
    assert.match(text, /casita/i);
    assert.match(text, /fenced/i);
    assert.match(text, /Sundance/);
    assert.match(text, /Utah Valley/);
    assert.match(text, /swimwear/i);
    assert.doesNotMatch(text, /sauna|riverfront|river frontage|river bank|Provo River|Vivian Park|EV charger/i);
    assert.doesNotMatch(text, /Provo Canyon River House|River House|\blindon\b/i);
    assert.doesNotMatch(text, /cold and fast/i);
  });
});

test('lindon plans stay with the stone fireplace and never a soak', () => {
  const art = planCouplesRetreat({ house: 'lindon', theme: 'canyon_dining_and_art', season: 'autumn' });
  const wellness = planCouplesRetreat({ house: 'lindon', theme: 'mountain_wellness', season: 'summer' });
  assert.notEqual(art.days[1]?.body, wellness.days[1]?.body);
  everyPlan('lindon', (plan) => {
    const text = spoken(plan);
    assert.match(text, /Lindon House/);
    assert.match(text, /stone fireplace/i);
    assert.match(text, /covered front porch/i);
    assert.match(text, /fenced yard/i);
    assert.match(text, /coffee/i);
    assert.match(text, /BYU Museum of Art/);
    assert.match(text, /Utah Valley/);
    assert.equal(plan.checklist.some((item) => item.id === 'swimwear'), false);
    assert.doesNotMatch(text, /hot tub|sauna|swimwear|swimsuit|pergola|casita|barrel/i);
    assert.doesNotMatch(text, /Provo Canyon River House|Utah Mountain Ranch|River House|Provo River|Vivian Park/i);
  });
});

test('together plans pair river and ranch and leave lindon out', () => {
  everyPlan('together', (plan) => {
    const text = spoken(plan);
    assert.match(text, /Provo Canyon River House/);
    assert.match(text, /Utah Mountain Ranch/);
    assert.match(text, /multi-couple/i);
    assert.match(text, /anniversary|intimate celebration/i);
    assert.match(text, /barrel sauna/i);
    assert.match(text, /pergola/i);
    assert.match(text, /detached casita|casita/i);
    assert.match(text, /brick fireplace/i);
    assert.match(text, /fenced/i);
    assert.match(text, /Vivian Park/);
    assert.match(text, /Main Lodge/);
    assert.doesNotMatch(text, /\blindon\b/i);
    assert.doesNotMatch(text, /stone fireplace|covered front porch/i);
    for (const clause of text.split(/[.!?\n]+/)) {
      if (/\bsauna\b/i.test(clause)) assert.doesNotMatch(clause, /\branch\b/i);
    }
    assert.deepEqual(plan.houses, ['river', 'ranch']);
  });
});

test('the packing list keeps swimwear off the Lindon House', () => {
  for (const house of COUPLES_HOUSES) {
    const plan = planCouplesRetreat({ house, checkedIds: ['sunset-layers', 'swimwear', 'camera', 'dinner-reminder', 'sunday-hours', 'nope'] });
    const ids = plan.checklist.map((item) => item.id);
    assert.ok(ids.includes('sunset-layers'));
    assert.ok(ids.includes('camera'));
    assert.ok(ids.includes('dinner-reminder'));
    assert.ok(ids.includes('sunday-hours'));
    if (house === 'lindon') {
      assert.equal(ids.includes('swimwear'), false);
      assert.equal(plan.checklist.find((item) => item.id === 'camera')?.checked, true);
    } else {
      assert.ok(ids.includes('swimwear'));
      assert.equal(plan.checklist.find((item) => item.id === 'swimwear')?.checked, true);
      assert.match(plan.sheet, /\[x\] Swimwear for the soak/);
    }
    assert.match(plan.sheet, /\[x\] Sunset layers/);
    assert.match(plan.sheet, /\[x\] Camera/);
    assert.match(plan.checklist.find((item) => item.id === 'sunday-hours')?.detail ?? '', /Sunday/);
  }
});

test('clocks, Sunday notice, and map searches stay factual', () => {
  for (const house of COUPLES_HOUSES) {
    const plan = planCouplesRetreat({ house, month: 7 });
    const stayId = house === 'together' ? 'river' : house;
    assert.equal(plan.checkIn, houseStay(stayId).checkIn);
    assert.equal(plan.checkOut, houseStay(stayId).checkOut);
    assert.equal(plan.checkIn, '4:00 PM');
    assert.equal(plan.checkOut, '11:00 AM');
    assert.equal(plan.quietHours, quietHoursSentence(stayId));
    assert.equal(plan.quietClock, QUIET_CLOCK);
    assert.match(plan.sheet, /Day 1: 4:00 PM Arrival & Unwind/);
    assert.match(plan.sheet, /Day 2: Signature Canyon Day & Date Night/);
    assert.match(plan.sheet, /Day 3: Slow Mountain Morning & 11:00 AM Checkout/);
    assert.equal(plan.sundayNotice, COUPLES_SUNDAY_NOTICE);
    assert.match(plan.sheet, /Sunday/);
    assert.match(plan.sheet, /Most local restaurants close on Sundays/);
    const queries = plan.stops.map((stop) => stop.query);
    for (const query of [
      'Provo Canyon date night dining',
      'Sundance dining',
      'Heber date night dining',
      'Midway date night dining',
      'Provo date night dining',
      'Orem date night dining',
      'Provo Canyon scenic overlook',
      'Alpine Loop scenic overlook',
      'Sundance spa',
      'Utah Valley bakery',
    ]) {
      assert.ok(queries.includes(query), `${house} missing ${query}`);
    }
    for (const stop of plan.stops) {
      const url = new URL(stop.url);
      assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
      assert.equal(url.searchParams.get('api'), '1');
      assert.equal(url.searchParams.get('query'), stop.query);
      assert.equal(/\d/.test(stop.query), false);
    }
    if (house === 'lindon') assert.ok(queries.includes('BYU Museum of Art'));
    else assert.equal(queries.includes('BYU Museum of Art'), false);
  }
});

test('plans do not invent prices, phones, hours, ratings, or booking pushes', () => {
  const lib = read('src', 'lib', 'couples-retreat.ts');
  const ui = read('src', 'components', 'CouplesRetreatGuide.tsx');
  assert.doesNotMatch(lib, /Book now|Instantly book|pay now|we will charge/);
  assert.doesNotMatch(ui, /Book now|Instantly book|pay now|we will charge/);
  for (const house of COUPLES_HOUSES) {
    for (const theme of COUPLES_THEMES) {
      const text = spoken(planCouplesRetreat({ house, theme, season: 'summer' }));
      assert.equal(text.includes(DOLLAR), false, house);
      assert.equal(text.includes(PHONE), false, house);
      assert.doesNotMatch(text, /\b(?:801|435)[-.\s]/);
      assert.doesNotMatch(text, /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/);
      assert.doesNotMatch(text, /[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/);
      assert.doesNotMatch(text, /book now|instantly book|pay now|we will charge/i);
      assert.doesNotMatch(text, /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?\b/i);
      assert.doesNotMatch(text, /\b(?:open|opens|closing|closes|closed)\s+(?:at|from|until|daily)\b/i);
      assert.doesNotMatch(text, /\bwi-?fi\b|\bpassword\b|door code/i);
      assert.doesNotMatch(text, /\b\d+\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle)\b/i);
      const clocks = [...text.matchAll(/\d{1,2}:\d{2}\s*(?:AM|PM)/gi)].map((match) => match[0]);
      for (const clock of clocks) {
        assert.ok(['4:00 PM', '11:00 AM', '10:00 PM', '6:00 AM'].includes(clock), clock);
      }
    }
  }
});

test('milestone and note scrubbing removes secrets and the wrong house', () => {
  assert.equal(sanitizeCouplesText(`Call ${PHONE} about our anniversary`, 'river').includes('801'), false);
  assert.equal(sanitizeCouplesText(`Cake ${DOLLAR}40 for Sunday`, 'ranch').includes(DOLLAR), false);
  assert.equal(sanitizeCouplesText('hello@example.com anniversary', 'lindon').includes('@'), false);
  assert.equal(sanitizeCouplesText('Book now for our anniversary', 'together'), 'for our anniversary');
  assert.equal(sanitizeCouplesText('Instantly book the weekend', 'river').toLowerCase().includes('instantly'), false);
  assert.equal(sanitizeCouplesText('pay now', 'lindon'), '');
  assert.equal(sanitizeCouplesText('we will charge extra', 'ranch'), 'extra');
  assert.doesNotMatch(sanitizeCouplesText('Wi-Fi password is secret', 'river'), /wi-?fi|password/i);
  assert.doesNotMatch(sanitizeCouplesText('door code 1234 tonight', 'ranch'), /code/i);
  assert.doesNotMatch(sanitizeCouplesText('rated 5 stars and lovely', 'lindon'), /star/i);
  assert.equal(sanitizeCouplesText('Our tenth anniversary', 'together'), 'Our tenth anniversary');
  assert.doesNotMatch(sanitizeCouplesText('Meet at the fenced yard and pool table', 'river'), /fenced|pool table/i);
  assert.doesNotMatch(sanitizeCouplesText('Use the sauna on the riverfront near the EV charger', 'ranch'), /sauna|riverfront|ev charger/i);
  assert.doesNotMatch(sanitizeCouplesText('Pack swimwear for the hot tub and sauna', 'lindon'), /hot tub|sauna|swimwear/i);
  assert.doesNotMatch(sanitizeCouplesText('Meet at the Lindon House stone fireplace', 'together'), /lindon|stone fireplace/i);
  assert.doesNotMatch(sanitizeCouplesText('The sauna at Utah Mountain Ranch', 'together'), /sauna|ranch/i);

  const lindon = planCouplesRetreat({
    house: 'lindon',
    milestone: `Anniversary ${PHONE}`,
    note: `Bring ${DOLLAR}20 and the hot tub swimwear. Book now.`,
  });
  assert.equal(lindon.milestone.includes('801'), false);
  assert.equal(lindon.note.includes(DOLLAR), false);
  assert.doesNotMatch(lindon.note, /hot tub|swimwear|book now/i);
  assert.doesNotMatch(lindon.sheet, /hot tub|sauna|swimwear/i);
});

test('each house persists on its own key and corrupt JSON is ignored', () => {
  const store = new MemoryStore();
  for (const house of COUPLES_HOUSES) {
    assert.equal(couplesRetreatStorageKey(house), `${COUPLES_RETREAT_STORAGE_PREFIX}:${house}`);
  }
  const river = createCouplesRetreat({
    house: 'river',
    theme: 'scenic_drives_and_trails',
    season: 'autumn',
    checkedIds: ['camera', 'swimwear', 'not-real'],
    milestone: 'Tenth anniversary',
    note: `Coat pocket ${PHONE} ${DOLLAR}12`,
  });
  saveCouplesRetreat(store, river);
  const ranch = createCouplesRetreat({
    house: 'ranch',
    theme: 'mountain_wellness',
    season: 'winter',
    milestone: 'Jules',
    checkedIds: ['camera'],
  });
  saveCouplesRetreat(store, ranch);

  const riverKey = couplesRetreatStorageKey('river');
  const loadedRiver = loadCouplesRetreat(store, 'river', 1);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.draft.theme, 'scenic_drives_and_trails');
  assert.equal(loadedRiver.draft.season, 'autumn');
  assert.deepEqual(loadedRiver.draft.checkedIds, ['swimwear', 'camera']);
  assert.equal(loadedRiver.draft.milestone, 'Tenth anniversary');
  assert.equal(loadedRiver.draft.note.includes('801'), false);
  assert.equal(store.items.get(riverKey)?.includes(DOLLAR), false);
  assert.equal(store.items.get(riverKey)?.includes('Lindon House'), false);

  const loadedRanch = loadCouplesRetreat(store, 'ranch');
  assert.equal(loadedRanch.draft.milestone, 'Jules');
  assert.equal(loadedRanch.draft.season, 'winter');
  assert.equal(store.items.has(couplesRetreatStorageKey('lindon')), false);

  for (const raw of ['{', 'null', '[]', '{"v":2,"house":"river"}', '{"v":1,"house":"ranch"}']) {
    store.items.set(riverKey, raw);
    const broken = loadCouplesRetreat(store, 'river', 6);
    assert.equal(broken.saved, false);
    assert.equal(broken.draft.milestone, '');
    assert.equal(broken.draft.season, 'summer');
    assert.equal(broken.draft.house, 'river');
  }

  store.items.set(riverKey, 'x'.repeat(COUPLES_STORAGE_MAX + 1));
  assert.equal(loadCouplesRetreat(store, 'river').saved, false);

  const lindonKey = couplesRetreatStorageKey('lindon');
  store.items.set(
    lindonKey,
    JSON.stringify({
      v: 1,
      house: 'lindon',
      theme: 'mountain_wellness',
      season: 'spring',
      checkedIds: ['swimwear', 'camera'],
      milestone: 'Porch sunset',
      note: 'Stone fireplace',
    }),
  );
  const loadedLindon = loadCouplesRetreat(store, 'lindon');
  assert.equal(loadedLindon.saved, true);
  assert.deepEqual(loadedLindon.draft.checkedIds, ['camera']);
  assert.equal(loadedLindon.draft.milestone, 'Porch sunset');

  store.fail = true;
  assert.doesNotThrow(() => saveCouplesRetreat(store, river));
  assert.equal(loadCouplesRetreat(store, 'river').saved, false);
  assert.equal(resetCouplesRetreat(store, 'river', 3).season, 'spring');

  store.fail = false;
  saveCouplesRetreat(store, river);
  assert.equal(resetCouplesRetreat(store, 'river', 8).milestone, '');
  assert.equal(store.items.has(riverKey), false);
  assert.equal(loadCouplesRetreat(store, 'ranch').draft.milestone, 'Jules');
});

test('the guide renders for every house', () => {
  const ui = read('src', 'components', 'CouplesRetreatGuide.tsx');
  assert.match(ui, /data-bot="couples-retreat-guide"/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /:focus-visible/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /window\.localStorage/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /var\(--uml-glacier\)/);
  assert.doesNotMatch(ui, /sleeps\s+\d+/i);
  assert.match(ui, /export function CouplesRetreatGuide/);
  assert.match(ui, /export type CouplesRetreatGuideProps/);

  const river = page({ house: 'river', month: 1 });
  const ranch = page({ house: 'ranch', month: 6 });
  const lindon = page({ house: 'lindon', month: 10 });
  const together = page({ house: 'together', month: 7 });
  const chooser = page({});

  for (const html of [river, ranch, lindon, together, chooser]) {
    assert.match(html, /data-bot="couples-retreat-guide"/);
    assert.match(html, /role="img"/);
    assert.match(html, /<title[^>]*>3-day weekend pace rhythm/);
    assert.match(html, /var\(--uml-gold\)/);
    assert.match(html, /var\(--uml-glacier\)/);
    assert.match(html, /Copy Weekend Sheet/);
    assert.match(html, /data-bot="couples-reset"/);
    assert.match(html, /data-bot="couples-sunday"/);
    assert.match(html, /Most local restaurants close on Sundays/);
    assert.match(html, /google\.com\/maps\/search\//);
    assert.match(html, /4:00 PM/);
    assert.match(html, /11:00 AM/);
    assert.match(html, new RegExp(QUIET_CLOCK));
    assert.match(html, new RegExp(COUPLES_SHEET_HEADING.replace("'", '&#x27;')));
    assert.doesNotMatch(html, /Book now|Instantly book|pay now|we will charge/i);
    assert.equal(html.includes(PHONE), false);
    assert.equal(html.includes(DOLLAR), false);
  }

  assert.match(river, /data-house="river"/);
  assert.match(river, /data-season="winter"/);
  assert.match(river, /data-month="1"/);
  assert.match(river, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(river, /Vivian Park/);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /data-bot="couples-check-swimwear"/);
  assert.doesNotMatch(river, /fenced yard|pool table/i);

  assert.match(ranch, /data-season="summer"/);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /brick fireplace/i);
  assert.doesNotMatch(ranch, /sauna|riverfront|Provo River|EV charger|Vivian Park/i);

  assert.match(lindon, /data-season="autumn"/);
  assert.match(lindon, /stone fireplace/);
  assert.match(lindon, /covered front porch/);
  assert.match(lindon, /BYU Museum of Art/);
  assert.match(lindon, new RegExp(`data-sleeps="${SLEEPS.lindon}"`));
  assert.doesNotMatch(lindon, /hot tub|sauna|swimwear/i);
  assert.equal(lindon.includes('couples-check-swimwear'), false);

  assert.match(together, /data-house="together"/);
  assert.match(together, new RegExp(`data-sleeps="${SLEEPS_TOGETHER}"`));
  assert.match(together, /multi-couple/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /Utah Mountain Ranch/);
  assert.doesNotMatch(together, /lindon/i);

  assert.match(chooser, /data-house="river"/);
  assert.match(chooser, /data-season="autumn"/);
  assert.match(chooser, /data-bot="couples-house-lindon"/);
  assert.match(chooser, new RegExp(COUPLES_HOUSE_LABEL.lindon));
});
