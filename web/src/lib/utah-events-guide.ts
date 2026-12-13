/**
 * Twelve-month signature events almanac for Provo Canyon, Sundance, Heber Valley,
 * Midway, and Utah Valley.
 *
 * Drive minutes come from `canyon-map.ts`. House sentences come from `house-catalog.ts`.
 * The together scope is the River House and the Ranch House. It does not speak for the Lindon House.
 * Month windows are seasonal habits. This module does not invent a calendar day, a fare, or a ticket price.
 *
 * Pure functions never touch the DOM. Bookmarks go through a Storage-shaped adapter
 * under `uml-utah-events-v1:<house>`.
 */

import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const EVENTS_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type EventsHouse = (typeof EVENTS_HOUSES)[number];

export const EVENTS_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type EventsSeason = (typeof EVENTS_SEASONS)[number];

export const EVENTS_SEASON_FILTERS = ['all', ...EVENTS_SEASONS] as const;
export type EventsSeasonFilter = (typeof EVENTS_SEASON_FILTERS)[number];

export const EVENT_INTERESTS = ['arts_music', 'outdoor_sport', 'family_valley', 'holiday_seasonal'] as const;
export type EventInterest = (typeof EVENT_INTERESTS)[number];

export const EVENTS_INTEREST_FILTERS = ['all', ...EVENT_INTERESTS] as const;
export type EventsInterestFilter = (typeof EVENTS_INTEREST_FILTERS)[number];
/** Interest filter, including `all`. */
export type EventsInterest = EventsInterestFilter;

export const EVENTS_STORAGE_PREFIX = 'uml-utah-events-v1';
export const EVENTS_STORAGE_VERSION = 1;
export const MAX_EVENTS_BOOKMARK_CHARS = 8000;

export const EVENTS_HONESTY =
  'Exact dates and tickets vary each year — confirm current schedules directly with each venue before planning.';

export const SHORTLIST_TITLE = 'Group Events Shortlist';
export const COPY_BUTTON_LABEL = 'Copy Group Events Shortlist';
export const PLANNING_MINUTE_NOTE = 'Planning minutes come from the canyon map, not live traffic.';

export const EVENTS_SEASON_LABEL: Record<EventsSeasonFilter, string> = {
  all: 'All seasons',
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const EVENTS_INTEREST_LABEL: Record<EventsInterestFilter, string> = {
  all: 'All interests',
  arts_music: 'Arts and music',
  outdoor_sport: 'Outdoor sport',
  family_valley: 'Family and valley',
  holiday_seasonal: 'Holiday and seasonal',
};

export const EVENTS_HOUSE_LABEL: Record<EventsHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'River & Ranch',
};

const STAYS: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export type EventsStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type EventsBookmarkLog = {
  v: typeof EVENTS_STORAGE_VERSION;
  house: EventsHouse;
  eventIds: readonly string[];
};

export type EventLink = {
  label: string;
  href: string;
};

export type MinuteKind = 'at-venue' | 'published-stop';

export type UtahEvent = {
  id: string;
  season: EventsSeason;
  interests: readonly EventInterest[];
  title: string;
  detail: string;
  window: string;
  crowd: string;
  mapsQuery: string;
  mapsUrl: string;
  minutes: Readonly<Record<HouseId, number>>;
  minuteKind: MinuteKind;
  bestFit: readonly HouseId[];
  cues: Readonly<Record<EventsHouse, string>>;
  links: readonly EventLink[];
};

export type GroupShortlist = {
  title: typeof SHORTLIST_TITLE;
  house: EventsHouse;
  houseLabel: string;
  season: EventsSeasonFilter;
  interest: EventsInterestFilter;
  saved: readonly UtahEvent[];
  text: string;
};

type GeoKind = 'sundance' | 'canyon' | 'river' | 'valley' | 'provo';

type DriveSpec = {
  kind: 'pin' | 'origin';
  sourceId: string;
  venue: string;
  beyond: string | null;
};

type EventSeed = {
  id: string;
  season: EventsSeason;
  interests: readonly EventInterest[];
  title: string;
  detail: string;
  window: string;
  crowd: string;
  mapsQuery: string;
  geo: GeoKind;
  minuteKind: MinuteKind;
  drive: DriveSpec;
  links: readonly EventLink[];
};

const COPY_RULES: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  { id: 'price', pattern: /\$/ },
  { id: 'phone-801', pattern: /801-/ },
  { id: 'phone-435', pattern: /435-/ },
  { id: 'phone', pattern: /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/ },
  { id: 'door-code', pattern: /\bdoor\s*code\b/i },
  { id: 'wifi', pattern: /\bwi-?fi\b/i },
  { id: 'password', pattern: /\bpassword\b/i },
  { id: 'book-now', pattern: /\bbook now\b/i },
  { id: 'instantly-book', pattern: /\binstantly book\b/i },
  { id: 'instant-booking', pattern: /\binstant booking\b/i },
  { id: 'pay-now', pattern: /\bpay now\b/i },
  { id: 'star-rating', pattern: /\bstar rating\b/i },
  { id: 'stars', pattern: /\b\d(?:\.\d)?\s*stars?\b/i },
  {
    id: 'calendar-day',
    pattern: /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/i,
  },
  { id: 'iso-date', pattern: /\b20\d{2}-\d{2}-\d{2}\b/ },
  { id: 'slash-date', pattern: /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/ },
];

