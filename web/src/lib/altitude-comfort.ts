/**
 * Altitude, sleep, jet-lag, and dry-climate pacing for Utah Mountain Luxury.
 *
 * Elevations are the published canyon pins, Sundance's 8,250 ft peak, and
 * Timpanogos at 11,752 ft. Sleep count for a canyon-pair stay is `SLEEPS_TOGETHER`.
 * Quiet hours are the published house rule. The Ranch has no sauna, no river
 * frontage, and no EV charger. The Lindon House has no hot tub and no sauna.
 * The River House has no fenced yard. A canyon-pair stay leaves the Lindon House out.
 *
 * Copy is practical travel comfort. It is not medical advice and it does not book a stay.
 * Pure functions never touch the DOM. The checklist uses a Storage-shaped adapter
 * under `uml-altitude-comfort-v1:<house>`.
 */

import { CANYON_PINS } from './canyon-map';
import { quietHoursSentence } from './house-rules';
import { SLEEPS_TOGETHER } from './house-stay';
import { SUNDANCE_PEAK_ELEVATION_FT, TIMPANOGOS_ELEVATION_FT, formatFeet } from './mountain-terrain';

export const ALTITUDE_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type AltitudeHouse = (typeof ALTITUDE_HOUSES)[number];

export const ORIGIN_OPTIONS = [
  { id: 'sea_level', label: 'Under 1,500 ft', detail: 'Sea level and other low country' },
  { id: 'mid_elevation', label: '1,500–4,500 ft', detail: 'A foothill or high-plains home' },
  { id: 'mountain_resident', label: '4,500 ft and above', detail: 'Already living at mountain elevation' },
] as const;
export type OriginElevation = (typeof ORIGIN_OPTIONS)[number]['id'];

export const SEASON_OPTIONS = [
  { id: 'winter_ski', label: 'Winter ski', detail: 'December through March' },
  { id: 'summer_alpine', label: 'Summer alpine', detail: 'June through August' },
  { id: 'shoulder', label: 'Shoulder', detail: 'April, May, and September through November' },
] as const;
export type AltitudeSeason = (typeof SEASON_OPTIONS)[number]['id'];

export const ACTIVITY_OPTIONS = [
  { id: 'house_and_valley', label: 'House and valley', detail: 'Stay near the overnight elevation' },
  { id: 'sundance_mid_mountain', label: 'Sundance mid-mountain', detail: 'Published base 6,100 ft to peak 8,250 ft' },
  {
    id: 'high_alpine_10k',
    label: 'High alpine',
    detail: 'About 8,000–11,000 ft: Park City, the Cottonwoods, or a Timpanogos ridge',
  },
] as const;
export type ActivityPeak = (typeof ACTIVITY_OPTIONS)[number]['id'];

export const GROUP_FLAG_OPTIONS = [
  { id: 'kidsOrToddlers', label: 'Kids or toddlers', detail: 'Shorter first day and an earlier wind-down' },
  { id: 'olderRelatives', label: 'Older relatives', detail: 'A rest hour before any higher outing' },
  { id: 'lateNightFlight', label: 'Late-night flight', detail: 'Protect the first night of sleep' },
] as const;

export type GroupFlags = {
  kidsOrToddlers: boolean;
  olderRelatives: boolean;
  lateNightFlight: boolean;
};

export const COMFORT_INTENSITIES = ['gentle', 'moderate', 'step_up'] as const;
export type ComfortIntensity = (typeof COMFORT_INTENSITIES)[number];

export const ALTITUDE_CHECKLIST = [
  {
    id: 'electrolytes',
    label: 'Electrolytes',
    detail: 'Packets to add to water for dry mountain air. This is a packing reminder, not a dose.',
  },
  {
    id: 'bottles',
    label: 'Refillable bottles',
    detail: 'One bottle per person, refilled at the house through the day.',
  },
  {
    id: 'lip-lotion',
    label: 'Lip balm and lotion',
    detail: 'High-desert air dries lips and skin, in winter as well as summer.',
  },
  {
    id: 'spf',
    label: 'Broad-spectrum SPF and sunglasses',
    detail: 'High-altitude sun is strong, including on snow and on bright rock.',
  },
  {
    id: 'sleep-layers',
    label: 'Light sleep layers',
    detail: 'A light layer for a cool night so the first sleeps stay easy.',
  },
  {
    id: 'airflow',
    label: 'Humidifier or bedroom airflow',
    detail: 'On arrival, check bedroom airflow. A humidifier helps dry-air sleep when one is available to you.',
  },
] as const;

export type ChecklistId = (typeof ALTITUDE_CHECKLIST)[number]['id'];

