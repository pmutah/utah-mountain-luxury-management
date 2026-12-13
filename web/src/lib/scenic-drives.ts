/**
 * Scenic drives and a golden-hour photo loop for Provo Canyon and the Wasatch Back.
 *
 * Drive minutes come from `canyon-map` pins and travel origins. House lines come from
 * `house-catalog`. Clocks come from `mountain-alpenglow`. The upper Alpine Loop is a
 * seasonal road: winter and spring highlight a closure caution. This module does not
 * report live road status, quote admission or parking prices, or hold a date.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
} from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';
import { computeMountainLight, UTAH_MOUNTAIN_COORDS } from './mountain-alpenglow';

export const SCENIC_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type ScenicSeason = (typeof SCENIC_SEASONS)[number];

export const SCENIC_STARTS = ['river', 'ranch', 'lindon', 'together'] as const;
export type ScenicStart = (typeof SCENIC_STARTS)[number];

/** Ties resolve in this order: Ranch House, Lindon House, River House. */
const HOUSE_ORDER = ['ranch', 'lindon', 'river'] as const satisfies readonly HouseId[];

export const SEASON_LABEL: Record<ScenicSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const SCENIC_HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const SCENIC_START_LABEL: Record<ScenicStart, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'Together',
};

/**
 * Same representative days `representativeDate` uses in seasonal-experience
 * (ski, spring, river, fall), fixed to 2026 so a copied brief stays stable.
 */
export const SCENIC_REFERENCE_DATES: Record<ScenicSeason, string> = {
  winter: '2026-01-15',
  spring: '2026-05-10',
  summer: '2026-07-20',
  fall: '2026-10-05',
};

export const PUBLISHED_MINUTE_NOTE = 'Published planning minutes from the canyon map.';
export const UNPUBLISHED_MINUTE_NOTE =
  'The canyon map publishes no minute for this stop, so none is shown.';
export const VALLEY_MINUTE_NOTE =
  'Published planning minutes for the Lindon pin on the valley floor.';

export const ROAD_STATUS_HONESTY =
  'Planning minutes are typical figures from the canyon map. This guide does not report live road status.';
export const NO_PRICE_NOTE = 'Admission and parking prices are not quoted here.';
export const BRIEF_TITLE =
  'Scenic day drive — Provo Canyon, the Alpine Loop, and the Wasatch Back';
export const BRIEF_CLOSING =
  'This scenic brief quotes no admission or parking prices. It does not report live road status. It does not hold a date or take a payment.';
export const GOLDEN_HOUR_PHOTO_NOTE =
  'Aim the last light at Bridal Veil Falls, the Provo River at Vivian Park, the Timpanogos view from Deer Creek, and the Lindon valley look. The mountain calculator puts direct sun at Vivian Park earlier than on the Lindon valley floor. A reference day is geometry for planning, and a weather forecast stays outside this guide.';

const TIMP_VALLEY_QUERY = 'Mount Timpanogos from Lindon, UT';

export type ScenicStop = {
  id: string;
  name: string;
  mapsQuery: string;
  /** Null when the canyon map publishes no minute. No estimate is filled in. */
  minutes: Record<HouseId, number> | null;
  minuteNote: string;
  note: string;
  photoNote: string | null;
};

export type ScenicLoop = {
  id: string;
  title: string;
  kicker: string;
  summary: string;
  yearRound: boolean;
  seasonalRoad: boolean;
  /** Winter and spring highlight a closure caution. Empty on year-round loops. */
  cautionSeasons: readonly ScenicSeason[];
  anchorStopId: string;
  stops: readonly ScenicStop[];
};

export type ScenicDriveStart = {
  start: ScenicStart;
  houseUsed: HouseId;
  closestHouse: HouseId;
  minutes: number;
  closestMinutes: number;
  anchorName: string;
  originQuery: string;
  sentence: string;
};

export type ScenicBriefOptions = {
  start?: ScenicStart;
  season?: ScenicSeason;
  loopIds?: readonly string[];
};