const SHARED_AMENITY =
  /hot tub|barrel sauna|\bsauna\b|two kitchens|game garage|pergola|pool table|arcade|casita|flowrider|lazy river|harcliff|aquatics|half-acre/i;

export function eventsCopyViolations(text: string): string[] {
  return COPY_RULES.filter((rule) => rule.pattern.test(text)).map((rule) => rule.id);
}

/** House-amenity leaks. River frontage may describe the River House. It may not describe Ranch or Lindon. */
export function eventsAmenityLeaks(house: EventsHouse, text: string): string[] {
  const leaks: string[] = [];
  if (SHARED_AMENITY.test(text)) leaks.push('amenity');
  if ((house === 'ranch' || house === 'lindon') && /river frontage/i.test(text)) leaks.push('river-frontage');
  if (house === 'lindon' && /vivian park/i.test(text)) leaks.push('vivian-on-lindon');
  if (house === 'together' && /lindon house|harcliff|aquatics|\buvu\b/i.test(text)) leaks.push('lindon-in-compound');
  if (house !== 'lindon' && /lindon aquatics|harcliff circle/i.test(text)) leaks.push('lindon-address');
  return leaks;
}

function assertHouseCopy(house: EventsHouse, text: string, label: string): void {
  const copy = eventsCopyViolations(text);
  const leaks = eventsAmenityLeaks(house, text);
  const hits = [...copy, ...leaks];
  if (hits.length > 0) throw new Error(`${label} failed the ${house} guest copy guard: ${hits.join(', ')}`);
}

function assertSharedCopy(text: string, label: string): void {
  const copy = eventsCopyViolations(text);
  if (copy.length > 0) throw new Error(`${label} failed the guest copy guard: ${copy.join(', ')}`);
  for (const house of EVENTS_HOUSES) {
    const leaks = eventsAmenityLeaks(house, text);
    if (leaks.length > 0) throw new Error(`${label} failed the ${house} amenity guard: ${leaks.join(', ')}`);
  }
}

function requirePin(id: string) {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requireOrigin(id: string) {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!origin) throw new Error(`Canyon map is missing the ${id} origin.`);
  return origin;
}

function requirePortal(id: string) {
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === id);
  if (!portal) throw new Error(`Canyon map is missing the ${id} portal.`);
  return portal;
}

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ];
}

function requireLine(house: HouseId, pattern: RegExp): string {
  const hit = catalogLines(house).find((line) => pattern.test(line));
  if (!hit) throw new Error(`house-catalog has no ${house} line matching ${pattern}`);
  return hit;
}

function clause(house: HouseId, pattern: RegExp): string {
  const line = requireLine(house, pattern);
  const hit = line.match(pattern);
  if (!hit?.[0]) throw new Error(`house-catalog ${house} line did not match ${pattern}`);
  return hit[0].replace(/[.\s]+$/, '');
}

const sundancePin = requirePin('sundance');
const bridalPin = requirePin('bridal');
const deerPin = requirePin('deercreek');
const vivianPin = requirePin('vivian');
const byuOrigin = requireOrigin('byu');
const lehiOrigin = requireOrigin('siliconslopes');
const mountainPortal = requirePortal('sundance-cams');
const alpinePortal = requirePortal('alpine-loop');
const trafficPortal = requirePortal('udot-canyon');

const riverSetting = requireLine('river', /About \d+ minutes to Sundance/);
const ranchSetting = requireLine('ranch', /\d+ minutes from BYU/);
const lindonCampus = requireLine('lindon', /About \d+ minutes to BYU/);

if (!riverSetting.includes(String(sundancePin.minutes.river))) {
  throw new Error('River House catalog Sundance minute drifted from the canyon map.');
}
if (!ranchSetting.includes(String(byuOrigin.minutesTo.ranch))) {
  throw new Error('Ranch House catalog BYU minute drifted from the canyon map.');
}
if (!lindonCampus.includes(String(byuOrigin.minutesTo.lindon))) {
  throw new Error('Lindon House catalog BYU minute drifted from the canyon map.');
}
if (vivianPin.minutes.river !== 0) {
  throw new Error('Vivian Park pin no longer places the River House on the water.');
}

