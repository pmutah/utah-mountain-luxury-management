import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { calendarAheadLine } from './booked-nights.ts';
import { houseProfile } from './house-catalog.ts';
import { addDays, isRealDay, isWeekendNight } from './market/dates.ts';
import { arrivalMinNights, nightAsk } from './market/rates.ts';
import { riverHolidayNights, riverSeasonOn } from './market/seasons.ts';
import type { HouseId } from './market/types.ts';
import {
  NO_LIVE_RATE_CALENDAR,
  RATE_GUARDRAIL_SUMMARY_TITLE,
  auditRateGuardrails,
  visibleGuardrailHouses,
  type GuardrailAsk,
} from './rate-guardrails.ts';
import type { RateWeekCalendar } from './rate-week.ts';
import { PUBLISHED_UNIT_RATES } from './river-unit-rates.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const SOURCE = readFileSync(new URL('./rate-guardrails.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/RateGuardrailsDesk.tsx', import.meta.url), 'utf8');

const SECRET = /door\s*code|wi-?fi|password|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\(\d{3}\)\s*\d{3}/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function nightsAfterOpening(): { weekend: string; weekday: string } {
  let weekend = '';
  let weekday = '';
  let cursor = '2026-11-01';
  for (let index = 0; index < 21 && (!weekend || !weekday); index += 1) {
    if (!weekend && isWeekendNight(cursor)) weekend = cursor;
    if (!weekday && !isWeekendNight(cursor)) weekday = cursor;
    cursor = addDays(cursor, 1);
  }
  assert.ok(weekend && weekday);
  assert.equal(isRealDay(weekend), true);
  assert.equal(isRealDay(weekday), true);
  return { weekend, weekday };
}