export type GoldenHourNote = {
  season: ScenicSeason;
  house: HouseId;
  date: string;
  place: string;
  sunrise: string;
  goldenHourStart: string;
  sunset: string;
  line: string;
};

function requirePin(pinId: string) {
  const pin = CANYON_PINS.find((row) => row.id === pinId);
  if (!pin) throw new Error(`Canyon map is missing the ${pinId} pin.`);
  return pin;
}

function requireOrigin(originId: string) {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === originId);
  if (!origin) throw new Error(`Canyon map is missing the ${originId} origin.`);
  return origin;
}

export function alpineSeasonalRoadsUrl(): string {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  if (!portal) throw new Error('Canyon map is missing the Alpine Loop seasonal portal.');
  return portal.href;
}

export const ALPINE_LOOP_SEASONAL_WARNING = [
  'The upper Alpine Loop on SR-92, including the summit toward Cascade Springs and American Fork Canyon, is a seasonal road.',
  'It closes through winter, including snow season, and it often stays closed into spring.',
  'This guide does not report live road status.',
  `Check UDOT seasonal roads before you drive: ${alpineSeasonalRoadsUrl()}`,
].join(' ');

function pinned(id: string, pinId: string, photoNote: string | null = null): ScenicStop {
  const pin = requirePin(pinId);
  return {
    id,
    name: pin.name,
    mapsQuery: pin.mapsQuery,
    minutes: { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river },
    minuteNote: PUBLISHED_MINUTE_NOTE,
    note: pin.note,
    photoNote,
  };
}

function fromOrigin(id: string, originId: string): ScenicStop {
  const origin = requireOrigin(originId);
  return {
    id,
    name: origin.label,
    mapsQuery: origin.originQuery,
    minutes: {
      ranch: origin.minutesTo.ranch,
      lindon: origin.minutesTo.lindon,
      river: origin.minutesTo.river,
    },
    minuteNote: PUBLISHED_MINUTE_NOTE,
    note: origin.winterNote,
    photoNote: null,
  };
}

function unpublished(id: string, name: string, mapsQuery: string, note: string): ScenicStop {
  return {
    id,
    name,
    mapsQuery,
    minutes: null,
    minuteNote: UNPUBLISHED_MINUTE_NOTE,
    note,
    photoNote: null,
  };
}

function valleyLook(): ScenicStop {
  const pin = requirePin('lindon');
  return {
    id: 'valley-look',
    name: 'Lindon valley look toward Mount Timpanogos',
    mapsQuery: TIMP_VALLEY_QUERY,
    minutes: { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river },
    minuteNote: VALLEY_MINUTE_NOTE,
    note: pin.note,
    photoNote:
      'Use the valley reference clock for this look. The Lindon pin says Mount Timpanogos rises to the east.',
  };
}

