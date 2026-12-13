/**
 * Wasatch night-sky engine for Vivian Park and the Lindon valley.
 *
 * Local sidereal time, equatorial-to-horizontal projection, a real bright-star
 * catalog, Milky Way geometry, and a dark-sky rating. No network calls.
 */

import type { HouseId } from './market/types';
import {
  computeMountainLight,
  moonPhaseForDate,
  mountainUtcOffsetHours,
  UTAH_MOUNTAIN_COORDS,
  type MoonPhaseInfo,
} from './mountain-alpenglow';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

/** Guest-night slider runs 8:30 PM through 2:30 AM, one minute per step. */
export const NIGHT_SLIDER_MINUTES = 360;

export type SpectralLetter = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';

export type WasatchStar = {
  id: string;
  name: string;
  constellationId: string;
  raDeg: number;
  decDeg: number;
  magnitude: number;
  spectral: string;
};

export type ConstellationSeason = 'winter' | 'spring' | 'summer' | 'autumn' | 'circumpolar';

export type ConstellationDef = {
  id: string;
  name: string;
  season: ConstellationSeason;
  story: string;
  lines: ReadonlyArray<readonly [string, string]>;
};

export type FieldStar = {
  raDeg: number;
  decDeg: number;
  magnitude: number;
};

export type PlacedStar = {
  id: string;
  name: string;
  constellationId: string;
  raDeg: number;
  decDeg: number;
  magnitude: number;
  spectral: string;
  color: string;
  altitudeDeg: number;
  azimuthDeg: number;
  aboveHorizon: boolean;
};

export type PlacedConstellation = {
  id: string;
  name: string;
  season: ConstellationSeason;
  story: string;
  centroidAltitude: number;
  centroidAzimuth: number;
  brightestAltitude: number;
  brightestAzimuth: number;
  direction: string;
  aboveHorizon: boolean;
  visibleStars: number;
};

export type MilkyWayBandPoint = {
  longitude: number;
  altitudeDeg: number;
  azimuthDeg: number;
  raDeg: number;
  decDeg: number;
};

export type MilkyWayView = {
  /** Geometric visibility of the bright inner band, 0 to 1, before moonlight. */
  score: number;
  /** Same geometry with moonlight taken out of the contrast. */
  contrast: number;
  coreAltitude: number;
  coreAzimuth: number;
  coreAbove: boolean;
  band: MilkyWayBandPoint[];
};

export type DarkSkyRating = {
  score: number;
  bortle: number;
  label: string;
  moonName: string;
  illuminationPct: number;
  moonPenalty: number;
  milkyWayScore: number;
  siteNote: string;
  canyon: boolean;
};

export type NightSky = {
  house: HouseId;
  date: string;
  localHour: number;
  latitude: number;
  longitude: number;
  placeLabel: string;
  lstHours: number;
  lstDegrees: number;
  julianDay: number;
  stars: PlacedStar[];
  constellations: PlacedConstellation[];
  milkyWay: MilkyWayView;
  darkSky: DarkSkyRating;
  stargazingStart: string;
  moon: MoonPhaseInfo;
};

const CARDINAL_WINDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function wrapDegrees(value: number): number {
  const turns = value % 360;
  return turns < 0 ? turns + 360 : turns;
}

export function shortestAzimuthDelta(fromDeg: number, toDeg: number): number {
  return wrapDegrees(toDeg - fromDeg + 180) - 180;
}

export function azimuthToDirection(azimuthDeg: number): string {
  const index = Math.round(wrapDegrees(azimuthDeg) / 45) % 8;
  return CARDINAL_WINDS[index] ?? 'N';
}

export function spectralColor(spectral: string): string {
  const letter = spectral.charAt(0).toUpperCase();
  if (letter === 'O') return '#9bb0ff';
  if (letter === 'B') return '#b9ccff';
  if (letter === 'A') return '#e7eeff';
  if (letter === 'F') return '#f7f3ff';
  if (letter === 'G') return '#ffe6c4';
  if (letter === 'K') return '#ffc48a';
  if (letter === 'M') return '#ff9556';
  return '#f4f0e6';
}