/** Catalog fragments the cues are allowed to repeat. */
export const CATALOG_ANCHORS = {
  riverLodge: clause('river', /riverside lodge on the Provo River at Vivian Park/),
  riverSundance: clause('river', /Sundance is a short drive up the canyon/),
  riverFrontage: clause('river', /River frontage at Vivian Park, where the paved canyon trail ends/),
  riverProvo: clause('river', /25 minutes to Provo and Orem/),
  ranchMouth: clause('ranch', /a short drive to the Provo Canyon mouth/),
  ranchByu: clause('ranch', /15 minutes from BYU/),
  ranchVenues: clause('ranch', /A short drive to Walker Farms, Wadley Farms, and BYU/),
  ranchCounty: clause('ranch', /in north Utah County/),
  lindonCanyon: clause('lindon', /the Provo Canyon mouth is close enough for a canyon day/),
  lindonByu: clause('lindon', /About 15 minutes to BYU/),
  lindonNearby: clause('lindon', /Provo Canyon and Sundance/),
  lindonCounty: clause('lindon', /in north Utah County/),
} as const;

export const SUNDANCE_RESORT_URL = new URL(mountainPortal.href).origin;

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function geography(house: HouseId, kind: GeoKind): string {
  if (house === 'river') {
    const lodge = `The River House is a ${CATALOG_ANCHORS.riverLodge}.`;
    if (kind === 'sundance') return `${lodge} ${CATALOG_ANCHORS.riverSundance}.`;
    if (kind === 'river') return `The River House has ${lowerFirst(CATALOG_ANCHORS.riverFrontage)}.`;
    return lodge;
  }
  if (house === 'ranch') {
    if (kind === 'provo') {
      return `The Ranch House is ${CATALOG_ANCHORS.ranchByu}, ${lowerFirst(CATALOG_ANCHORS.ranchVenues)}.`;
    }
    if (kind === 'valley') return `The Ranch House is ${CATALOG_ANCHORS.ranchCounty}.`;
    return `The Ranch House is ${CATALOG_ANCHORS.ranchMouth}.`;
  }
  if (kind === 'provo') return `The Lindon House is ${lowerFirst(CATALOG_ANCHORS.lindonByu)}.`;
  if (kind === 'valley') return `The Lindon House is ${CATALOG_ANCHORS.lindonCounty}.`;
  return `From the Lindon House, ${CATALOG_ANCHORS.lindonCanyon}. ${CATALOG_ANCHORS.lindonNearby} are on the nearby list.`;
}

function geographyScope(house: EventsHouse, kind: GeoKind): string {
  if (house === 'together') return `${geography('river', kind)} ${geography('ranch', kind)}`;
  return geography(house, kind);
}

function minutesOf(spec: DriveSpec): Record<HouseId, number> {
  if (spec.kind === 'pin') {
    const pin = requirePin(spec.sourceId);
    return { river: pin.minutes.river, ranch: pin.minutes.ranch, lindon: pin.minutes.lindon };
  }
  const origin = requireOrigin(spec.sourceId);
  return { river: origin.minutesTo.river, ranch: origin.minutesTo.ranch, lindon: origin.minutesTo.lindon };
}

function driveLine(spec: DriveSpec, house: EventsHouse, minutes: Record<HouseId, number>): string {
  const beyond = spec.beyond ? ` ${spec.beyond}` : '';
  const atVivian = spec.kind === 'pin' && spec.sourceId === 'vivian';
  if (atVivian && house === 'river') {
    return `The River House is on this water at Vivian Park. ${PLANNING_MINUTE_NOTE}`;
  }
  if (atVivian && house === 'together') {
    return `The River House is on this water at Vivian Park. The Ranch House is a typical ${minutes.ranch}-minute drive to that published stop.${beyond} ${PLANNING_MINUTE_NOTE}`;
  }
  if (atVivian && house === 'ranch') {
    return `Vivian Park on the Provo River is a typical ${minutes.ranch}-minute drive from the Ranch House. The Ranch House is not on this water.${beyond} ${PLANNING_MINUTE_NOTE}`;
  }
  if (atVivian && house === 'lindon') {
    return `The published Provo River stop is a typical ${minutes.lindon}-minute drive from the Lindon House.${beyond} ${PLANNING_MINUTE_NOTE}`;
  }
  if (house === 'together') {
    return `${spec.venue} is a typical ${minutes.river}-minute drive from the River House and a typical ${minutes.ranch}-minute drive from the Ranch House.${beyond} ${PLANNING_MINUTE_NOTE}`;
  }
  return `${spec.venue} is a typical ${minutes[house]}-minute drive from ${EVENTS_HOUSE_LABEL[house]}.${beyond} ${PLANNING_MINUTE_NOTE}`;
}

function cueFor(house: EventsHouse, kind: GeoKind, spec: DriveSpec, minutes: Record<HouseId, number>): string {
  return `${geographyScope(house, kind)} ${driveLine(spec, house, minutes)}`.replace(/\s+/g, ' ').trim();
}

function closestHouses(minutes: Record<HouseId, number>): HouseId[] {
  const best = Math.min(minutes.river, minutes.ranch, minutes.lindon);
  return STAYS.filter((id) => minutes[id] === best);
}