export const SCENIC_LOOPS: readonly ScenicLoop[] = [
  {
    id: 'provo-bridal',
    title: 'Provo Canyon & Bridal Veil Falls',
    kicker: 'Year-round canyon',
    summary:
      'US-189 through Provo Canyon, from the canyon mouth at the Shops at Riverwoods to Bridal Veil Falls and Vivian Park. Plan this as the year-round canyon loop.',
    yearRound: true,
    seasonalRoad: false,
    cautionSeasons: [],
    anchorStopId: 'vivian',
    stops: [pinned('riverwoods', 'riverwoods'), pinned('bridal', 'bridal'), pinned('vivian', 'vivian')],
  },
  {
    id: 'alpine-loop',
    title: 'Alpine Loop SR-92 & Cascade Springs',
    kicker: 'Seasonal summit',
    summary:
      'SR-92 to the Sundance pin, then Cascade Springs on the upper Alpine Loop toward American Fork Canyon. Sundance uses published canyon-map minutes. Cascade Springs is on the seasonal summit.',
    yearRound: false,
    seasonalRoad: true,
    cautionSeasons: ['winter', 'spring'],
    anchorStopId: 'sundance',
    stops: [
      pinned('sundance', 'sundance'),
      unpublished(
        'cascade-springs',
        'Cascade Springs',
        'Cascade Springs, Alpine Scenic Loop, Utah',
        'Cascade Springs sits on the upper SR-92 Alpine Loop past Sundance, toward American Fork Canyon. It belongs to the seasonal summit.',
      ),
    ],
  },
  {
    id: 'deer-midway',
    title: 'Deer Creek & Midway Swiss Valley',
    kicker: 'Swiss valley',
    summary:
      'Deer Creek Reservoir on US-189, then Midway’s Swiss-style Main Street in the Heber Valley. Reservoir minutes come from the canyon-map pin.',
    yearRound: true,
    seasonalRoad: false,
    cautionSeasons: [],
    anchorStopId: 'deercreek',
    stops: [
      pinned('deercreek', 'deercreek'),
      unpublished(
        'midway',
        'Midway Main Street',
        'Main Street, Midway, UT',
        'Main Street in Midway, the Swiss-style town in the Heber Valley past Deer Creek Reservoir.',
      ),
    ],
  },
  {
    id: 'heber-park-city',
    title: 'Heber Valley & Park City',
    kicker: 'Wasatch Back',
    summary:
      'Heber Valley and Park City on the canyon map’s US-40 corridor past Deer Creek. Park City minutes are the published travel origin. The stop note is that origin’s highway description, including that no mountain pass is required.',
    yearRound: true,
    seasonalRoad: false,
    cautionSeasons: [],
    anchorStopId: 'park-city',
    stops: [pinned('deercreek', 'deercreek'), fromOrigin('park-city', 'parkcity')],
  },
  {
    id: 'golden-hour',
    title: 'Golden-Hour Canyon Photography',
    kicker: 'Golden hour',
    summary:
      'Photography on published pins: Bridal Veil Falls, Vivian Park, Deer Creek, then the Lindon valley look. Canyon stops come first because the mountain calculator sets an earlier sunset at Vivian Park than on the valley floor.',
    yearRound: true,
    seasonalRoad: false,
    cautionSeasons: [],
    anchorStopId: 'bridal',
    stops: [
      pinned('bridal', 'bridal', 'Last light on the falls along US-189.'),
      pinned(
        'vivian',
        'vivian',
        'River light at the Vivian Park pin. The calculator uses an earlier sunset here than on the valley floor.',
      ),
      pinned('deercreek', 'deercreek', 'Wide Timpanogos view from the reservoir pin.'),
      valleyLook(),
    ],
  },
];

export function scenicSeasonForMonth(month: number): ScenicSeason {
  if (month === 12 || month === 1 || month === 2 || month === 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10 || month === 11) return 'fall';
  throw new Error(`Month ${month} is outside 1-12.`);
}

export function defaultScenicSeason(now = new Date()): ScenicSeason {
  const month = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(now),
  );
  return scenicSeasonForMonth(month);
}

export function scenicLoopById(id: string): ScenicLoop | null {
  return SCENIC_LOOPS.find((loop) => loop.id === id) ?? null;
}

export function scenicLoopsFor(loopIds?: readonly string[]): ScenicLoop[] {
  if (!loopIds) return [...SCENIC_LOOPS];
  const wanted = new Set(loopIds);
  return SCENIC_LOOPS.filter((loop) => wanted.has(loop.id));
}

function anchorStop(loop: ScenicLoop): ScenicStop {
  const stop = loop.stops.find((row) => row.id === loop.anchorStopId);
  if (!stop) throw new Error(`Scenic loop ${loop.id} is missing anchor ${loop.anchorStopId}.`);
  return stop;
}

export function closestHouseForMinutes(minutes: Record<HouseId, number>): HouseId {
  let best: HouseId = 'ranch';
  for (const house of HOUSE_ORDER) {
    if (minutes[house] < minutes[best]) best = house;
  }
  return best;
}

export function closestHouseForLoop(loop: ScenicLoop): HouseId {
  const minutes = anchorStop(loop).minutes;
  if (!minutes) {
    throw new Error(`Scenic loop ${loop.id} anchor ${loop.anchorStopId} has no published minutes.`);
  }
  return closestHouseForMinutes(minutes);
}

export function loopClosureCaution(loop: ScenicLoop, season: ScenicSeason): boolean {
  return loop.seasonalRoad && loop.cautionSeasons.includes(season);
}

