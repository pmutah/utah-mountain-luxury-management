/**
 * Provo Canyon and Utah Valley night-sky almanac.
 *
 * Moon age is the mean synodic month counted from the new moon at
 * 2000-01-06T18:14:00Z. Illumination is the disk fraction
 * (1 - cos(2π · age / synodic)) / 2. It is not a weather forecast:
 * cloud cover still decides whether the canyon is clear.
 *
 * Viewing spots are the quiet places each house already publishes in
 * `house-catalog.ts`. Lindon has no hot tub and no sauna. The River House
 * hot tub and barrel sauna are named only so guests keep them silent after
 * quiet hours. They are not stargazing seats.
 */

import { houseProfile } from './house-catalog';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export const SYNODIC_MONTH_DAYS = 29.53058867;
export const NEW_MOON_EPOCH_ISO = '2000-01-06T18:14:00Z';
export const NEW_MOON_EPOCH_MS = Date.parse(NEW_MOON_EPOCH_ISO);

const MS_PER_DAY = 86_400_000;

export const LUNAR_PHASES = [
  'New Moon',
  'Waxing Crescent',
  'First Quarter',
  'Waxing Gibbous',
  'Full Moon',
  'Waning Gibbous',
  'Last Quarter',
  'Waning Crescent',
] as const;

export type LunarPhaseName = (typeof LUNAR_PHASES)[number];

export const SKY_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type SkySeason = (typeof SKY_SEASONS)[number];

export const SEASON_LABEL: Record<SkySeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const DARK_SKY_RATINGS = ['Dark-Sky Prime', 'Good Stargazing', 'Moonlit Canyon'] as const;
export type DarkSkyRating = (typeof DARK_SKY_RATINGS)[number];

/** Illumination at or below this is Dark-Sky Prime, near new moon. */
export const DARK_SKY_PRIME_MAX_ILLUMINATION = 15;
/** Illumination at or above this is Moonlit Canyon, near full moon. */
export const MOONLIT_CANYON_MIN_ILLUMINATION = 85;

export const CARD_TITLE = 'Canyon Stargazing Card';

export const WEATHER_CLARITY_NOTE =
  'Actual weather and cloud cover still decide sky clarity. This rating follows the moon only.';

export const QUIET_STARGAZING_CLOCK =
  'After 10:00 PM, this is silent stargazing: red light only, phones dimmed, voices down until 6:00 AM.';

export const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const ALMANAC_HOUSES: readonly HouseId[] = ['river', 'ranch', 'lindon'];

const RATING_DETAIL: Record<DarkSkyRating, string> = {
  'Dark-Sky Prime': 'Near new moon. The canyon is as dark as the lunar cycle allows.',
  'Good Stargazing': 'The moon is up, and the brighter Wasatch stars still read.',
  'Moonlit Canyon': 'Near full moon. The canyon is moonlit, so faint stars wash out.',
};

type ConstellationSeed = {
  id: string;
  name: string;
  note: string;
  /** August nights replace `note` so the Perseid window is not claimed in June. */
  augustNote?: string;
};