function stayDates(checkIn: string, count: number): string[] {
  const dates: string[] = [];
  let cursor = checkIn;
  for (let index = 0; index < count; index += 1) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function publishedWingSum(): number {
  let total = 0;
  for (const id of ['garage-suite', 'recreation-wing', 'main-lodge'] as const) {
    const nightly = PUBLISHED_UNIT_RATES[id].nightly;
    assert.equal(typeof nightly, 'number');
    assert.ok(nightly && nightly > 0);
    total += nightly;
  }
  return total;
}

function calendarFor(
  taken: Partial<Record<HouseId, readonly string[]>> = {},
  closed: Partial<Record<HouseId, readonly string[]>> = {},
): RateWeekCalendar {
  return { taken, closed };
}

test('an empty calendar says no live rate calendar is loaded', () => {
  const samples = [
    auditRateGuardrails(),
    auditRateGuardrails({}),
    auditRateGuardrails({ calendar: null }),
    auditRateGuardrails({ calendar: undefined }),
    auditRateGuardrails({ calendar: { taken: {}, closed: {} } }),
    auditRateGuardrails({ calendar: calendarFor({ ranch: ['nope', '2026-02-31'] }) }),
    auditRateGuardrails({ asks: [{ house: 'ranch', date: 'not-a-day', guest: 100 }] }),
    auditRateGuardrails({ wholeGuest: 0 }),
    auditRateGuardrails({ wholeGuest: Number.NaN, wingNightly: { main: 0, rec: null, garage: -1 } }),
  ];
  for (const audit of samples) {
    assert.equal(audit.empty, true);
    assert.equal(audit.note, NO_LIVE_RATE_CALENDAR);
    assert.equal(audit.summary.startsWith(RATE_GUARDRAIL_SUMMARY_TITLE), true);
    assert.match(audit.summary, /No live rate calendar loaded/);
    assert.match(audit.summary, /Nothing is raised\. Nothing is posted\./);
    assert.doesNotMatch(audit.summary, /\$/);
    assert.doesNotMatch(audit.summary, /This calendar includes/);
    assert.equal(audit.houses.length, 0);
    assert.equal(audit.alerts.length, 0);
    assert.equal(audit.wings.status, 'no-calendar');
    assert.equal(audit.wings.wings.length, 0);
    assert.equal(audit.wings.wholeGuest, null);
    assert.equal(audit.wings.sum, null);
  }
  assert.equal(samples[0]?.summary, samples[1]?.summary);
  const june = riverSeasonOn('2026-06-15');
  const peak = samples[0]?.peaks.find((row) => row.name === june.name);
  assert.ok(peak);
  assert.equal(peak.onCalendar, false);
  assert.match(peak.detail, new RegExp(`${june.minWeekend}-night weekend minimum`));
  assert.match(peak.detail, new RegExp(`${june.minWeekday}-night midweek minimum`));
  for (const holiday of riverHolidayNights()) {
    assert.ok(samples[0]?.peaks.some((row) => row.name === holiday.name && row.minNights === holiday.nights));
  }
  const playoffNights = arrivalMinNights('river', '2026-12-17', ['2026-12-17']);
  assert.match(samples[0]?.summary ?? '', new RegExp(`2026-12-17 and 2026-12-18: ${playoffNights}-night minimum`));
});

test('proposed asks below the floor are flagged and an ask at the floor holds', () => {
  const days = nightsAfterOpening();
  const floor = nightAsk('ranch', days.weekday).floorGuest;
  const low = floor - 1;
  assert.ok(low >= 1);
  const asks: GuardrailAsk[] = [{ house: 'ranch', date: days.weekday, guest: low }];
  const audit = auditRateGuardrails({
    calendar: calendarFor({ ranch: [days.weekend, days.weekday] }),
    asks,
  });
  const ranch = audit.houses.find((house) => house.house === 'ranch');
  assert.ok(ranch);
  assert.equal(ranch.status, 'floor');
  assert.equal(ranch.floorViolations, 1);
  assert.equal(ranch.spreadRatio, null);
  assert.match(ranch.spreadLabel, /was not filled in/);
  assert.match(audit.summary, new RegExp(`proposed guest \\$${low} is below the published floor of \\$${floor}`));
  assert.equal(audit.alerts.filter((alert) => alert.severity === 'floor').length, 1);

  const level = auditRateGuardrails({
    asks: [{ house: 'ranch', date: days.weekday, guest: floor }],
  });
  const held = level.houses.find((house) => house.house === 'ranch');
  assert.ok(held);
  assert.equal(level.empty, false);
  assert.equal(level.note.includes(NO_LIVE_RATE_CALENDAR), false);
  assert.doesNotMatch(level.summary, /No live rate calendar loaded/);
  assert.equal(held.status, 'clear');
  assert.equal(held.floorViolations, 0);
  assert.match(held.bookedLine, /No occupancy calendar was supplied/);
});

test('published nights hold the floor, the wing sum, and only their own spread', () => {
  const days = nightsAfterOpening();
  const audit = auditRateGuardrails({
    calendar: calendarFor({
      river: [days.weekend],
      ranch: [days.weekend, days.weekday],
      lindon: [days.weekday],
    }),
  });
  assert.equal(audit.empty, false);
  assert.equal(audit.hideLindon, false);
  assert.doesNotMatch(audit.summary, /No live rate calendar loaded/);
  assert.equal(audit.alerts.filter((alert) => alert.severity === 'floor').length, 0);
  assert.deepEqual(
    audit.houses.map((house) => house.house),
    ['river', 'ranch', 'lindon'],
  );

  const river = audit.houses.find((house) => house.house === 'river');
  const ranch = audit.houses.find((house) => house.house === 'ranch');
  const lindon = audit.houses.find((house) => house.house === 'lindon');
  assert.ok(river && ranch && lindon);
  assert.equal(river.status, 'clear');
  assert.equal(ranch.status, 'clear');
  assert.equal(lindon.status, 'clear');
  assert.equal(river.spreadRatio, null);
  assert.match(river.spreadLabel, /was not filled in/);
  assert.match(audit.summary, new RegExp(escapeRegExp(houseProfile('river').tagline)));
  assert.match(audit.summary, new RegExp(escapeRegExp(houseProfile('ranch').tagline)));

  const weekendGuest = nightAsk('ranch', days.weekend).guest;
  const weekdayGuest = nightAsk('ranch', days.weekday).guest;
  const ratio = Math.round((weekendGuest / weekdayGuest) * 100) / 100;
  assert.equal(ranch.spreadRatio, ratio);
  assert.match(ranch.spreadLabel, new RegExp(ratio.toFixed(2)));
  assert.match(ranch.spreadLabel, new RegExp(`\\$${weekendGuest}`));
  assert.match(ranch.spreadLabel, new RegExp(`\\$${weekdayGuest}`));
  assert.equal(ranch.bookedLine, calendarAheadLine([days.weekend, days.weekday], []));
  assert.match(ranch.bookedLine, /2 nights ahead are already booked/);

  const sum = publishedWingSum();
  const whole = nightAsk('river', days.weekend);
  assert.equal(audit.wings.status, 'holds');
  assert.equal(audit.wings.sum, sum);
  assert.equal(audit.wings.wholeGuest, whole.guest);
  assert.equal(audit.wings.floorGuest, whole.floorGuest);
  assert.ok((audit.wings.wholeGuest ?? 0) >= sum);
  assert.ok((audit.wings.wholeGuest ?? 0) >= (audit.wings.floorGuest ?? 0));
  assert.match(audit.wings.message, /holds the wing sum/);
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.match(audit.summary, new RegExp(escapeRegExp(unit.name)));
    assert.equal(audit.summary.includes(unit.airbnbListingId), false);
  }
});