function seeds(): EventSeed[] {
  const resortLink: EventLink = { label: 'Sundance Resort schedule', href: SUNDANCE_RESORT_URL };
  const reportLink: EventLink = { label: 'Sundance mountain report', href: mountainPortal.href };
  const trafficLink: EventLink = { label: 'US-189 canyon traffic', href: trafficPortal.href };
  const alpineLink: EventLink = { label: 'UDOT seasonal roads', href: alpinePortal.href };
  const pastStop = 'This guide does not invent a minute beyond the published stop.';

  return [
    {
      id: 'sundance-ski',
      season: 'winter',
      interests: ['outdoor_sport'],
      title: 'Sundance winter ski and night ski',
      detail: `Sundance publishes a winter ski season on the lifts, including night skiing when the resort lists it. ${sundancePin.corridor}. Snow and which lifts run belong to the mountain report. This card does not print a lift schedule.`,
      window: 'Typically December – March',
      crowd: 'Weekend and night-ski sessions fill the SR-92 lot. The return uses US-189. Confirm the resort schedule before you go.',
      mapsQuery: sundancePin.mapsQuery,
      geo: 'sundance',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'sundance', venue: sundancePin.name, beyond: null },
      links: [reportLink, trafficLink],
    },
    {
      id: 'soldier-hollow',
      season: 'winter',
      interests: ['outdoor_sport', 'family_valley'],
      title: 'Soldier Hollow Nordic and winter tubing',
      detail:
        'Soldier Hollow, in the Midway corridor, is the Nordic center for classic and skate skiing, with winter tubing when the venue lists it. Confirm the current week with the venue. This card does not hold a lane or a tube.',
      window: 'Typically December – March',
      crowd: 'Tubing weekends fill the Midway lots. The drive uses US-189 past Deer Creek. Confirm the venue before you count on tubing.',
      mapsQuery: 'Soldier Hollow Nordic Center, Midway, UT',
      geo: 'canyon',
      minuteKind: 'published-stop',
      drive: {
        kind: 'pin',
        sourceId: 'deercreek',
        venue: deerPin.name,
        beyond: `Soldier Hollow sits past that reservoir, in the Midway corridor. ${pastStop}`,
      },
      links: [],
    },
    {
      id: 'heber-holiday-train',
      season: 'winter',
      interests: ['holiday_seasonal', 'family_valley'],
      title: 'Heber Valley Railroad holiday train',
      detail:
        'The Heber Valley Railroad runs a holiday train through Heber Valley in the cold months. Seats are limited. Confirm the current schedule with the railroad. This card does not hold a seat.',
      window: 'Typically November – December',
      crowd: 'Holiday trains are a reserved ride. Confirm tickets with the railroad. The evening return shares US-189 with canyon traffic.',
      mapsQuery: 'Heber Valley Railroad, Heber City, UT',
      geo: 'canyon',
      minuteKind: 'published-stop',
      drive: {
        kind: 'pin',
        sourceId: 'deercreek',
        venue: deerPin.name,
        beyond: `The railroad station sits farther up the valley in Heber. ${pastStop}`,
      },
      links: [],
    },
    {
      id: 'canyon-holiday',
      season: 'winter',
      interests: ['holiday_seasonal'],
      title: 'Canyon winter holiday gatherings',
      detail:
        'December gathers holiday evenings at the Sundance village and along Provo Canyon. Heber Valley adds its own evenings. Those Heber evenings have no published minute on this map. Each host publishes the week.',
      window: 'Typically December',
      crowd: 'December evenings fill village and canyon lots. Allow extra time on US-189.',
      mapsQuery: sundancePin.mapsQuery,
      geo: 'sundance',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'sundance', venue: sundancePin.name, beyond: null },
      links: [resortLink, trafficLink],
    },
    {
      id: 'tulip-festival',
      season: 'spring',
      interests: ['family_valley'],
      title: 'Thanksgiving Point Tulip Festival',
      detail:
        'The Tulip Festival fills the gardens at Thanksgiving Point in Lehi. It is a valley hop on the I-15 side of Utah County, not a canyon afternoon. Confirm the garden calendar with the venue.',
      window: 'Typically April – May',
      crowd: 'Weekend gardens fill the Lehi lots. Earlier in the day is the calmer visit. Confirm tickets or entry with the venue.',
      mapsQuery: lehiOrigin.originQuery,
      geo: 'valley',
      minuteKind: 'at-venue',
      drive: { kind: 'origin', sourceId: 'siliconslopes', venue: 'Thanksgiving Point', beyond: null },
      links: [],
    },
    {
      id: 'byu-graduation',
      season: 'spring',
      interests: ['family_valley'],
      title: 'BYU spring graduation and campus visitor weeks',
      detail: `BYU spring commencement and campus visitor weeks gather families in Provo. ${byuOrigin.winterNote} Commencement weeks crowd that same campus area. Confirm the university calendar. This card does not publish a ceremony schedule.`,
      window: 'Typically April – May',
      crowd: 'Graduation weeks crowd Provo and the campus lots. Expect traffic near the stadium. Confirm the university calendar before you drive.',
      mapsQuery: byuOrigin.originQuery,
      geo: 'provo',
      minuteKind: 'at-venue',
      drive: { kind: 'origin', sourceId: 'byu', venue: 'the BYU campus', beyond: null },
      links: [],
    },
    {
      id: 'bridal-veil-runoff',
      season: 'spring',
      interests: ['outdoor_sport'],
      title: 'Bridal Veil Falls peak snowmelt',
      detail: `${bridalPin.note} Peak snowmelt is when the spray is heaviest. The walk is the visit. It is not a ticketed show. High water changes the spray and the bank.`,
      window: 'Typically May – June',
      crowd: 'Peak snowmelt weekends fill the US-189 pullouts. The falls are a walk, not a reserved seat.',
      mapsQuery: bridalPin.mapsQuery,
      geo: 'canyon',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'bridal', venue: bridalPin.name, beyond: null },
      links: [trafficLink],
    },
    {
      id: 'provo-river-hatch',
      season: 'spring',
      interests: ['outdoor_sport'],
      title: 'Spring Provo River hatch',
      detail:
        'The spring hatch on the Provo River is a fishing and wildlife week along the canyon water. Rises are never promised. This card does not cover fishing rules or licenses. Confirm regulations with Utah before you fish.',
      window: 'Typically April – June',
      crowd: 'Mild spring weekends fill canyon parking along US-189. This card does not cover fishing rules.',
      mapsQuery: 'Provo River, Provo Canyon, UT',
      geo: 'river',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'vivian', venue: 'the Provo River', beyond: null },
      links: [],
    },
    {
      id: 'sundance-summer-stage',
      season: 'summer',
      interests: ['arts_music'],
      title: 'Sundance Summer Outdoor Theatre and Bluebird Cafe concerts',
      detail:
        'Sundance Summer Outdoor Theatre stages musicals in the resort village, and the Bluebird Cafe concert series is a summer evening when the resort lists it. The title, the lineup, and the night belong to the official schedule. This card does not hold a seat.',
      window: 'Typically June – August',
      crowd: 'Theatre and concert evenings fill the Sundance village lot. Confirm tickets with the resort. The return is US-189.',
      mapsQuery: sundancePin.mapsQuery,
      geo: 'sundance',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'sundance', venue: sundancePin.name, beyond: null },
      links: [resortLink, trafficLink],
    },
    {
      id: 'freedom-festival',
      season: 'summer',
      interests: ['holiday_seasonal', 'family_valley'],
      title: 'Provo Freedom Festival and Independence Week',
      detail:
        'The Provo Freedom Festival is the city Independence Week, with gatherings downtown and at the stadium. Crowds and road closures change by year. Confirm the festival calendar. This card does not hold a seat.',
      window: 'Typically late June – early July',
      crowd: 'Independence Week crowds downtown Provo and adds traffic around the stadium. Confirm the festival calendar before you drive.',
      mapsQuery: 'Downtown Provo, UT',
      geo: 'provo',
      minuteKind: 'published-stop',
      drive: {
        kind: 'origin',
        sourceId: 'byu',
        venue: 'the BYU campus',
        beyond: 'Downtown Provo and the stadium are where the festival gathers. This guide does not invent a separate minute for a parade block.',
      },
      links: [],
    },
    {
      id: 'swiss-days',
      season: 'summer',
      interests: ['family_valley', 'holiday_seasonal'],
      title: 'Midway Swiss Days',
      detail:
        'Midway Swiss Days is the late-summer festival on the streets of Midway, past Deer Creek Reservoir. The town publishes the days. This card does not.',
      window: 'Typically late August – early September',
      crowd: 'Swiss Days fills Midway streets and nearby parking. The drive shares US-189 with Deer Creek traffic. Confirm the city schedule.',
      mapsQuery: 'Main Street, Midway, UT',
      geo: 'canyon',
      minuteKind: 'published-stop',
      drive: {
        kind: 'pin',
        sourceId: 'deercreek',
        venue: deerPin.name,
        beyond: `Swiss Days fills Midway, past that reservoir. ${pastStop}`,
      },
      links: [],
    },
    {
      id: 'deer-creek-summer',
      season: 'summer',
      interests: ['outdoor_sport', 'family_valley'],
      title: 'Deer Creek sailing and Heber Valley summer fairs',
      detail: `${deerPin.note} Heber Valley fairs and rodeos sit in that same warm season. The marina and the fairgrounds publish their own conditions. This card does not cover a fee or a start schedule.`,
      window: 'Typically June – September',
      crowd: 'Summer weekends fill the marina lot. US-189 along the reservoir is the canyon route. Fair weekends add Heber Valley traffic.',
      mapsQuery: deerPin.mapsQuery,
      geo: 'canyon',
      minuteKind: 'at-venue',
      drive: {
        kind: 'pin',
        sourceId: 'deercreek',
        venue: deerPin.name,
        beyond: 'Heber Valley fairs and rodeos share that valley. This guide does not invent a separate minute for a fairground.',
      },
      links: [],
    },
    {
      id: 'fall-foliage',
      season: 'autumn',
      interests: ['outdoor_sport'],
      title: 'Alpine Loop and Provo Canyon fall foliage',
      detail: `Autumn color runs along US-189 in Provo Canyon and up the Alpine Loop when the summit is open. ${alpinePortal.detail} Confirm the seasonal-road page before you count on the upper loop.`,
      window: 'Typically September – October',
      crowd: 'Color weekends fill US-189 pullouts and the SR-92 gate. Confirm UDOT before you count on the upper summit.',
      mapsQuery: 'Alpine Loop Scenic Byway, Utah',
      geo: 'sundance',
      minuteKind: 'published-stop',
      drive: {
        kind: 'pin',
        sourceId: 'sundance',
        venue: sundancePin.name,
        beyond:
          'Provo Canyon color along US-189 starts on the way to that gate. The upper Alpine Loop summit has no separate minute on this map.',
      },
      links: [alpineLink, trafficLink],
    },
    {
      id: 'sundance-harvest',
      season: 'autumn',
      interests: ['arts_music', 'outdoor_sport'],
      title: 'Sundance Harvest Market and autumn lift rides',
      detail:
        'Sundance Harvest Market is the resort autumn gathering when it is published, and scenic lift rides run only when the resort lists them. The market day and the lift status are on the official schedule.',
      window: 'Typically September – October',
      crowd: 'Harvest weekends fill the Sundance village lot. Confirm the market and any lift ride on the resort schedule. The return is US-189.',
      mapsQuery: sundancePin.mapsQuery,
      geo: 'sundance',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'sundance', venue: sundancePin.name, beyond: null },
      links: [resortLink],
    },
    {
      id: 'cornbellys',
      season: 'autumn',
      interests: ['holiday_seasonal', 'family_valley'],
      title: "Cornbelly's at Thanksgiving Point",
      detail:
        "Cornbelly's is the autumn festival at Thanksgiving Point in Lehi, with pumpkins and evening paths on the valley side of Utah County. Weekends draw a crowd. Confirm tickets with the venue. This card does not name a price.",
      window: 'Typically September – October',
      crowd: 'Autumn weekends fill Thanksgiving Point parking. Confirm tickets with the venue. This card does not name a price.',
      mapsQuery: lehiOrigin.originQuery,
      geo: 'valley',
      minuteKind: 'at-venue',
      drive: { kind: 'origin', sourceId: 'siliconslopes', venue: 'Thanksgiving Point', beyond: null },
      links: [],
    },
    {
      id: 'brown-trout',
      season: 'autumn',
      interests: ['outdoor_sport'],
      title: 'Fall Provo River brown-trout season',
      detail:
        'Fall is brown-trout season on the Provo River. Fish are not promised. This card does not cover fishing rules or licenses. Confirm regulations with Utah before you fish.',
      window: 'Typically September – November',
      crowd: 'Mild autumn weekends fill US-189 pullouts along the Provo River. This card does not cover fishing rules.',
      mapsQuery: 'Provo River, Provo Canyon, UT',
      geo: 'river',
      minuteKind: 'at-venue',
      drive: { kind: 'pin', sourceId: 'vivian', venue: 'the Provo River', beyond: null },
      links: [],
    },
  ];
}