export function alpineLoopClosureCaution(season: ScenicSeason): boolean {
  const loop = scenicLoopById('alpine-loop');
  if (!loop) throw new Error('Alpine Loop is missing from the scenic guide.');
  return loopClosureCaution(loop, season);
}

export function loopSeasonLabel(loop: ScenicLoop, season: ScenicSeason): string {
  if (!loop.seasonalRoad) return 'Year-round planning route on the canyon map.';
  if (loopClosureCaution(loop, season)) {
    return `Seasonal-closure caution. ${ALPINE_LOOP_SEASONAL_WARNING}`;
  }
  return `Seasonal road. ${ALPINE_LOOP_SEASONAL_WARNING} Winter and spring highlight this caution. The warning still stands in summer and fall.`;
}

export function sundanceApproachNote(): string {
  return `${requireOrigin('sundance-origin').winterNote} Storm guidance from the canyon map.`;
}

export function parkCityRoute(house: HouseId): string {
  return requireOrigin('parkcity').routeTo[house];
}

export function startSetting(start: ScenicStart): string | null {
  if (start === 'together') return null;
  return houseProfile(start).setting;
}

function driveSentence(start: ScenicStart, houseUsed: HouseId, minutes: number, anchorName: string): string {
  const from =
    start === 'together'
      ? `Together, from ${SCENIC_HOUSE_LABEL[houseUsed]}, the closest house`
      : `From ${SCENIC_HOUSE_LABEL[houseUsed]}`;
  if (minutes === 0) return `${from}: already at ${anchorName}. This loop starts on that canyon pin.`;
  return `${from}: about ${minutes} min planning drive to ${anchorName}.`;
}

export function driveStartFor(loop: ScenicLoop, start: ScenicStart): ScenicDriveStart {
  const stop = anchorStop(loop);
  if (!stop.minutes) {
    throw new Error(`Scenic loop ${loop.id} anchor ${stop.id} has no published minutes.`);
  }
  const closestHouse = closestHouseForMinutes(stop.minutes);
  const houseUsed = start === 'together' ? closestHouse : start;
  const minutes = stop.minutes[houseUsed];
  return {
    start,
    houseUsed,
    closestHouse,
    minutes,
    closestMinutes: stop.minutes[closestHouse],
    anchorName: stop.name,
    originQuery: HOUSE_DESTINATION_QUERY[houseUsed],
    sentence: driveSentence(start, houseUsed, minutes, stop.name),
  };
}

export function stopDriveLine(stop: ScenicStop, house: HouseId): string {
  if (!stop.minutes) return stop.minuteNote;
  const minutes = stop.minutes[house];
  if (minutes === 0) return `${SCENIC_HOUSE_LABEL[house]} is on this pin.`;
  return `${minutes} min planning drive from ${SCENIC_HOUSE_LABEL[house]}.`;
}

export function stopClosestLine(stop: ScenicStop, houseUsed: HouseId): string | null {
  if (!stop.minutes) return null;
  const closest = closestHouseForMinutes(stop.minutes);
  if (closest === houseUsed) return null;
  return `Closest to this stop: ${SCENIC_HOUSE_LABEL[closest]}. ${stopDriveLine(stop, closest)}`;
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function googleMapsWaypointUrl(origin: string, stopQueries: readonly string[]): string {
  const stops = stopQueries.filter((query) => query.trim().length > 0);
  const destination = stops[stops.length - 1];
  if (!destination) return googleMapsSearchUrl(origin);
  const via = stops.slice(0, -1);
  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: 'driving',
  });
  if (via.length > 0) params.set('waypoints', via.join('|'));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function loopWaypointUrl(loop: ScenicLoop, start: ScenicStart): string {
  const drive = driveStartFor(loop, start);
  return googleMapsWaypointUrl(
    drive.originQuery,
    loop.stops.map((stop) => stop.mapsQuery),
  );
}

function lightHouseFor(start: ScenicStart): HouseId {
  return start === 'together' ? 'river' : start;
}

