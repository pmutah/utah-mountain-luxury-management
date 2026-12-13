import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  FUNNEL_BAR_MAX,
  FUNNEL_HOUSES,
  FUNNEL_STEPS,
  MAX_ASSUMED_STAY_USD,
  NO_STAY_VALUE_NOTE,
  SENSITIVITY_DISCLAIMER,
  analyzeFunnel,
  conversionRate,
  dropOffRate,
  emptyWindowCopy,
  formatCount,
  formatHolds,
  formatRate,
  formatUsd,
  layoutFunnelWaterfall,
  lostCount,
  parseAssumedStayValue,
  readHouseCounts,
  readWindow,
  sinceLabel,
  stepPairs,
  visibleHouses,
  visibleStepTotal,
  worstDrop,
} from './conversion-funnel.ts';

const NOTE = 'Counted by visit, not by row. No address, name, phone, or device is stored.';

function windowBody(steps: Array<{ step: string; visits: number }>, extra: Record<string, unknown> = {}) {
  return {
    stored: true,
    funnel: {
      steps,
      quotedNotSent: 0,
      requests: 0,
    },
    days: 7,
    since: '2026-12-05T00:00:00.000Z',
    note: NOTE,
    ...extra,
  };
}

function assertFiniteTree(value: unknown, path = 'root'): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'undefined') return;
  if (typeof value === 'number') {
    assert.equal(Number.isFinite(value), true, path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertFiniteTree(item, `${path}[${index}]`));
    return;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) assertFiniteTree(item, `${path}.${key}`);
  }
}

test('step rates, drops, and a tie stay with the earlier step', () => {
  assert.deepEqual(FUNNEL_STEPS, ['view', 'quote', 'checkout', 'paid']);
  assert.deepEqual(FUNNEL_HOUSES, ['river', 'ranch', 'lindon']);
  const steps = [
    { step: 'view' as const, count: 80 },
    { step: 'quote' as const, count: 20 },
    { step: 'checkout' as const, count: 5 },
    { step: 'paid' as const, count: 2 },
  ];
  const pairs = stepPairs(steps);
  assert.equal(pairs[0]?.rate, 0.25);
  assert.equal(pairs[0]?.dropOff, 0.75);
  assert.equal(pairs[0]?.lost, 60);
  assert.equal(pairs[1]?.rate, 0.25);
  assert.equal(pairs[1]?.dropOff, 0.75);
  assert.equal(pairs[1]?.lost, 15);
  assert.equal(pairs[2]?.rate, 0.4);
  assert.equal(pairs[2]?.dropOff, 0.6);
  assert.equal(pairs[2]?.lost, 3);
  assert.equal(worstDrop(pairs)?.from, 'view');
  assert.equal(worstDrop(pairs)?.to, 'quote');

  const tied = stepPairs([
    { step: 'view', count: 10 },
    { step: 'quote', count: 5 },
    { step: 'checkout', count: 2.5 },
    { step: 'paid', count: 2.5 },
  ]);
  assert.equal(tied[0]?.dropOff, 0.5);
  assert.equal(tied[1]?.dropOff, 0.5);
  assert.equal(worstDrop(tied)?.from, 'view');
});

test('a zero denominator and non-finite counts never become NaN or Infinity', () => {
  const samples = [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1, 10];
  for (const from of samples) {
    for (const to of samples) {
      const rate = conversionRate(from, to);
      const drop = dropOffRate(from, to);
      const lost = lostCount(from, to);
      assert.equal(Number.isNaN(rate), false);
      assert.equal(Number.isNaN(drop), false);
      assert.equal(Number.isNaN(lost), false);
      assert.ok(rate === null || Number.isFinite(rate));
      assert.ok(drop === null || Number.isFinite(drop));
      assert.ok(lost === null || Number.isFinite(lost));
      assert.notEqual(rate, Number.POSITIVE_INFINITY);
      assert.notEqual(drop, Number.POSITIVE_INFINITY);
    }
  }
  assert.equal(conversionRate(0, 0), null);
  assert.equal(conversionRate(0, 5), null);
  assert.equal(dropOffRate(0, 0), null);
  assert.equal(lostCount(0, 0), null);
  assert.equal(dropOffRate(10, 12), 0);
  assert.equal(lostCount(10, 12), 0);
  assert.equal(conversionRate(10, 12), 1.2);
});