test('the whole-house ask must clear both the wing sum and the floor', () => {
  const days = nightsAfterOpening();
  const sum = publishedWingSum();
  const floor = nightAsk('river', days.weekend).floorGuest;
  assert.ok(sum + 1 < floor);
  const underBoth = auditRateGuardrails({
    calendar: calendarFor({ river: [days.weekend] }),
    wholeGuest: sum - 1,
  });
  assert.equal(underBoth.wings.status, 'short');
  assert.equal(underBoth.wings.wholeGuest, sum - 1);
  assert.equal(underBoth.wings.sum, sum);
  assert.equal(underBoth.wings.floorGuest, floor);
  assert.equal(underBoth.houses.find((house) => house.house === 'river')?.status, 'floor');
  assert.equal(underBoth.alerts.filter((alert) => alert.severity === 'floor').length, 1);
  assert.equal(underBoth.alerts.some((alert) => alert.severity === 'hierarchy'), true);
  assert.match(underBoth.wings.message, new RegExp(`\\$${sum - 1}`));
  assert.match(underBoth.wings.message, new RegExp(`\\$${sum}`));
  assert.match(underBoth.summary, new RegExp(`whole-house guest \\$${sum - 1} is below the published floor of \\$${floor}`));

  const underSum = auditRateGuardrails({
    calendar: calendarFor({ river: [days.weekend] }),
    wingNightly: { main: floor, rec: floor, garage: floor },
    wholeGuest: floor,
  });
  assert.equal(underSum.wings.status, 'short');
  assert.equal(underSum.wings.sum, floor * 3);
  assert.equal(underSum.wings.wholeGuest, floor);
  assert.equal(underSum.alerts.filter((alert) => alert.severity === 'floor').length, 0);
  assert.equal(underSum.alerts.some((alert) => alert.severity === 'hierarchy'), true);
  assert.equal(underSum.houses.find((house) => house.house === 'river')?.status, 'clear');
  assert.match(underSum.wings.message, /below the wing sum/);
});

