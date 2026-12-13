/**
 * Mountain workation and quiet-call planner.
 *
 * Layout, amenities, and nearby stops are read from the house catalog, the guest guide,
 * the River unit list, and the canyon map. Drive minutes are those published planning
 * figures. This module does not invent a speed, an ISP, a jack count, a monitor count,
 * a network name, or a passphrase.
 */

import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const MOUNTAIN_TIME_ZONE = 'America/Denver';
export const PLANNING_NOTE = 'Planning figure, not live traffic.';
export const CARD_KICKER = 'Mountain workation';
export const CARD_TITLE = 'Quiet calls on mountain time';
export const COPY_BUTTON_LABEL = 'Copy Workation & Quiet-Hours Note';

export const WIFI_STAY_APP_LINE =
  'Private Wi-Fi credentials appear inside the authenticated guest Stay App before arrival, the day before check-in, after the house rules are read. This guide does not print a network name or a passphrase.';

export const ASK_NORA_LINE =
  'For a mission-critical broadcast or a multi-person video call, ask Nora in advance.';

export const NO_SPEC_LINE =
  'A megabit speed, an ISP name, an Ethernet jack count, and a monitor count are not published, so this guide states none.';

export const GROUP_SHARE_LINE =
  'Share this note with the group so remote workers and family can keep calls inside these Mountain Time windows and outside quiet hours.';

export const RESERVE_LINE = 'This note does not reserve the house.';

/** Quiet hours run from 10:00 PM through the minute before 6:00 AM, Mountain Time. */
export const QUIET_HOURS_START_MINUTES = 22 * 60;
export const QUIET_HOURS_END_MINUTES = 6 * 60;

export const TEAM_ZONES = [
  { id: 'ET', label: 'Eastern', offsetHours: 2, detail: 'Two hours ahead of Mountain Time.' },
  { id: 'CT', label: 'Central', offsetHours: 1, detail: 'One hour ahead of Mountain Time.' },
  { id: 'MT', label: 'Mountain', offsetHours: 0, detail: 'The house clock.' },
  { id: 'PT', label: 'Pacific', offsetHours: -1, detail: 'One hour behind Mountain Time.' },
] as const;

export type TeamZoneId = (typeof TEAM_ZONES)[number]['id'];

export const WORK_STYLES = [
  {
    id: 'early_east_coast_then_ski',
    label: 'Early East Coast, then ski',
    detail: 'Cover the home-office morning, then take the canyon or valley break.',
  },
  {
    id: 'split_focus_blocks',
    label: 'Split focus blocks',
    detail: 'A morning focus block, a real break, then an afternoon block.',
  },
  {
    id: 'afternoon_west_coast_calls',
    label: 'Afternoon West Coast calls',
    detail: 'Protect the morning, take the home-office afternoon on calls, then step outside.',
  },
] as const;

export type WorkStyleId = (typeof WORK_STYLES)[number]['id'];
export type WorkationScope = HouseId | 'together';
export type WindowKind = 'calls' | 'focus' | 'break';
export type DayPart = 'morning' | 'midday' | 'afternoon';
export type DrivePlaceId = 'sundance' | 'bridal-veil' | 'vivian-park' | 'riverwoods' | 'silicon-slopes' | 'byu';

export type Clock = { readonly hour: number; readonly minute: number };

export type StyleWindowSeed = {
  readonly id: string;
  readonly kind: WindowKind;
  readonly title: string;
  readonly start: Clock;
  readonly end: Clock;
};