const SEASON_SKY: Record<SkySeason, readonly ConstellationSeed[]> = {
  winter: [
    {
      id: 'orion',
      name: 'Orion',
      note: 'The hunter stands high over Utah Valley on winter nights, belt pointing at the canyon.',
    },
    {
      id: 'pleiades',
      name: 'Pleiades',
      note: 'The small cluster sits on the shoulder of Taurus, west of Orion.',
    },
    {
      id: 'taurus',
      name: 'Taurus',
      note: 'The bull follows the Pleiades across the Wasatch sky.',
    },
  ],
  spring: [
    {
      id: 'big-dipper',
      name: 'Big Dipper',
      note: 'The dipper arcs over the Wasatch after dusk. The pointer stars find Polaris.',
    },
    {
      id: 'leo',
      name: 'Leo',
      note: 'The lion faces south above Utah Valley, sickle first.',
    },
    {
      id: 'bootes',
      name: 'Bootes',
      note: 'Follow the dipper’s handle in an arc to Arcturus in Bootes.',
    },
  ],
  summer: [
    {
      id: 'milky-way-core',
      name: 'Milky Way Core',
      note: 'The bright core rises in the south over Provo Canyon on moonless summer nights.',
    },
    {
      id: 'scorpius',
      name: 'Scorpius',
      note: 'The scorpion hugs the southern horizon, Antares at the heart.',
    },
    {
      id: 'sagittarius',
      name: 'Sagittarius',
      note: 'The teapot marks the direction of the galactic center, low in the south.',
    },
    {
      id: 'perseids',
      name: 'Perseids',
      note: 'Perseid meteors peak in August. On this summer night, mark the northeast radiant and come back in August.',
      augustNote:
        'August is the Perseid window over Utah Valley. Meteors streak from the northeast once the sky is dark.',
    },
  ],
  fall: [
    {
      id: 'cassiopeia',
      name: 'Cassiopeia',
      note: 'The W is high in the north, opposite the dipper, over the Wasatch.',
    },
    {
      id: 'pegasus',
      name: 'Pegasus',
      note: 'The Great Square climbs the eastern sky above Utah Valley.',
    },
    {
      id: 'andromeda',
      name: 'Andromeda',
      note: 'The galaxy sits off the Square of Pegasus, a faint oval on a dark night.',
    },
  ],
};

export type ConstellationTarget = {
  id: string;
  name: string;
  note: string;
  /** True on August nights for the Perseids. Other targets stay false. */
  highlighted: boolean;
};

export type ViewingSpot = {
  id: string;
  house: HouseId;
  name: string;
  detail: string;
};

export type StargazingQuery = {
  house?: HouseId;
  /** Calendar date `YYYY-MM-DD`, an ISO instant, a Date, or epoch milliseconds. */
  dateIso?: string | Date | number;
  /** Checked constellation ids. Empty keeps the whole seasonal list on the card. */
  checkedIds?: readonly string[];
};

export type CanyonStargazingCard = {
  title: typeof CARD_TITLE;
  house: HouseId;
  houseName: string;
  setting: string;
  dateIso: string;
  dateLabel: string;
  ageDays: number;
  illumination: number;
  phase: LunarPhaseName;
  phaseFraction: number;
  waxing: boolean;
  rating: DarkSkyRating;
  ratingDetail: string;
  weatherNote: typeof WEATHER_CLARITY_NOTE;
  limbNote: string;
  season: SkySeason;
  seasonLabel: string;
  constellations: readonly ConstellationTarget[];
  spots: readonly ViewingSpot[];
  viewingTip: string;
  quietNote: string;
  geography: string;
  litPath: string;
  text: string;
};

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  return [
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...profile.highlights.map((item) => item.title),
    ...profile.highlights.map((item) => item.detail),
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
  ];
}

function requireLine(house: HouseId, pattern: RegExp): string {
  const hit = catalogLines(house).find((line) => pattern.test(line));
  if (!hit) throw new Error(`house-catalog has no line for ${house} matching ${pattern}`);
  return hit;
}

function forbidAmenity(house: HouseId, pattern: RegExp): void {
  const profile = houseProfile(house);
  const hit = profile.amenityGroups.flatMap((group) => group.items).find((line) => pattern.test(line));
  if (hit) throw new Error(`${house} now lists "${hit}". Revise the stargazing spots before shipping.`);
}

const riverFrontage = requireLine('river', /^Provo River frontage$/);
const riverBank = requireLine('river', /River frontage at Vivian Park/);
const riverTub = requireLine('river', /^Hot tub$/);
const riverSauna = requireLine('river', /^Barrel sauna$/);
const ranchLawn = requireLine('ranch', /^Fenced yard and lawn$/);
const ranchScale = requireLine('ranch', /half-acre lot/);
const ranchPergola = requireLine('ranch', /timber pergola/);
const lindonBalcony = requireLine('lindon', /^Private balcony with bistro seating$/);
const lindonYard = requireLine('lindon', /^Fenced yard$/);
const lindonPeaks = requireLine('lindon', /Mount Timpanogos fills the kitchen window/);