test('an unset wing is not turned into zero', () => {
  const days = nightsAfterOpening();
  const audit = auditRateGuardrails({
    calendar: calendarFor({ river: [days.weekend] }),
    wingNightly: { garage: null },
  });
  assert.equal(audit.wings.status, 'unset');
  assert.equal(audit.wings.sum, null);
  const garage = audit.wings.wings.find((wing) => wing.key === 'garage');
  const main = audit.wings.wings.find((wing) => wing.key === 'main');
  const rec = audit.wings.wings.find((wing) => wing.key === 'rec');
  assert.ok(garage && main && rec);
  assert.equal(garage.nightly, null);
  assert.equal(garage.source, 'unset');
  assert.equal(main.nightly, PUBLISHED_UNIT_RATES['main-lodge'].nightly);
  assert.equal(main.source, 'published');
  assert.equal(rec.nightly, PUBLISHED_UNIT_RATES['recreation-wing'].nightly);
  assert.match(audit.summary, /not invented/);
  assert.match(audit.summary, /River Garage Suite: unset/);
  assert.doesNotMatch(audit.summary, /\$0\b/);
  assert.equal(audit.wings.message.includes('$'), false);
});

test('a River night before opening is not priced as a live ask', () => {
  const date = '2026-10-15';
  const card = nightAsk('river', date);
  assert.equal(card.closed, true);
  const audit = auditRateGuardrails({ calendar: calendarFor({ river: [date] }) });
  const river = audit.houses.find((house) => house.house === 'river');
  assert.ok(river);
  assert.equal(audit.empty, false);
  assert.doesNotMatch(audit.summary, /No live rate calendar loaded/);
  assert.equal(river.status, 'no-nights');
  assert.equal(river.spreadRatio, null);
  assert.equal(river.floorViolations, 0);
  assert.doesNotMatch(river.floorLine, /\$/);
  assert.doesNotMatch(river.reminders.join('\n'), /\$/);
  assert.equal(river.alerts.some((alert) => alert.message.includes('$')), false);
  assert.ok(river.alerts.some((alert) => alert.severity === 'closed' && alert.date === date));
  assert.equal(audit.wings.wholeGuest, null);
  assert.equal(audit.wings.status, 'no-whole-ask');
  assert.equal(audit.summary.includes(`$${card.guest}`), false);
});

test('holiday minimums are read from the rate card', () => {
  const date = '2026-12-25';
  const season = riverSeasonOn(date);
  assert.equal(season.holiday, true);
  const audit = auditRateGuardrails({ calendar: calendarFor({ river: [date] }) });
  const river = audit.houses.find((house) => house.house === 'river');
  assert.ok(river);
  const text = river.reminders.join('\n');
  assert.match(
    text,
    new RegExp(
      escapeRegExp(
        `${season.name} on this calendar keeps a ${season.minWeekend}-night weekend minimum and a ${season.minWeekday}-night midweek minimum`,
      ),
    ),
  );
  assert.match(text, /The holiday rate stays/);
  assert.doesNotMatch(text, /\$/);
  const peak = audit.peaks.find((row) => row.name === season.name);
  assert.ok(peak);
  assert.equal(peak.onCalendar, true);
  assert.equal(peak.minNights, season.minWeekend);
  assert.match(peak.detail, /This calendar includes that window/);
  assert.match(audit.summary, /Peak and holiday minimums/);
});

test('playoff arrivals keep the shorter minimum', () => {
  const playoff = '2026-12-17';
  const christmas = '2026-12-19';
  const playoffMin = arrivalMinNights('river', playoff, [playoff]);
  const christmasCard = nightAsk('river', christmas);
  const christmasMin = arrivalMinNights('river', christmas, stayDates(christmas, playoffMin));
  assert.ok(playoffMin < christmasMin);
  assert.ok(christmasCard.guest >= christmasCard.floorGuest);

  const allowed = auditRateGuardrails({
    asks: [{ house: 'river', date: playoff, guest: nightAsk('river', playoff).guest, stayNights: playoffMin }],
  });
  assert.equal(allowed.alerts.some((alert) => alert.severity === 'minimum'), false);
  assert.equal(allowed.houses.find((house) => house.house === 'river')?.status, 'clear');

  const blocked = auditRateGuardrails({
    asks: [{ house: 'river', date: christmas, guest: christmasCard.guest, stayNights: playoffMin }],
  });
  assert.equal(blocked.houses.find((house) => house.house === 'river')?.status, 'minimum');
  assert.equal(blocked.alerts.some((alert) => alert.severity === 'minimum'), true);
  assert.match(blocked.summary, new RegExp(`${playoffMin}-night stay is shorter than the ${christmasMin}-night minimum`));
});

