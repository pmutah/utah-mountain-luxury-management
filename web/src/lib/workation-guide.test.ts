import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WorkationGuideCard } from '../components/WorkationGuideCard.tsx';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import { quietHoursSentence } from './house-rules.ts';
import type { HouseId } from './market/types.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  ASK_NORA_LINE,
  CARD_TITLE,
  COPY_BUTTON_LABEL,
  DEFAULT_TEAM_ZONE,
  DEFAULT_WORK_STYLE,
  DEFAULT_WORKATION_SCOPE,
  MOUNTAIN_TIME_ZONE,
  NO_SPEC_LINE,
  QUIET_HOURS_END_MINUTES,
  QUIET_HOURS_START_MINUTES,
  TEAM_ZONES,
  WIFI_STAY_APP_LINE,
  WORK_STYLES,
  WORK_STYLE_WINDOWS,
  WORKATION_HOUSES,
  breakFor,
  buildWorkationPlan,
  dayPartFromMountainHour,
  driveSentence,
  findAmenity,
  formatClock,
  formatOffsetHours,
  formatRange,
  homeToMountain,
  houseLimits,
  housesInScope,
  listingMentions,
  mountainClock,
  normalizeTeamZone,
  normalizeWorkStyle,
  normalizeWorkationScope,
  opensAsQuietHoursEnd,
  overlapsQuietHours,
  publishedBlob,
  publishedDriveMinutes,
  riverWingNames,
  scopeLabel,
  workationTextIsClean,
  type WorkationScope,
} from './workation-guide.ts';

const DOLLAR = String.fromCharCode(36);
const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const SCOPES: WorkationScope[] = ['river', 'ranch', 'lindon', 'together'];

function read(...parts: string[]): string {
  return readFileSync(join(process.cwd(), ...parts), 'utf8');
}

/** Template placeholders use a dollar sign. A price is any dollar sign outside one. */
function hasPrice(text: string): boolean {
  return text.replaceAll('${', '').includes(DOLLAR);
}

function allowedMinutes(house: HouseId): Set<number> {
  const allowed = new Set<number>();
  for (const pin of CANYON_PINS) allowed.add(pin.minutes[house]);
  for (const origin of TRAVEL_ORIGINS) allowed.add(origin.minutesTo[house]);
  const stay = houseStay(house);
  const prose = [
    publishedBlob(house),
    stay.arrival,
    stay.parking,
    stay.bedrooms ?? '',
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.nearby.flatMap((place) => [place.name, place.note, place.area ?? '']),
  ].join('\n');
  for (const match of prose.matchAll(/(\d+)\s+minutes?/gi)) allowed.add(Number(match[1]));
  return allowed;
}

function minuteClaims(text: string): number[] {
  return [...text.matchAll(/(\d+)\s+minutes?/gi)].map((match) => Number(match[1]));
}

test('team zones are Eastern +2h, Central +1h, Mountain +0h, and Pacific -1h', () => {
  assert.equal(MOUNTAIN_TIME_ZONE, 'America/Denver');
  assert.deepEqual(
    TEAM_ZONES.map((zone) => [zone.id, zone.offsetHours, formatOffsetHours(zone.offsetHours)]),
    [
      ['ET', 2, '+2h'],
      ['CT', 1, '+1h'],
      ['MT', 0, '+0h'],
      ['PT', -1, '-1h'],
    ],
  );
  assert.deepEqual(
    WORK_STYLES.map((style) => style.id),
    ['early_east_coast_then_ski', 'split_focus_blocks', 'afternoon_west_coast_calls'],
  );
  assert.deepEqual(
    WORKATION_HOUSES.map((house) => house.id),
    ['river', 'ranch', 'lindon', 'together'],
  );
  assert.equal(DEFAULT_WORKATION_SCOPE, 'river');
  assert.equal(DEFAULT_TEAM_ZONE, 'ET');
  assert.equal(DEFAULT_WORK_STYLE, 'early_east_coast_then_ski');
  assert.equal(QUIET_HOURS_START_MINUTES, 22 * 60);
  assert.equal(QUIET_HOURS_END_MINUTES, 6 * 60);
});