export function nightSliderHour(index: number): number {
  const minuteOfDay = (20 * 60 + 30 + Math.round(index)) % (24 * 60);
  const normalized = minuteOfDay < 0 ? minuteOfDay + 24 * 60 : minuteOfDay;
  return normalized / 60;
}

export function formatNightClock(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const minuteOfDay = Math.round(wrapped * 60) % (24 * 60);
  const hour24 = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minuteText = minute < 10 ? '0' + String(minute) : String(minute);
  return String(hour12) + ':' + minuteText + ' ' + suffix;
}

export function formatSidereal(hours: number): string {
  const wrapped = ((hours % 24) + 24) % 24;
  const whole = Math.floor(wrapped);
  const minute = Math.floor((wrapped - whole) * 60);
  const hourText = whole < 10 ? '0' + String(whole) : String(whole);
  const minuteText = minute < 10 ? '0' + String(minute) : String(minute);
  return hourText + 'h ' + minuteText + 'm';
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

type Civil = { year: number; month: number; day: number };

function parseIso(iso: string): Civil | null {
  const text = iso.trim();
  if (text.length !== 10 || text.charAt(4) !== '-' || text.charAt(7) !== '-') return null;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8, 10));
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function shiftDays(civil: Civil, days: number): Civil {
  const date = new Date(Date.UTC(civil.year, civil.month - 1, civil.day + days));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function rightAscension(hours: number, minutes: number, seconds: number): number {
  return (hours + minutes / 60 + seconds / 3600) * 15;
}

function declination(sign: 1 | -1, degrees: number, minutes: number, seconds: number): number {
  return sign * (degrees + minutes / 60 + seconds / 3600);
}

function star(
  id: string,
  name: string,
  constellationId: string,
  raH: number,
  raM: number,
  raS: number,
  decSign: 1 | -1,
  decD: number,
  decM: number,
  decS: number,
  magnitude: number,
  spectral: string,
): WasatchStar {
  return {
    id,
    name,
    constellationId,
    raDeg: rightAscension(raH, raM, raS),
    decDeg: declination(decSign, decD, decM, decS),
    magnitude,
    spectral,
  };
}

/** Bright Wasatch catalog. Positions are J2000 mean places; magnitudes are visual. */
export const WASATCH_STARS: readonly WasatchStar[] = [
  star('betelgeuse', 'Betelgeuse', 'orion', 5, 55, 10.3, 1, 7, 24, 25.4, 0.45, 'M1'),
  star('rigel', 'Rigel', 'orion', 5, 14, 32.3, -1, 8, 12, 6, 0.13, 'B8'),
  star('bellatrix', 'Bellatrix', 'orion', 5, 25, 7.9, 1, 6, 20, 59, 1.64, 'B2'),
  star('mintaka', 'Mintaka', 'orion', 5, 32, 0.4, -1, 0, 17, 57, 2.23, 'O9'),
  star('alnilam', 'Alnilam', 'orion', 5, 36, 12.8, -1, 1, 12, 7, 1.69, 'B0'),
  star('alnitak', 'Alnitak', 'orion', 5, 40, 45.5, -1, 1, 56, 34, 1.77, 'O9'),
  star('saiph', 'Saiph', 'orion', 5, 47, 45.4, -1, 9, 40, 11, 2.09, 'B0'),

  star('dubhe', 'Dubhe', 'ursa-major', 11, 3, 43.7, 1, 61, 45, 3, 1.79, 'K0'),
  star('merak', 'Merak', 'ursa-major', 11, 1, 50.5, 1, 56, 22, 57, 2.37, 'A1'),
  star('phecda', 'Phecda', 'ursa-major', 11, 53, 49.8, 1, 53, 41, 41, 2.44, 'A0'),
  star('megrez', 'Megrez', 'ursa-major', 12, 15, 25.6, 1, 57, 1, 57, 3.31, 'A3'),
  star('alioth', 'Alioth', 'ursa-major', 12, 54, 1.7, 1, 55, 57, 35, 1.77, 'A1'),
  star('mizar', 'Mizar', 'ursa-major', 13, 23, 55.5, 1, 54, 55, 31, 2.04, 'A2'),
  star('alkaid', 'Alkaid', 'ursa-major', 13, 47, 32.4, 1, 49, 18, 48, 1.86, 'B3'),

  star('schedar', 'Schedar', 'cassiopeia', 0, 40, 30.5, 1, 56, 32, 14, 2.24, 'K0'),
  star('caph', 'Caph', 'cassiopeia', 0, 9, 10.7, 1, 59, 8, 59, 2.28, 'F2'),
  star('gamma-cas', 'Gamma Cas', 'cassiopeia', 0, 56, 42.5, 1, 60, 43, 0, 2.15, 'B0'),
  star('ruchbah', 'Ruchbah', 'cassiopeia', 1, 25, 49, 1, 60, 14, 7, 2.68, 'A5'),
  star('segin', 'Segin', 'cassiopeia', 1, 54, 23.7, 1, 63, 40, 12, 3.35, 'B3'),

  star('deneb', 'Deneb', 'cygnus', 20, 41, 25.9, 1, 45, 16, 49, 1.25, 'A2'),
  star('sadr', 'Sadr', 'cygnus', 20, 22, 13.7, 1, 40, 15, 24, 2.23, 'F8'),
  star('gienah', 'Gienah', 'cygnus', 20, 46, 12.5, 1, 33, 58, 13, 2.48, 'K0'),
  star('fawaris', 'Fawaris', 'cygnus', 19, 44, 58.5, 1, 45, 7, 51, 2.87, 'B9'),
  star('albireo', 'Albireo', 'cygnus', 19, 30, 43.3, 1, 27, 57, 35, 3.05, 'K3'),

  star('acrab', 'Acrab', 'scorpius', 16, 5, 26.2, -1, 19, 48, 19, 2.56, 'B1'),
  star('dschubba', 'Dschubba', 'scorpius', 16, 0, 20, -1, 22, 37, 18, 2.32, 'B0'),
  star('antares', 'Antares', 'scorpius', 16, 29, 24.5, -1, 26, 25, 55, 1.06, 'M1'),
  star('tau-sco', 'Paikauhale', 'scorpius', 16, 35, 53, -1, 28, 12, 58, 2.82, 'B0'),
  star('epsilon-sco', 'Larawag', 'scorpius', 16, 50, 9.8, -1, 34, 17, 36, 2.29, 'K2'),
  star('shaula', 'Shaula', 'scorpius', 17, 33, 36.5, -1, 37, 6, 14, 1.62, 'B2'),
  star('lesath', 'Lesath', 'scorpius', 17, 30, 45.8, -1, 37, 17, 45, 2.7, 'B2'),

  star('algenubi', 'Algenubi', 'leo', 9, 45, 51.1, 1, 23, 46, 27, 2.98, 'G1'),
  star('rasalas', 'Rasalas', 'leo', 9, 52, 45.8, 1, 26, 0, 25, 3.88, 'K2'),
  star('adhafera', 'Adhafera', 'leo', 10, 16, 41.4, 1, 23, 25, 2, 3.43, 'F0'),
  star('algieba', 'Algieba', 'leo', 10, 19, 58.3, 1, 19, 50, 29, 2.08, 'K0'),
  star('regulus', 'Regulus', 'leo', 10, 8, 22.3, 1, 11, 58, 2, 1.4, 'B8'),
  star('chertan', 'Chertan', 'leo', 11, 14, 14.4, 1, 15, 25, 46, 3.33, 'A2'),
  star('zosma', 'Zosma', 'leo', 11, 14, 6.5, 1, 20, 31, 25, 2.56, 'A4'),
  star('denebola', 'Denebola', 'leo', 11, 49, 3.6, 1, 14, 34, 19, 2.14, 'A3'),

  star('vega', 'Vega', 'lyra', 18, 36, 56.3, 1, 38, 47, 1, 0.03, 'A0'),
  star('zeta-lyr', 'Zeta Lyrae', 'lyra', 18, 44, 46.4, 1, 37, 36, 18, 4.29, 'A'),
  star('delta-lyr', 'Delta Lyrae', 'lyra', 18, 54, 30.2, 1, 36, 53, 55, 4.3, 'M4'),
  star('sheliak', 'Sheliak', 'lyra', 18, 50, 4.8, 1, 33, 21, 46, 3.45, 'B8'),
  star('sulafat', 'Sulafat', 'lyra', 18, 58, 56.6, 1, 32, 41, 22, 3.25, 'B9'),

  star('markab', 'Markab', 'pegasus', 23, 4, 45.7, 1, 15, 12, 19, 2.48, 'B9'),
  star('scheat', 'Scheat', 'pegasus', 23, 3, 46.5, 1, 28, 4, 58, 2.42, 'M2'),
  star('alpheratz', 'Alpheratz', 'pegasus', 0, 8, 23.3, 1, 29, 5, 26, 2.07, 'B8'),
  star('algenib', 'Algenib', 'pegasus', 0, 13, 14.2, 1, 15, 11, 1, 2.83, 'B2'),
  star('enif', 'Enif', 'pegasus', 21, 44, 11.2, 1, 9, 52, 30, 2.4, 'K2'),

  star('mirfak', 'Mirfak', 'perseus', 3, 24, 19.4, 1, 49, 51, 40, 1.79, 'F5'),
  star('algol', 'Algol', 'perseus', 3, 8, 10.1, 1, 40, 57, 20, 2.12, 'B8'),
  star('gamma-per', 'Gamma Persei', 'perseus', 3, 4, 47.8, 1, 53, 30, 23, 2.93, 'G8'),
  star('delta-per', 'Delta Persei', 'perseus', 3, 42, 55.5, 1, 47, 47, 15, 3.01, 'B5'),
  star('epsilon-per', 'Epsilon Persei', 'perseus', 3, 57, 51.2, 1, 40, 0, 37, 2.9, 'B0'),
  star('atik', 'Atik', 'perseus', 3, 54, 7.9, 1, 31, 53, 1, 2.84, 'B1'),

  star('sirius', 'Sirius', 'canis-major', 6, 45, 8.9, -1, 16, 42, 58, -1.46, 'A1'),
  star('procyon', 'Procyon', 'canis-minor', 7, 39, 18.1, 1, 5, 13, 30, 0.37, 'F5'),
  star('pollux', 'Pollux', 'gemini', 7, 45, 18.9, 1, 28, 1, 34, 1.16, 'K0'),
  star('capella', 'Capella', 'auriga', 5, 16, 41.4, 1, 45, 59, 53, 0.08, 'G3'),
  star('aldebaran', 'Aldebaran', 'taurus', 4, 35, 55.2, 1, 16, 30, 33, 0.86, 'K5'),
  star('pleiades', 'Pleiades', 'taurus', 3, 47, 29.1, 1, 24, 6, 18, 2.87, 'B7'),
  star('arcturus', 'Arcturus', 'bootes', 14, 15, 39.7, 1, 19, 10, 57, -0.05, 'K1'),
  star('spica', 'Spica', 'virgo', 13, 25, 11.6, -1, 11, 9, 41, 0.97, 'B1'),
  star('altair', 'Altair', 'aquila', 19, 50, 47, 1, 8, 52, 6, 0.76, 'A7'),
  star('fomalhaut', 'Fomalhaut', 'piscis-austrinus', 22, 57, 39, -1, 29, 37, 20, 1.16, 'A3'),
  star('polaris', 'Polaris', 'pole', 2, 31, 49.1, 1, 89, 15, 51, 1.98, 'F7'),
];

export const CONSTELLATIONS: readonly ConstellationDef[] = [
  {
    id: 'orion',
    name: 'Orion',
    season: 'winter',
    story:
      'Winter hunter over the canyon. The three belt stars point down toward Sirius, the brightest star a clear December night offers from the hot tub.',
    lines: [
      ['betelgeuse', 'bellatrix'],
      ['bellatrix', 'mintaka'],
      ['mintaka', 'alnilam'],
      ['alnilam', 'alnitak'],
      ['alnitak', 'betelgeuse'],
      ['alnitak', 'saiph'],
      ['saiph', 'rigel'],
      ['rigel', 'bellatrix'],
    ],
  },
  {
    id: 'ursa-major',
    name: 'Ursa Major',
    season: 'circumpolar',
    story:
      'The Big Dipper wheels around the pole all year. Dubhe and Merak, the outer lip of the bowl, point straight at Polaris over the north rim of Timpanogos.',
    lines: [
      ['dubhe', 'merak'],
      ['merak', 'phecda'],
      ['phecda', 'megrez'],
      ['megrez', 'dubhe'],
      ['megrez', 'alioth'],
      ['alioth', 'mizar'],
      ['mizar', 'alkaid'],
    ],
  },
  {
    id: 'cassiopeia',
    name: 'Cassiopeia',
    season: 'circumpolar',
    story:
      'A bright W opposite the Dipper. On a moonless night it sits in the northern stream of the Milky Way, high over the canyon whenever the Dipper is low.',
    lines: [
      ['segin', 'ruchbah'],
      ['ruchbah', 'gamma-cas'],
      ['gamma-cas', 'schedar'],
      ['schedar', 'caph'],
    ],
  },
  {
    id: 'cygnus',
    name: 'Cygnus',
    season: 'summer',
    story:
      'The Northern Cross rides the summer Milky Way. Deneb marks the tail of the swan and stands high over Timpanogos once twilight has left the canyon.',
    lines: [
      ['deneb', 'sadr'],
      ['sadr', 'albireo'],
      ['fawaris', 'sadr'],
      ['sadr', 'gienah'],
    ],
  },
  {
    id: 'scorpius',
    name: 'Scorpius',
    season: 'summer',
    story:
      'The scorpion skims the southern horizon in July. Antares, the red heart, glows just above the canyon mouth while the tail curls toward Shaula.',
    lines: [
      ['acrab', 'dschubba'],
      ['dschubba', 'antares'],
      ['antares', 'tau-sco'],
      ['tau-sco', 'epsilon-sco'],
      ['epsilon-sco', 'shaula'],
      ['shaula', 'lesath'],
    ],
  },
  {
    id: 'leo',
    name: 'Leo',
    season: 'spring',
    story:
      'The spring lion. Regulus marks the heart, the sickle reads like a backward question mark, and the triangle of the haunches sets toward the western wall.',
    lines: [
      ['algenubi', 'regulus'],
      ['regulus', 'algieba'],
      ['algieba', 'adhafera'],
      ['adhafera', 'rasalas'],
      ['rasalas', 'algenubi'],
      ['regulus', 'chertan'],
      ['chertan', 'zosma'],
      ['zosma', 'denebola'],
      ['denebola', 'chertan'],
    ],
  },
  {
    id: 'lyra',
    name: 'Lyra',
    season: 'summer',
    story:
      'Vega is the lantern of the Summer Triangle. From Vivian Park it climbs nearly overhead on July nights, with the small parallelogram of the lyre just south of it.',
    lines: [
      ['vega', 'zeta-lyr'],
      ['vega', 'delta-lyr'],
      ['zeta-lyr', 'sheliak'],
      ['delta-lyr', 'sulafat'],
      ['sheliak', 'sulafat'],
    ],
  },
  {
    id: 'pegasus',
    name: 'Pegasus',
    season: 'autumn',
    story:
      'The Great Square clears the eastern rim in autumn. Four bright corners frame a patch of sky that looks empty until your eyes have adapted to the canyon dark.',
    lines: [
      ['markab', 'scheat'],
      ['scheat', 'alpheratz'],
      ['alpheratz', 'algenib'],
      ['algenib', 'markab'],
      ['markab', 'enif'],
    ],
  },
  {
    id: 'perseus',
    name: 'Perseus',
    season: 'autumn',
    story:
      'Between Cassiopeia and Auriga, along the Milky Way. Algol, the demon star, dims and recovers on a cycle of just under three days.',
    lines: [
      ['gamma-per', 'mirfak'],
      ['mirfak', 'delta-per'],
      ['delta-per', 'epsilon-per'],
      ['epsilon-per', 'atik'],
      ['mirfak', 'algol'],
    ],
  },
];

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildField(): FieldStar[] {
  const rand = mulberry32(0x5a11e11);
  const stars: FieldStar[] = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      raDeg: rand() * 360,
      decDeg: -12 + rand() * 88,
      magnitude: 4.55 + rand() * 1.85,
    });
  }
  return stars;
}