test('hideLindon removes every Lindon field', () => {
  const days = nightsAfterOpening();
  const floor = nightAsk('lindon', days.weekday).floorGuest;
  const input = {
    calendar: calendarFor({ lindon: [days.weekday], ranch: [days.weekday], river: [days.weekend] }, { lindon: [days.weekend] }),
    asks: [{ house: 'lindon' as const, date: days.weekday, guest: floor - 1 }],
  };
  const open = auditRateGuardrails({ ...input, hideLindon: false });
  const shut = auditRateGuardrails({ ...input, hideLindon: true });
  assert.equal(open.houses.some((house) => house.house === 'lindon'), true);
  assert.equal(open.alerts.some((alert) => alert.house === 'lindon' && alert.severity === 'floor'), true);
  assert.match(open.summary, /Lindon House/);
  assert.deepEqual(visibleGuardrailHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleGuardrailHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleGuardrailHouses(), ['river', 'ranch', 'lindon']);

  assert.equal(shut.hideLindon, true);
  assert.equal(shut.empty, false);
  assert.deepEqual(
    shut.houses.map((house) => house.house),
    ['river', 'ranch'],
  );
  assert.equal(shut.alerts.some((alert) => alert.house === 'lindon'), false);
  const blob = JSON.stringify({
    note: shut.note,
    houses: shut.houses,
    alerts: shut.alerts,
    wings: shut.wings,
    peaks: shut.peaks,
    summary: shut.summary,
    empty: shut.empty,
  });
  assert.doesNotMatch(blob, /lindon/i);
});

test('a Lindon-only calendar is empty when Lindon is hidden', () => {
  const audit = auditRateGuardrails({
    hideLindon: true,
    calendar: calendarFor({ lindon: ['2026-11-04'] }),
    asks: [{ house: 'lindon', date: '2026-11-04', guest: 1 }],
  });
  assert.equal(audit.empty, true);
  assert.equal(audit.note, NO_LIVE_RATE_CALENDAR);
  assert.equal(audit.houses.length, 0);
  assert.equal(audit.alerts.length, 0);
  assert.doesNotMatch(audit.summary, /lindon/i);
  assert.doesNotMatch(audit.summary, /\$/);
  assert.doesNotMatch(JSON.stringify(audit.peaks), /lindon/i);
  assert.doesNotMatch(JSON.stringify(audit.wings), /lindon/i);
});

test('frozen calendars and asks stay unchanged', () => {
  const days = nightsAfterOpening();
  const riverNights = Object.freeze(['2026-12-25']);
  const ranchNights = Object.freeze([days.weekday, days.weekend]);
  const lindonNights = Object.freeze([days.weekday]);
  const calendar = Object.freeze({
    taken: Object.freeze({ river: riverNights, ranch: ranchNights, lindon: lindonNights }),
    closed: Object.freeze({
      river: Object.freeze([] as string[]),
      ranch: Object.freeze([] as string[]),
      lindon: Object.freeze([] as string[]),
    }),
  });
  const asks = Object.freeze([Object.freeze({ house: 'ranch' as const, date: days.weekday, guest: nightAsk('ranch', days.weekday).guest })]);
  const wingNightly = Object.freeze({
    main: publishedWingSum() > 0 ? PUBLISHED_UNIT_RATES['main-lodge'].nightly : null,
    rec: PUBLISHED_UNIT_RATES['recreation-wing'].nightly,
    garage: PUBLISHED_UNIT_RATES['garage-suite'].nightly,
  });
  const wholeGuest = nightAsk('river', '2026-12-25').guest;
  const before = {
    calendar: JSON.stringify(calendar),
    asks: JSON.stringify(asks),
    wings: JSON.stringify(wingNightly),
    wholeGuest,
  };
  const audit = auditRateGuardrails({ calendar, asks, wingNightly, wholeGuest });
  const again = auditRateGuardrails({ calendar, asks, wingNightly, wholeGuest });
  assert.equal(JSON.stringify(calendar), before.calendar);
  assert.equal(JSON.stringify(asks), before.asks);
  assert.equal(JSON.stringify(wingNightly), before.wings);
  assert.equal(wholeGuest, before.wholeGuest);
  assert.equal(riverNights[0], '2026-12-25');
  assert.equal(asks[0].guest, nightAsk('ranch', days.weekday).guest);
  assert.equal(audit.empty, false);
  assert.equal(again.summary, audit.summary);
});