export function goldenHourFor(season: ScenicSeason, start: ScenicStart): GoldenHourNote {
  const house = lightHouseFor(start);
  const date = SCENIC_REFERENCE_DATES[season];
  const light = computeMountainLight(date, house);
  if (!light) throw new Error(`Mountain light could not be computed for ${date}.`);
  const place = UTAH_MOUNTAIN_COORDS[house].label;
  return {
    season,
    house,
    date: light.date,
    place,
    sunrise: light.sunrise,
    goldenHourStart: light.goldenHourStart,
    sunset: light.sunset,
    line: `Reference ${SEASON_LABEL[season].toLowerCase()} day ${light.date} at ${place}. ${light.alpenglowLine}. ${GOLDEN_HOUR_PHOTO_NOTE}`,
  };
}

export function goldenHourPlanNote(season: ScenicSeason): string {
  const label = SEASON_LABEL[season].toLowerCase();
  if (alpineLoopClosureCaution(season)) {
    return `Seasonal-closure caution: in ${label}, keep photography on US-189, Deer Creek, and the valley look. The upper Alpine Loop is not the photo plan.`;
  }
  return `In ${label}, check UDOT seasonal roads before any upper Alpine Loop photo stop. This guide does not report live road status.`;
}

export function formatScenicDayBrief(options: ScenicBriefOptions = {}): string {
  const start = options.start ?? 'together';
  const season = options.season ?? 'winter';
  const loops = scenicLoopsFor(options.loopIds);
  const light = goldenHourFor(season, start);
  const lines: string[] = [
    BRIEF_TITLE,
    `Season: ${SEASON_LABEL[season]}`,
    `Start: ${SCENIC_START_LABEL[start]}`,
  ];
  const setting = startSetting(start);
  if (setting) lines.push(setting);
  if (start === 'together') {
    lines.push('Together uses the closest house for each loop.');
    if (SCENIC_LOOPS.every((loop) => closestHouseForLoop(loop) === 'river')) {
      lines.push('The River House is the closest canyon access on every loop.');
    }
    for (const house of HOUSE_ORDER) {
      lines.push(`${SCENIC_HOUSE_LABEL[house]}: ${houseProfile(house).setting}`);
    }
  }
  lines.push(ROAD_STATUS_HONESTY, NO_PRICE_NOTE);
  if (alpineLoopClosureCaution(season)) {
    lines.push(
      'Seasonal-closure caution: the upper Alpine Loop is highlighted below. This guide does not report live road status.',
    );
    if (!loops.some((loop) => loop.seasonalRoad)) lines.push(ALPINE_LOOP_SEASONAL_WARNING);
  }
  if (loops.length === 0) lines.push('No loops are on this brief.');
  loops.forEach((loop, index) => {
    const drive = driveStartFor(loop, start);
    lines.push('', `${index + 1}. ${loop.title}`, loop.summary, loopSeasonLabel(loop, season));
    lines.push(drive.sentence, `Closest house: ${SCENIC_HOUSE_LABEL[drive.closestHouse]}.`);
    if (loop.seasonalRoad) lines.push(sundanceApproachNote());
    if (loop.id === 'heber-park-city') {
      lines.push(
        `Published route from Park City toward ${SCENIC_HOUSE_LABEL[drive.houseUsed]}: ${parkCityRoute(drive.houseUsed)}`,
      );
    }
    lines.push('Stops:');
    for (const stop of loop.stops) {
      lines.push(`- ${stop.name}`, `  ${stopDriveLine(stop, drive.houseUsed)}`);
      const closestLine = stopClosestLine(stop, drive.houseUsed);
      if (closestLine) lines.push(`  ${closestLine}`);
      lines.push(`  ${stop.note}`);
      if (stop.photoNote) lines.push(`  Light: ${stop.photoNote}`);
      lines.push(`  ${googleMapsSearchUrl(stop.mapsQuery)}`);
    }
    lines.push(`Route: ${loopWaypointUrl(loop, start)}`);
  });
  lines.push('', 'Golden hour', light.line, goldenHourPlanNote(season), '', BRIEF_CLOSING);
  return lines.join('\n');
}
