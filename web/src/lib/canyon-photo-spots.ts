/**
 * Family-photo and scenic shot list for Provo Canyon and Utah Valley.
 *
 * Scenic minutes are the published pins in `canyon-map.ts`. On-property portraits
 * use only the setting each house already lists in `house-catalog.ts`. The upper
 * Alpine Loop is a fall overlook plan: it closes in winter snow, and this module
 * does not report live road status.
 */

import { CANYON_LIVE_PORTALS, CANYON_PINS, HOUSE_DESTINATION_QUERY } from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const PHOTO_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type PhotoSeason = (typeof PHOTO_SEASONS)[number];

export const LIGHT_WINDOWS = ['morning', 'golden-hour', 'blue-hour'] as const;
export type LightWindow = (typeof LIGHT_WINDOWS)[number];

export const GROUP_TYPES = ['reunion', 'couples', 'kids-and-grandparents', 'ski-crew'] as const;
export type GroupType = (typeof GROUP_TYPES)[number];

export const PHOTO_HOUSE_LABEL: Record<HouseId, { name: string; short: string }> = {
  ranch: { name: 'The Ranch House', short: 'the Ranch House' },
  lindon: { name: 'The Lindon House', short: 'the Lindon House' },
  river: { name: 'The River House', short: 'the River House' },
};

export const SEASON_LABEL: Record<PhotoSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const LIGHT_LABEL: Record<LightWindow, string> = {
  morning: 'Morning',
  'golden-hour': 'Golden hour',
  'blue-hour': 'Blue hour',
};

export const GROUP_LABEL: Record<GroupType, string> = {
  reunion: 'Reunion',
  couples: 'Couples',
  'kids-and-grandparents': 'Kids & grandparents',
  'ski-crew': 'Ski crew',
};

export const GROUP_LINE: Record<GroupType, string> = {
  reunion: 'Frame the whole reunion, then a few smaller sets.',
  couples: 'Clear the frame for the couple.',
  'kids-and-grandparents': 'Keep the set on flat ground, with grandparents seated and kids in front.',
  'ski-crew': 'The crew can stay in jackets. The canyon is the backdrop.',
};

export const SHOT_LIST_TITLE = 'Reunion Photo Shot-List';

export const SHOT_LIST_AUDIENCE = 'For the designated family photographer or the group chat.';

export const PLANNING_DRIVE_NOTE =
  'Planning drives from the published canyon map, not live traffic. This guide does not report live road status.';

const alpinePortal = CANYON_LIVE_PORTALS.find((portal) => portal.id === 'alpine-loop');
if (!alpinePortal) throw new Error('Canyon map is missing the Alpine Loop seasonal page.');

export const ALPINE_LOOP_SEASONAL_URL = alpinePortal.href;

export const ALPINE_LOOP_WINTER_CAUTION = `Alpine Loop fall overlooks are seasonal and closed in winter snow. ${alpinePortal.detail} This guide does not report live road status.`;

const EVERY_SEASON: readonly PhotoSeason[] = PHOTO_SEASONS;
const EVERY_LIGHT: readonly LightWindow[] = LIGHT_WINDOWS;
const EVERY_GROUP: readonly GroupType[] = GROUP_TYPES;
const FALL_ONLY: readonly PhotoSeason[] = ['fall'];
const WINTER_ONLY: readonly PhotoSeason[] = ['winter'];
const SUNSET_LIGHTS: readonly LightWindow[] = ['golden-hour', 'blue-hour'];
const DAY_LIGHTS: readonly LightWindow[] = ['morning', 'golden-hour'];
const SAUNA_GROUPS: readonly GroupType[] = ['reunion', 'couples', 'ski-crew'];

const CLOSEST_TIE: readonly HouseId[] = ['ranch', 'lindon', 'river'];