function buildEvents(): UtahEvent[] {
  return seeds().map((seed) => {
    const minutes = minutesOf(seed.drive);
    const cues: Record<EventsHouse, string> = {
      river: cueFor('river', seed.geo, seed.drive, minutes),
      ranch: cueFor('ranch', seed.geo, seed.drive, minutes),
      lindon: cueFor('lindon', seed.geo, seed.drive, minutes),
      together: cueFor('together', seed.geo, seed.drive, minutes),
    };
    const shared = [seed.title, seed.detail, seed.window, seed.crowd, seed.mapsQuery, ...seed.links.flatMap((link) => [link.label, link.href])].join('\n');
    assertSharedCopy(shared, seed.id);
    for (const house of EVENTS_HOUSES) assertHouseCopy(house, cues[house], `${seed.id} cue`);
    return {
      id: seed.id,
      season: seed.season,
      interests: seed.interests,
      title: seed.title,
      detail: seed.detail,
      window: seed.window,
      crowd: seed.crowd,
      mapsQuery: seed.mapsQuery,
      mapsUrl: googleMapsSearchUrl(seed.mapsQuery),
      minutes,
      minuteKind: seed.minuteKind,
      bestFit: closestHouses(minutes),
      cues,
      links: seed.links,
    };
  });
}