forbidAmenity('lindon', /hot tub|sauna/i);
forbidAmenity('ranch', /sauna/i);

const GEOGRAPHY_LINE = `Provo Canyon and Utah Valley. ${lindonPeaks} The River House is the lodge on the river inside the canyon; the Ranch House and the Lindon House look east from the valley floor.`;

const VIEWING_SPOTS: Record<HouseId, readonly ViewingSpot[]> = {
  river: [
    {
      id: 'river-lawn',
      house: 'river',
      name: 'Riverside lawn',
      detail: `${riverBank} Use the ${riverFrontage} as the lawn and keep voices down.`,
    },
    {
      id: 'river-rim',
      house: 'river',
      name: 'Canyon rim',
      detail: 'From that lawn, look up to the dark rim of Provo Canyon. Feet stay off the water.',
    },
  ],
  ranch: [
    {
      id: 'ranch-meadow',
      house: 'ranch',
      name: 'Open meadow',
      detail: `The open meadow is the lawn on the half-acre lot (${ranchLawn}). ${ranchScale}.`,
    },
    {
      id: 'ranch-pergola',
      house: 'ranch',
      name: 'Pergola deck',
      detail: `${ranchPergola} The pergola deck is the second quiet stand.`,
    },
  ],
  lindon: [
    {
      id: 'lindon-balcony',
      house: 'lindon',
      name: 'Sunset balcony',
      detail: `${lindonBalcony} Face the evening sky from the bistro seats. ${lindonPeaks}`,
    },
    {
      id: 'lindon-yard',
      house: 'lindon',
      name: 'Fenced yard',
      detail: `${lindonYard} is the ground-level stand once the balcony cools off.`,
    },
  ],
};

const HOUSE_NOISE: Record<HouseId, string> = {
  river: `A ${riverTub.toLowerCase()} and a ${riverSauna.toLowerCase()} are on the property. Zero sauna or hot-tub noise past quiet hours.`,
  ranch: 'Stay on the open meadow and the pergola deck, and keep both silent after 10:00 PM.',
  lindon: 'Stay on the sunset balcony and the fenced yard, and keep both silent after 10:00 PM.',
};

const GUEST_SAFE = /\$|\bdoor\s*code\b|wi-?fi|password|instant\s*book|\bbook now\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/i;

function assertGuestSafe(text: string): void {
  if (GUEST_SAFE.test(text)) {
    throw new Error('Stargazing card included a price, a secret, or a phone number.');
  }
}

