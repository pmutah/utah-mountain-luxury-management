import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { checkoutCrosses } from './stay-calendar.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { addDays, isWeekendNight, weekdayIndex } from './market/dates.ts';
import type { YearPace } from './market/fill.ts';
import type { QuotedSheetNight } from './market/rate-sheet.ts';
import type { HouseId } from './market/types.ts';
import { directNight, quoteStay } from './quote.ts';
import {
  HEATMAP_FOOTER,
  HEATMAP_LOADING_NOTE,
  HEATMAP_OFF_NOTE,
  buildAvailabilityHeatmap,
  cellMatchesFilter,
  findHeatmapHighlights,
  heatmapTone,
  isHeatmapOpen,
  type HeatCell,
  type HeatHighlight,
  type HeatmapHorizon,
  type HeatmapModel,
} from './availability-heatmap.ts';

const AS_OF = '2026-11-02';
const FRIDAY = '2026-11-20';
const SATURDAY = '2026-11-21';
const BANNED = /book now|instantly book|confirm booking|pay now|door\s*code/i;

function nightsOf(partial?: Partial<Record<HouseId, readonly string[]>>): Record<HouseId, readonly string[]> {
  return {
    river: partial?.river ?? [],
    ranch: partial?.ranch ?? [],
    lindon: partial?.lindon ?? [],
  };
}

function paceOf(partial?: Partial<Record<HouseId, YearPace>>): Record<HouseId, YearPace> {
  return {
    river: partial?.river ?? 'unknown',
    ranch: partial?.ranch ?? 'unknown',
    lindon: partial?.lindon ?? 'unknown',
  };
}

function sheetOf(
  partial?: Partial<Record<HouseId, readonly QuotedSheetNight[]>>,
): Record<HouseId, readonly QuotedSheetNight[]> {
  return {
    river: partial?.river ?? [],
    ranch: partial?.ranch ?? [],
    lindon: partial?.lindon ?? [],
  };
}

function modelFor(
  house: HouseId | 'all',
  extra?: {
    calendar?: 'loading' | 'live' | 'off';
    horizon?: HeatmapHorizon;
    asOf?: string;
    showPrices?: boolean;
    mode?: 'house' | 'compound';
    filter?: 'all' | 'value' | 'weekends' | 'events' | 'compound';
    taken?: Partial<Record<HouseId, readonly string[]>>;
    closed?: Partial<Record<HouseId, readonly string[]>>;
    held?: Partial<Record<HouseId, readonly string[]>>;
    pace?: Partial<Record<HouseId, YearPace>>;
    approved?: Partial<Record<HouseId, readonly QuotedSheetNight[]>>;
  },
): HeatmapModel {
  return buildAvailabilityHeatmap({
    house,
    calendar: extra?.calendar ?? 'live',
    horizon: extra?.horizon ?? 6,
    asOf: extra?.asOf ?? AS_OF,
    showPrices: extra?.showPrices ?? true,
    mode: extra?.mode,
    filter: extra?.filter,
    taken: nightsOf(extra?.taken),
    closed: nightsOf(extra?.closed),
    held: nightsOf(extra?.held),
    pace: paceOf(extra?.pace),
    approved: sheetOf(extra?.approved),
  });
}

function night(model: HeatmapModel, iso: string): HeatCell {
  const found = model.nights.find((row) => row.iso === iso);
  assert.ok(found, iso);
  return found;
}

function daysInMonth(yearMonth: string): number {
  const [year, month] = yearMonth.split('-').map(Number);
  return new Date(Date.UTC(year!, month!, 0)).getUTCDate();
}