export const ALTITUDE_STORAGE_PREFIX = 'uml-altitude-comfort-v1';
export const ALTITUDE_STORAGE_VERSION = 1;
export const ALTITUDE_STORAGE_LIMIT = 20000;
export const ALTITUDE_NOTE_LIMIT = 800;

export const COMFORT_SHEET_TITLE = 'Group Altitude & Comfort Sheet';
export const DRY_AIR_CHECKLIST_TITLE = 'Dry-air and sleep checklist';
export const QUIET_HOURS_CLOCK = '10:00 PM – 6:00 AM';
export const CHART_DISCLAIMER = 'These chart marks are planning bands, not a survey of a hometown.';
export const ALTITUDE_COMFORT_NOTICE =
  'This planner is general travel comfort guidance, not medical advice — if anyone in the group has severe headache, persistent vomiting, confusion, or trouble breathing, descend to lower elevation and seek local medical care or call 911.';

export const DAY_TITLES = {
  day_1: 'Day 1 — Arrival evening',
  day_2: 'Day 2 — First full mountain day',
  day_3: 'Day 3+ — Settled rhythm',
} as const;

/** Chart marks for home bands. Mountain uses the floor of the band so the step is not understated. */
export const ORIGIN_CHART_FT = {
  sea_level: 750,
  mid_elevation: 3000,
  mountain_resident: 4500,
} as const;

export const INTENSITY_MODERATE_FT = 1500;
export const INTENSITY_STEP_UP_FT = 5500;
export const HIGH_ALPINE_CHART_FT = 10000;

const DOLLAR = String.fromCharCode(36);
const HOUSE_LABEL = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House + Utah Mountain Ranch',
} as const;

const INTENSITY_LABEL: Record<ComfortIntensity, string> = {
  gentle: 'Gentle',
  moderate: 'Moderate',
  step_up: 'Step up',
};

const NOTE_BLOCK: Record<AltitudeHouse, RegExp> = {
  river: /\bpergola\b|\bcasita\b|stone fireplace|fenced yard|\bbarbecue\b|\blindon house\b|utah mountain ranch|\branch house\b/i,
  ranch:
    /\bsauna\b|\bbarrel\b|provo river|river\s*frontage|riverfront|\bev charg(?:er|ers|ing)\b|stone fireplace|\blindon house\b|\briver house\b/i,
  lindon:
    /\bsauna\b|\bhot tub\b|\bpergola\b|\bcasita\b|\bbarrel\b|provo river|river\s*frontage|riverfront|\bev charg(?:er|ers|ing)\b|\branch house\b|\briver house\b|utah mountain ranch/i,
  together: /\blindon house\b|\bharcliff\b|stone fireplace|aquatics center/i,
};

const OUTPUT_BLOCK: Record<AltitudeHouse, RegExp> = {
  river: /\bpergola\b|\bcasita\b|stone fireplace|fenced yard|\bbarbecue\b|\blindon house\b|utah mountain ranch|\branch house\b/i,
  ranch:
    /\bsauna\b|\bbarrel\b|provo river|river\s*frontage|riverfront|\bev charg(?:er|ers|ing)\b|stone fireplace|\blindon house\b|\briver house\b/i,
  lindon:
    /\bsauna\b|\bhot tub\b|\bpergola\b|\bcasita\b|\bbarrel\b|provo river|river\s*frontage|riverfront|\bev charg(?:er|ers|ing)\b|\branch house\b|\briver house\b|utah mountain ranch/i,
  together: /\blindon house\b|\bharcliff\b|stone fireplace|aquatics center/i,
};