test('a missing step is not filled in as a 100% drop', () => {
  const counts = readHouseCounts(
    {
      stored: true,
      counts: [
        { step: 'view', house: 'river', total: 10 },
        { step: 'quote', house: 'river', total: 4 },
      ],
      note: NOTE,
    },
    false,
  );
  assert.equal(counts.status, 'measured');
  if (counts.status !== 'measured') return;
  const river = counts.houses.find((house) => house.house === 'river');
  assert.equal(river?.steps.find((step) => step.step === 'checkout')?.total, null);
  assert.equal(river?.steps.find((step) => step.step === 'paid')?.total, null);
  assert.equal(river?.pairs.find((pair) => pair.from === 'quote')?.dropOff, null);
  assert.equal(river?.pairs.find((pair) => pair.from === 'quote')?.rate, null);
  assert.equal(visibleStepTotal(counts, 'paid'), null);
  assert.equal(visibleStepTotal(counts, 'view'), 10);
});

test('abandoned quotes come from quotedNotSent, not from quote minus checkout', () => {
  const body = windowBody(
    [
      { step: 'view', visits: 80 },
      { step: 'quote', visits: 20 },
      { step: 'checkout', visits: 5 },
      { step: 'paid', visits: 2 },
    ],
    {},
  );
  body.funnel.quotedNotSent = 11;
  body.funnel.requests = 5;
  const window = readWindow(body);
  assert.equal(window.status, 'measured');
  if (window.status !== 'measured' || window.abandoned.status !== 'measured') return;
  assert.equal(window.abandoned.quotedNotSent, 11);
  assert.notEqual(window.abandoned.quotedNotSent, 20 - 5);
  assert.equal(window.requests, 5);
  assert.equal(window.grain, 'visit');
  assert.equal(window.houseSplit, false);
  assert.equal(window.note, NOTE);
  assert.equal(sinceLabel(window.since), '2026-12-05');
});

test('an explicit abandoned zero is counted and a missing one is not turned into zero', () => {
  const measured = readWindow(
    windowBody([
      { step: 'view', visits: 4 },
      { step: 'quote', visits: 1 },
      { step: 'checkout', visits: 1 },
      { step: 'paid', visits: 1 },
    ]),
  );
  assert.equal(measured.abandoned.status, 'measured');
  if (measured.abandoned.status === 'measured') assert.equal(measured.abandoned.quotedNotSent, 0);

  const missing = readWindow({
    stored: true,
    funnel: {
      steps: [
        { step: 'view', visits: 4 },
        { step: 'quote', visits: 1 },
      ],
    },
    days: 30,
  });
  assert.equal(missing.status, 'measured');
  assert.equal(missing.abandoned.status, 'unread');
  if (missing.abandoned.status === 'unread') assert.match(missing.abandoned.reason, /not a zero/i);
  if (missing.status !== 'unread') {
    assert.equal(missing.steps.find((step) => step.step === 'paid')?.visits, null);
  }
});

test('an empty window reports counted zeros and does not draw a chart', () => {
  const result = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 0 },
      { step: 'quote', visits: 0 },
      { step: 'checkout', visits: 0 },
      { step: 'paid', visits: 0 },
    ]),
  });
  assert.equal(result.window.status, 'empty');
  assert.equal(result.waterfall, null);
  assert.match(emptyWindowCopy(result.window), /View 0/);
  assert.match(emptyWindowCopy(result.window), /No chart is drawn/);
  assert.equal(result.scenarios[0]?.basis, 'no-quotes');
  assert.equal(result.scenarios[0]?.revenueUsd, null);
  assert.equal(result.scenarios[0]?.currentRate, null);
  assert.match(result.scenarios[0]?.revenueNote ?? '', /not estimated/);
});

test('a step list that is missing does not get four invented zeros', () => {
  const blank = readWindow({
    stored: true,
    funnel: { steps: [], quotedNotSent: 0, requests: 0 },
    days: 7,
  });
  assert.equal(blank.status, 'empty');
  if (blank.status === 'unread') return;
  assert.deepEqual(
    blank.steps.map((step) => step.visits),
    [null, null, null, null],
  );
  assert.match(emptyWindowCopy(blank), /No zero was filled in/);
  assert.doesNotMatch(emptyWindowCopy(blank), /View 0/);
  assert.equal(layoutFunnelWaterfall(blank.steps), null);

  const unusable = readWindow({
    stored: true,
    funnel: { steps: [{ step: 'view', visits: Number.NaN }] },
  });
  assert.equal(unusable.status, 'unread');
  assert.equal(unusable.steps, null);
  assert.match(unusable.reason, /This is not a zero/);
});

