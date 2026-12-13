/**
 * A scrubbable day at Utah Mountain Luxury.
 *
 * Clock times come from `computeMountainLight`. Photographs come from `houseGallery`.
 * The prose describes the house. It does not quote a rate.
 */

import { houseProfile } from './house-catalog';
import { houseGallery, type GalleryPhoto, type PhotoRoom } from './house-photos';
import { denverToday } from './market/dates';
import type { HouseId } from './market/types';
import { computeMountainLight, type MoonPhaseInfo, type MountainLightWindow } from './mountain-alpenglow';

const MINUTES_PER_DAY = 1440;
const DAY_HOURS = 24;

/** How far the sky leads the sun. Minutes, not a guest count. */
export const SKY_LEAD = {
  indigoBeforeDawn: 80,
  duskAfterSunset: 36,
} as const;

/** Fraction of the arc from sunrise to the middle of the day. */
const MORNING_SHARE = 0.42;

export const SKY = {
  velvet: '#0c101c',
  indigo: '#1c245c',
  dawnGold: '#e6c48a',
  alpine: '#9ec4d4',
  noon: '#7eb6d8',
  afternoon: '#6aa4c4',
  alpenglow: '#e0a44a',
  rose: '#c45c68',
  dusk: '#3a2d58',
  night: '#12162e',
} as const;

export const TIMELINE_HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

export const DAY_CHAPTERS = [
  { id: 'dawn', title: 'Dawn & First Light', eyebrow: 'First light' },
  { id: 'morning', title: 'Morning Mountain Adventure', eyebrow: 'On the mountain' },
  { id: 'midday', title: 'Midday Culinary & Gathering', eyebrow: 'The table' },
  { id: 'afternoon', title: 'Afternoon Wellness', eyebrow: 'Steam and water' },
  { id: 'alpenglow', title: 'Alpenglow Fire Pit', eyebrow: 'Last gold' },
  { id: 'stargazing', title: 'Dark-Sky Stargazing', eyebrow: 'After dark' },
] as const;

export type DayChapterId = (typeof DAY_CHAPTERS)[number]['id'];

export type SkyStop = {
  hour: number;
  color: string;
};

export type SkyKeyframe = {
  minute: number;
  color: string;
};

export type TimelineChapter = {
  id: DayChapterId;
  title: string;
  eyebrow: string;
  narrative: string;
  clock: string;
  minuteOfDay: number;
  position: number;
  photo: GalleryPhoto;
};

export type DayTimeline = {
  house: HouseId;
  houseName: string;
  date: string;
  tagline: string;
  scale: string;
  setting: string;
  light: MountainLightWindow;
  chapters: TimelineChapter[];
  /** One ambient color for each hour 0..23, sampled from the solar skyline. */
  sky: SkyStop[];
  skyline: SkyKeyframe[];
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'the River House',
  ranch: 'the Ranch House',
  lindon: 'the Lindon House',
};