export const UTAH_EVENTS: readonly UtahEvent[] = buildEvents();

for (const season of EVENTS_SEASONS) {
  if (!UTAH_EVENTS.some((event) => event.season === season)) {
    throw new Error(`Utah events almanac is missing ${season}.`);
  }
}
for (const interest of EVENT_INTERESTS) {
  if (!UTAH_EVENTS.some((event) => event.interests.includes(interest))) {
    throw new Error(`Utah events almanac is missing ${interest}.`);
  }
}

export function eventsHouseIntro(house: EventsHouse): string {
  let text: string;
  if (house === 'together') {
    text = `${geography('river', 'canyon')} ${geography('ranch', 'canyon')} This compound is the River House and the Ranch House.`;
  } else if (house === 'lindon') {
    text = `${geography('lindon', 'canyon')} ${geography('lindon', 'valley')}`;
  } else if (house === 'ranch') {
    text = `${geography('ranch', 'canyon')} ${geography('ranch', 'valley')} It is ${lowerFirst(CATALOG_ANCHORS.ranchVenues)}.`;
  } else {
    text = geography('river', 'sundance');
  }
  const cleaned = text.replace(/\s+/g, ' ').trim();
  assertHouseCopy(house, cleaned, `${house} intro`);
  return cleaned;
}