test('an unreadable window is not a zero', () => {
  const unread = readWindow({ stored: false, reason: 'database is down' });
  assert.equal(unread.status, 'unread');
  assert.equal(unread.steps, null);
  assert.equal(unread.pairs, null);
  assert.equal(unread.bottleneck, null);
  assert.equal(unread.requests, null);
  assert.match(unread.reason, /database is down/);
  assert.match(unread.reason, /This is not a zero/);
  const result = analyzeFunnel({ window: { stored: false, reason: 'database is down' }, assumedDirectStayUsd: 2500 });
  assert.equal(result.waterfall, null);
  assert.equal(result.scenarios[0]?.basis, 'unread');
  assert.equal(result.scenarios[0]?.revenueUsd, null);
  assert.equal(result.scenarios[1]?.additionalHolds, null);
});

test('the waterfall scales the fullest step and keeps every coordinate finite', () => {
  const layout = layoutFunnelWaterfall([
    { step: 'view', visits: 100 },
    { step: 'quote', visits: 40 },
    { step: 'checkout', visits: 10 },
    { step: 'paid', visits: 4 },
  ]);
  assert.ok(layout);
  if (!layout) return;
  assert.deepEqual(
    layout.bars.map((bar) => bar.barWidth),
    [FUNNEL_BAR_MAX, 160, 40, 16],
  );
  const axis = layout.bars[0]?.x;
  for (const bar of layout.bars) {
    assert.equal(bar.x, axis);
    assert.equal(Number.isFinite(bar.x), true);
    assert.equal(Number.isFinite(bar.y), true);
    assert.equal(Number.isFinite(bar.height), true);
    assert.equal(Number.isFinite(bar.barWidth), true);
    assert.equal(bar.drawn, bar.visits !== null && bar.visits > 0);
    if (bar.dropLabel) {
      assert.equal(bar.dropLabel.includes('NaN'), false);
      assert.equal(bar.dropLabel.includes('Infinity'), false);
    }
  }
  assert.equal(layout.bars[3]?.drawn, true);
  assert.equal(layout.bars[3]?.step, 'paid');
});

test('a step left out of the waterfall is not drawn as zero visits', () => {
  const layout = layoutFunnelWaterfall([{ step: 'view', visits: 10 }]);
  assert.ok(layout);
  const quote = layout?.bars.find((bar) => bar.step === 'quote');
  assert.equal(quote?.visits, null);
  assert.equal(quote?.barWidth, 0);
  assert.equal(quote?.drawn, false);
  const paid = layout?.bars.find((bar) => bar.step === 'paid');
  assert.equal(paid?.visits, null);
});

test('plus 5 and plus 10 are percentage points on quote-to-hold, priced only from a supplied stay value', () => {
  const result = analyzeFunnel({
    window: (() => {
      const body = windowBody([
        { step: 'view', visits: 80 },
        { step: 'quote', visits: 20 },
        { step: 'checkout', visits: 5 },
        { step: 'paid', visits: 2 },
      ]);
      body.funnel.quotedNotSent = 11;
      body.funnel.requests = 5;
      return body;
    })(),
    assumedDirectStayUsd: 2500,
  });
  assert.equal(result.scenarios.length, 2);
  const plus5 = result.scenarios[0];
  const plus10 = result.scenarios[1];
  assert.equal(plus5?.id, 'plus-5');
  assert.equal(plus10?.id, 'plus-10');
  assert.equal(plus5?.kind, 'sensitivity');
  assert.equal(plus5?.basis, 'measured');
  assert.equal(plus5?.liftPoints, 0.05);
  assert.equal(plus10?.liftPoints, 0.1);
  assert.equal(plus5?.quoteVisits, 20);
  assert.equal(plus5?.holdVisits, 5);
  assert.equal(plus5?.currentRate, 0.25);
  assert.equal(plus5?.scenarioRate, 0.3);
  assert.equal(plus5?.additionalHolds, 1);
  assert.equal(plus5?.revenueUsd, 2500);
  assert.equal(plus10?.currentRate, 0.25);
  assert.equal(plus10?.scenarioRate, 0.35);
  assert.equal(plus10?.additionalHolds, 2);
  assert.equal(plus10?.revenueUsd, 5000);
  assert.equal(plus5?.disclaimer, SENSITIVITY_DISCLAIMER);
  assert.match(plus5?.revenueNote ?? '', /not a recorded booking/);
  assert.match(plus5?.disclaimer ?? '', /percentage points/);

  const unpriced = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 80 },
      { step: 'quote', visits: 20 },
      { step: 'checkout', visits: 5 },
      { step: 'paid', visits: 2 },
    ]),
  });
  assert.equal(unpriced.scenarios[0]?.additionalHolds, 1);
  assert.equal(unpriced.scenarios[0]?.revenueUsd, null);
  assert.equal(unpriced.scenarios[1]?.revenueUsd, null);
  assert.equal(unpriced.scenarios[0]?.revenueNote, NO_STAY_VALUE_NOTE);
});