test('home clocks convert onto Mountain Time, including the previous and next day', () => {
  assert.deepEqual(homeToMountain({ hour: 9, minute: 0 }, 2), { clock: { hour: 7, minute: 0 }, dayShift: 0 });
  assert.deepEqual(homeToMountain({ hour: 9, minute: 0 }, 1), { clock: { hour: 8, minute: 0 }, dayShift: 0 });
  assert.deepEqual(homeToMountain({ hour: 9, minute: 0 }, 0), { clock: { hour: 9, minute: 0 }, dayShift: 0 });
  assert.deepEqual(homeToMountain({ hour: 9, minute: 0 }, -1), { clock: { hour: 10, minute: 0 }, dayShift: 0 });
  assert.deepEqual(mountainClock({ hour: 8, minute: 0 }, 'ET'), { clock: { hour: 6, minute: 0 }, dayShift: 0 });
  assert.deepEqual(mountainClock({ hour: 15, minute: 30 }, 'PT'), { clock: { hour: 16, minute: 30 }, dayShift: 0 });

  const previous = homeToMountain({ hour: 0, minute: 30 }, 2);
  assert.deepEqual(previous, { clock: { hour: 22, minute: 30 }, dayShift: -1 });
  const midnight = homeToMountain({ hour: 2, minute: 0 }, 2);
  assert.deepEqual(midnight, { clock: { hour: 0, minute: 0 }, dayShift: 0 });
  assert.equal(formatRange(previous, midnight, 'MT'), '10:30 PM previous day to 12:00 AM MT');

  const next = homeToMountain({ hour: 23, minute: 30 }, -1);
  assert.deepEqual(next, { clock: { hour: 0, minute: 30 }, dayShift: 1 });
  assert.equal(formatRange(next, next, 'MT'), '12:30 AM to 12:30 AM MT next day');
});

test('clock labels use the house 12-hour form', () => {
  assert.equal(formatClock({ hour: 0, minute: 0 }), '12:00 AM');
  assert.equal(formatClock({ hour: 9, minute: 5 }), '9:05 AM');
  assert.equal(formatClock({ hour: 12, minute: 0 }), '12:00 PM');
  assert.equal(formatClock({ hour: 15, minute: 30 }), '3:30 PM');
  const same = homeToMountain({ hour: 8, minute: 30 }, 0);
  const end = homeToMountain({ hour: 11, minute: 30 }, 0);
  assert.equal(formatRange(same, end, 'MT'), '8:30 AM to 11:30 AM MT');
});

test('quiet hours are 10 PM through the minute before 6 AM', () => {
  assert.equal(overlapsQuietHours({ hour: 6, minute: 0 }, { hour: 9, minute: 0 }), false);
  assert.equal(overlapsQuietHours({ hour: 5, minute: 30 }, { hour: 6, minute: 30 }), true);
  assert.equal(overlapsQuietHours({ hour: 21, minute: 0 }, { hour: 22, minute: 0 }), false);
  assert.equal(overlapsQuietHours({ hour: 21, minute: 30 }, { hour: 22, minute: 30 }), true);
  assert.equal(overlapsQuietHours({ hour: 22, minute: 0 }, { hour: 23, minute: 0 }), true);
  assert.equal(overlapsQuietHours({ hour: 23, minute: 0 }, { hour: 1, minute: 0 }), true);
  assert.equal(overlapsQuietHours({ hour: 10, minute: 0 }, { hour: 14, minute: 0 }), false);
  assert.equal(opensAsQuietHoursEnd({ hour: 6, minute: 0 }), true);
  assert.equal(opensAsQuietHoursEnd({ hour: 6, minute: 1 }), false);
});