for (const house of EVENTS_HOUSES) eventsHouseIntro(house);

export function isEventsHouse(value: unknown): value is EventsHouse {
  return typeof value === 'string' && (EVENTS_HOUSES as readonly string[]).includes(value);
}

export function isEventsSeason(value: unknown): value is EventsSeason {
  return typeof value === 'string' && (EVENTS_SEASONS as readonly string[]).includes(value);
}

export function isEventInterest(value: unknown): value is EventInterest {
  return typeof value === 'string' && (EVENT_INTERESTS as readonly string[]).includes(value);
}

export function resolveEventsHouse(value: unknown): EventsHouse {
  return isEventsHouse(value) ? value : 'together';
}

export function resolveSeasonFilter(value: unknown): EventsSeasonFilter {
  if (value === 'all') return 'all';
  return isEventsSeason(value) ? value : 'all';
}

export function resolveInterestFilter(value: unknown): EventsInterestFilter {
  if (value === 'all') return 'all';
  return isEventInterest(value) ? value : 'all';
}

/** Calendar month 1 through 12. Any other value returns null. December, January, and February are winter. */
export function eventsSeasonForMonth(month: number): EventsSeason | null {
  if (!Number.isInteger(month)) return null;
  if (month === 12 || month === 1 || month === 2) return 'winter';
  if (month === 3 || month === 4 || month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10 || month === 11) return 'autumn';
  return null;
}

export function eventsStorageKey(house: EventsHouse): string {
  return `${EVENTS_STORAGE_PREFIX}:${house}`;
}

export function eventById(id: string): UtahEvent | undefined {
  return UTAH_EVENTS.find((event) => event.id === id);
}

export function eventsFor(query?: { season?: unknown; interest?: unknown }): UtahEvent[] {
  const season = resolveSeasonFilter(query?.season);
  const interest = resolveInterestFilter(query?.interest);
  return UTAH_EVENTS.filter((event) => {
    if (season !== 'all' && event.season !== season) return false;
    if (interest !== 'all' && !event.interests.includes(interest)) return false;
    return true;
  });
}

export function eventCue(event: UtahEvent, house: EventsHouse): string {
  return event.cues[house];
}

export function bestFitHouses(event: UtahEvent, scope: EventsHouse = 'together'): HouseId[] {
  if (scope !== 'together') return [...event.bestFit];
  const compound = event.bestFit.filter((id) => id !== 'lindon');
  if (compound.length > 0) return compound;
  const best = Math.min(event.minutes.river, event.minutes.ranch);
  return STAYS.filter((id) => id !== 'lindon' && event.minutes[id] === best);
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function bestFitLabel(event: UtahEvent, scope: EventsHouse): string | null {
  const houses = bestFitHouses(event, scope);
  const first = houses[0];
  if (!first) return null;
  const minute = event.minutes[first];
  const names = joinNames(houses.map((id) => EVENTS_HOUSE_LABEL[id]));
  if (minute === 0) return `Closest stay: ${names}, on the water.`;
  if (event.minuteKind === 'published-stop') return `Closest published stop: ${names}, ${minute} planning minutes.`;
  return `Closest published drive: ${names}, ${minute} planning minutes.`;
}

export function emptyEventBookmarks(house: EventsHouse): EventsBookmarkLog {
  return { v: EVENTS_STORAGE_VERSION, house, eventIds: [] };
}

export function normalizeEventIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(UTAH_EVENTS.map((event) => event.id));
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!allowed.has(id) || ids.includes(id)) continue;
    ids.push(id);
  }
  return ids;
}

export function toggleEventBookmark(log: EventsBookmarkLog, id: string): EventsBookmarkLog {
  const house = isEventsHouse(log?.house) ? log.house : 'together';
  const current = normalizeEventIds(log?.eventIds);
  if (!UTAH_EVENTS.some((event) => event.id === id)) {
    return { v: EVENTS_STORAGE_VERSION, house, eventIds: current };
  }
  const eventIds = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  return { v: EVENTS_STORAGE_VERSION, house, eventIds };
}