/** Faint filler so the dome is not only the named catalog. Positions are fixed, not random per render. */
export const FIELD_STARS: readonly FieldStar[] = buildField();

export function julianDay(year: number, month: number, day: number, utHours: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const dayFraction = day + utHours / 24;
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + dayFraction + b - 1524.5;
}

export function greenwichSiderealDegrees(jd: number): number {
  const centuries = (jd - 2451545.0) / 36525;
  const gmst =
    280.46061837 +
    360.98564736629 * (jd - 2451545.0) +
    0.000387933 * centuries * centuries -
    (centuries * centuries * centuries) / 38710000;
  return wrapDegrees(gmst);
}

type SkyInstant = {
  utHours: number;
  julianDay: number;
};

/**
 * Mountain Time on a guest night.
 * Hours 0 through 4 are the morning after `iso`. Later hours are that calendar date.
 */
export function nightInstant(iso: string, localHour: number): SkyInstant | null {
  if (!Number.isFinite(localHour) || localHour < 0 || localHour > 36) return null;
  const parsed = parseIso(iso);
  if (!parsed) return null;
  let hour = localHour;
  let civil = parsed;
  if (hour <= 4) civil = shiftDays(civil, 1);
  if (hour >= 24) {
    const extra = Math.floor(hour / 24);
    civil = shiftDays(civil, extra);
    hour -= extra * 24;
  }
  const offset = mountainUtcOffsetHours(civil.year, civil.month, civil.day);
  let ut = hour - offset;
  let utCivil = civil;
  while (ut >= 24) {
    ut -= 24;
    utCivil = shiftDays(utCivil, 1);
  }
  while (ut < 0) {
    ut += 24;
    utCivil = shiftDays(utCivil, -1);
  }
  return {
    utHours: ut,
    julianDay: julianDay(utCivil.year, utCivil.month, utCivil.day, ut),
  };
}