export type PhotoSpot = {
  id: string;
  name: string;
  kind: 'canyon' | 'on-property';
  house: HouseId | null;
  seasons: readonly PhotoSeason[];
  lights: readonly LightWindow[];
  groups: readonly GroupType[];
  /** Published planning minutes. Not a live drive time. */
  minutes: Record<HouseId, number>;
  /** Canyon-map pin these minutes are copied from. */
  minutePinId: string;
  /** Lower numbers win when two frames share a drive time. */
  tieBreak: number;
  mapsQuery: string;
  frame: string;
  note: string;
  seasonalCaution: string | null;
  officialUrl: string | null;
};

export type PhotoSpotQuery = {
  house?: HouseId;
  season?: PhotoSeason;
  lightWindow?: LightWindow;
  groupType?: GroupType;
};

export type ShotListQuery = PhotoSpotQuery & {
  /** Undefined keeps every frame in the filter. An array keeps only those ids. */
  checkedIds?: readonly string[];
};

export type DriveBadge = {
  minutes: number;
  label: string;
  closest: HouseId;
  closestMinutes: number;
};

export type ReunionShotList = {
  title: typeof SHOT_LIST_TITLE;
  house: HouseId | null;
  houseName: string | null;
  setting: string | null;
  season: PhotoSeason;
  lightWindow: LightWindow;
  groupType: GroupType;
  spots: readonly PhotoSpot[];
  caution: string | null;
  text: string;
};