function stayedNights(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  let cursor = checkIn;
  while (cursor < checkOut) {
    nights.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return nights;
}

function assertHighlightClean(
  highlight: HeatHighlight,
  taken: Record<HouseId, readonly string[]>,
  closed: Record<HouseId, readonly string[]>,
  held: Record<HouseId, readonly string[]>,
  pace: Record<HouseId, YearPace>,
  asOf: string,
) {
  assert.ok(highlight.nights >= 1);
  assert.ok(highlight.checkOut > highlight.checkIn);
  assert.equal(stayedNights(highlight.checkIn, highlight.checkOut).length, highlight.nights);
  const houses: HouseId[] = highlight.house === 'compound' ? ['river', 'ranch'] : [highlight.house];
  for (const house of houses) {
    const blocked = [...closed[house], ...held[house]];
    const quote = quoteStay(house, highlight.checkIn, highlight.checkOut, taken[house], {
      asOf,
      pace: pace[house],
      closed: blocked,
    });
    assert.equal(quote.ok, true, `${highlight.house} ${house} ${highlight.checkIn} ${quote.reason ?? ''}`);
    assert.ok(highlight.nights >= quote.minNights);
    assert.equal(highlight.nights, quote.nights.length);
    assert.equal(checkoutCrosses(highlight.checkIn, highlight.checkOut, house, taken[house], blocked), false);
    for (const iso of stayedNights(highlight.checkIn, highlight.checkOut)) {
      assert.equal(taken[house].includes(iso), false, iso);
      assert.equal(closed[house].includes(iso), false, iso);
      assert.equal(held[house].includes(iso), false, iso);
    }
  }
}

test('six-month and twelve-month heatmaps cover river, ranch, and lindon', () => {
  assert.equal(weekdayIndex(FRIDAY), 5);
  assert.equal(weekdayIndex(SATURDAY), 6);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    for (const horizon of [6, 12] as const) {
      const model = modelFor(house, { horizon });
      assert.equal(model.months.length, horizon);
      assert.equal(model.months[0]?.yearMonth, '2026-11');
      assert.equal(model.months[horizon - 1]?.yearMonth, horizon === 6 ? '2027-04' : '2027-10');
      assert.equal(model.live, true);
      assert.equal(model.unreadNote, null);
      assert.equal(model.sleepsTogether, SLEEPS_TOGETHER);
      assert.equal(model.sleepsTogether, SLEEPS.river + SLEEPS.ranch);
      assert.ok(model.counts.pickable > 0, house);
      for (const month of model.months) {
        assert.equal(month.cells.length, 7 * 6);
        assert.equal(month.cells.filter((cell) => cell.inMonth).length, daysInMonth(month.yearMonth));
      }
      assert.ok(model.nights.some((row) => row.pickable && isHeatmapOpen(row.status)));
      assert.ok(model.nights.some((row) => row.status === 'peak' && row.pickable));
      assert.ok(model.nights.some((row) => row.status === 'open' && row.pickable));
    }
  }
});

test('booked, held, and closed nights are never open or pickable', () => {
  const taken = { river: [SATURDAY, '2026-11-18'], ranch: ['2026-12-02'], lindon: ['2026-11-11'] };
  const closed = { river: ['2026-11-12'], ranch: ['2026-11-13'], lindon: ['2026-11-19'] };
  const held = { river: ['2026-11-10'], ranch: ['2026-11-14'], lindon: ['2026-11-15'] };
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const model = modelFor(house, { taken, closed, held });
    for (const iso of [...taken[house], ...closed[house], ...held[house]]) {
      const row = night(model, iso);
      assert.equal(row.pickable, false, iso);
      assert.equal(isHeatmapOpen(row.status), false, `${house} ${iso} ${row.status}`);
      assert.equal(heatmapTone(row.status), 'quiet');
    }
    assert.equal(night(model, house === 'river' ? SATURDAY : taken[house][0]!).status, 'booked');
  }
  const river = modelFor('river', { taken, closed, held });
  assert.equal(night(river, '2026-11-12').status, 'closed');
  assert.equal(night(river, '2026-11-10').status, 'held');
  assert.equal(night(river, FRIDAY).status, 'too-short');
  assert.equal(night(river, FRIDAY).pickable, false);
  assert.equal(night(river, '2026-11-01').status, 'past');
  const early = modelFor('river', { asOf: '2026-10-15' });
  assert.equal(night(early, '2026-10-20').status, 'closed');
  assert.equal(night(early, '2026-10-20').pickable, false);
  assert.equal(isHeatmapOpen(night(early, '2026-11-03').status), true);
});