export const WORK_STYLE_WINDOWS: Record<WorkStyleId, readonly StyleWindowSeed[]> = {
  early_east_coast_then_ski: [
    {
      id: 'east-overlap',
      kind: 'calls',
      title: 'East-coast overlap',
      start: { hour: 8, minute: 0 },
      end: { hour: 11, minute: 0 },
    },
    {
      id: 'canyon-break',
      kind: 'break',
      title: 'Canyon or valley break',
      start: { hour: 11, minute: 0 },
      end: { hour: 13, minute: 30 },
    },
    {
      id: 'inbox-close',
      kind: 'focus',
      title: 'Optional inbox close',
      start: { hour: 15, minute: 30 },
      end: { hour: 16, minute: 30 },
    },
  ],
  split_focus_blocks: [
    {
      id: 'morning-focus',
      kind: 'focus',
      title: 'Morning focus',
      start: { hour: 8, minute: 30 },
      end: { hour: 11, minute: 30 },
    },
    {
      id: 'midday-break',
      kind: 'break',
      title: 'Midday break',
      start: { hour: 11, minute: 30 },
      end: { hour: 13, minute: 30 },
    },
    {
      id: 'afternoon-block',
      kind: 'calls',
      title: 'Afternoon block',
      start: { hour: 13, minute: 30 },
      end: { hour: 16, minute: 0 },
    },
  ],
  afternoon_west_coast_calls: [
    {
      id: 'protected-morning',
      kind: 'focus',
      title: 'Protected morning',
      start: { hour: 8, minute: 0 },
      end: { hour: 11, minute: 30 },
    },
    {
      id: 'west-calls',
      kind: 'calls',
      title: 'West-coast call window',
      start: { hour: 12, minute: 30 },
      end: { hour: 15, minute: 30 },
    },
    {
      id: 'after-call-break',
      kind: 'break',
      title: 'After-call break',
      start: { hour: 15, minute: 30 },
      end: { hour: 17, minute: 0 },
    },
  ],
};

export const WORKATION_HOUSES = [
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
  { id: 'together', label: 'River + Ranch' },
] as const satisfies readonly { id: WorkationScope; label: string }[];

export const DEFAULT_WORKATION_SCOPE: WorkationScope = 'river';
export const DEFAULT_TEAM_ZONE: TeamZoneId = 'ET';
export const DEFAULT_WORK_STYLE: WorkStyleId = 'early_east_coast_then_ski';

export type ZonedClock = { readonly clock: Clock; readonly dayShift: -1 | 0 | 1 };

export type WorkStrength = {
  id: string;
  title: string;
  detail: string;
  source: string;
};

export type WorkationWindow = {
  id: string;
  kind: WindowKind;
  title: string;
  homeLabel: string;
  mountainLabel: string;
  quietOverlap: boolean;
  quietNote: string;
  spaceHint: string;
  breakTitle: string | null;
  breakDetail: string | null;
};

export type QuietHoursLine = {
  house: HouseId;
  label: string;
  sentence: string;
};

export type WorkationPlan = {
  scope: WorkationScope;
  scopeLabel: string;
  zone: TeamZoneId;
  zoneLabel: string;
  offsetHours: number;
  offsetLabel: string;
  style: WorkStyleId;
  styleLabel: string;
  styleDetail: string;
  lead: string;
  stayAppLine: string;
  askNora: string;
  noSpecLine: string;
  workspaceLines: readonly string[];
  strengths: readonly WorkStrength[];
  limits: readonly string[];
  windows: readonly WorkationWindow[];
  quietHours: readonly QuietHoursLine[];
  note: string;
};

export type WorkationPlanInput = {
  house?: WorkationScope | string | null;
  zone?: TeamZoneId | string | null;
  style?: WorkStyleId | string | null;
};

const SCOPE_LABEL: Record<WorkationScope, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'The River House and the Ranch House',
};

const WING_RANK: Record<string, number> = {
  'main-lodge': 0,
  'recreation-wing': 1,
  'garage-suite': 2,
};

const PIN_PLACE: Record<'sundance' | 'bridal-veil' | 'vivian-park' | 'riverwoods', string> = {
  sundance: 'sundance',
  'bridal-veil': 'bridal',
  'vivian-park': 'vivian',
  riverwoods: 'riverwoods',
};

const BANNED = new RegExp(
  [
    '\\bMbps\\b',
    '\\bmbps\\b',
    '\\bgigabit\\b',
    ['801', '435'].map((code) => `${code}-`).join('|'),
    'xfinity',
    'comcast',
    'centurylink',
    'starlink',
    'google fiber',
    'quantum fiber',
    '\\bssid\\b',
    'password\\s*[:=]',
    ['book now', 'instantly book', 'pay now', 'instant book'].join('|'),
  ].join('|'),
  'i',
);