const SECRET_PATTERNS: readonly RegExp[] = [
  /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/,
  /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we['’]ll\s+charge)\b/i,
  /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b/i,
  /\b(?:wi-?fi|wifi|passwords?|passcodes?)\b/i,
  /\b(?:rated\s+\d|\d(?:\.\d)?\s*-?\s*stars?)\b/i,
  /\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b/i,
];

function pinFeet(id: string): number {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Missing canyon pin ${id}`);
  return pin.elevationFt;
}

export const ALTITUDE_PLACE_FT = {
  lindon: pinFeet('lindon'),
  ranch: pinFeet('ranch'),
  river: pinFeet('vivian'),
  bridal: pinFeet('bridal'),
  sundanceBase: pinFeet('sundance'),
  sundancePeak: SUNDANCE_PEAK_ELEVATION_FT,
  timpanogos: TIMPANOGOS_ELEVATION_FT,
} as const;

export const SUNDANCE_MID_CHART_FT = Math.round((ALTITUDE_PLACE_FT.sundanceBase + ALTITUDE_PLACE_FT.sundancePeak) / 2);

export type AltitudeStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type AltitudeComfortState = {
  v: typeof ALTITUDE_STORAGE_VERSION;
  house: AltitudeHouse;
  originElevation: OriginElevation;
  season: AltitudeSeason;
  activityPeak: ActivityPeak;
  groupFlags: GroupFlags;
  checkedIds: readonly string[];
  note: string;
};

export type ElevationStep = {
  id: 'origin' | 'house' | 'outing';
  label: string;
  bandLabel: string;
  detail: string;
  chartFt: number;
  chartLabel: string;
};

export type PaceDay = {
  id: keyof typeof DAY_TITLES;
  title: (typeof DAY_TITLES)[keyof typeof DAY_TITLES];
  body: string;
};

export type EveningComfort = {
  title: string;
  body: string;
};

export type ChecklistRow = {
  id: ChecklistId;
  label: string;
  detail: string;
  checked: boolean;
};

export type AltitudeProfile = {
  house: AltitudeHouse;
  houseLabel: (typeof HOUSE_LABEL)[AltitudeHouse];
  place: string;
  originElevation: OriginElevation;
  originLabel: string;
  season: AltitudeSeason;
  seasonLabel: string;
  activityPeak: ActivityPeak;
  activityLabel: string;
  groupFlags: GroupFlags;
  intensity: ComfortIntensity;
  intensityLabel: string;
  intensityExplanation: string;
  gainFt: number;
  steps: readonly ElevationStep[];
  chartTitle: string;
  days: readonly PaceDay[];
  evening: EveningComfort;
  quietHours: string;
  notice: string;
  checklist: readonly ChecklistRow[];
  progress: { checked: number; total: number };
  sheet: string;
};

export type AltitudeComfortInput = {
  house?: unknown;
  originElevation?: unknown;
  season?: unknown;
  month?: number | null;
  activityPeak?: unknown;
  groupFlags?: unknown;
  checkedIds?: unknown;
  note?: unknown;
};

export type LoadedAltitudeComfort = {
  saved: boolean;
  state: AltitudeComfortState;
};

export function normalizeAltitudeHouse(value: unknown): AltitudeHouse {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function seasonForMonth(month?: number | null): AltitudeSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'shoulder';
  if (month === 12 || month <= 3) return 'winter_ski';
  if (month >= 6 && month <= 8) return 'summer_alpine';
  return 'shoulder';
}

export function houseChartFt(house: AltitudeHouse): number {
  if (house === 'ranch') return ALTITUDE_PLACE_FT.ranch;
  if (house === 'lindon') return ALTITUDE_PLACE_FT.lindon;
  return ALTITUDE_PLACE_FT.river;
}

export function outingChartFt(house: AltitudeHouse, activity: ActivityPeak): number {
  if (activity === 'sundance_mid_mountain') return SUNDANCE_MID_CHART_FT;
  if (activity === 'high_alpine_10k') return HIGH_ALPINE_CHART_FT;
  return houseChartFt(house);
}

export function planningGainFt(origin: OriginElevation, house: AltitudeHouse, activity: ActivityPeak): number {
  const destination = Math.max(houseChartFt(house), outingChartFt(house, activity));
  return Math.max(0, destination - ORIGIN_CHART_FT[origin]);
}

export function acclimationIntensity(origin: OriginElevation, house: AltitudeHouse, activity: ActivityPeak): ComfortIntensity {
  const gain = planningGainFt(origin, house, activity);
  if (gain >= INTENSITY_STEP_UP_FT) return 'step_up';
  if (gain >= INTENSITY_MODERATE_FT) return 'moderate';
  return 'gentle';
}

export function altitudeStorageKey(house: AltitudeHouse): string {
  return `${ALTITUDE_STORAGE_PREFIX}:${house}`;
}

function isOrigin(value: unknown): value is OriginElevation {
  return value === 'sea_level' || value === 'mid_elevation' || value === 'mountain_resident';
}

function isSeason(value: unknown): value is AltitudeSeason {
  return value === 'winter_ski' || value === 'summer_alpine' || value === 'shoulder';
}

function isActivity(value: unknown): value is ActivityPeak {
  return value === 'house_and_valley' || value === 'sundance_mid_mountain' || value === 'high_alpine_10k';
}

function optionLabel<T extends { id: string; label: string }>(options: readonly T[], id: string): string {
  return options.find((option) => option.id === id)?.label ?? id;
}

function readFlags(value: unknown): GroupFlags {
  const record = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return {
    kidsOrToddlers: record.kidsOrToddlers === true,
    olderRelatives: record.olderRelatives === true,
    lateNightFlight: record.lateNightFlight === true,
  };
}

function readChecks(value: unknown): ChecklistId[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return ALTITUDE_CHECKLIST.map((item) => item.id).filter((id) => picked.has(id));
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ \./g, '.')
    .replace(/ ,/g, ',')
    .trim();
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function secretHit(text: string): boolean {
  if (text.includes(DOLLAR)) return true;
  return SECRET_PATTERNS.some((pattern) => pattern.test(text));
}

function sentenceBlocked(sentence: string, house: AltitudeHouse, mode: 'note' | 'copy'): boolean {
  if (secretHit(sentence)) return true;
  const block = mode === 'note' ? NOTE_BLOCK[house] : OUTPUT_BLOCK[house];
  return block.test(sentence);
}

export function sanitizeGroupNote(note: unknown, house: unknown): string {
  const cleanHouse = normalizeAltitudeHouse(house);
  const source = typeof note === 'string' ? note.replace(/\u0000/g, '').slice(0, 4000) : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, cleanHouse, 'note'));
  return tidy(kept.join(' ')).slice(0, ALTITUDE_NOTE_LIMIT);
}

function guardCopy(text: string, house: AltitudeHouse): string {
  const kept = splitSentences(text).filter((sentence) => !sentenceBlocked(sentence, house, 'copy'));
  return tidy(kept.join(' '));
}

function emptyFlags(): GroupFlags {
  return { kidsOrToddlers: false, olderRelatives: false, lateNightFlight: false };
}

export function defaultAltitudeState(house: unknown, month?: number | null): AltitudeComfortState {
  return {
    v: ALTITUDE_STORAGE_VERSION,
    house: normalizeAltitudeHouse(house),
    originElevation: 'sea_level',
    season: seasonForMonth(month),
    activityPeak: 'house_and_valley',
    groupFlags: emptyFlags(),
    checkedIds: [],
    note: '',
  };
}

export function prepareAltitudeState(input: AltitudeComfortInput): AltitudeComfortState {
  const house = normalizeAltitudeHouse(input.house);
  return {
    v: ALTITUDE_STORAGE_VERSION,
    house,
    originElevation: isOrigin(input.originElevation) ? input.originElevation : 'sea_level',
    season: isSeason(input.season) ? input.season : seasonForMonth(input.month),
    activityPeak: isActivity(input.activityPeak) ? input.activityPeak : 'house_and_valley',
    groupFlags: readFlags(input.groupFlags),
    checkedIds: readChecks(input.checkedIds),
    note: sanitizeGroupNote(input.note, house),
  };
}

export function toggleAltitudeCheck(state: AltitudeComfortState, id: string): AltitudeComfortState {
  const current = prepareAltitudeState(state);
  if (!ALTITUDE_CHECKLIST.some((item) => item.id === id)) return current;
  const selected = new Set(current.checkedIds);
  if (selected.has(id as ChecklistId)) selected.delete(id as ChecklistId);
  else selected.add(id as ChecklistId);
  return { ...current, checkedIds: ALTITUDE_CHECKLIST.map((item) => item.id).filter((item) => selected.has(item)) };
}

function quietHoursLine(house: AltitudeHouse): string {
  const source = house === 'together' ? 'river' : house;
  const published = quietHoursSentence(source);
  const timed = !published
    ? `Quiet hours run ${QUIET_HOURS_CLOCK}.`
    : published.includes('10:00 PM') && published.includes('6:00 AM')
      ? published
      : published.replace(/10\s*PM\s+to\s+6\s*AM/i, QUIET_HOURS_CLOCK);
  const clocked = timed.includes('10:00 PM') && timed.includes('6:00 AM') ? timed : `${timed} Quiet hours run ${QUIET_HOURS_CLOCK}.`;
  if (house !== 'together') return clocked;
  return `${clocked} The same quiet hours apply at the Provo Canyon River House and at Utah Mountain Ranch.`;
}

function placeLine(house: AltitudeHouse): string {
  const river = formatFeet(ALTITUDE_PLACE_FT.river);
  const ranch = formatFeet(ALTITUDE_PLACE_FT.ranch);
  const lindon = formatFeet(ALTITUDE_PLACE_FT.lindon);
  const bridal = formatFeet(ALTITUDE_PLACE_FT.bridal);
  const base = formatFeet(ALTITUDE_PLACE_FT.sundanceBase);
  const peak = formatFeet(ALTITUDE_PLACE_FT.sundancePeak);
  if (house === 'river') {
    return `The Provo Canyon River House is on the Provo River at Vivian Park, published at ${river}. The canyon floor along the river runs through about 5,000–5,200 ft, and Bridal Veil Falls is published at ${bridal}. Sundance Mountain Resort is a quick hop up the canyon, from a ${base} base to an ${peak} peak. Outside, the house has a hot tub and a barrel sauna.`;
  }
  if (house === 'ranch') {
    return `Utah Mountain Ranch is in the Lindon foothills, published at ${ranch}, about 4,700–4,900 ft. The house has a hot tub under the pergola, a detached casita, and a lawn with a fenced yard.`;
  }
  if (house === 'lindon') {
    return `The Lindon House is in Utah Valley, about 4,650 ft, with the published map pin at ${lindon}. The house has a stone fireplace, a covered porch, a balcony, and a fenced yard. Dry air is the comfort to plan for.`;
  }
  return `This is a canyon-pair stay at the Provo Canyon River House and Utah Mountain Ranch. The Ranch is published at ${ranch}. The River House at Vivian Park is published at ${river}. Together they sleep ${SLEEPS_TOGETHER}. The River House has a hot tub and a barrel sauna on the Provo River. The Ranch has a hot tub under the pergola, a detached casita, and a fenced yard.`;
}

function seasonNote(season: AltitudeSeason): string {
  if (season === 'winter_ski') {
    return 'Winter sun is strong at these elevations, especially when snow is on the ground. Pack broad-spectrum SPF, sunglasses, and a light sleep layer for a cool room.';
  }
  if (season === 'summer_alpine') {
    return 'Summer alpine sun is strong and the air stays dry. Start earlier, carry water, and wear sunglasses.';
  }
  return 'Shoulder months can swing from a warm afternoon to a cold night. Carry a light layer and keep SPF for clear days.';
}

function arrivalTone(intensity: ComfortIntensity): string {
  if (intensity === 'step_up') return 'Day 1 is an arrival evening, not a summit day. Drink water, eat a normal meal, and sleep.';
  if (intensity === 'moderate') return 'Day 1 stays easy. Drink water through the afternoon and keep the evening light.';
  return 'Day 1 can stay relaxed. Keep water nearby and sleep on a usual rhythm.';
}

function seaLevelHeat(house: AltitudeHouse, origin: OriginElevation): string | null {
  if (origin !== 'sea_level') return null;
  if (house === 'together') {
    return 'Keep long barrel sauna and hot tub sessions short on night one at the River House, and keep the hot tub under the pergola to a short sit at the Ranch, while acclimating from sea level.';
  }
  if (house === 'river') {
    return 'Keep long barrel sauna and hot tub sessions short on night one while acclimating from sea level.';
  }
  if (house === 'ranch') {
    return 'Keep the first hot tub under the pergola to a short sit on night one while acclimating from sea level.';
  }
  return 'Keep night one slow and hydrated while acclimating from sea level, and give the bedrooms a dry-air check.';
}

function flagLines(flags: GroupFlags): string[] {
  const lines: string[] = [];
  if (flags.kidsOrToddlers) {
    lines.push('With kids or toddlers, keep the first day near the house, add water stops, and wind down before 10:00 PM.');
  }
  if (flags.olderRelatives) {
    lines.push('With older relatives, add a rest hour at the house before any higher outing and keep the first walk short.');
  }
  if (flags.lateNightFlight) {
    lines.push('After a late-night flight, dim the rooms, skip a long evening outside, and let the next morning start later.');
  }
  return lines;
}

function outingLine(house: AltitudeHouse, activity: ActivityPeak): string {
  if (activity === 'sundance_mid_mountain') {
    return `Sundance Mountain Resort spans a published ${formatFeet(ALTITUDE_PLACE_FT.sundanceBase)} base to a ${formatFeet(ALTITUDE_PLACE_FT.sundancePeak)} peak. A first visit can stay in the middle of that span. The chart mark is that middle, not a named lift station.`;
  }
  if (activity === 'high_alpine_10k') {
    return `The high outing band is about 8,000–11,000 ft: a Park City day, a Cottonwoods day, or a Timpanogos ridge. Mount Timpanogos is published at ${formatFeet(ALTITUDE_PLACE_FT.timpanogos)}, above that planning band. The chart mark of ${formatFeet(HIGH_ALPINE_CHART_FT)} sits inside the band and is not the summit.`;
  }
  if (house === 'river') return 'Stay on the canyon floor and along the Provo River rather than riding to the top of Sundance.';
  if (house === 'ranch') return 'Stay around the Ranch, the lawn, and the valley rather than climbing to a high ridge.';
  if (house === 'lindon') return 'Stay around the house, the porch, and the valley rather than climbing to a high ridge.';
  return 'Stay between the foothill Ranch and the River House rather than climbing to a high ridge.';
}

function dayTwoPace(intensity: ComfortIntensity): string {
  if (intensity === 'step_up') return 'Keep this first full day shorter than the longest outing of the trip.';
  if (intensity === 'moderate') return 'Give this first full day an easier finish than the days that follow.';
  return 'A normal full day is reasonable, with water still in the pack.';
}

function dayThree(intensity: ComfortIntensity): string {
  const rhythm = intensity === 'gentle' ? 'The rhythm can stay ordinary from here.' : 'A longer outing fits better now than it did on arrival night.';
  return `By day 3 the group has slept at this elevation. ${rhythm} Keep water, broad-spectrum SPF, and quiet hours at ${QUIET_HOURS_CLOCK}.`;
}

function eveningAmenity(house: AltitudeHouse): string {
  if (house === 'river') return 'The hot tub and barrel sauna are outside by the Provo River.';
  if (house === 'ranch') {
    return 'The hot tub under the pergola, the detached casita, and the lawn and fenced yard are the evening comfort here.';
  }
  if (house === 'lindon') {
    return 'The stone fireplace, covered porch, balcony, and fenced yard are the evening comfort, with a dry-air check for the bedrooms.';
  }
  return 'At the River House, the hot tub and barrel sauna sit by the Provo River. At the Ranch, the hot tub under the pergola, the detached casita, and the fenced yard are the easy evening.';
}

function eveningTitle(house: AltitudeHouse): string {
  if (house === 'river') return 'Evening at the River House';
  if (house === 'ranch') return 'Evening at Utah Mountain Ranch';
  if (house === 'lindon') return 'Evening at the Lindon House';
  return 'Evening at the River House and Utah Mountain Ranch';
}

function destinationLabel(house: AltitudeHouse, activity: ActivityPeak): string {
  if (activity === 'sundance_mid_mountain') return 'Sundance, 6,100–8,250 ft';
  if (activity === 'high_alpine_10k') return 'a high outing about 8,000–11,000 ft';
  return HOUSE_LABEL[house];
}

function intensityExplanation(intensity: ComfortIntensity, gain: number, originLabel: string, destination: string): string {
  const step = `The step from ${originLabel} to ${destination}`;
  if (intensity === 'gentle') {
    return `${step} stays small on this chart. An ordinary first night is enough when water, sun protection, and sleep stay regular. ${CHART_DISCLAIMER}`;
  }
  if (intensity === 'moderate') {
    return `${step} is about ${formatFeet(gain)} on this chart. Use the arrival evening to drink water and sleep before a longer day. ${CHART_DISCLAIMER}`;
  }
  return `${step} is about ${formatFeet(gain)} on this chart. Keep day 1 at the house, keep the first mountain outing shorter, and save the longest day for day 3 or later. ${CHART_DISCLAIMER}`;
}

function houseBand(house: AltitudeHouse): string {
  if (house === 'together') {
    return `Ranch ${formatFeet(ALTITUDE_PLACE_FT.ranch)} and River House ${formatFeet(ALTITUDE_PLACE_FT.river)}`;
  }
  if (house === 'river') return `Provo Canyon River House, ${formatFeet(ALTITUDE_PLACE_FT.river)}`;
  if (house === 'ranch') return `Utah Mountain Ranch, ${formatFeet(ALTITUDE_PLACE_FT.ranch)}`;
  return `Lindon House, ${formatFeet(ALTITUDE_PLACE_FT.lindon)}`;
}

function houseDetail(house: AltitudeHouse): string {
  if (house === 'together') {
    return `Overnight spans the Ranch at ${formatFeet(ALTITUDE_PLACE_FT.ranch)} and the River House at ${formatFeet(ALTITUDE_PLACE_FT.river)}. The chart marks the higher night.`;
  }
  if (house === 'river') return `Published Vivian Park pin ${formatFeet(ALTITUDE_PLACE_FT.river)}, on the Provo River.`;
  if (house === 'ranch') {
    return `Published pin ${formatFeet(ALTITUDE_PLACE_FT.ranch)} in the Lindon foothills, about 4,700–4,900 ft.`;
  }
  return `Published pin ${formatFeet(ALTITUDE_PLACE_FT.lindon)} in Utah Valley, about 4,650 ft.`;
}

function outingBand(activity: ActivityPeak): string {
  if (activity === 'sundance_mid_mountain') return 'Sundance, 6,100–8,250 ft';
  if (activity === 'high_alpine_10k') return 'High Wasatch, about 8,000–11,000 ft';
  return 'House and valley';
}

function outingDetail(activity: ActivityPeak): string {
  if (activity === 'sundance_mid_mountain') {
    return `Chart mark ${formatFeet(SUNDANCE_MID_CHART_FT)} is the middle of the published ${formatFeet(ALTITUDE_PLACE_FT.sundanceBase)} to ${formatFeet(ALTITUDE_PLACE_FT.sundancePeak)} span, not a named lift station.`;
  }
  if (activity === 'high_alpine_10k') {
    return `Chart mark ${formatFeet(HIGH_ALPINE_CHART_FT)} sits in the about 8,000–11,000 ft band. It is not the Timpanogos summit at ${formatFeet(ALTITUDE_PLACE_FT.timpanogos)}.`;
  }
  return 'The outing stays at the house elevation on this chart.';
}

function originDetail(origin: OriginElevation): string {
  if (origin === 'sea_level') return `Chart mark ${formatFeet(ORIGIN_CHART_FT.sea_level)} is the middle of the under-1,500 ft band.`;
  if (origin === 'mid_elevation') return `Chart mark ${formatFeet(ORIGIN_CHART_FT.mid_elevation)} is the middle of the 1,500–4,500 ft band.`;
  return `Chart mark ${formatFeet(ORIGIN_CHART_FT.mountain_resident)} is the floor of the 4,500 ft and above band, so the step is not understated.`;
}

function buildSteps(house: AltitudeHouse, origin: OriginElevation, activity: ActivityPeak): ElevationStep[] {
  const originFt = ORIGIN_CHART_FT[origin];
  const stayFt = houseChartFt(house);
  const outingFt = outingChartFt(house, activity);
  return [
    {
      id: 'origin',
      label: 'Home',
      bandLabel: optionLabel(ORIGIN_OPTIONS, origin),
      detail: originDetail(origin),
      chartFt: originFt,
      chartLabel: formatFeet(originFt),
    },
    {
      id: 'house',
      label: 'House',
      bandLabel: houseBand(house),
      detail: houseDetail(house),
      chartFt: stayFt,
      chartLabel: formatFeet(stayFt),
    },
    {
      id: 'outing',
      label: 'Outing',
      bandLabel: outingBand(activity),
      detail: outingDetail(activity),
      chartFt: outingFt,
      chartLabel: formatFeet(outingFt),
    },
  ];
}

function joinParts(parts: readonly (string | null | undefined)[]): string {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(' ');
}

function yesNo(value: boolean): string {
  return value ? 'Yes' : 'No';
}

export function buildAltitudeComfort(input: AltitudeComfortInput = {}): AltitudeProfile {
  const state = prepareAltitudeState(input);
  const { house, originElevation, season, activityPeak, groupFlags, checkedIds, note } = state;
  const intensity = acclimationIntensity(originElevation, house, activityPeak);
  const gainFt = planningGainFt(originElevation, house, activityPeak);
  const originLabel = optionLabel(ORIGIN_OPTIONS, originElevation);
  const seasonLabel = optionLabel(SEASON_OPTIONS, season);
  const activityLabel = optionLabel(ACTIVITY_OPTIONS, activityPeak);
  const quietHours = guardCopy(quietHoursLine(house), house);
  const checklist: ChecklistRow[] = ALTITUDE_CHECKLIST.map((item) => ({
    id: item.id,
    label: item.label,
    detail: item.detail,
    checked: checkedIds.includes(item.id),
  }));
  const progress = { checked: checklist.filter((item) => item.checked).length, total: checklist.length };
  const days: PaceDay[] = [
    {
      id: 'day_1',
      title: DAY_TITLES.day_1,
      body: guardCopy(
        joinParts([arrivalTone(intensity), seaLevelHeat(house, originElevation), ...flagLines(groupFlags), seasonNote(season)]),
        house,
      ),
    },
    {
      id: 'day_2',
      title: DAY_TITLES.day_2,
      body: guardCopy(joinParts([dayTwoPace(intensity), outingLine(house, activityPeak), 'Be back with time to drink water and settle in.']), house),
    },
    {
      id: 'day_3',
      title: DAY_TITLES.day_3,
      body: guardCopy(dayThree(intensity), house),
    },
  ];
  const evening: EveningComfort = {
    title: eveningTitle(house),
    body: guardCopy(joinParts([eveningAmenity(house), quietHoursLine(house)]), house),
  };
  const draft = {
    house,
    houseLabel: HOUSE_LABEL[house],
    place: guardCopy(placeLine(house), house),
    originElevation,
    originLabel,
    season,
    seasonLabel,
    activityPeak,
    activityLabel,
    groupFlags,
    intensity,
    intensityLabel: INTENSITY_LABEL[intensity],
    intensityExplanation: guardCopy(intensityExplanation(intensity, gainFt, originLabel, destinationLabel(house, activityPeak)), house),
    gainFt,
    steps: buildSteps(house, originElevation, activityPeak),
    chartTitle: `Elevation step profile from ${originLabel} to ${HOUSE_LABEL[house]} to ${activityLabel}.`,
    days,
    evening,
    quietHours,
    notice: ALTITUDE_COMFORT_NOTICE,
    checklist,
    progress,
  };
  return { ...draft, sheet: composeSheet(draft, note) };
}

function composeSheet(profile: Omit<AltitudeProfile, 'sheet'>, note: string): string {
  const lines: string[] = [
    COMFORT_SHEET_TITLE,
    profile.houseLabel,
    profile.place,
    '',
    `Home elevation: ${profile.originLabel}`,
    `Season: ${profile.seasonLabel}`,
    `Planned outing: ${profile.activityLabel}`,
    `Comfort: ${profile.intensityLabel}`,
    profile.intensityExplanation,
    '',
    'Elevation steps',
  ];
  for (const step of profile.steps) {
    lines.push(`${step.label}: ${step.bandLabel}`, step.detail, `Chart mark ${step.chartLabel}`);
  }
  lines.push('');
  for (const day of profile.days) {
    lines.push(day.title, day.body, '');
  }
  lines.push(profile.evening.title, profile.evening.body, '', 'Quiet hours', profile.quietHours, '', 'Group');
  lines.push(`Kids or toddlers: ${yesNo(profile.groupFlags.kidsOrToddlers)}`);
  lines.push(`Older relatives: ${yesNo(profile.groupFlags.olderRelatives)}`);
  lines.push(`Late-night flight: ${yesNo(profile.groupFlags.lateNightFlight)}`);
  lines.push('', DRY_AIR_CHECKLIST_TITLE, `${profile.progress.checked} of ${profile.progress.total}`);
  for (const item of profile.checklist) {
    lines.push(`${item.checked ? '[x]' : '[ ]'} ${item.label} — ${item.detail}`);
  }
  const cleanNote = sanitizeGroupNote(note, profile.house);
  if (cleanNote) lines.push('', 'Group note', cleanNote);
  lines.push('', profile.notice);
  return lines
    .filter((line) => !secretHit(line))
    .join('\n')
    .trim();
}

export function groupComfortSheet(input: AltitudeComfortInput = {}): string {
  return buildAltitudeComfort(input).sheet;
}

function parseStored(parsed: unknown, house: AltitudeHouse): AltitudeComfortState | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (record.v !== ALTITUDE_STORAGE_VERSION || record.house !== house) return null;
  if (!isOrigin(record.originElevation) || !isSeason(record.season) || !isActivity(record.activityPeak)) return null;
  return prepareAltitudeState({
    house,
    originElevation: record.originElevation,
    season: record.season,
    activityPeak: record.activityPeak,
    groupFlags: record.groupFlags,
    checkedIds: record.checkedIds,
    note: record.note,
  });
}

export function loadAltitudeComfort(storage: AltitudeStorage | null | undefined, house: unknown): LoadedAltitudeComfort {
  const cleanHouse = normalizeAltitudeHouse(house);
  const fallback: LoadedAltitudeComfort = { saved: false, state: defaultAltitudeState(cleanHouse) };
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(altitudeStorageKey(cleanHouse));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > ALTITUDE_STORAGE_LIMIT) return fallback;
  try {
    const state = parseStored(JSON.parse(raw) as unknown, cleanHouse);
    if (!state) return fallback;
    return { saved: true, state };
  } catch {
    return fallback;
  }
}

export function saveAltitudeComfort(storage: AltitudeStorage | null | undefined, state: AltitudeComfortState): void {
  if (!storage) return;
  const clean = prepareAltitudeState(state);
  const payload = JSON.stringify({
    v: ALTITUDE_STORAGE_VERSION,
    house: clean.house,
    originElevation: clean.originElevation,
    season: clean.season,
    activityPeak: clean.activityPeak,
    groupFlags: clean.groupFlags,
    checkedIds: clean.checkedIds,
    note: clean.note,
  });
  if (payload.length > ALTITUDE_STORAGE_LIMIT) return;
  try {
    storage.setItem(altitudeStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetAltitudeComfort(storage: AltitudeStorage | null | undefined, house: unknown, month?: number | null): AltitudeComfortState {
  const cleanHouse = normalizeAltitudeHouse(house);
  if (storage) {
    try {
      storage.removeItem(altitudeStorageKey(cleanHouse));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return defaultAltitudeState(cleanHouse, month);
}