test('compound mode intersects river and ranch and ignores a blocked house', () => {
  const open = modelFor('river', { mode: 'compound' });
  const together = night(open, '2026-11-04');
  assert.equal(together.compoundOpen, true);
  assert.equal(together.pickable, true);
  assert.equal(isHeatmapOpen(together.status), true);
  assert.equal(open.focus, 'compound');
  assert.equal(open.sleepsTogether, SLEEPS_TOGETHER);

  const ranchBooked = modelFor('river', { mode: 'compound', taken: { ranch: ['2026-11-04'] } });
  const booked = night(ranchBooked, '2026-11-04');
  assert.equal(booked.status, 'booked');
  assert.equal(booked.pickable, false);
  assert.equal(booked.compoundOpen, false);
  assert.equal(isHeatmapOpen(booked.status), false);
  const riverAlone = modelFor('river', { taken: { ranch: ['2026-11-04'] } });
  assert.notEqual(night(riverAlone, '2026-11-04').status, 'booked');
  assert.equal(night(riverAlone, '2026-11-04').compoundOpen, false);

  const ranchHeld = modelFor('all', { mode: 'compound', held: { ranch: ['2026-11-05'] } });
  assert.equal(night(ranchHeld, '2026-11-05').status, 'held');
  assert.equal(night(ranchHeld, '2026-11-05').pickable, false);

  const riverClosed = modelFor('ranch', { mode: 'compound', closed: { river: ['2026-11-06'] } });
  assert.equal(night(riverClosed, '2026-11-06').status, 'closed');
  assert.equal(isHeatmapOpen(night(riverClosed, '2026-11-06').status), false);

  const lindonTaken = modelFor('river', { mode: 'compound', taken: { lindon: ['2026-11-04'] } });
  assert.equal(night(lindonTaken, '2026-11-04').compoundOpen, true);
  assert.equal(night(lindonTaken, '2026-11-04').pickable, true);
});

test('findHeatmapHighlights returns only stays that fit the minimum and cross nothing blocked', () => {
  const taken = nightsOf({ river: [SATURDAY], ranch: ['2026-12-16'] });
  const closed = nightsOf({ river: ['2026-11-12'] });
  const held = nightsOf({ ranch: ['2026-11-14'] });
  const pace = paceOf({ river: 'short', ranch: 'short', lindon: 'short' });
  const highlights = findHeatmapHighlights({
    house: 'river',
    calendar: 'live',
    asOf: AS_OF,
    horizon: 6,
    showPrices: true,
    taken,
    closed,
    held,
    pace,
  });
  assert.ok(highlights.length > 0);
  assert.ok(highlights.some((row) => row.kind === 'weekend' && row.house === 'river' && weekdayIndex(row.checkIn) === 5));
  assert.ok(highlights.some((row) => row.kind === 'value' && row.promo));
  assert.ok(highlights.some((row) => row.kind === 'event' && row.eventName));
  assert.ok(highlights.some((row) => row.house === 'compound'));
  for (const highlight of highlights) {
    assertHighlightClean(highlight, taken, closed, held, pace, AS_OF);
    const stayed = stayedNights(highlight.checkIn, highlight.checkOut);
    if (highlight.house === 'river' || highlight.house === 'compound') {
      assert.equal(stayed.includes(SATURDAY), false);
      assert.equal(stayed.includes('2026-11-12'), false);
    }
    if (highlight.house === 'compound') {
      assert.equal(stayed.includes('2026-11-14'), false);
      assert.equal(stayed.includes('2026-12-16'), false);
    }
  }
  const weekends = modelFor('river', { filter: 'weekends', taken: { river: [SATURDAY] }, pace: { river: 'short' } });
  assert.ok(weekends.highlights.length > 0);
  assert.ok(weekends.highlights.length <= 4);
  assert.ok(weekends.highlights.every((row) => row.kind === 'weekend' && weekdayIndex(row.checkIn) === 5));
  const priced = highlights.find((row) => row.house === 'river' && row.lodging != null);
  assert.ok(priced);
  const sum = stayedNights(priced.checkIn, priced.checkOut).reduce(
    (total, iso) => total + directNight('river', iso, taken.river, AS_OF, 'short', []).direct,
    0,
  );
  assert.equal(priced.lodging, sum);
});

test('prices come from directNight and stay hidden when the guest should not see them', () => {
  const promo = modelFor('river', { pace: { river: 'short' } });
  const iso = '2026-11-04';
  const priced = directNight('river', iso, [], AS_OF, 'short', []);
  const cell = night(promo, iso);
  assert.equal(priced.promotionPercent, 20);
  assert.equal(cell.direct, priced.direct);
  assert.equal(cell.promo, true);
  assert.equal(cell.status, 'value');
  assert.notEqual(cell.direct, priced.guest);

  const approvedSheet = [{ date: iso, guest: 179 }];
  const approved = modelFor('lindon', { approved: { lindon: approvedSheet } });
  const approvedPrice = directNight('lindon', iso, [], AS_OF, 'unknown', approvedSheet);
  assert.equal(night(approved, iso).direct, approvedPrice.direct);
  assert.equal(night(approved, iso).approved, approvedPrice.approved === true);

  const rejectedSheet = [{ date: iso, guest: 1 }];
  const rejected = modelFor('lindon', { approved: { lindon: rejectedSheet } });
  const rejectedPrice = directNight('lindon', iso, [], AS_OF, 'unknown', rejectedSheet);
  assert.equal(night(rejected, iso).direct, rejectedPrice.direct);
  assert.notEqual(night(rejected, iso).direct, 1);

  const hidden = modelFor('ranch', { showPrices: false, pace: { ranch: 'short' } });
  assert.equal(hidden.showPrices, false);
  assert.ok(hidden.nights.some((row) => row.pickable && row.status === 'value'));
  assert.ok(hidden.nights.every((row) => row.direct == null));
  const hiddenHighlights = findHeatmapHighlights({
    house: 'ranch',
    calendar: 'live',
    asOf: AS_OF,
    showPrices: false,
    pace: paceOf({ ranch: 'short' }),
    taken: nightsOf(),
    closed: nightsOf(),
  });
  assert.ok(hiddenHighlights.length > 0);
  assert.ok(hiddenHighlights.every((row) => row.direct == null && row.lodging == null));
});