test('audits and sources carry no secrets or phone numbers', () => {
  const days = nightsAfterOpening();
  const audits = [
    auditRateGuardrails(),
    auditRateGuardrails({ calendar: calendarFor({ river: [days.weekend], ranch: [days.weekday], lindon: [days.weekday] }) }),
    auditRateGuardrails({
      hideLindon: true,
      calendar: calendarFor({ ranch: [days.weekday], lindon: [days.weekday] }),
      asks: [{ house: 'lindon', date: days.weekday, guest: 1 }],
    }),
    auditRateGuardrails({
      calendar: calendarFor({ river: ['2026-12-25'] }),
      wholeGuest: nightAsk('river', '2026-12-25').floorGuest - 1,
    }),
  ];
  const blob = [SOURCE, DESK, ...audits.map((audit) => audit.summary)].join('\n');
  assert.doesNotMatch(blob, SECRET);
  assert.doesNotMatch(SOURCE, /\b(265|535|745|1545|890|640|249|179|1500|1776)\b/);
  assert.doesNotMatch(DESK, /\$\d{3,}/);
  assert.doesNotMatch(SOURCE, /fetch\s*\(/);
  assert.doesNotMatch(DESK, /fetch\s*\(/);
  assert.doesNotMatch(SOURCE, /localStorage/);
  assert.doesNotMatch(DESK, /localStorage/);
  for (const audit of audits) {
    for (const unit of RIVER_UNIT_DETAIL) assert.equal(audit.summary.includes(unit.airbnbListingId), false);
  }
});

test('the desk copies a read-only Alpine Pine and Fresh Snow summary', () => {
  assert.match(DESK, /data-bot="rate-guardrails-desk"/);
  assert.match(DESK, /data-bot="rate-guardrail-copy"/);
  assert.match(DESK, /data-bot="rate-guardrail-wings"/);
  assert.match(DESK, /data-bot="rate-guardrail-peaks"/);
  assert.match(DESK, /data-bot="rate-guardrail-summary"/);
  assert.match(DESK, /Copy Audit Summary/);
  assert.match(DESK, /Alpine Pine & Fresh Snow/);
  assert.match(DESK, /data-themes="alpine-pine fresh-snow"/);
  assert.match(DESK, /hideLindon/);
  assert.match(DESK, /data-read-only="yes"/);
  assert.doesNotMatch(DESK, /Lindon House/);
  assert.match(SOURCE, /from '\.\/rate-week'/);
  assert.match(SOURCE, /from '\.\/house-catalog'/);
  assert.match(SOURCE, /from '\.\/booked-nights'/);
  assert.match(SOURCE, /nightAsk/);
  assert.match(SOURCE, /PUBLISHED_UNIT_RATES/);
  assert.match(SOURCE, /calendarAheadLine/);
  assert.match(SOURCE, /houseProfile/);
  assert.match(SOURCE, /Nothing is raised\. Nothing is posted\./);
});