const NARRATIVE = {
  river: {
    dawn: 'First light reaches Vivian Park before the canyon walls warm. The Provo River keeps its own clock while the lodge windows take the ridge.',
    morning: 'The paved river trail ends at the door. A cool canyon morning — the water, the footbridge, or the short drive up to Sundance — belongs to this hour.',
    midday: 'The long island and the great-room table gather the party. A second kitchen in the recreation wing lets two households cook at once.',
    afternoon: 'The barrel sauna and the hot tub sit with the river. Steam, cold air, and the current trade places until the peaks start to color.',
    alpenglow: 'Timpanogos takes the last gold. The fire pit holds the evening while the canyon walls go rose.',
    stargazing: 'The canyon goes quiet after twilight.',
  },
  ranch: {
    dawn: 'Lindon is still blue when the first sun finds the yard. The pergola lights linger over the lawn.',
    morning: 'The canyon mouth and the venues are a short drive while the day is still open. Timpanogos is the landmark on the way out.',
    midday: 'The wide island and the dining table are the center of the house. The brick fireplace waits at the far end of the room.',
    afternoon: 'The hot tub under the timber pergola is open all year. When the yard is hot, the game room downstairs is the cool room.',
    alpenglow: 'Chairs draw in around the gas fire pit. Leather and reclaimed wood inside, mountain light on the lawn.',
    stargazing: 'The yard goes quiet and the pergola lights stay low.',
  },
  lindon: {
    dawn: 'The stone fireplace is still cool, and Mount Timpanogos fills the kitchen window as the street wakes.',
    morning: 'Provo Canyon and Sundance are a morning away. Utah Lake sits a few minutes the other direction, pale at the end of the valley.',
    midday: 'The kitchen opens to the living room. The mountain stays in the glass while the table fills.',
    afternoon: 'The Lindon Aquatics Center is across the street — lazy river, slides, and the FlowRider a short walk from the porch.',
    alpenglow: 'Alpenglow lands on Timpanogos in the kitchen window. The stone fireplace is the evening seat, the hour the canyon fire pits are lit.',
    stargazing: 'North Utah County settles. The balcony chairs face a wide, dark valley sky.',
  },
} as const satisfies Record<HouseId, Record<DayChapterId, string>>;

const PHOTO_RULES: Record<DayChapterId, { rooms: readonly PhotoRoom[]; caption: RegExp }> = {
  dawn: {
    rooms: ['exterior', 'outdoors'],
    caption: /front|porch|exterior|drive|entry|morning|rendering/i,
  },
  morning: {
    rooms: ['outdoors'],
    caption: /river|trail|bridge|lake|fall|yard|garden|canyon/i,
  },
  midday: {
    rooms: ['kitchen', 'living'],
    caption: /kitchen|dining|island|table/i,
  },
  afternoon: {
    rooms: ['outdoors', 'amenities', 'baths'],
    caption: /sauna|hot tub|aquatic|pool|pergola|game/i,
  },
  alpenglow: {
    rooms: ['living', 'outdoors'],
    caption: /fire/i,
  },
  stargazing: {
    rooms: ['outdoors', 'living'],
    caption: /night|dark|star|balcony/i,
  },
};

/** Keyword-specific hours choose a photograph first, so a fire pit is not spent on dawn. */
const ASSIGN_ORDER = ['alpenglow', 'stargazing', 'afternoon', 'midday', 'morning', 'dawn'] as const satisfies readonly DayChapterId[];

function isHouseId(value: string): value is HouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

/** "6:42 AM" → minutes after local midnight. */
export function clockToMinutes(clock: string): number | null {
  const trimmed = clock.trim();
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(trimmed);
  if (!match || match[0].length !== trimmed.length) return null;
  const hour12 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour12 < 1 || hour12 > 12 || minute < 0 || minute > 59) return null;
  const suffix = match[3]!.toUpperCase();
  let hour24 = hour12 % 12;
  if (suffix === 'PM') hour24 += 12;
  return hour24 * 60 + minute;
}

/** Minutes after local midnight → the same clock style `computeMountainLight` prints. */
export function formatDayClock(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour24 = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** A calendar date, pinned to the ISO day so Denver midnight cannot rewind it. */
export function formatTimelineDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match || match[0] !== iso) return iso;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function normalizeHex(hex: string): string {
  const trimmed = hex.trim();
  const match = /^#?([0-9a-fA-F]{6})/.exec(trimmed);
  if (!match || match[0].length !== trimmed.length) return SKY.velvet;
  return `#${match[1]!.toLowerCase()}`;
}

function channel(hex: string, offset: number): number {
  return Number.parseInt(hex.slice(offset, offset + 2), 16);
}