test('a lift stops at 100% instead of counting holds the rate cannot reach', () => {
  const result = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 100 },
      { step: 'quote', visits: 100 },
      { step: 'checkout', visits: 96 },
      { step: 'paid', visits: 90 },
    ]),
    assumedDirectStayUsd: 100,
  });
  assert.equal(result.scenarios[0]?.currentRate, 0.96);
  assert.equal(result.scenarios[0]?.scenarioRate, 1);
  assert.equal(result.scenarios[0]?.additionalHolds, 4);
  assert.equal(result.scenarios[0]?.revenueUsd, 400);
  assert.equal(result.scenarios[1]?.scenarioRate, 1);
  assert.equal(result.scenarios[1]?.additionalHolds, 4);
  assert.equal(result.scenarios[1]?.revenueUsd, 400);

  const capped = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 10 },
      { step: 'quote', visits: 10 },
      { step: 'checkout', visits: 10 },
      { step: 'paid', visits: 10 },
    ]),
    assumedDirectStayUsd: 80,
  });
  assert.equal(capped.scenarios[0]?.additionalHolds, 0);
  assert.equal(capped.scenarios[0]?.revenueUsd, 0);
  assert.match(capped.scenarios[0]?.revenueNote ?? '', /no holds/);
});

test('an open ratio and a quote count of zero do not divide', () => {
  const open = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 10 },
      { step: 'quote', visits: 10 },
      { step: 'checkout', visits: 12 },
      { step: 'paid', visits: 1 },
    ]),
    assumedDirectStayUsd: 500,
  });
  assert.equal(open.scenarios[0]?.basis, 'open-ratio');
  assert.equal(open.scenarios[0]?.currentRate, 1.2);
  assert.equal(open.scenarios[0]?.scenarioRate, null);
  assert.equal(open.scenarios[0]?.additionalHolds, null);
  assert.equal(open.scenarios[0]?.revenueUsd, null);

  const none = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 6 },
      { step: 'quote', visits: 0 },
      { step: 'checkout', visits: 5 },
      { step: 'paid', visits: 0 },
    ]),
    assumedDirectStayUsd: 500,
  });
  assert.equal(none.scenarios[0]?.basis, 'no-quotes');
  assert.equal(none.scenarios[0]?.currentRate, null);
  assert.equal(none.scenarios[0]?.revenueUsd, null);
  assert.equal(none.scenarios[1]?.additionalHolds, null);
});

test('a huge quote count cannot turn the sensitivity into Infinity', () => {
  const nasty = analyzeFunnel({
    window: {
      stored: true,
      funnel: {
        steps: [
          { step: 'view', visits: Number.MAX_VALUE },
          { step: 'quote', visits: Number.MAX_VALUE },
          { step: 'checkout', visits: 0 },
          { step: 'paid', visits: 0 },
        ],
        quotedNotSent: 0,
        requests: 0,
      },
    },
    assumedDirectStayUsd: 100,
  });
  assertFiniteTree(nasty);
  assert.equal(nasty.scenarios[0]?.revenueUsd, null);
  assert.equal(nasty.scenarios[0]?.additionalHolds, null);
  assert.equal(nasty.scenarios[1]?.revenueUsd, null);
});