function requirePin(id: string) {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function minutesFor(pinId: string): Record<HouseId, number> {
  const pin = requirePin(pinId);
  return { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river };
}

function publishedFact(house: HouseId, pattern: RegExp): string {
  const profile = houseProfile(house);
  const lines = [
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...profile.highlights.map((item) => item.detail),
    ...profile.highlights.map((item) => item.title),
  ];
  const hit = lines.find((line) => pattern.test(line));
  if (!hit) throw new Error(`house-catalog has no published line for ${house} matching ${pattern}`);
  return hit;
}

function publishedSentence(house: HouseId, pattern: RegExp): string {
  const profile = houseProfile(house);
  const hit = [profile.tagline, profile.scale, ...profile.story, profile.setting].find((line) => pattern.test(line));
  if (!hit) throw new Error(`house-catalog has no sentence for ${house} matching ${pattern}`);
  return hit;
}

function timpanogosLine(): string {
  const match = requirePin('lindon').note.match(/Mount Timpanogos rises to the east/);
  if (!match) throw new Error('Canyon map no longer places Mount Timpanogos east of Lindon.');
  return 'Mount Timpanogos rises to the east.';
}

function deerCreekView(): string {
  const match = requirePin('deercreek').note.match(/Mount Timpanogos views/);
  if (!match) throw new Error('Canyon map no longer publishes a Timpanogos view at Deer Creek.');
  return 'Mount Timpanogos views.';
}

const vivianPin = requirePin('vivian');
const bridalPin = requirePin('bridal');
const sundancePin = requirePin('sundance');
const deerPin = requirePin('deercreek');
const ranchPin = requirePin('ranch');

export const PHOTO_SPOTS: readonly PhotoSpot[] = [
  {
    id: 'vivian-shoreline',
    name: 'Vivian Park & Provo River shoreline',
    kind: 'canyon',
    house: null,
    seasons: EVERY_SEASON,
    lights: EVERY_LIGHT,
    groups: EVERY_GROUP,
    minutes: minutesFor('vivian'),
    minutePinId: 'vivian',
    tieBreak: 10,
    mapsQuery: vivianPin.mapsQuery,
    frame: 'Line the group up on the paved shoreline. Keep feet on the path and the river in the frame.',
    note: `${vivianPin.note} Steps from the River House.`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'bridal-veil-overlook',
    name: 'Bridal Veil Falls paved overlook',
    kind: 'canyon',
    house: null,
    seasons: EVERY_SEASON,
    lights: EVERY_LIGHT,
    groups: EVERY_GROUP,
    minutes: minutesFor('bridal'),
    minutePinId: 'bridal',
    tieBreak: 20,
    mapsQuery: bridalPin.mapsQuery,
    frame: 'Use the paved overlook so the falls are the backdrop and the path stays flat.',
    note: `${bridalPin.note} The overlook is paved.`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'sundance-aspens',
    name: 'Sundance Mountain Resort aspens & canyon rim',
    kind: 'canyon',
    house: null,
    seasons: EVERY_SEASON,
    lights: EVERY_LIGHT,
    groups: EVERY_GROUP,
    minutes: minutesFor('sundance'),
    minutePinId: 'sundance',
    tieBreak: 40,
    mapsQuery: sundancePin.mapsQuery,
    frame: 'Aspens in fall, canyon rim in every season. Stay on the paths the resort marks.',
    note: `${sundancePin.corridor}. Fall color belongs to the aspens. The rest of the year, frame the canyon rim.`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'deer-creek-sunset',
    name: 'Deer Creek Reservoir sunset shoreline',
    kind: 'canyon',
    house: null,
    seasons: EVERY_SEASON,
    lights: SUNSET_LIGHTS,
    groups: EVERY_GROUP,
    minutes: minutesFor('deercreek'),
    minutePinId: 'deercreek',
    tieBreak: 30,
    mapsQuery: deerPin.mapsQuery,
    frame: 'Shoot the shoreline at sunset. Golden hour first, then blue hour if the group is still there.',
    note: `${deerPin.corridor}. Sunset on the shoreline. The canyon map publishes ${deerCreekView()}`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'alpine-loop-overlooks',
    name: 'Alpine Loop fall overlooks',
    kind: 'canyon',
    house: null,
    seasons: FALL_ONLY,
    lights: DAY_LIGHTS,
    groups: EVERY_GROUP,
    minutes: minutesFor('sundance'),
    minutePinId: 'sundance',
    tieBreak: 50,
    mapsQuery: 'Alpine Loop Scenic Drive, SR-92, American Fork Canyon, UT',
    frame: 'A roadside overlook for fall color. Planning minutes are the published Sundance pin, because the overlooks continue up SR-92 past the resort. This is not a night frame.',
    note: `Fall overlooks on the upper Alpine Loop, past Sundance. Planning minutes match the published Sundance pin (${sundancePin.minutes.river} min from the River House). They are not a separate live drive time.`,
    seasonalCaution: ALPINE_LOOP_WINTER_CAUTION,
    officialUrl: ALPINE_LOOP_SEASONAL_URL,
  },
  {
    id: 'river-deck',
    name: 'Riverside deck portraits',
    kind: 'on-property',
    house: 'river',
    seasons: EVERY_SEASON,
    lights: EVERY_LIGHT,
    groups: EVERY_GROUP,
    minutes: minutesFor('vivian'),
    minutePinId: 'vivian',
    tieBreak: 10,
    mapsQuery: HOUSE_DESTINATION_QUERY.river,
    frame: 'Portraits on the riverside deck, with the Provo River behind the group.',
    note: `Riverside deck portraits at the River House. ${publishedSentence('river', /riverside lodge/)} Published frontage: ${publishedFact('river', /River frontage at Vivian Park/)} Steps from the River House.`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'river-sauna-steam',
    name: 'Barrel sauna snow steam',
    kind: 'on-property',
    house: 'river',
    seasons: WINTER_ONLY,
    lights: EVERY_LIGHT,
    groups: SAUNA_GROUPS,
    minutes: minutesFor('vivian'),
    minutePinId: 'vivian',
    tieBreak: 20,
    mapsQuery: HOUSE_DESTINATION_QUERY.river,
    frame: 'Winter portrait of steam off the barrel sauna against snow. The group stays outside in the cold air.',
    note: `Barrel sauna snow steam at the River House. The listing publishes a ${publishedFact('river', /^Barrel sauna$/)}. Winter steam against snow is the portrait.`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'ranch-lawn-pergola',
    name: 'Mountain-view lawn and pergola',
    kind: 'on-property',
    house: 'ranch',
    seasons: EVERY_SEASON,
    lights: EVERY_LIGHT,
    groups: EVERY_GROUP,
    minutes: minutesFor('ranch'),
    minutePinId: 'ranch',
    tieBreak: 10,
    mapsQuery: HOUSE_DESTINATION_QUERY.ranch,
    frame: 'A wide frame on the lawn, then a tighter frame under the pergola.',
    note: `Mountain-view lawn and pergola at the Ranch House. The listing publishes ${publishedFact('ranch', /^Fenced yard and lawn$/)} and ${publishedFact('ranch', /^Hot tub under a pergola$/)}. ${ranchPin.note} ${timpanogosLine()}`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'lindon-balcony',
    name: 'Valley sunset balcony',
    kind: 'on-property',
    house: 'lindon',
    seasons: EVERY_SEASON,
    lights: SUNSET_LIGHTS,
    groups: EVERY_GROUP,
    minutes: minutesFor('lindon'),
    minutePinId: 'lindon',
    tieBreak: 10,
    mapsQuery: HOUSE_DESTINATION_QUERY.lindon,
    frame: 'Sunset portraits on the balcony, with the valley in front of the chairs.',
    note: `Valley sunset balcony at the Lindon House. The listing publishes ${publishedFact('lindon', /^Private balcony with bistro seating$/)}. ${publishedFact('lindon', /Mount Timpanogos fills the kitchen window/)} ${requirePin('lindon').note}`,
    seasonalCaution: null,
    officialUrl: null,
  },
  {
    id: 'lindon-hearth',
    name: 'Stone hearth',
    kind: 'on-property',
    house: 'lindon',
    seasons: EVERY_SEASON,
    lights: EVERY_LIGHT,
    groups: EVERY_GROUP,
    minutes: minutesFor('lindon'),
    minutePinId: 'lindon',
    tieBreak: 20,
    mapsQuery: HOUSE_DESTINATION_QUERY.lindon,
    frame: 'Indoor portraits at the stone fireplace.',
    note: `Stone hearth at the Lindon House. ${publishedSentence('lindon', /stone fireplace in the living room/)}`,
    seasonalCaution: null,
    officialUrl: null,
  },
];

const spotIds = PHOTO_SPOTS.map((spot) => spot.id);
if (new Set(spotIds).size !== spotIds.length) throw new Error('Photo spot ids must be unique.');

for (const spot of PHOTO_SPOTS) {
  if (spot.kind === 'on-property') {
    if (!spot.house) throw new Error(`${spot.id} is on a property but has no house.`);
    if (spot.minutes[spot.house] !== 0) throw new Error(`${spot.id} should be 0 minutes on its own house.`);
  } else if (spot.minutes.river > spot.minutes.ranch || spot.minutes.river > spot.minutes.lindon) {
    throw new Error(`${spot.id} is not closest from the River House.`);
  }
}

export function suggestedPhotoSeason(month = new Date().getMonth()): PhotoSeason {
  if (month <= 1 || month === 11) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'fall';
}

export function photoSpotById(id: string): PhotoSpot | undefined {
  return PHOTO_SPOTS.find((spot) => spot.id === id);
}

export function closestHouse(spot: PhotoSpot): HouseId {
  return CLOSEST_TIE.reduce((best, house) => (spot.minutes[house] < spot.minutes[best] ? house : best));
}

export function driveBadge(spot: PhotoSpot, house?: HouseId): DriveBadge {
  const closest = closestHouse(spot);
  const onPropertyHere = spot.kind === 'on-property' && spot.house !== null && (!house || house === spot.house);
  if (onPropertyHere && spot.house) {
    return {
      minutes: 0,
      label: `On the property · ${PHOTO_HOUSE_LABEL[spot.house].name}`,
      closest: spot.house,
      closestMinutes: 0,
    };
  }
  const origin = house ?? closest;
  return {
    minutes: spot.minutes[origin],
    label: `${spot.minutes[origin]} min planning drive from ${PHOTO_HOUSE_LABEL[origin].name}`,
    closest,
    closestMinutes: spot.minutes[closest],
  };
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function planningMinutes(spot: PhotoSpot, house?: HouseId): number {
  return driveBadge(spot, house).minutes;
}

function sortPhotoSpots(spots: readonly PhotoSpot[], house?: HouseId): PhotoSpot[] {
  return [...spots].sort((a, b) => {
    const gap = planningMinutes(a, house) - planningMinutes(b, house);
    if (gap !== 0) return gap;
    if (a.kind !== b.kind) return a.kind === 'on-property' ? -1 : 1;
    if (a.tieBreak !== b.tieBreak) return a.tieBreak - b.tieBreak;
    return a.name.localeCompare(b.name);
  });
}

export function filterPhotoSpots(query: PhotoSpotQuery = {}): PhotoSpot[] {
  const rows = PHOTO_SPOTS.filter((spot) => {
    if (query.house && spot.house && spot.house !== query.house) return false;
    if (query.season && !spot.seasons.includes(query.season)) return false;
    if (query.lightWindow && !spot.lights.includes(query.lightWindow)) return false;
    if (query.groupType && !spot.groups.includes(query.groupType)) return false;
    return true;
  });
  return sortPhotoSpots(rows, query.house);
}

function driveLine(spot: PhotoSpot, house: HouseId | null): string {
  const badge = driveBadge(spot, house ?? undefined);
  if (spot.kind === 'on-property') return badge.label;
  const closestName = PHOTO_HOUSE_LABEL[badge.closest].name;
  if (house && house !== badge.closest) {
    return `${badge.label}. Closest house: ${closestName}, ${badge.closestMinutes} min planning drive.`;
  }
  return `${badge.label}. Closest house: ${closestName}.`;
}

function spotBlock(spot: PhotoSpot, house: HouseId | null, light: LightWindow): string {
  return [
    spot.name,
    driveLine(spot, house),
    `Light: ${LIGHT_LABEL[light]}`,
    spot.frame,
    spot.note,
    googleMapsSearchUrl(spot.mapsQuery),
  ].join('\n');
}

export function buildReunionShotList(query: ShotListQuery = {}): ReunionShotList {
  const season = query.season ?? suggestedPhotoSeason();
  const lightWindow = query.lightWindow ?? 'golden-hour';
  const groupType = query.groupType ?? 'reunion';
  const house = query.house ?? null;
  const visible = filterPhotoSpots({
    house: house ?? undefined,
    season,
    lightWindow,
    groupType,
  });
  const checkedIds = query.checkedIds;
  const spots = checkedIds === undefined ? visible : visible.filter((spot) => checkedIds.includes(spot.id));
  const alpineInView = visible.some((spot) => spot.id === 'alpine-loop-overlooks');
  const caution = season === 'winter' || alpineInView ? ALPINE_LOOP_WINTER_CAUTION : null;
  const setting = house ? houseProfile(house).setting : null;
  const houseName = house ? PHOTO_HOUSE_LABEL[house].name : null;
  const houseLine = house
    ? `House: ${PHOTO_HOUSE_LABEL[house].name}`
    : 'House: any — on-property frames stay on their own house, and canyon minutes use the closest house.';
  const selectionLine =
    spots.length === 0
      ? 'No frames are on this shot list.'
      : checkedIds === undefined
        ? 'Every frame in this filter is listed. Check shots in the guide for a shorter list.'
        : 'The group checked these frames.';
  const blocks = spots.flatMap((spot, index) => ['', `${index + 1}. ${spotBlock(spot, house, lightWindow)}`]);
  const text = [
    SHOT_LIST_TITLE,
    SHOT_LIST_AUDIENCE,
    '',
    houseLine,
    ...(setting ? [setting] : []),
    `Season: ${SEASON_LABEL[season]}`,
    `Light: ${LIGHT_LABEL[lightWindow]}`,
    `Group: ${GROUP_LABEL[groupType]}`,
    GROUP_LINE[groupType],
    '',
    PLANNING_DRIVE_NOTE,
    ...(caution ? [caution, ALPINE_LOOP_SEASONAL_URL] : []),
    selectionLine,
    ...blocks,
    '',
    PLANNING_DRIVE_NOTE,
  ].join('\n');

  return {
    title: SHOT_LIST_TITLE,
    house,
    houseName,
    setting,
    season,
    lightWindow,
    groupType,
    spots,
    caution,
    text,
  };
}