/** Linear blend of two #rrggbb colors. `amount` 0 returns `from`; 1 returns `to`. */
export function mixHex(from: string, to: string, amount: number): string {
  const t = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
  const start = normalizeHex(from);
  const end = normalizeHex(to);
  if (t === 0) return start;
  if (t === 1) return end;
  const mix = (offset: number) => Math.round(channel(start, offset) + (channel(end, offset) - channel(start, offset)) * t);
  return `#${[1, 3, 5].map((offset) => mix(offset).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Color at a minute along a sorted skyline.
 * The last keyframe sits at 1440 so the hour before midnight can resolve; a minute of 1440 wraps to 0.
 */
export function colorAlong(stops: readonly SkyKeyframe[], minuteOfDay: number): string {
  const first = stops[0];
  if (!first) return SKY.velvet;
  const raw = Number.isFinite(minuteOfDay) ? minuteOfDay : 0;
  const minute = ((raw % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  let index = 0;
  while (index < stops.length - 1 && stops[index + 1]!.minute <= minute) index += 1;
  const from = stops[index]!;
  const to = stops[Math.min(index + 1, stops.length - 1)]!;
  if (from.minute === to.minute) return from.color;
  const span = to.minute - from.minute;
  return mixHex(from.color, to.color, span === 0 ? 0 : (minute - from.minute) / span);
}

/** A left-to-right ribbon of the 24 hourly stops. */
export function skyGradientCss(stops: readonly SkyStop[]): string {
  if (stops.length === 0) return SKY.velvet;
  const last = Math.max(stops.length - 1, 1);
  const parts = stops.map((stop) => {
    const pct = (stop.hour / last) * 100;
    return `${stop.color} ${pct.toFixed(2)}%`;
  });
  return `linear-gradient(90deg, ${parts.join(', ')})`;
}

export function chapterAtMinute(chapters: readonly TimelineChapter[], minuteOfDay: number): TimelineChapter {
  const first = chapters[0];
  if (!first) throw new Error('A day has no chapters.');
  const raw = Number.isFinite(minuteOfDay) ? minuteOfDay : 0;
  const minute = ((Math.round(raw) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  let best = first;
  let bestDistance = Math.abs(first.minuteOfDay - minute);
  for (const chapter of chapters) {
    const distance = Math.abs(chapter.minuteOfDay - minute);
    if (distance < bestDistance) {
      best = chapter;
      bestDistance = distance;
    }
  }
  return best;
}

function chapterNarrative(house: HouseId, id: DayChapterId, moon: MoonPhaseInfo): string {
  const line = NARRATIVE[house][id];
  if (id !== 'stargazing') return line;
  return `${line} ${moon.name}, ${moon.illuminationPct}% illuminated. ${moon.stargazingNote}.`;
}

function scorePhoto(id: DayChapterId, photo: GalleryPhoto, index: number): number {
  const rule = PHOTO_RULES[id];
  let score = rule.rooms.includes(photo.room) ? 3 : 0;
  if (rule.caption.test(photo.caption)) score += 10;
  if (/floor plan|site plan/i.test(photo.caption)) score -= 8;
  if (photo.caption === 'Listing photo') score -= 0.25;
  return score - index * 0.001;
}

function pickChapterPhotos(gallery: readonly GalleryPhoto[]): GalleryPhoto[] | null {
  if (gallery.length === 0) return null;
  const assigned = new Map<DayChapterId, GalleryPhoto>();
  const used = new Set<number>();
  for (const id of ASSIGN_ORDER) {
    let bestIndex = -1;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < gallery.length; index += 1) {
      if (used.has(index)) continue;
      const photo = gallery[index];
      if (!photo) continue;
      const score = scorePhoto(id, photo, index);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }
    const chosen = gallery[bestIndex];
    if (!chosen) return null;
    used.add(bestIndex);
    assigned.set(id, chosen);
  }
  const picked: GalleryPhoto[] = [];
  for (const chapter of DAY_CHAPTERS) {
    const photo = assigned.get(chapter.id);
    if (!photo) return null;
    picked.push(photo);
  }
  return picked;
}

function solarMinutes(light: MountainLightWindow): Record<DayChapterId, number> | null {
  const sunrise = clockToMinutes(light.sunrise);
  const golden = clockToMinutes(light.goldenHourStart);
  const sunset = clockToMinutes(light.sunset);
  const stars = clockToMinutes(light.stargazingStart);
  if (sunrise === null || golden === null || sunset === null || stars === null) return null;
  const midday = Math.round((sunrise + sunset) / 2);
  const morning = Math.round(sunrise + (midday - sunrise) * MORNING_SHARE);
  const afternoon = Math.round((midday + golden) / 2);
  return {
    dawn: sunrise,
    morning,
    midday,
    afternoon,
    alpenglow: golden,
    stargazing: stars,
  };
}

function buildSkyline(minutes: Record<DayChapterId, number>, sunsetMinute: number): SkyKeyframe[] {
  const points = new Map<number, string>();
  points.set(0, SKY.velvet);
  const preDawn = minutes.dawn - SKY_LEAD.indigoBeforeDawn;
  if (preDawn > 0) points.set(preDawn, SKY.indigo);
  points.set(minutes.dawn, SKY.dawnGold);
  points.set(minutes.morning, SKY.alpine);
  points.set(minutes.midday, SKY.noon);
  points.set(minutes.afternoon, SKY.afternoon);
  points.set(minutes.alpenglow, SKY.alpenglow);
  points.set(sunsetMinute, SKY.rose);
  const dusk = sunsetMinute + SKY_LEAD.duskAfterSunset;
  if (dusk > sunsetMinute && dusk < minutes.stargazing) points.set(dusk, SKY.dusk);
  points.set(minutes.stargazing, SKY.night);
  points.set(MINUTES_PER_DAY, SKY.velvet);
  return [...points.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([minute, color]) => ({ minute, color }));
}

/**
 * The day for a house. An omitted date uses Denver's calendar day.
 * An impossible date returns null rather than a invented hour.
 */
export function buildDayTimeline(house: HouseId, isoDate?: string): DayTimeline | null {
  if (!isHouseId(house)) return null;
  const date = isoDate === undefined ? denverToday() : isoDate;
  const light = computeMountainLight(date, house);
  if (!light) return null;
  const minutes = solarMinutes(light);
  const sunsetMinute = clockToMinutes(light.sunset);
  if (!minutes || sunsetMinute === null) return null;
  const photos = pickChapterPhotos(houseGallery(house));
  if (!photos) return null;

  const clocks: Record<DayChapterId, string> = {
    dawn: light.sunrise,
    morning: formatDayClock(minutes.morning),
    midday: formatDayClock(minutes.midday),
    afternoon: formatDayClock(minutes.afternoon),
    alpenglow: light.goldenHourStart,
    stargazing: light.stargazingStart,
  };

  const profile = houseProfile(house);
  const skyline = buildSkyline(minutes, sunsetMinute);
  const chapters: TimelineChapter[] = DAY_CHAPTERS.map((chapter, index) => ({
    id: chapter.id,
    title: chapter.title,
    eyebrow: chapter.eyebrow,
    narrative: chapterNarrative(house, chapter.id, light.moon),
    clock: clocks[chapter.id],
    minuteOfDay: minutes[chapter.id],
    position: minutes[chapter.id] / MINUTES_PER_DAY,
    photo: photos[index]!,
  }));

  const sky: SkyStop[] = Array.from({ length: DAY_HOURS }, (_, hour) => ({
    hour,
    color: colorAlong(skyline, hour * 60),
  }));

  return {
    house,
    houseName: HOUSE_NAME[house],
    date: light.date,
    tagline: profile.tagline,
    scale: profile.scale,
    setting: profile.setting,
    light,
    chapters,
    sky,
    skyline,
  };
}