export function localSiderealTime(
  iso: string,
  localHour: number,
  house: HouseId = 'river',
): { hours: number; degrees: number; julianDay: number } | null {
  const instant = nightInstant(iso, localHour);
  if (!instant) return null;
  const longitude = UTAH_MOUNTAIN_COORDS[house].lon;
  const degrees = wrapDegrees(greenwichSiderealDegrees(instant.julianDay) + longitude);
  return { hours: degrees / 15, degrees, julianDay: instant.julianDay };
}

export function equatorialToHorizontal(
  raDeg: number,
  decDeg: number,
  lstDeg: number,
  latDeg: number,
): { altitudeDeg: number; azimuthDeg: number } {
  const hourAngle = (lstDeg - raDeg) * DEG;
  const dec = decDeg * DEG;
  const lat = latDeg * DEG;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(hourAngle);
  const altitude = Math.asin(clamp(sinAlt, -1, 1));
  const azY = -Math.cos(dec) * Math.sin(hourAngle);
  const azX = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(hourAngle);
  return {
    altitudeDeg: altitude * RAD,
    azimuthDeg: wrapDegrees(Math.atan2(azY, azX) * RAD),
  };
}

const GALACTIC_POLE_RA = 192.85948;
const GALACTIC_POLE_DEC = 27.12825;
const GALACTIC_NODE = 122.93192;