export function savedEvents(ids: readonly string[] | null | undefined): UtahEvent[] {
  const wanted = new Set(normalizeEventIds(ids));
  return UTAH_EVENTS.filter((event) => wanted.has(event.id));
}

export function formatGroupShortlist(query?: {
  house?: unknown;
  season?: unknown;
  interest?: unknown;
  savedIds?: readonly string[] | null;
}): GroupShortlist {
  const house = resolveEventsHouse(query?.house);
  const season = resolveSeasonFilter(query?.season);
  const interest = resolveInterestFilter(query?.interest);
  const saved = savedEvents(query?.savedIds);
  const lines = [
    SHORTLIST_TITLE,
    `House: ${EVENTS_HOUSE_LABEL[house]}`,
    `Season: ${EVENTS_SEASON_LABEL[season]}`,
    `Interest: ${EVENTS_INTEREST_LABEL[interest]}`,
    '',
    EVENTS_HONESTY,
    '',
    'Saved',
  ];
  if (saved.length === 0) {
    lines.push('None yet. Save an event to build the group note.');
  } else {
    for (const event of saved) {
      lines.push(`- ${event.title}`, `  ${event.window}`, `  ${event.crowd}`, `  ${event.cues[house]}`, `  Map: ${event.mapsUrl}`);
      const fit = bestFitLabel(event, house);
      if (fit) lines.push(`  ${fit}`);
    }
  }
  lines.push('', 'Filters change the almanac on screen. Saved events stay on this note until you reset bookmarks.');
  const text = lines.join('\n');
  assertHouseCopy(house, text, `${house} shortlist`);
  return {
    title: SHORTLIST_TITLE,
    house,
    houseLabel: EVENTS_HOUSE_LABEL[house],
    season,
    interest,
    saved,
    text,
  };
}

export function loadEventBookmarks(storage: EventsStorage | null | undefined, house: EventsHouse): EventsBookmarkLog {
  const fallback = emptyEventBookmarks(house);
  if (!storage || !isEventsHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(eventsStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_EVENTS_BOOKMARK_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== EVENTS_STORAGE_VERSION || record.house !== house) return fallback;
    return { v: EVENTS_STORAGE_VERSION, house, eventIds: normalizeEventIds(record.eventIds) };
  } catch {
    return fallback;
  }
}

export function saveEventBookmarks(storage: EventsStorage | null | undefined, log: EventsBookmarkLog): void {
  if (!storage || !isEventsHouse(log?.house)) return;
  const house = log.house;
  const payload = JSON.stringify({
    v: EVENTS_STORAGE_VERSION,
    house,
    eventIds: normalizeEventIds(log.eventIds),
  });
  try {
    storage.setItem(eventsStorageKey(house), payload);
  } catch {
    // The shortlist on screen still works when storage is blocked or full.
  }
}

export function resetEventBookmarks(storage: EventsStorage | null | undefined, house: EventsHouse): EventsBookmarkLog {
  const fresh = emptyEventBookmarks(house);
  if (!storage || !isEventsHouse(house)) return fresh;
  try {
    storage.removeItem(eventsStorageKey(house));
  } catch {
    // A failed delete still returns a clean log for the screen.
  }
  return fresh;
}

export function eventsPublicCopy(): string {
  const chunks: string[] = [
    EVENTS_HONESTY,
    SHORTLIST_TITLE,
    COPY_BUTTON_LABEL,
    PLANNING_MINUTE_NOTE,
    SUNDANCE_RESORT_URL,
    ...EVENTS_HOUSES.map((house) => EVENTS_HOUSE_LABEL[house]),
    ...EVENTS_SEASON_FILTERS.map((season) => EVENTS_SEASON_LABEL[season]),
    ...EVENTS_INTEREST_FILTERS.map((interest) => EVENTS_INTEREST_LABEL[interest]),
    ...EVENTS_HOUSES.map((house) => eventsHouseIntro(house)),
  ];
  for (const event of UTAH_EVENTS) {
    chunks.push(event.id, event.title, event.detail, event.window, event.crowd, event.mapsQuery, event.mapsUrl);
    for (const link of event.links) chunks.push(link.label, link.href);
    for (const house of EVENTS_HOUSES) {
      chunks.push(event.cues[house]);
      const fit = bestFitLabel(event, house);
      if (fit) chunks.push(fit);
    }
  }
  const savedIds = UTAH_EVENTS.map((event) => event.id);
  for (const house of EVENTS_HOUSES) {
    for (const season of EVENTS_SEASON_FILTERS) {
      for (const interest of EVENTS_INTEREST_FILTERS) {
        chunks.push(formatGroupShortlist({ house, season, interest, savedIds }).text);
        chunks.push(formatGroupShortlist({ house, season, interest, savedIds: [] }).text);
      }
    }
  }
  return chunks.join('\n');
}