test('a calendar that is not live marks no night open', () => {
  for (const calendar of ['loading', 'off'] as const) {
    const model = modelFor('all', {
      calendar,
      taken: { river: ['2026-11-18'], ranch: [], lindon: [] },
      pace: { river: 'short', ranch: 'short', lindon: 'short' },
    });
    assert.equal(model.live, false);
    assert.equal(model.unreadNote, calendar === 'loading' ? HEATMAP_LOADING_NOTE : HEATMAP_OFF_NOTE);
    assert.match(model.unreadNote ?? '', /No night is marked open/);
    assert.equal(model.highlights.length, 0);
    assert.equal(model.counts.pickable, 0);
    assert.equal(night(model, '2026-11-18').status, 'unread');
    for (const row of model.nights) {
      assert.equal(row.status, 'unread');
      assert.equal(row.pickable, false);
      assert.equal(row.direct, null);
      assert.equal(row.compoundOpen, false);
      assert.equal(heatmapTone(row.status), 'quiet');
      assert.equal(isHeatmapOpen(row.status), false);
    }
    for (const month of model.months) {
      for (const cell of month.cells) assert.equal(heatmapTone(cell.status), 'quiet');
    }
  }
  const quiet = findHeatmapHighlights({
    house: 'river',
    calendar: 'off',
    asOf: AS_OF,
    taken: nightsOf(),
    closed: nightsOf(),
  });
  assert.deepEqual(quiet, []);
});

test('guardrails keep instant-booking claims and hardcoded sleep counts out of the heatmap', () => {
  const lib = readFileSync(new URL('./availability-heatmap.ts', import.meta.url), 'utf8');
  const view = readFileSync(new URL('../components/AvailabilityHeatmap.tsx', import.meta.url), 'utf8');
  const source = `${lib}\n${view}`;
  assert.equal(BANNED.test(source), false);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(view, /SLEEPS_TOGETHER/);
  assert.equal(/sleeps?\s*[0-9]/i.test(source), false);
  assert.equal(/river:\s*22|ranch:\s*20|lindon:\s*12/.test(source), false);
  assert.match(lib, /calendar !== 'live'|heatmapUnreadNote/);
  assert.match(lib, /No night is marked open/);
  assert.equal(HEATMAP_FOOTER, 'Selecting dates fills the reserve card. It does not hold dates and nothing is charged until a request is sent and confirmed.');
  assert.match(view, /HEATMAP_FOOTER/);
  for (const hook of [
    'data-bot="availability-heatmap"',
    'heatmap-horizon-6',
    'heatmap-horizon-12',
    'heatmap-filter-all',
    'heatmap-filter-value',
    'heatmap-filter-weekends',
    'heatmap-filter-events',
    'heatmap-filter-compound',
    'heatmap-cell',
    'heatmap-quick-window',
  ]) {
    assert.match(view, new RegExp(hook.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.equal(heatmapTone('booked'), 'quiet');
  assert.equal(heatmapTone('held'), 'quiet');
  assert.equal(heatmapTone('closed'), 'quiet');
  assert.equal(heatmapTone('unread'), 'quiet');
  assert.equal(heatmapTone('value'), 'value');
  const sample = modelFor('ranch');
  const booked = night(sample, '2026-11-04');
  assert.equal(cellMatchesFilter({ ...booked, status: 'booked', pickable: false }, 'value'), false);
  assert.equal(isWeekendNight(FRIDAY), true);
  assert.equal(isHeatmapOpen('too-short'), false);
});