test('day parts split morning, midday, and afternoon on the mountain clock', () => {
  assert.equal(dayPartFromMountainHour(6), 'morning');
  assert.equal(dayPartFromMountainHour(10), 'morning');
  assert.equal(dayPartFromMountainHour(11), 'midday');
  assert.equal(dayPartFromMountainHour(12), 'midday');
  assert.equal(dayPartFromMountainHour(13), 'afternoon');
  assert.equal(dayPartFromMountainHour(16), 'afternoon');
  assert.equal(breakFor('river', 'morning').title, 'Sundance morning laps');
  assert.equal(breakFor('ranch', 'morning').title, 'Sundance morning');
  assert.equal(breakFor('lindon', 'morning').title, 'Sundance morning');
  assert.equal(breakFor('river', 'midday').title, 'Provo River Parkway walk');
  assert.equal(breakFor('lindon', 'afternoon').title, 'Valley coffee run');
});

test('drive minutes are the canyon map figures and nowhere else', () => {
  const sundance = CANYON_PINS.find((pin) => pin.id === 'sundance');
  const bridal = CANYON_PINS.find((pin) => pin.id === 'bridal');
  const vivian = CANYON_PINS.find((pin) => pin.id === 'vivian');
  const slopes = TRAVEL_ORIGINS.find((origin) => origin.id === 'siliconslopes');
  const byu = TRAVEL_ORIGINS.find((origin) => origin.id === 'byu');
  assert.ok(sundance && bridal && vivian && slopes && byu);
  for (const house of HOUSES) {
    assert.equal(publishedDriveMinutes(house, 'sundance'), sundance.minutes[house]);
    assert.equal(publishedDriveMinutes(house, 'bridal-veil'), bridal.minutes[house]);
    assert.equal(publishedDriveMinutes(house, 'vivian-park'), vivian.minutes[house]);
    assert.equal(publishedDriveMinutes(house, 'silicon-slopes'), slopes.minutesTo[house]);
    assert.equal(publishedDriveMinutes(house, 'byu'), byu.minutesTo[house]);
  }
  assert.match(driveSentence('Sundance Mountain Resort', sundance.minutes.river), /10 minutes/);
  assert.match(driveSentence('Sundance Mountain Resort', sundance.minutes.river), /Planning figure, not live traffic/);
  assert.match(driveSentence('Vivian Park', 0), /does not add a drive/);
});

test('the River House plan uses the three wings, the chargers, and no invented network spec', () => {
  const plan = buildWorkationPlan({ house: 'river', zone: 'ET', style: 'early_east_coast_then_ski' });
  const wings = riverWingNames();
  assert.deepEqual(wings, ['Main Lodge', 'Recreation Wing', 'Garage Suite']);
  for (const wing of wings) assert.match(plan.note, new RegExp(wing));
  for (const unit of RIVER_UNIT_DETAIL) assert.match(plan.note, new RegExp(unit.name.replace(/^River\s+/, '')));
  const ev = findAmenity('river', /EV charger/i);
  assert.equal(ev, 'Three EV chargers');
  assert.match(plan.note, /Three EV chargers/);
  assert.match(plan.note, /one open room/);
  assert.match(plan.note, /bunks for the kids/);
  assert.match(plan.note, /second kitchen/);
  assert.match(plan.note, /over the garage/i);
  assert.match(plan.note, /Dedicated workspace/);
  assert.match(plan.note, /Office and laundry/);
  assert.match(plan.note, /Sundance morning laps/);
  assert.match(plan.note, /Sundance is a short drive up the canyon/);
  assert.match(plan.note, /Provo River Parkway starts at Vivian Park/);
  assert.match(plan.note, /does not claim a measured sound rating/);
  assert.match(plan.note, /hot tub and a barrel sauna/);
  assert.equal(listingMentions('river', /sauna/i), true);
  assert.doesNotMatch(plan.note, /does not include a sauna/);
  assert.doesNotMatch(plan.note, /Eliane|coworking brand|Fast Wi-Fi/);
  assert.equal(plan.quietHours[0]?.sentence, quietHoursSentence('river'));
});