test('hideLindon drops Lindon rows, totals, and playbooks', () => {
  const counts = {
    stored: true,
    counts: [
      { step: 'view', house: 'lindon', total: 99999 },
      { step: 'quote', house: 'lindon', total: 50000 },
      { step: 'checkout', house: 'lindon', total: 10000 },
      { step: 'view', house: 'river', total: 100 },
      { step: 'quote', house: 'river', total: 80 },
      { step: 'checkout', house: 'river', total: 20 },
      { step: 'paid', house: 'river', total: 18 },
      { step: 'view', house: 'ranch', total: 10 },
      { step: 'quote', house: 'ranch', total: 9 },
      { step: 'checkout', house: 'ranch', total: 8 },
      { step: 'paid', house: 'ranch', total: 1 },
    ],
    note: NOTE,
  };
  const hidden = analyzeFunnel({ counts, hideLindon: true, window: { stored: false, reason: 'window held aside' } });
  assert.equal(hidden.hideLindon, true);
  assert.match(hidden.partnerNote ?? '', /Lindon is omitted/);
  assert.deepEqual(
    hidden.counts.houses.map((house) => house.house),
    ['river', 'ranch'],
  );
  assert.equal(visibleStepTotal(hidden.counts, 'view'), 110);
  assert.equal(hidden.counts.omittedLindonRows, 3);
  const hiddenBlob = JSON.stringify({
    houses: hidden.counts.houses,
    recipes: hidden.recipes,
    houseRecipes: hidden.houseRecipes,
    scenarios: hidden.scenarios,
  });
  assert.equal(hiddenBlob.includes('99999'), false);
  assert.equal(hiddenBlob.includes('50000'), false);
  assert.equal(/lindon/i.test(hiddenBlob), false);
  assert.deepEqual(
    hidden.houseRecipes.map((recipe) => recipe.id),
    ['house-river-quote-checkout', 'house-ranch-checkout-paid'],
  );
  assert.equal(hidden.houseRecipes[0]?.agent, 'muse');
  assert.equal(hidden.houseRecipes[1]?.agent, 'apex');
  assert.equal(hidden.houseRecipes.every((recipe) => recipe.sends === false), true);

  const shown = analyzeFunnel({ counts, hideLindon: false, window: { stored: false } });
  assert.deepEqual(
    shown.counts.houses.map((house) => house.house),
    ['river', 'ranch', 'lindon'],
  );
  assert.equal(visibleStepTotal(shown.counts, 'view'), 100 + 10 + 99999);
  assert.equal(shown.houseRecipes.some((recipe) => recipe.id.startsWith('house-lindon-')), true);
  assert.equal(visibleHouses(true).includes('lindon'), false);
  assert.equal(visibleHouses(false).includes('lindon'), true);
});

test('the visit window is not rewritten when Lindon is hidden', () => {
  const window = windowBody([
    { step: 'view', visits: 80 },
    { step: 'quote', visits: 20 },
    { step: 'checkout', visits: 5 },
    { step: 'paid', visits: 2 },
  ]);
  const open = analyzeFunnel({ window, hideLindon: false });
  const shut = analyzeFunnel({ window, hideLindon: true });
  assert.equal(open.window.status, 'measured');
  assert.equal(shut.window.status, 'measured');
  if (open.window.status === 'unread' || shut.window.status === 'unread') return;
  assert.deepEqual(
    open.window.steps.map((step) => step.visits),
    shut.window.steps.map((step) => step.visits),
  );
  assert.match(shut.recipes.find((recipe) => recipe.id === 'shoulder-direct-savings')?.draft ?? '', /River and Ranch/);
  assert.doesNotMatch(shut.recipes.find((recipe) => recipe.id === 'shoulder-direct-savings')?.draft ?? '', /Lindon/);
  assert.match(open.recipes.find((recipe) => recipe.id === 'shoulder-direct-savings')?.draft ?? '', /River, Ranch, and Lindon/);
});

test('house counts distinguish an empty store from an unreadable one', () => {
  const empty = readHouseCounts({ stored: true, counts: [], note: NOTE }, true);
  assert.equal(empty.status, 'empty');
  assert.equal(empty.houses.length, 0);
  assert.match(empty.reason, /not filled in with zeros/);
  assert.equal(visibleStepTotal(empty, 'view'), null);

  const unread = readHouseCounts({ stored: false, reason: 'the count store is down' }, true);
  assert.equal(unread.status, 'unread');
  assert.equal(unread.houses.length, 0);
  assert.equal(unread.omittedLindonRows, null);
  assert.match(unread.reason, /count store is down/);
  assert.match(unread.reason, /This is not a zero/);
  assert.equal(visibleStepTotal(unread, 'view'), null);

  const windowShape = readHouseCounts(windowBody([{ step: 'view', visits: 8 }]), false);
  assert.equal(windowShape.status, 'unread');
  assert.match(windowShape.reason, /count list was not/);
});