export function galacticToEquatorial(longitude: number, latitude: number): { raDeg: number; decDeg: number } {
  const l = longitude * DEG;
  const b = latitude * DEG;
  const poleDec = GALACTIC_POLE_DEC * DEG;
  const node = GALACTIC_NODE * DEG;
  const sinDec = Math.sin(poleDec) * Math.sin(b) + Math.cos(poleDec) * Math.cos(b) * Math.cos(node - l);
  const dec = Math.asin(clamp(sinDec, -1, 1));
  const y = Math.cos(b) * Math.sin(node - l);
  const x = Math.cos(poleDec) * Math.sin(b) - Math.sin(poleDec) * Math.cos(b) * Math.cos(node - l);
  return {
    raDeg: wrapDegrees(Math.atan2(y, x) * RAD + GALACTIC_POLE_RA),
    decDeg: dec * RAD,
  };
}

function circularMean(samples: number[]): number {
  if (samples.length === 0) return 0;
  let x = 0;
  let y = 0;
  for (const sample of samples) {
    const angle = sample * DEG;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
  return wrapDegrees(Math.atan2(y, x) * RAD);
}

function projectCatalog(lstDeg: number, latDeg: number): PlacedStar[] {
  return WASATCH_STARS.map((entry) => {
    const horizontal = equatorialToHorizontal(entry.raDeg, entry.decDeg, lstDeg, latDeg);
    return {
      id: entry.id,
      name: entry.name,
      constellationId: entry.constellationId,
      raDeg: entry.raDeg,
      decDeg: entry.decDeg,
      magnitude: entry.magnitude,
      spectral: entry.spectral,
      color: spectralColor(entry.spectral),
      altitudeDeg: horizontal.altitudeDeg,
      azimuthDeg: horizontal.azimuthDeg,
      aboveHorizon: horizontal.altitudeDeg > 0,
    };
  });
}

function placeConstellations(stars: readonly PlacedStar[]): PlacedConstellation[] {
  const byId = new Map(stars.map((entry) => [entry.id, entry]));
  return CONSTELLATIONS.map((figure) => {
    const members: PlacedStar[] = [];
    for (const [fromId, toId] of figure.lines) {
      const from = byId.get(fromId);
      const to = byId.get(toId);
      if (from && !members.some((item) => item.id === from.id)) members.push(from);
      if (to && !members.some((item) => item.id === to.id)) members.push(to);
    }
    const visible = members.filter((entry) => entry.altitudeDeg > 0);
    const sample = visible.length > 0 ? visible : members;
    let brightest = members[0];
    for (const entry of members) {
      if (!brightest || entry.magnitude < brightest.magnitude) brightest = entry;
    }
    const centroidAltitude = sample.reduce((sum, entry) => sum + entry.altitudeDeg, 0) / Math.max(1, sample.length);
    return {
      id: figure.id,
      name: figure.name,
      season: figure.season,
      story: figure.story,
      centroidAltitude,
      centroidAzimuth: circularMean(sample.map((entry) => entry.azimuthDeg)),
      brightestAltitude: brightest ? brightest.altitudeDeg : -90,
      brightestAzimuth: brightest ? brightest.azimuthDeg : 0,
      direction: azimuthToDirection(circularMean(sample.map((entry) => entry.azimuthDeg))),
      aboveHorizon: visible.length >= Math.ceil(members.length / 2) && visible.length > 0,
      visibleStars: visible.length,
    };
  });
}

function milkyWayView(lstDeg: number, latDeg: number, illuminationPct: number): MilkyWayView {
  const band: MilkyWayBandPoint[] = [];
  let inner = 0;
  let innerUp = 0;
  for (let longitude = 0; longitude < 360; longitude += 8) {
    const equatorial = galacticToEquatorial(longitude, 0);
    const horizontal = equatorialToHorizontal(equatorial.raDeg, equatorial.decDeg, lstDeg, latDeg);
    band.push({
      longitude,
      altitudeDeg: horizontal.altitudeDeg,
      azimuthDeg: horizontal.azimuthDeg,
      raDeg: equatorial.raDeg,
      decDeg: equatorial.decDeg,
    });
    const brightInner = longitude >= 300 || longitude <= 60;
    if (brightInner) {
      inner += 1;
      if (horizontal.altitudeDeg > 5) innerUp += 1;
    }
  }
  const coreEquatorial = galacticToEquatorial(0, 0);
  const core = equatorialToHorizontal(coreEquatorial.raDeg, coreEquatorial.decDeg, lstDeg, latDeg);
  const coreLift = core.altitudeDeg > 0 ? clamp(core.altitudeDeg / 22, 0, 1) : 0;
  const bandLift = inner === 0 ? 0 : innerUp / inner;
  const score = roundTo(coreLift * 0.62 + bandLift * 0.38, 3);
  const contrast = roundTo(score * (1 - 0.82 * clamp(illuminationPct, 0, 100) / 100), 3);
  return {
    score,
    contrast,
    coreAltitude: core.altitudeDeg,
    coreAzimuth: core.azimuthDeg,
    coreAbove: core.altitudeDeg > 0,
    band,
  };
}

function clockToHour(clock: string): number | null {
  const trimmed = clock.trim();
  const space = trimmed.lastIndexOf(' ');
  if (space < 1) return null;
  const hm = trimmed.slice(0, space);
  const suffix = trimmed.slice(space + 1);
  const colon = hm.indexOf(':');
  if (colon < 1) return null;
  const hour = Number(hm.slice(0, colon));
  const minute = Number(hm.slice(colon + 1));
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (minute < 0 || minute > 59 || hour < 1 || hour > 12) return null;
  if (suffix !== 'AM' && suffix !== 'PM') return null;
  let hour24 = hour;
  if (suffix === 'PM' && hour24 !== 12) hour24 += 12;
  if (suffix === 'AM' && hour24 === 12) hour24 = 0;
  return hour24 + minute / 60;
}

function twilightPenalty(iso: string, house: HouseId, localHour: number): number {
  const light = computeMountainLight(iso, house);
  if (!light) return 0;
  const start = clockToHour(light.stargazingStart);
  if (start === null) return 0;
  const observed = localHour <= 4 ? localHour + 24 : localHour;
  const startNight = start <= 4 ? start + 24 : start;
  if (observed >= startNight) return 0;
  return Math.min(1.5, (startNight - observed) * 0.7);
}

function darkSkyLabel(score: number): string {
  if (score >= 8) return 'Exceptional canyon dark';
  if (score >= 6.5) return 'Strong stargazing';
  if (score >= 4.8) return 'Milky, a little moon';
  if (score >= 3.2) return 'Moon-washed sky';
  return 'Bright night';
}

export function rateDarkSky(iso: string, localHour: number, house: HouseId, milkyWayScore: number): DarkSkyRating | null {
  if (!parseIso(iso)) return null;
  const moon = moonPhaseForDate(iso);
  const canyon = house === 'river';
  const bortle = canyon ? 4 : 6;
  const site = canyon ? 8.15 : 5.25;
  const moonPenalty = roundTo((moon.illuminationPct / 100) * 5.05, 2);
  const milkyBonus = milkyWayScore * 0.85;
  const raw = site - moonPenalty + milkyBonus - twilightPenalty(iso, house, localHour);
  const score = roundTo(clamp(raw, 0.6, 9.6), 1);
  return {
    score,
    bortle,
    label: darkSkyLabel(score),
    moonName: moon.name,
    illuminationPct: moon.illuminationPct,
    moonPenalty,
    milkyWayScore,
    canyon,
    siteNote: canyon
      ? 'Provo Canyon is a Bortle 4 pocket. Valley lights stay west, behind the mouth of the canyon.'
      : 'The Utah Valley floor sits nearer Bortle 6. The darker sky is the drive up to Vivian Park.',
  };
}

export function projectNightSky(iso: string, localHour: number, house: HouseId = 'river'): NightSky | null {
  const place = UTAH_MOUNTAIN_COORDS[house];
  const sidereal = localSiderealTime(iso, localHour, house);
  const light = computeMountainLight(iso, house);
  if (!sidereal || !light) return null;
  const moon = moonPhaseForDate(iso);
  const stars = projectCatalog(sidereal.degrees, place.lat);
  const milkyWay = milkyWayView(sidereal.degrees, place.lat, moon.illuminationPct);
  const darkSky = rateDarkSky(iso, localHour, house, milkyWay.score);
  if (!darkSky) return null;
  return {
    house,
    date: iso,
    localHour,
    latitude: place.lat,
    longitude: place.lon,
    placeLabel: place.label,
    lstHours: sidereal.hours,
    lstDegrees: sidereal.degrees,
    julianDay: sidereal.julianDay,
    stars,
    constellations: placeConstellations(stars),
    milkyWay,
    darkSky,
    stargazingStart: light.stargazingStart,
    moon,
  };
}

export function seasonalAim(iso: string): { azimuth: number; altitude: number } {
  const month = Number(iso.slice(5, 7));
  if (month === 12 || month <= 2) return { azimuth: 148, altitude: 34 };
  if (month <= 5) return { azimuth: 168, altitude: 42 };
  if (month <= 8) return { azimuth: 128, altitude: 38 };
  return { azimuth: 155, altitude: 36 };
}