test('an East-coast morning becomes a 6:00 AM Mountain call window', () => {
  const plan = buildWorkationPlan({ house: 'river', zone: 'ET', style: 'early_east_coast_then_ski' });
  const calls = plan.windows.find((window) => window.id === 'east-overlap');
  const pause = plan.windows.find((window) => window.id === 'canyon-break');
  assert.ok(calls && pause);
  assert.equal(calls.homeLabel, '8:00 AM to 11:00 AM ET');
  assert.equal(calls.mountainLabel, '6:00 AM to 9:00 AM MT');
  assert.equal(calls.quietOverlap, false);
  assert.match(calls.quietNote, /quiet hours end/i);
  assert.match(calls.spaceHint, /Recreation Wing/);
  assert.equal(pause.breakTitle, 'Sundance morning laps');
  assert.match(pause.breakDetail ?? '', /planning drive of 10 minutes/);
  assert.match(plan.note, /8:00 AM to 11:00 AM ET → 6:00 AM to 9:00 AM MT/);
});

test('the Ranch House plan keeps the casita, the pergola tub, and no sauna', () => {
  const plan = buildWorkationPlan({ house: 'ranch', zone: 'CT', style: 'split_focus_blocks' });
  const casita = houseProfile('ranch').rooms.find((room) => /casita/i.test(room.name));
  assert.ok(casita?.note);
  assert.match(plan.note, /Casita/);
  assert.match(plan.note, /Detached, off the garage/);
  assert.match(plan.note, new RegExp(casita.note.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(plan.note, /half-acre lot in Lindon/);
  assert.match(plan.note, /minutes from the Provo Canyon mouth/);
  assert.match(plan.note, /Hot tub under a pergola/);
  assert.match(plan.note, /does not include a sauna/);
  assert.equal(listingMentions('ranch', /sauna/i), false);
  assert.equal(listingMentions('ranch', /hot tub/i), true);
  assert.equal(listingMentions('ranch', /pergola/i), true);
  assert.doesNotMatch(plan.note, /barrel sauna|Sundance morning laps|Three EV chargers/);
  assert.match(plan.note, /does not publish a dedicated workspace or an office/);
  assert.match(plan.note, /detached casita/i);
  const pause = plan.windows.find((window) => window.kind === 'break');
  assert.equal(pause?.breakTitle, 'Sundance morning');
  assert.match(pause?.breakDetail ?? '', /planning drive of 26 minutes/);
  assert.match(pause?.breakDetail ?? '', /planning drive of 15 minutes/);
});

test('the Lindon House plan is the valley hub, with a fenced yard and no tub or sauna', () => {
  const plan = buildWorkationPlan({ house: 'lindon', zone: 'MT', style: 'afternoon_west_coast_calls' });
  const slopes = TRAVEL_ORIGINS.find((origin) => origin.id === 'siliconslopes');
  const byu = TRAVEL_ORIGINS.find((origin) => origin.id === 'byu');
  assert.ok(slopes && byu);
  assert.match(plan.note, /The Lindon House is the quiet one/);
  assert.match(plan.note, /most private room in the house/);
  assert.match(plan.note, /Fenced yard/);
  assert.match(plan.note, /does not include a hot tub or a sauna/);
  assert.equal(listingMentions('lindon', /hot tub/i), false);
  assert.equal(listingMentions('lindon', /sauna/i), false);
  assert.match(plan.note, /Silicon Slopes \/ Lehi Tech Corridor/);
  assert.match(plan.note, new RegExp(`planning drive of ${slopes.minutesTo.lindon} minutes`));
  assert.match(plan.note, /Eliane French Bakery in Lindon/);
  assert.match(plan.note, /does not add a drive time to the bakery/);
  assert.match(plan.note, /Station 22 in Provo/);
  assert.match(plan.note, /does not name a coworking brand/);
  assert.match(plan.note, /About 15 minutes to BYU and 10 to UVU/);
  assert.match(plan.note, new RegExp(`planning drive of ${byu.minutesTo.lindon} minutes`));
  assert.match(plan.note, /does not publish a dedicated workspace or an office/);
  assert.doesNotMatch(plan.note, /laps|barrel sauna|pergola|Three EV chargers|Casita/);
  assert.equal(plan.offsetLabel, '+0h');
  const calls = plan.windows.find((window) => window.id === 'west-calls');
  assert.equal(calls?.homeLabel, '12:30 PM to 3:30 PM MT');
  assert.equal(calls?.mountainLabel, '12:30 PM to 3:30 PM MT');
  const pause = plan.windows.find((window) => window.id === 'after-call-break');
  assert.equal(pause?.breakTitle, 'Valley coffee run');
});

test('Pacific afternoon calls land later on the mountain clock', () => {
  const plan = buildWorkationPlan({ house: 'river', zone: 'PT', style: 'afternoon_west_coast_calls' });
  const calls = plan.windows.find((window) => window.id === 'west-calls');
  const pause = plan.windows.find((window) => window.id === 'after-call-break');
  assert.equal(calls?.homeLabel, '12:30 PM to 3:30 PM PT');
  assert.equal(calls?.mountainLabel, '1:30 PM to 4:30 PM MT');
  assert.equal(pause?.homeLabel, '3:30 PM to 5:00 PM PT');
  assert.equal(pause?.mountainLabel, '4:30 PM to 6:00 PM MT');
  assert.equal(pause?.breakTitle, 'Valley coffee run');
  assert.match(pause?.breakDetail ?? '', /Sundance Deli/);
  assert.match(pause?.breakDetail ?? '', /Coffee, sandwiches, and pizza/);
  assert.doesNotMatch(pause?.breakDetail ?? '', /Eliane|laps/);
  assert.equal(plan.offsetHours, -1);
  assert.equal(plan.offsetLabel, '-1h');
});

test('River and Ranch together stay on those two houses', () => {
  const plan = buildWorkationPlan({ house: 'together', zone: 'ET', style: 'early_east_coast_then_ski' });
  assert.deepEqual(housesInScope('together'), ['river', 'ranch']);
  assert.equal(scopeLabel('together'), 'The River House and the Ranch House');
  assert.match(plan.note, /Main Lodge/);
  assert.match(plan.note, /Casita/);
  assert.match(plan.note, /Three EV chargers/);
  assert.match(plan.note, /does not include a sauna/);
  assert.match(plan.note, /barrel sauna/);
  assert.match(plan.note, /planning drive of 22 minutes/);
  assert.equal(plan.quietHours.map((line) => line.house).join(','), 'river,ranch');
  assert.doesNotMatch(plan.note, /The Lindon House/);
  assert.doesNotMatch(plan.note, /Fenced yard/);
  assert.doesNotMatch(plan.limits.join('\n'), /does not include a hot tub/);
});

test('Mountain Time split blocks do not shift the home clock', () => {
  const plan = buildWorkationPlan({ house: 'ranch', zone: 'MT', style: 'split_focus_blocks' });
  const focus = plan.windows.find((window) => window.id === 'morning-focus');
  const pause = plan.windows.find((window) => window.id === 'midday-break');
  const calls = plan.windows.find((window) => window.id === 'afternoon-block');
  assert.equal(focus?.homeLabel, '8:30 AM to 11:30 AM MT');
  assert.equal(focus?.mountainLabel, focus?.homeLabel);
  assert.equal(pause?.breakTitle, 'Provo River Parkway walk');
  assert.match(pause?.breakDetail ?? '', /Bridal Veil Falls on the Provo River Parkway is a planning drive of 15 minutes/);
  assert.equal(calls?.homeLabel, '1:30 PM to 4:00 PM MT');
  assert.equal(calls?.mountainLabel, calls?.homeLabel);
  assert.equal(calls?.quietOverlap, false);
  assert.equal(calls?.quietNote, '');
});

test('every house, zone, and style stays factual and free of prices, speeds, secrets, and booking pitches', () => {
  const problems: string[] = [];
  for (const scope of SCOPES) {
    for (const zone of TEAM_ZONES) {
      for (const style of WORK_STYLES) {
        const plan = buildWorkationPlan({ house: scope, zone: zone.id, style: style.id });
        const label = `${scope} ${zone.id} ${style.id}`;
        if (!workationTextIsClean(plan.note)) problems.push(`${label} unclean`);
        if (!plan.note.includes(WIFI_STAY_APP_LINE)) problems.push(`${label} missing stay app`);
        if (!plan.note.includes(ASK_NORA_LINE)) problems.push(`${label} missing Nora`);
        if (!plan.note.includes(NO_SPEC_LINE)) problems.push(`${label} missing spec line`);
        if (/password|\bssid\b|door code|Fast Wi-Fi|Book now|Instantly book|pay now/i.test(plan.note)) {
          problems.push(`${label} secret or pitch`);
        }
        if (scope !== 'lindon' && plan.note.includes('The Lindon House')) problems.push(`${label} names Lindon House`);
        const allowed = new Set<number>();
        for (const house of housesInScope(scope)) {
          for (const minutes of allowedMinutes(house)) allowed.add(minutes);
        }
        for (const minutes of minuteClaims(plan.note)) {
          if (!allowed.has(minutes)) problems.push(`${label} invented ${minutes} minutes`);
        }
        for (const window of plan.windows) {
          if (!plan.note.includes(window.mountainLabel)) problems.push(`${label} dropped ${window.id}`);
          if (window.kind === 'break' && !window.breakDetail) problems.push(`${label} break without an idea`);
        }
        for (const line of plan.quietHours) {
          if (line.sentence !== quietHoursSentence(line.house)) problems.push(`${label} quiet hours drifted`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('each work style has a call block and a break, in home-clock order', () => {
  for (const style of WORK_STYLES) {
    const windows = WORK_STYLE_WINDOWS[style.id];
    assert.ok(windows.some((window) => window.kind === 'calls'));
    assert.ok(windows.some((window) => window.kind === 'break'));
    for (const window of windows) {
      const start = window.start.hour * 60 + window.start.minute;
      const end = window.end.hour * 60 + window.end.minute;
      assert.ok(end > start, window.id);
      assert.ok(start >= 8 * 60 && end <= 17 * 60, window.id);
    }
  }
});

test('unknown inputs fall back to the River House, Eastern, and the early style', () => {
  assert.equal(normalizeWorkationScope('nope'), 'river');
  assert.equal(normalizeWorkationScope('together'), 'together');
  assert.equal(normalizeTeamZone('PT'), 'PT');
  assert.equal(normalizeTeamZone('UTC'), 'ET');
  assert.equal(normalizeWorkStyle('split_focus_blocks'), 'split_focus_blocks');
  assert.equal(normalizeWorkStyle(''), 'early_east_coast_then_ski');
  const plan = buildWorkationPlan({ house: 'floating', zone: 'GMT', style: 'always-on' });
  assert.equal(plan.scope, 'river');
  assert.equal(plan.zone, 'ET');
  assert.equal(plan.style, 'early_east_coast_then_ski');
  assert.equal(houseLimits('lindon').join(' '), 'The Lindon House listing does not include a hot tub or a sauna.');
  assert.match(houseLimits('ranch').join(' '), /does not include a sauna/);
  assert.doesNotMatch(houseLimits('ranch').join(' '), /does not include a hot tub/);
});

test('the cleaner rejects prices, speeds, phones, secrets, and instant booking', () => {
  assert.equal(workationTextIsClean(`Rate ${DOLLAR}40`), false);
  assert.equal(workationTextIsClean('800 Mbps down'), false);
  assert.equal(workationTextIsClean('gigabit fiber'), false);
  assert.equal(workationTextIsClean('Call 801-555-0199'), false);
  assert.equal(workationTextIsClean('Call 435-555-0199'), false);
  assert.equal(workationTextIsClean('Book now'), false);
  assert.equal(workationTextIsClean('Instantly book the weekend'), false);
  assert.equal(workationTextIsClean('pay now'), false);
  assert.equal(workationTextIsClean('password: alpine'), false);
  assert.equal(workationTextIsClean('ssid: lodge'), false);
  assert.equal(workationTextIsClean('xfinity'), false);
  assert.equal(workationTextIsClean(WIFI_STAY_APP_LINE), true);
  assert.equal(workationTextIsClean(ASK_NORA_LINE), true);
  assert.match(WIFI_STAY_APP_LINE, /Private Wi-Fi credentials appear inside the authenticated guest Stay App before arrival/);
  assert.match(ASK_NORA_LINE, /ask Nora in advance/);
});

test('the card renders the converter, the copy control, and the quiet-hours note', () => {
  const html = renderToStaticMarkup(createElement(WorkationGuideCard, { house: 'river' }));
  assert.match(html, /data-bot="workation-guide-card"/);
  assert.match(html, /data-house="river"/);
  assert.match(html, /data-zone="ET"/);
  assert.match(html, /data-style="early_east_coast_then_ski"/);
  assert.match(html, /data-themes="alpine-pine fresh-snow"/);
  assert.match(html, new RegExp(CARD_TITLE));
  assert.match(html, /font-display/);
  assert.match(html, /Copy Workation (&amp;|&) Quiet-Hours Note/);
  assert.equal(COPY_BUTTON_LABEL, 'Copy Workation & Quiet-Hours Note');
  assert.match(html, /data-bot="workation-copy"/);
  assert.match(html, /data-bot="workation-note"/);
  assert.match(html, /data-bot="workation-stay-app"/);
  assert.match(html, /data-bot="workation-ask-nora"/);
  assert.match(html, /data-bot="workation-zone-PT"/);
  assert.match(html, /data-bot="workation-style-afternoon_west_coast_calls"/);
  assert.match(html, /6:00 AM to 9:00 AM MT/);
  assert.match(html, /Sundance morning laps/);
  assert.match(html, /Private Wi-Fi credentials appear inside the authenticated guest Stay App before arrival/);
  assert.match(html, /ask Nora in advance/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /focus-visible/);
  assert.match(html, /--uml-ink/);
  assert.match(html, /--uml-gold/);
  assert.doesNotMatch(html, /workation-house-lindon/);
  assert.equal(hasPrice(html), false);
  assert.doesNotMatch(html, /801-|435-|Book now|Instantly book|pay now|Mbps|password|ssid/i);

  const together = renderToStaticMarkup(createElement(WorkationGuideCard, { house: 'together' }));
  assert.match(together, /data-house="together"/);
  assert.match(together, /Main Lodge/);
  assert.match(together, /Casita/);
  assert.doesNotMatch(together, /The Lindon House/);

  const open = renderToStaticMarkup(createElement(WorkationGuideCard, {}));
  assert.match(open, /data-bot="workation-house-river"/);
  assert.match(open, /data-bot="workation-house-ranch"/);
  assert.match(open, /data-bot="workation-house-lindon"/);
  assert.match(open, /data-bot="workation-house-together"/);

  const card = read('src/components/WorkationGuideCard.tsx');
  const engine = read('src/lib/workation-guide.ts');
  assert.match(card, /node\?\.select\(\)/);
  assert.match(card, /prefers-reduced-motion/);
  assert.match(card, /font-display/);
  assert.match(card, /focus-visible/);
  assert.match(card, /--uml-/);
  assert.equal(hasPrice(card), false);
  assert.equal(hasPrice(engine), false);
  assert.doesNotMatch(card, /801-|435-|Book now|Instantly book|pay now/);
});