export function parseAlmanacInstant(input: Date | string | number): Date {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) throw new Error('Not a date.');
    return input;
  }
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) throw new Error('Not a date.');
    return new Date(input);
  }
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map((part) => Number(part));
    return new Date(year, month - 1, day, 12, 0, 0, 0);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Not a date: ${trimmed}`);
  return parsed;
}

export function localDateIso(input: Date | string | number = new Date()): string {
  const date = parseAlmanacInstant(input);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Moon age in days, wrapped into `[0, synodic)`. */
export function moonAgeDays(instant: Date | string | number): number {
  const elapsed = (parseAlmanacInstant(instant).getTime() - NEW_MOON_EPOCH_MS) / MS_PER_DAY;
  return normalizeMoonAge(elapsed);
}

export function normalizeMoonAge(ageDays: number): number {
  if (!Number.isFinite(ageDays)) return 0;
  let age = ageDays % SYNODIC_MONTH_DAYS;
  if (age < 0) age += SYNODIC_MONTH_DAYS;
  if (age >= SYNODIC_MONTH_DAYS - 1e-8) return 0;
  return age;
}

/** Illumination percentage in `[0, 100]`. */
export function moonIlluminationPercent(ageDays: number): number {
  const age = normalizeMoonAge(ageDays);
  const fraction = (1 - Math.cos((2 * Math.PI * age) / SYNODIC_MONTH_DAYS)) / 2;
  const percent = Math.min(100, Math.max(0, fraction * 100));
  return Math.round(percent * 100) / 100;
}

export function formatIllumination(percent: number): string {
  const rounded = Math.round(Math.min(100, Math.max(0, percent)) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function lunarPhaseName(ageDays: number): LunarPhaseName {
  const age = normalizeMoonAge(ageDays);
  const sector = SYNODIC_MONTH_DAYS / 8;
  const shifted = age + sector / 2;
  const wrapped = shifted >= SYNODIC_MONTH_DAYS - 1e-8 ? shifted - SYNODIC_MONTH_DAYS : shifted;
  const index = Math.min(7, Math.max(0, Math.floor(wrapped / sector + 1e-10)));
  return LUNAR_PHASES[index] ?? 'New Moon';
}

export function moonPhaseFraction(ageDays: number): number {
  return normalizeMoonAge(ageDays) / SYNODIC_MONTH_DAYS;
}

export function moonIsWaxing(ageDays: number): boolean {
  const age = normalizeMoonAge(ageDays);
  return age > 1e-8 && age < SYNODIC_MONTH_DAYS / 2 - 1e-8;
}

export function darkSkyRating(illuminationPercent: number): DarkSkyRating {
  const light = Number.isFinite(illuminationPercent) ? Math.min(100, Math.max(0, illuminationPercent)) : 0;
  if (light <= DARK_SKY_PRIME_MAX_ILLUMINATION) return 'Dark-Sky Prime';
  if (light >= MOONLIT_CANYON_MIN_ILLUMINATION) return 'Moonlit Canyon';
  return 'Good Stargazing';
}

export function moonLimbNote(phase: LunarPhaseName, waxing: boolean): string {
  if (phase === 'New Moon') return 'New moon. The disc stays dark.';
  if (phase === 'Full Moon') return 'Full moon. The disc is lit across.';
  if (waxing) return 'Waxing. Over Provo Canyon the bright edge is on the right.';
  return 'Waning. Over Provo Canyon the bright edge is on the left.';
}

/**
 * Northern-hemisphere moon disc. Phase 0 and 1 are dark, 0.5 is full.
 * The right limb leads while waxing, which is how the moon reads in Utah.
 */
export function moonLitPath(phaseFraction: number): string {
  const turns = Number.isFinite(phaseFraction) ? phaseFraction : 0;
  const phase = ((turns % 1) + 1) % 1;
  const cx = 50;
  const cy = 50;
  const radius = 46;
  const terminator = Math.max(0.05, Math.abs(Math.cos(2 * Math.PI * phase)) * radius);
  const top = `${cx} ${cy - radius}`;
  const bottom = `${cx} ${cy + radius}`;
  if (phase <= 0.5) {
    const sweep = phase <= 0.25 ? 0 : 1;
    return `M ${top} A ${radius} ${radius} 0 0 1 ${bottom} A ${terminator} ${radius} 0 0 ${sweep} ${top} Z`;
  }
  const sweep = phase <= 0.75 ? 0 : 1;
  return `M ${top} A ${radius} ${radius} 0 0 0 ${bottom} A ${terminator} ${radius} 0 0 ${sweep} ${top} Z`;
}

/** Meteorological seasons. August stays summer so the Perseids land in the summer list. */
export function skySeason(instant: Date | string | number): SkySeason {
  const month = parseAlmanacInstant(instant).getMonth();
  if (month === 11 || month < 2) return 'winter';
  if (month < 5) return 'spring';
  if (month < 8) return 'summer';
  return 'fall';
}

export function seasonConstellations(season: SkySeason, instant: Date | string | number): ConstellationTarget[] {
  const august = parseAlmanacInstant(instant).getMonth() === 7;
  return SEASON_SKY[season].map((star) => ({
    id: star.id,
    name: star.name,
    note: star.augustNote && august ? star.augustNote : star.note,
    highlighted: star.id === 'perseids' && august,
  }));
}

export function viewingSpotsFor(house: HouseId): readonly ViewingSpot[] {
  return VIEWING_SPOTS[house];
}

export function viewingTip(house: HouseId): string {
  const [first, second] = viewingSpotsFor(house);
  return `${HOUSE_LABEL[house]}: the quiet sky is at the ${first.name.toLowerCase()} and the ${second.name.toLowerCase()}.`;
}

export function quietStargazingNote(house: HouseId): string {
  const published = quietHoursSentence(house);
  return [published, QUIET_STARGAZING_CLOCK, HOUSE_NOISE[house]].filter((line) => line.length > 0).join(' ');
}

function dateLabel(instant: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(instant);
}

function listedConstellations(
  stars: readonly ConstellationTarget[],
  checkedIds: readonly string[] | undefined,
): ConstellationTarget[] {
  if (!checkedIds || checkedIds.length === 0) return [...stars];
  const picked = stars.filter((star) => checkedIds.includes(star.id));
  return picked.length > 0 ? picked : [...stars];
}

function renderCard(card: Omit<CanyonStargazingCard, 'text'>, listed: readonly ConstellationTarget[]): string {
  const stars = listed.map((star) => `- ${star.name}: ${star.note}`).join('\n');
  const spots = card.spots.map((spot) => `- ${spot.name}: ${spot.detail}`).join('\n');
  return [
    card.title,
    card.houseName,
    card.setting,
    `Night of ${card.dateLabel}`,
    '',
    `Moon: ${card.phase}`,
    `Moon age: ${card.ageDays.toFixed(2)} days of ${SYNODIC_MONTH_DAYS}`,
    `Illumination: ${formatIllumination(card.illumination)}%`,
    `Dark-sky rating: ${card.rating}`,
    card.ratingDetail,
    card.weatherNote,
    card.limbNote,
    '',
    `Season: ${card.seasonLabel}`,
    'Constellations:',
    stars,
    '',
    'Where to stand:',
    spots,
    '',
    card.viewingTip,
    '',
    card.quietNote,
    '',
    card.geography,
  ].join('\n');
}

export function buildCanyonStargazingCard(query: StargazingQuery = {}): CanyonStargazingCard {
  const house = query.house ?? 'river';
  const instant = query.dateIso === undefined ? new Date() : parseAlmanacInstant(query.dateIso);
  const ageDays = moonAgeDays(instant);
  const illumination = moonIlluminationPercent(ageDays);
  const phase = lunarPhaseName(ageDays);
  const waxing = moonIsWaxing(ageDays);
  const season = skySeason(instant);
  const constellations = seasonConstellations(season, instant);
  const listed = listedConstellations(constellations, query.checkedIds);
  const profile = houseProfile(house);
  const draft = {
    title: CARD_TITLE,
    house,
    houseName: HOUSE_LABEL[house],
    setting: profile.setting,
    dateIso: localDateIso(instant),
    dateLabel: dateLabel(instant),
    ageDays,
    illumination,
    phase,
    phaseFraction: moonPhaseFraction(ageDays),
    waxing,
    rating: darkSkyRating(illumination),
    ratingDetail: RATING_DETAIL[darkSkyRating(illumination)],
    weatherNote: WEATHER_CLARITY_NOTE,
    limbNote: moonLimbNote(phase, waxing),
    season,
    seasonLabel: SEASON_LABEL[season],
    constellations,
    spots: viewingSpotsFor(house),
    viewingTip: viewingTip(house),
    quietNote: quietStargazingNote(house),
    geography: GEOGRAPHY_LINE,
    litPath: moonLitPath(moonPhaseFraction(ageDays)),
  } satisfies Omit<CanyonStargazingCard, 'text'>;
  const text = renderCard(draft, listed);
  assertGuestSafe(text);
  return { ...draft, text };
}