export function formatOffsetHours(hours: number): string {
  if (hours > 0) return `+${hours}h`;
  if (hours < 0) return `${hours}h`;
  return '+0h';
}

export function formatClock(clock: Clock): string {
  const hour = clock.hour % 12 === 0 ? 12 : clock.hour % 12;
  const minute = String(clock.minute).padStart(2, '0');
  const suffix = clock.hour < 12 ? 'AM' : 'PM';
  return `${hour}:${minute} ${suffix}`;
}

function dayShiftSuffix(shift: -1 | 0 | 1): string {
  if (shift < 0) return ' previous day';
  if (shift > 0) return ' next day';
  return '';
}

export function formatRange(start: ZonedClock, end: ZonedClock, zone: string): string {
  if (start.dayShift === end.dayShift) {
    return `${formatClock(start.clock)} to ${formatClock(end.clock)} ${zone}${dayShiftSuffix(start.dayShift)}`;
  }
  return `${formatClock(start.clock)}${dayShiftSuffix(start.dayShift)} to ${formatClock(end.clock)}${dayShiftSuffix(end.dayShift)} ${zone}`;
}

/** Home-zone clock to Mountain Time. `offsetHours` is how far ahead the home zone sits (+2 ET, -1 PT). */
export function homeToMountain(clock: Clock, offsetHours: number): ZonedClock {
  const raw = clock.hour * 60 + clock.minute - offsetHours * 60;
  if (raw < 0) {
    const minute = raw + 1440;
    return { clock: { hour: Math.floor(minute / 60), minute: minute % 60 }, dayShift: -1 };
  }
  if (raw >= 1440) {
    const minute = raw - 1440;
    return { clock: { hour: Math.floor(minute / 60), minute: minute % 60 }, dayShift: 1 };
  }
  return { clock: { hour: Math.floor(raw / 60), minute: raw % 60 }, dayShift: 0 };
}

export function mountainClock(clock: Clock, zone: TeamZoneId): ZonedClock {
  const offset = TEAM_ZONES.find((item) => item.id === zone)?.offsetHours ?? 0;
  return homeToMountain(clock, offset);
}

export function dayPartFromMountainHour(hour: number): DayPart {
  if (hour < 11) return 'morning';
  if (hour < 13) return 'midday';
  return 'afternoon';
}

function minuteOf(clock: Clock): number {
  return clock.hour * 60 + clock.minute;
}

function inQuiet(minute: number): boolean {
  return minute >= QUIET_HOURS_START_MINUTES || minute < QUIET_HOURS_END_MINUTES;
}

/** True when any minute of the half-open Mountain interval falls inside quiet hours. */
export function overlapsQuietHours(start: Clock, end: Clock): boolean {
  const open = minuteOf(start);
  const close = minuteOf(end);
  const span = close > open ? close - open : close + 1440 - open;
  if (span <= 0) return false;
  for (let step = 0; step < span; step += 1) {
    if (inQuiet((open + step) % 1440)) return true;
  }
  return false;
}

export function opensAsQuietHoursEnd(start: Clock): boolean {
  return minuteOf(start) === QUIET_HOURS_END_MINUTES;
}

export function normalizeWorkationScope(value: string | null | undefined): WorkationScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return DEFAULT_WORKATION_SCOPE;
}

export function normalizeTeamZone(value: string | null | undefined): TeamZoneId {
  const found = TEAM_ZONES.find((zone) => zone.id === value);
  return found ? found.id : DEFAULT_TEAM_ZONE;
}

export function normalizeWorkStyle(value: string | null | undefined): WorkStyleId {
  const found = WORK_STYLES.find((style) => style.id === value);
  return found ? found.id : DEFAULT_WORK_STYLE;
}