test('per-house rows use total, ignore a visit field, and keep the last duplicate', () => {
  const counts = readHouseCounts(
    {
      stored: true,
      counts: [
        { step: 'view', house: 'river', visits: 40 },
        { step: 'view', house: 'ranch', total: 5 },
        { step: 'view', house: 'ranch', total: 9 },
        { step: 'quote', house: 'nope', total: 77 },
        { step: 'browse', house: 'ranch', total: 3 },
      ],
    },
    false,
  );
  assert.equal(counts.status, 'measured');
  if (counts.status !== 'measured') return;
  assert.equal(counts.houses.find((house) => house.house === 'river')?.status, 'absent');
  assert.equal(counts.houses.find((house) => house.house === 'ranch')?.steps.find((step) => step.step === 'view')?.total, 9);
  assert.equal(visibleStepTotal(counts, 'view'), 9);
  assert.equal(JSON.stringify(counts.houses).includes('77'), false);
  assert.equal(JSON.stringify(counts.houses).includes('40'), false);
});

test('Muse and Apex playbooks are drafts and the abandoned note follows the counted visits', () => {
  const ready = analyzeFunnel({
    window: (() => {
      const body = windowBody([
        { step: 'view', visits: 80 },
        { step: 'quote', visits: 20 },
        { step: 'checkout', visits: 5 },
        { step: 'paid', visits: 2 },
      ]);
      body.funnel.quotedNotSent = 11;
      return body;
    })(),
  });
  const shoulder = ready.recipes.find((recipe) => recipe.id === 'shoulder-direct-savings');
  const abandoned = ready.recipes.find((recipe) => recipe.id === 'abandoned-quote-24h');
  const viewDrop = ready.recipes.find((recipe) => recipe.id === 'view-to-quote');
  assert.equal(shoulder?.agent, 'muse');
  assert.equal(shoulder?.title, 'Shoulder-season direct-savings callout');
  assert.equal(shoulder?.ready, true);
  assert.equal(shoulder?.sends, false);
  assert.match(shoulder?.draft ?? '', /direct-savings/);
  assert.match(shoulder?.draft ?? '', /Do not type a dollar amount/);
  assert.equal(abandoned?.agent, 'apex');
  assert.equal(abandoned?.title, 'Abandoned-quote 24h follow-up');
  assert.equal(abandoned?.ready, true);
  assert.equal(abandoned?.sends, false);
  assert.match(abandoned?.draft ?? '', /24-hour follow-up draft/);
  assert.match(abandoned?.draft ?? '', /It is not an email/);
  assert.match(abandoned?.draft ?? '', /11/);
  assert.equal(viewDrop?.agent, 'apex');
  assert.equal(ready.recipes.some((recipe) => recipe.id === 'hold-to-paid'), false);

  const paidDrop = analyzeFunnel({
    window: windowBody([
      { step: 'view', visits: 100 },
      { step: 'quote', visits: 90 },
      { step: 'checkout', visits: 80 },
      { step: 'paid', visits: 10 },
    ]),
  });
  const hold = paidDrop.recipes.find((recipe) => recipe.id === 'hold-to-paid');
  assert.equal(paidDrop.window.bottleneck?.from, 'checkout');
  assert.equal(hold?.agent, 'muse');
  assert.match(hold?.draft ?? '', /does not charge a card/);

  const unread = analyzeFunnel({ window: { stored: false, reason: 'down' } });
  const unreadDraft = unread.recipes.find((recipe) => recipe.id === 'abandoned-quote-24h');
  assert.equal(unreadDraft?.ready, false);
  assert.doesNotMatch(unreadDraft?.draft ?? '', /\b0\b/);
  const joined = ready.recipes.map((recipe) => `${recipe.title}\n${recipe.draft}`).join('\n');
  assert.doesNotMatch(joined, /@/);
  assert.doesNotMatch(joined, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
  assert.equal(ready.recipes.every((recipe) => recipe.sends === false), true);
});

test('bad numbers, garbage payloads, and a rejected stay value stay finite', () => {
  const dirty = analyzeFunnel({
    window: {
      stored: true,
      funnel: {
        steps: [
          { step: 'view', visits: Number.NaN },
          { step: 'quote', visits: Number.POSITIVE_INFINITY },
          { step: 'checkout', visits: Number.NEGATIVE_INFINITY },
          { step: 'paid', visits: -3 },
        ],
        quotedNotSent: Number.NaN,
        requests: Number.POSITIVE_INFINITY,
      },
    },
    assumedDirectStayUsd: Number.POSITIVE_INFINITY,
  });
  assert.equal(dirty.window.status, 'unread');
  assert.equal(dirty.waterfall, null);
  assertFiniteTree(dirty);
  assert.equal(dirty.scenarios[0]?.revenueUsd, null);

  for (const body of [null, undefined, 0, '', [], true, { stored: false }, { stored: true }, { stored: true, funnel: null }]) {
    const result = analyzeFunnel({
      window: body,
      counts: body,
      hideLindon: true,
      assumedDirectStayUsd: Number.POSITIVE_INFINITY,
    });
    assertFiniteTree(result);
    assert.equal(result.scenarios[0]?.revenueUsd, null);
    assert.equal(result.scenarios[1]?.revenueUsd, null);
    assert.equal(result.counts.houses.length, 0);
  }
});

test('stay values, rates, and dates format without inventing a figure', () => {
  assert.equal(parseAssumedStayValue(''), null);
  assert.equal(parseAssumedStayValue('   '), null);
  assert.equal(parseAssumedStayValue('$2,500'), 2500);
  assert.equal(parseAssumedStayValue('1250.50'), 1250.5);
  assert.equal(parseAssumedStayValue('0'), null);
  assert.equal(parseAssumedStayValue('-5'), null);
  assert.equal(parseAssumedStayValue('1e6'), null);
  assert.equal(parseAssumedStayValue('abc'), null);
  assert.equal(parseAssumedStayValue(String(MAX_ASSUMED_STAY_USD)), MAX_ASSUMED_STAY_USD);
  assert.equal(parseAssumedStayValue(String(MAX_ASSUMED_STAY_USD + 1)), null);
  assert.equal(formatUsd(null), '—');
  assert.equal(formatUsd(1000), '$1,000.00');
  assert.equal(formatUsd(2500), '$2,500.00');
  assert.equal(formatUsd(0), '$0.00');
  assert.equal(formatRate(null), '—');
  assert.equal(formatRate(Number.POSITIVE_INFINITY), '—');
  assert.equal(formatRate(0.4), '40.0%');
  assert.equal(formatRate(0), '0.0%');
  assert.equal(formatCount(null), '—');
  assert.equal(formatCount(0), '0');
  assert.equal(formatHolds(null), '—');
  assert.equal(formatHolds(5), '5');
  assert.equal(formatHolds(0.35), '0.35');
  assert.equal(sinceLabel(null), null);
  assert.equal(sinceLabel('not-a-date'), null);
  assert.equal(sinceLabel('2026-12-05T00:00:00.000Z'), '2026-12-05');
});

test('the studio reads both windows, leaves blanks blank, and does not send', () => {
  const ui = readFileSync(new URL('../components/ConversionFunnelStudio.tsx', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('./conversion-funnel.ts', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="conversion-funnel-studio"/);
  assert.match(ui, /\/api\/platform\/funnel\?window=7/);
  assert.match(ui, /\/api\/platform\/funnel\?window=30/);
  assert.match(ui, /\/api\/platform\/funnel'/);
  assert.match(ui, /Not in the response/);
  assert.match(ui, /Not in the count/);
  assert.match(ui, /hideLindon/);
  assert.match(ui, /Copy playbook/);
  assert.match(ui, /Nothing was sent/);
  assert.match(ui, /--uml-gold/);
  assert.match(ui, /--uml-ink/);
  assert.match(ui, /--uml-muted/);
  assert.match(ui, /data-theme="snow"/);
  assert.doesNotMatch(ui, /\?\? 0/);
  assert.doesNotMatch(ui, /\|\| 0/);
  assert.doesNotMatch(ui, /method:\s*['"]POST['"]/);
  assert.doesNotMatch(ui, /mailto:/);
  assert.doesNotMatch(lib, /\|\| 0/);
  assert.doesNotMatch(`${ui}\n${lib}`, /password|secret|Bearer |api[_-]?key|@gmail/i);
});