export function housesInScope(scope: WorkationScope): HouseId[] {
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

export function scopeLabel(scope: WorkationScope): string {
  return SCOPE_LABEL[scope];
}

export function riverWingNames(): string[] {
  return [...RIVER_UNIT_DETAIL]
    .sort((a, b) => (WING_RANK[a.id] ?? 9) - (WING_RANK[b.id] ?? 9))
    .map((unit) => unit.name.replace(/^River\s+/, ''));
}

export function publishedBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

export function listingMentions(house: HouseId, pattern: RegExp): boolean {
  return pattern.test(publishedBlob(house));
}

export function findAmenity(house: HouseId, pattern: RegExp): string | null {
  const item = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((line) => pattern.test(line));
  return item ?? null;
}

export function publishedDriveMinutes(house: HouseId, place: DrivePlaceId): number | null {
  if (place === 'silicon-slopes') {
    return TRAVEL_ORIGINS.find((origin) => origin.id === 'siliconslopes')?.minutesTo[house] ?? null;
  }
  if (place === 'byu') {
    return TRAVEL_ORIGINS.find((origin) => origin.id === 'byu')?.minutesTo[house] ?? null;
  }
  const pinId = PIN_PLACE[place];
  const minutes = CANYON_PINS.find((pin) => pin.id === pinId)?.minutes[house];
  return minutes === undefined ? null : minutes;
}

export function driveSentence(place: string, minutes: number): string {
  if (minutes === 0) return `${place} does not add a drive from this house. ${PLANNING_NOTE}`;
  return `${place} is a planning drive of ${minutes} minutes. ${PLANNING_NOTE}`;
}

function joinAnd(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function storySentence(house: HouseId, pattern: RegExp): string | null {
  const parts = houseProfile(house)
    .story.join(' ')
    .split(/(?<=\.)\s+/);
  return parts.find((sentence) => pattern.test(sentence)) ?? null;
}

function nearbyPlace(house: HouseId, name: string) {
  return houseStay(house).nearby.find((place) => place.name === name) ?? null;
}

function pinById(id: string) {
  return CANYON_PINS.find((pin) => pin.id === id) ?? null;
}

function originById(id: string) {
  return TRAVEL_ORIGINS.find((origin) => origin.id === id) ?? null;
}

export function workationTextIsClean(text: string): boolean {
  if (text.includes(String.fromCharCode(36))) return false;
  return !BANNED.test(text);
}

function quietNoteFor(start: Clock, end: Clock): { overlap: boolean; note: string } {
  const published = quietHoursSentence('river') || 'Quiet hours are in the house rules.';
  if (overlapsQuietHours(start, end)) {
    return {
      overlap: true,
      note: `This window runs into published quiet hours. ${published} Move the call so the house can sleep.`,
    };
  }
  if (opensAsQuietHoursEnd(start)) {
    return {
      overlap: false,
      note: `This window opens as published quiet hours end. ${published} Keep the first minutes soft if the house is still asleep.`,
    };
  }
  return { overlap: false, note: '' };
}

function spaceHint(scope: WorkationScope, kind: WindowKind): string {
  if (kind === 'break') return '';
  if (scope === 'river') {
    return 'Take this block outside the open kitchen room: the Recreation Wing, or the Garage Suite over the garage.';
  }
  if (scope === 'ranch') {
    return 'Take this block in the detached casita, off the garage and apart from the main house.';
  }
  if (scope === 'lindon') {
    return 'Take this block in the downstairs suite, the most private room on the listing.';
  }
  return 'At the River House, use the Recreation Wing or the Garage Suite. At the Ranch House, use the detached casita.';
}

function morningTitle(scope: WorkationScope): string {
  const quick = housesInScope(scope).some((house) => {
    const minutes = publishedDriveMinutes(house, 'sundance');
    return minutes !== null && minutes <= 15;
  });
  return quick ? 'Sundance morning laps' : 'Sundance morning';
}

function morningSentence(house: HouseId): string {
  const minutes = publishedDriveMinutes(house, 'sundance');
  const bridal = publishedDriveMinutes(house, 'bridal-veil');
  const lines = [`${SCOPE_LABEL[house]}.`];
  if (minutes !== null && minutes <= 15) {
    lines.push('Sundance morning laps between calls.');
    lines.push(driveSentence('Sundance Mountain Resort', minutes));
  } else if (minutes !== null) {
    lines.push('A morning at Sundance uses the published planning drive.');
    lines.push(driveSentence('Sundance Mountain Resort', minutes));
  }
  const shortDrive = storySentence(house, /Sundance is a short drive up the canyon\./);
  if (shortDrive) lines.push(`Published house story: ${shortDrive}`);
  if (house === 'river') {
    lines.push('The Provo River Parkway starts at Vivian Park, where the house sits.');
  } else if (bridal !== null) {
    lines.push(`A closer canyon walk is on the paved trail. ${driveSentence('Bridal Veil Falls on the Provo River Parkway', bridal)}`);
  }
  return lines.join(' ');
}

function middaySentence(house: HouseId): string {
  const parkway = nearbyPlace(house, 'Provo River Parkway');
  const note = parkway?.note ?? 'Paved trail along the Provo River.';
  const vivian = publishedDriveMinutes(house, 'vivian-park');
  const bridal = publishedDriveMinutes(house, 'bridal-veil');
  if (vivian === 0) {
    return `${SCOPE_LABEL[house]}: Provo River Parkway walk. ${note} The paved trail starts at Vivian Park, where the house sits.`;
  }
  const closer = bridal === null ? '' : driveSentence('Bridal Veil Falls on the Provo River Parkway', bridal);
  return `${SCOPE_LABEL[house]}: Provo River Parkway walk. ${note} ${closer}`.trim();
}

function afternoonSentence(house: HouseId): string {
  if (house === 'river') {
    const deli = nearbyPlace(house, 'Sundance Deli');
    const minutes = publishedDriveMinutes(house, 'sundance');
    const woodsMinutes = publishedDriveMinutes(house, 'riverwoods');
    const woods = pinById('riverwoods');
    return [
      `${SCOPE_LABEL[house]}: valley coffee run.`,
      deli ? `${deli.name} is the published coffee stop. Published note: ${deli.note}` : '',
      minutes === null ? '' : driveSentence('Sundance Mountain Resort', minutes),
      woods && woodsMinutes !== null ? driveSentence(woods.name, woodsMinutes) : '',
      woods?.note ?? '',
      'This guide names only stops the guest guide or the canyon map lists.',
    ]
      .filter((line) => line.length > 0)
      .join(' ');
  }
  const eliane = nearbyPlace(house, 'Eliane French Bakery');
  const station = nearbyPlace(house, 'Station 22');
  const byu = publishedDriveMinutes(house, 'byu');
  const slopes = house === 'lindon' ? originById('siliconslopes') : null;
  const slopeMinutes = house === 'lindon' ? publishedDriveMinutes(house, 'silicon-slopes') : null;
  return [
    `${SCOPE_LABEL[house]}: valley coffee run.`,
    eliane
      ? `${eliane.name}${eliane.area ? ` in ${eliane.area}` : ''}. Published note: ${eliane.note} This guide does not add a drive time to the bakery.`
      : '',
    station ? `${station.name}${station.area ? ` in ${station.area}` : ''}. Published note: ${station.note}` : '',
    byu === null ? '' : driveSentence('BYU campus', byu),
    slopes && slopeMinutes !== null ? driveSentence(slopes.label, slopeMinutes) : '',
    slopes?.winterNote ?? '',
    house === 'lindon' ? 'Provo and Orem are the published coffee and dining corridor. This guide does not name a coworking brand.' : '',
  ]
    .filter((line) => line.length > 0)
    .join(' ');
}

export function breakFor(scope: WorkationScope, part: DayPart): { title: string; detail: string } {
  const houses = housesInScope(scope);
  if (part === 'morning') {
    return {
      title: morningTitle(scope),
      detail: `${houses.map((house) => morningSentence(house)).join(' ')} The resort sets its own hours. This note does not promise a lift is turning.`,
    };
  }
  if (part === 'midday') {
    return {
      title: 'Provo River Parkway walk',
      detail: houses.map((house) => middaySentence(house)).join(' '),
    };
  }
  return {
    title: 'Valley coffee run',
    detail: houses.map((house) => afternoonSentence(house)).join(' '),
  };
}

function workspaceLines(house: HouseId): string[] {
  const name = SCOPE_LABEL[house];
  const workspace = findAmenity(house, /dedicated workspace/i);
  const office = findAmenity(house, /office/i);
  const lines: string[] = [];
  if (workspace) lines.push(`${name} publishes this comfort item: ${workspace}.`);
  if (office) lines.push(`${name} publishes this in-house item: ${office}.`);
  if (!workspace && !office) {
    lines.push(`${name} listing does not publish a dedicated workspace or an office, so this guide does not invent one.`);
  }
  return lines;
}

function riverStrengths(): WorkStrength[] {
  const ev = findAmenity('river', /EV charger/i);
  const openRoom = storySentence('river', /one open room/);
  const secondKitchen = storySentence('river', /second kitchen/);
  const kids = storySentence('river', /bunks for the kids/);
  const garageWhere = houseProfile('river').rooms.find((room) => /garage/i.test(room.name))?.where ?? '';
  const sundance = publishedDriveMinutes('river', 'sundance');
  const detail = [
    `${joinAnd(riverWingNames())} are the three bookable parts.`,
    openRoom ? `Published house story: ${openRoom}` : '',
    kids ? `Published house story: ${kids}` : '',
    'A call can move to another wing, away from that open kitchen and away from the bunks for the kids.',
    secondKitchen ? `Published house story: ${secondKitchen}` : '',
    garageWhere ? `The Garage Suite is ${garageWhere.toLowerCase()}.` : '',
    'This guide does not claim a measured sound rating.',
  ]
    .filter((line) => line.length > 0)
    .join(' ');
  const resets = [
    ev ? `The outside list includes ${ev}.` : '',
    sundance === null ? '' : driveSentence('Sundance Mountain Resort', sundance),
    'The Provo River Parkway starts at Vivian Park, where the house sits, so a river walk can sit between calls.',
  ]
    .filter((line) => line.length > 0)
    .join(' ');
  return [
    {
      id: 'river-wings',
      title: 'Three wings for a quiet call',
      detail,
      source: 'River unit list and the published house story',
    },
    {
      id: 'river-resets',
      title: 'Chargers and a canyon reset between calls',
      detail: resets,
      source: 'Published amenities, the guest guide, and the canyon map',
    },
  ];
}

function ranchStrengths(): WorkStrength[] {
  const room = houseProfile('ranch').rooms.find((item) => /casita/i.test(item.name));
  const pin = pinById('ranch');
  const scale = houseProfile('ranch').scale;
  const tub = findAmenity('ranch', /pergola/i);
  const casita = room
    ? `${room.name} (${room.where}). ${room.note ?? ''} Published scale: ${scale}. Published setting: ${pin?.note ?? ''}`
    : `Published scale: ${scale}.`;
  return [
    {
      id: 'ranch-casita',
      title: 'Detached casita for deep focus',
      detail: `${casita} The casita is the quiet room for a call, apart from the main house and its kitchen.`,
      source: 'Published room list, house scale, and canyon map',
    },
    {
      id: 'ranch-unwind',
      title: 'Pergola hot tub after the workday',
      detail: tub
        ? `The outdoors list includes ${tub}. The Ranch House listing does not include a sauna.`
        : 'The Ranch House listing does not include a sauna.',
      source: 'Published outdoors list',
    },
  ];
}

function lindonStrengths(): WorkStrength[] {
  const quiet = storySentence('lindon', /quiet one/);
  const suite = houseProfile('lindon').rooms.find((room) => /downstairs suite/i.test(room.name));
  const yard = findAmenity('lindon', /fenced yard/i);
  const slopes = originById('siliconslopes');
  const slopeMinutes = publishedDriveMinutes('lindon', 'silicon-slopes');
  const byuHighlight = houseProfile('lindon').highlights.find((item) => /BYU/.test(`${item.title} ${item.detail}`));
  const byuMinutes = publishedDriveMinutes('lindon', 'byu');
  const eliane = nearbyPlace('lindon', 'Eliane French Bakery');
  const station = nearbyPlace('lindon', 'Station 22');
  const quietDetail = [
    quiet ?? 'The Lindon House is the valley house.',
    suite?.note ? `The downstairs suite is published as: ${suite.note}` : '',
    yard ? `Outside, the listing includes ${yard}.` : '',
    'The Lindon House listing does not include a hot tub or a sauna.',
  ]
    .filter((line) => line.length > 0)
    .join(' ');
  const corridor = [
    slopes && slopeMinutes !== null ? driveSentence(slopes.label, slopeMinutes) : '',
    slopes?.winterNote ?? '',
    byuHighlight ? `Published location line: ${byuHighlight.detail}` : '',
    byuMinutes === null ? '' : driveSentence('BYU campus', byuMinutes),
    eliane
      ? `${eliane.name}${eliane.area ? ` in ${eliane.area}` : ''}. Published note: ${eliane.note} This guide does not add a drive time to the bakery.`
      : '',
    station ? `${station.name}${station.area ? ` in ${station.area}` : ''}. Published note: ${station.note}` : '',
    'Provo and Orem are the published coffee and dining corridor beside the Silicon Slopes / Lehi tech corridor. This guide does not name a coworking brand.',
  ]
    .filter((line) => line.length > 0)
    .join(' ');
  return [
    {
      id: 'lindon-quiet',
      title: 'A quiet valley house',
      detail: quietDetail,
      source: 'Published story, room list, and outdoors list',
    },
    {
      id: 'lindon-corridor',
      title: 'Silicon Slopes and the valley coffee corridor',
      detail: corridor,
      source: 'Canyon map travel origins and the guest guide',
    },
  ];
}

export function workStrengths(scope: WorkationScope): WorkStrength[] {
  const houses = housesInScope(scope);
  const strengths = houses.flatMap((house) => {
    if (house === 'river') return riverStrengths();
    if (house === 'ranch') return ranchStrengths();
    return lindonStrengths();
  });
  if (scope !== 'together') return strengths;
  const link = publishedDriveMinutes('ranch', 'vivian-park');
  return [
    ...strengths,
    {
      id: 'together-link',
      title: 'Two houses, one workday',
      detail:
        link === null
          ? 'Calls can use a River House wing or the Ranch House casita.'
          : `${driveSentence('Vivian Park and the River House from the Ranch House', link)} Calls can use a River House wing or the Ranch House casita.`,
      source: 'Canyon map planning drive between the houses',
    },
  ];
}

export function houseLimits(house: HouseId): string[] {
  const name = SCOPE_LABEL[house];
  const tub = listingMentions(house, /hot tub/i);
  const sauna = listingMentions(house, /sauna/i);
  const lines: string[] = [];
  if (!sauna && !tub) lines.push(`${name} listing does not include a hot tub or a sauna.`);
  else if (!sauna) lines.push(`${name} listing does not include a sauna.`);
  else if (!tub) lines.push(`${name} listing does not include a hot tub.`);
  if (tub && sauna) lines.push(`${name} listing includes a hot tub and a barrel sauna for after the workday.`);
  return lines;
}

function buildWindows(scope: WorkationScope, zone: TeamZoneId, style: WorkStyleId): WorkationWindow[] {
  return WORK_STYLE_WINDOWS[style].map((seed) => {
    const homeStart = homeToMountain(seed.start, 0);
    const homeEnd = homeToMountain(seed.end, 0);
    const mountainStart = mountainClock(seed.start, zone);
    const mountainEnd = mountainClock(seed.end, zone);
    const quiet = quietNoteFor(mountainStart.clock, mountainEnd.clock);
    const part = dayPartFromMountainHour(mountainStart.clock.hour);
    const idea = seed.kind === 'break' ? breakFor(scope, part) : null;
    return {
      id: seed.id,
      kind: seed.kind,
      title: seed.title,
      homeLabel: formatRange(homeStart, homeEnd, zone),
      mountainLabel: formatRange(mountainStart, mountainEnd, 'MT'),
      quietOverlap: quiet.overlap,
      quietNote: quiet.note,
      spaceHint: spaceHint(scope, seed.kind),
      breakTitle: idea?.title ?? null,
      breakDetail: idea?.detail ?? null,
    };
  });
}

function renderNote(plan: Omit<WorkationPlan, 'note'>): string {
  const lines = [
    'Workation & Quiet-Hours Note',
    plan.scopeLabel,
    `Team clock: ${plan.zoneLabel} (${plan.zone}, ${plan.offsetLabel} from Mountain Time)`,
    `House clock: ${MOUNTAIN_TIME_ZONE}`,
    `Work style: ${plan.styleLabel}`,
    plan.styleDetail,
    '',
    'Connectivity',
    plan.stayAppLine,
    plan.askNora,
    plan.noSpecLine,
    ...plan.workspaceLines,
    '',
    'Quiet call spaces',
    ...plan.strengths.flatMap((item) => [`- ${item.title}. ${item.detail}`, `  Source: ${item.source}`]),
    '',
    'Listing limits',
    ...plan.limits.map((line) => `- ${line}`),
    '',
    'Mountain Time windows',
    ...plan.windows.flatMap((window) => {
      const rows = [`- ${window.title} (${window.kind}): ${window.homeLabel} → ${window.mountainLabel}`];
      if (window.quietNote) rows.push(`  ${window.quietNote}`);
      if (window.spaceHint) rows.push(`  ${window.spaceHint}`);
      if (window.breakTitle && window.breakDetail) rows.push(`  ${window.breakTitle}. ${window.breakDetail}`);
      return rows;
    }),
    '',
    'Quiet hours',
    ...plan.quietHours.map((line) => `- ${line.label}: ${line.sentence}`),
    '',
    GROUP_SHARE_LINE,
    RESERVE_LINE,
  ];
  return lines.join('\n');
}

export function buildWorkationPlan(input: WorkationPlanInput = {}): WorkationPlan {
  const scope = normalizeWorkationScope(input.house);
  const zone = normalizeTeamZone(input.zone);
  const styleId = normalizeWorkStyle(input.style);
  const zoneRow = TEAM_ZONES.find((item) => item.id === zone) ?? TEAM_ZONES[0];
  const styleRow = WORK_STYLES.find((item) => item.id === styleId) ?? WORK_STYLES[0];
  const houses = housesInScope(scope);
  const plan: Omit<WorkationPlan, 'note'> = {
    scope,
    scopeLabel: SCOPE_LABEL[scope],
    zone,
    zoneLabel: zoneRow.label,
    offsetHours: zoneRow.offsetHours,
    offsetLabel: formatOffsetHours(zoneRow.offsetHours),
    style: styleId,
    styleLabel: styleRow.label,
    styleDetail: styleRow.detail,
    lead: `${SCOPE_LABEL[scope]} on Mountain Time (${MOUNTAIN_TIME_ZONE}). The team clock is ${zoneRow.label} (${zoneRow.id}, ${formatOffsetHours(zoneRow.offsetHours)} from Mountain Time). ${styleRow.detail}`,
    stayAppLine: WIFI_STAY_APP_LINE,
    askNora: ASK_NORA_LINE,
    noSpecLine: NO_SPEC_LINE,
    workspaceLines: houses.flatMap((house) => workspaceLines(house)),
    strengths: workStrengths(scope),
    limits: houses.flatMap((house) => houseLimits(house)),
    windows: buildWindows(scope, zone, styleId),
    quietHours: houses.map((house) => ({
      house,
      label: SCOPE_LABEL[house],
      sentence: quietHoursSentence(house),
    })),
  };
  return { ...plan, note: renderNote(plan) };
}
