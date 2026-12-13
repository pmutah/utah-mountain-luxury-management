/**
 * Procedural Wasatch / Provo Canyon relief.
 *
 * Elevations are the published figures: Utah Lake 4,489 ft, the canyon pins in
 * `CANYON_PINS`, Sundance's 8,250 ft resort peak, and Mt. Timpanogos at 11,752 ft.
 * Drive minutes come from those pins and are planning figures, not live traffic.
 * No network, no paid libraries — the mesh is sampled from this field.
 */

import {
  CANYON_PINS,
  appleDirectionsUrl,
  googleDirectionsUrl,
  HOUSE_DESTINATION_QUERY,
  type MapPin,
  type MapPinKind,
} from './canyon-map';
import type { HouseId } from './market/types';
import { classifyRiver, riverStateLine } from './platform/river-flow';

export const UTAH_LAKE_ELEVATION_FT = 4489;
export const SUNDANCE_PEAK_ELEVATION_FT = 8250;
export const TIMPANOGOS_ELEVATION_FT = 11752;

export const TERRAIN_VIEW_WIDTH = 560;
export const TERRAIN_VIEW_HEIGHT = 250;
export const TERRAIN_SPAN_X = 120;
export const TERRAIN_SPAN_Z = 82;
export const TERRAIN_HEIGHT = 56;

export const DEFAULT_MESH_COLS = 46;
export const DEFAULT_MESH_ROWS = 32;

export type TerrainSeasonId = 'winter' | 'spring' | 'summer' | 'fall';
export type DatasetSeasonId = 'ski' | 'spring' | 'river' | 'fall';
export type TerrainTheme = 'noir' | 'snow';
export type CameraPresetId = 'overview' | 'canyon' | 'summit' | 'valley';
export type IsochroneMinutes = 10 | 20 | 30;

export type Rgb = { r: number; g: number; b: number };
export type WorldPoint = { x: number; y: number; z: number };

export type FieldAnchor = {
  id: string;
  u: number;
  v: number;
  elevationFt: number;
};

export type TerrainLandmark = {
  id: string;
  name: string;
  kind: MapPinKind;
  u: number;
  v: number;
  elevationFt: number;
  /** Null when this point is not a driveway — the summit and the lake. */
  minutes: Record<HouseId, number> | null;
  corridor: string;
  note: string;
  mapsQuery: string;
};

export type CameraPose = {
  id: CameraPresetId | 'custom';
  yaw: number;
  pitch: number;
  distance: number;
  focal: number;
  target: WorldPoint;
};

export type ProjectedPoint = {
  x: number;
  y: number;
  depth: number;
  visible: boolean;
};

export type MeshVertex = {
  u: number;
  v: number;
  elevationFt: number;
  world: WorldPoint;
  landmarkId?: string;
};

export type TerrainMesh = {
  cols: number;
  rows: number;
  vertices: MeshVertex[];
};

export type SnowlineProfile = {
  season: TerrainSeasonId;
  /** Snow begins to read as continuous cover at this elevation. */
  snowlineFt: number;
  blendFt: number;
  aspenLowFt: number | null;
  aspenHighFt: number | null;
};

export type RiverRibbonMotion = {
  live: boolean;
  cfs: number | null;
  speed: number;
  width: number;
  caption: string;
};

const ELEVATION_FLOOR = UTAH_LAKE_ELEVATION_FT;
const ELEVATION_CEILING = TIMPANOGOS_ELEVATION_FT;

export function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function formatFeet(elevationFt: number): string {
  const rounded = Math.round(elevationFt);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  const withCommas = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}${withCommas} ft`;
}

export function mapPointToUv(x: number, y: number): { u: number; v: number } {
  return {
    u: clamp01(x / TERRAIN_VIEW_WIDTH),
    v: clamp01(1 - y / TERRAIN_VIEW_HEIGHT),
  };
}

function pinUv(pin: MapPin): { u: number; v: number } {
  return mapPointToUv(pin.x, pin.y);
}

function pinById(id: string): MapPin {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Missing canyon pin ${id}`);
  return pin;
}

function buildFieldAnchors(): FieldAnchor[] {
  const sundance = pinUv(pinById('sundance'));
  const anchors: FieldAnchor[] = [
    { id: 'utah-lake', u: 0.046, v: 0.052, elevationFt: UTAH_LAKE_ELEVATION_FT },
    { id: 'utah-lake-west', u: 0.012, v: 0.14, elevationFt: UTAH_LAKE_ELEVATION_FT },
    { id: 'utah-lake-south', u: 0.09, v: 0.012, elevationFt: 4494 },
    ...CANYON_PINS.map((pin) => ({
      id: pin.id,
      ...pinUv(pin),
      elevationFt: pin.elevationFt,
    })),
    {
      id: 'sundance-peak',
      u: clamp01(sundance.u + 0.046),
      v: clamp01(sundance.v + 0.07),
      elevationFt: SUNDANCE_PEAK_ELEVATION_FT,
    },
    {
      id: 'timpanogos',
      u: clamp01(sundance.u - 0.11),
      v: 0.978,
      elevationFt: TIMPANOGOS_ELEVATION_FT,
    },
    { id: 'shape-river-mouth', u: 0.27, v: 0.15, elevationFt: 4560 },
    { id: 'shape-river-low', u: 0.16, v: 0.07, elevationFt: 4512 },
    { id: 'shape-south-mouth', u: 0.36, v: 0.08, elevationFt: 6300 },
    { id: 'shape-south-mid', u: 0.54, v: 0.16, elevationFt: 7450 },
    { id: 'shape-south-upper', u: 0.72, v: 0.24, elevationFt: 7900 },
    { id: 'shape-north-bench', u: 0.28, v: 0.5, elevationFt: 5450 },
    { id: 'shape-cascade', u: 0.6, v: 0.86, elevationFt: 9600 },
    { id: 'shape-timp-west', u: 0.7, v: 0.992, elevationFt: 10940 },
    { id: 'shape-timp-east', u: 0.96, v: 0.99, elevationFt: 10350 },
    { id: 'shape-heber', u: 0.985, v: 0.56, elevationFt: 5580 },
    { id: 'shape-valley-bench', u: 0.18, v: 0.4, elevationFt: 4880 },
  ];
  return anchors;
}

export const FIELD_ANCHORS: readonly FieldAnchor[] = buildFieldAnchors();

function anchor(id: string): FieldAnchor {
  const point = FIELD_ANCHORS.find((row) => row.id === id);
  if (!point) throw new Error(`Missing terrain anchor ${id}`);
  return point;
}

function buildLandmarks(): TerrainLandmark[] {
  const sundance = pinById('sundance');
  const fromPin = (pin: MapPin): TerrainLandmark => {
    const uv = anchor(pin.id);
    return {
      id: pin.id,
      name: pin.name,
      kind: pin.kind,
      u: uv.u,
      v: uv.v,
      elevationFt: pin.elevationFt,
      minutes: pin.minutes,
      corridor: pin.corridor,
      note: pin.note,
      mapsQuery: pin.mapsQuery,
    };
  };

  const lake = anchor('utah-lake');
  const peak = anchor('sundance-peak');
  const summit = anchor('timpanogos');

  return [
    {
      id: 'utah-lake',
      name: 'Utah Lake',
      kind: 'river',
      u: lake.u,
      v: lake.v,
      elevationFt: UTAH_LAKE_ELEVATION_FT,
      minutes: null,
      corridor: 'Valley floor · west of Lindon',
      note: 'Utah Lake sits at 4,489 ft. The Provo River finishes its run here, west of the Lindon and Ranch houses.',
      mapsQuery: 'Utah Lake, Utah',
    },
    ...CANYON_PINS.map(fromPin),
    {
      id: 'sundance-peak',
      name: 'Sundance Peak',
      kind: 'ski',
      u: peak.u,
      v: peak.v,
      elevationFt: SUNDANCE_PEAK_ELEVATION_FT,
      minutes: { ...sundance.minutes },
      corridor: 'SR-92 Alpine Loop · resort high point',
      note: 'The resort high point at 8,250 ft, above the 6,100 ft base. The drive is the same planning time as Sundance Mountain Resort, not a road to the summit.',
      mapsQuery: sundance.mapsQuery,
    },
    {
      id: 'timpanogos',
      name: 'Mt. Timpanogos',
      kind: 'trails',
      u: summit.u,
      v: summit.v,
      elevationFt: TIMPANOGOS_ELEVATION_FT,
      minutes: null,
      corridor: 'Wasatch summit · hike from the SR-92 side',
      note: 'Summit of the Wasatch at 11,752 ft. The top is a hike. Aspen Grove, on the Sundance side of SR-92, is the usual trailhead from these houses.',
      mapsQuery: 'Aspen Grove Trailhead, Utah',
    },
  ];
}

export const TERRAIN_LANDMARKS: readonly TerrainLandmark[] = buildLandmarks();

export function landmarkById(id: string): TerrainLandmark {
  const landmark = TERRAIN_LANDMARKS.find((row) => row.id === id);
  if (!landmark) throw new Error(`Missing terrain landmark ${id}`);
  return landmark;
}

export function landmarksFor(kind: MapPinKind | 'all'): TerrainLandmark[] {
  if (kind === 'all') return [...TERRAIN_LANDMARKS];
  return TERRAIN_LANDMARKS.filter((mark) => {
    const stay = mark.kind === 'house' || mark.id === 'vivian';
    if (kind === 'house') return stay;
    return mark.kind === kind || mark.kind === 'house';
  });
}

export function minimumAnchorSeparation(): number {
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < FIELD_ANCHORS.length; i += 1) {
    const a = FIELD_ANCHORS[i]!;
    for (let j = i + 1; j < FIELD_ANCHORS.length; j += 1) {
      const b = FIELD_ANCHORS[j]!;
      const distance = Math.hypot(a.u - b.u, a.v - b.v);
      if (distance < min) min = distance;
    }
  }
  return min;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const span = edge1 - edge0;
  if (span === 0) return value >= edge1 ? 1 : 0;
  const t = clamp01((value - edge0) / span);
  return t * t * (3 - 2 * t);
}

function idw(u: number, v: number, valueAt: (anchor: FieldAnchor) => number): number {
  let numerator = 0;
  let denominator = 0;
  for (const point of FIELD_ANCHORS) {
    const du = u - point.u;
    const dv = v - point.v;
    const distSq = du * du + dv * dv;
    if (distSq < 1e-12) return valueAt(point);
    const weight = 1 / (distSq * distSq);
    numerator += weight * valueAt(point);
    denominator += weight;
  }
  return numerator / denominator;
}

/** Gentle ridgelines. Subtracted back out at every anchor so published elevations stay exact. */
function terrainDetail(u: number, v: number): number {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let norm = 0;
  for (let octave = 0; octave < 4; octave += 1) {
    const along = Math.sin(u * frequency * 12.4 + v * frequency * 4.6);
    const across = Math.sin(u * frequency * 5.2 - v * frequency * 9.4 + 1.7);
    sum += amplitude * (along * 0.66 + across * 0.34);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.05;
  }
  return (sum / norm) * 96;
}

/**
 * Elevation in feet at normalized map position `u` (west → east) and `v` (south → north).
 * Returns the published elevation exactly on a landmark or other field anchor.
 */
export function sampleCanyonElevation(u: number, v: number): number {
  const uu = clamp01(u);
  const vv = clamp01(v);
  for (const point of FIELD_ANCHORS) {
    if (Math.abs(point.u - uu) <= 1e-6 && Math.abs(point.v - vv) <= 1e-6) {
      return point.elevationFt;
    }
  }
  const base = idw(uu, vv, (point) => point.elevationFt);
  const detail = terrainDetail(uu, vv) - idw(uu, vv, (point) => terrainDetail(point.u, point.v));
  const mixed = base + detail;
  if (mixed < ELEVATION_FLOOR) return ELEVATION_FLOOR;
  if (mixed > ELEVATION_CEILING) return ELEVATION_CEILING;
  return Math.round(mixed);
}

export function isUtahLake(u: number, v: number, elevationFt: number): boolean {
  return u < 0.12 && v < 0.2 && elevationFt < 4560;
}

export function elevationToWorld(u: number, v: number, elevationFt: number): WorldPoint {
  const span = TIMPANOGOS_ELEVATION_FT - UTAH_LAKE_ELEVATION_FT;
  return {
    x: (u - 0.5) * TERRAIN_SPAN_X,
    y: ((elevationFt - UTAH_LAKE_ELEVATION_FT) / span) * TERRAIN_HEIGHT,
    z: (v - 0.5) * TERRAIN_SPAN_Z,
  };
}

export function buildTerrainMesh(cols = DEFAULT_MESH_COLS, rows = DEFAULT_MESH_ROWS): TerrainMesh {
  const vertices: MeshVertex[] = [];
  for (let j = 0; j < rows; j += 1) {
    const v = rows === 1 ? 0.5 : j / (rows - 1);
    for (let i = 0; i < cols; i += 1) {
      const u = cols === 1 ? 0.5 : i / (cols - 1);
      const elevationFt = sampleCanyonElevation(u, v);
      vertices.push({ u, v, elevationFt, world: elevationToWorld(u, v, elevationFt) });
    }
  }

  const stamps = [...TERRAIN_LANDMARKS].sort((a, b) => a.elevationFt - b.elevationFt);
  for (const mark of stamps) {
    const i = Math.round(mark.u * (cols - 1));
    const j = Math.round(mark.v * (rows - 1));
    const index = j * cols + i;
    const vertex = vertices[index];
    if (!vertex) continue;
    vertex.elevationFt = mark.elevationFt;
    vertex.landmarkId = mark.id;
    vertex.world = elevationToWorld(vertex.u, vertex.v, mark.elevationFt);
  }

  return { cols, rows, vertices };
}

const RIVER_COURSE_IDS = ['deercreek', 'vivian', 'bridal', 'riverwoods', 'shape-river-mouth', 'shape-river-low', 'utah-lake'] as const;

export function riverCourseSamples(stepsPerSpan = 5): Array<{ u: number; v: number; elevationFt: number }> {
  const course = RIVER_COURSE_IDS.map((id) => anchor(id));
  const samples: Array<{ u: number; v: number; elevationFt: number }> = [];
  for (let span = 0; span < course.length - 1; span += 1) {
    const from = course[span]!;
    const to = course[span + 1]!;
    for (let step = 0; step < stepsPerSpan; step += 1) {
      const t = step / stepsPerSpan;
      const u = from.u + (to.u - from.u) * t;
      const v = from.v + (to.v - from.v) * t;
      samples.push({ u, v, elevationFt: sampleCanyonElevation(u, v) });
    }
  }
  const last = course[course.length - 1]!;
  samples.push({ u: last.u, v: last.v, elevationFt: sampleCanyonElevation(last.u, last.v) });
  return samples;
}

/**
 * Ribbon motion from a USGS cubic-feet-per-second reading.
 * `null` means the gauge was not read — the caption stays a calm planning flow and does not claim telemetry.
 */
export function riverRibbonMotion(cfs: number | null): RiverRibbonMotion {
  if (cfs === null || !Number.isFinite(cfs) || cfs < 0) {
    return {
      live: false,
      cfs: null,
      speed: 0.2,
      width: 1,
      caption: 'Calm planning flow. Provo River discharge was not read.',
    };
  }
  const t = clamp01((cfs - 60) / 1200);
  return {
    live: true,
    cfs,
    speed: 0.16 + t * 0.9,
    width: 0.85 + t * 1.35,
    caption: riverStateLine(cfs, classifyRiver(cfs)),
  };
}

export function terrainSeasonFromDataset(value: string | null | undefined): TerrainSeasonId | null {
  if (value === 'ski') return 'winter';
  if (value === 'spring') return 'spring';
  if (value === 'river') return 'summer';
  if (value === 'fall') return 'fall';
  return null;
}

export function snowlineProfile(season: TerrainSeasonId): SnowlineProfile {
  switch (season) {
    case 'winter':
      return { season, snowlineFt: 4650, blendFt: 180, aspenLowFt: null, aspenHighFt: null };
    case 'spring':
      return { season, snowlineFt: 7200, blendFt: 380, aspenLowFt: null, aspenHighFt: null };
    case 'summer':
      return { season, snowlineFt: 11000, blendFt: 400, aspenLowFt: null, aspenHighFt: null };
    case 'fall':
      return { season, snowlineFt: 10200, blendFt: 480, aspenLowFt: 5200, aspenHighFt: 8500 };
  }
}

/** 0 is bare ground, 1 is full snow cover. */
export function snowCover(elevationFt: number, season: TerrainSeasonId): number {
  const profile = snowlineProfile(season);
  const start = profile.snowlineFt - profile.blendFt;
  const end = profile.snowlineFt + profile.blendFt * 0.15;
  return smoothstep(start, end, elevationFt);
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = clamp01(t);
  return {
    r: Math.round(a.r + (b.r - a.r) * u),
    g: Math.round(a.g + (b.g - a.g) * u),
    b: Math.round(a.b + (b.b - a.b) * u),
  };
}

function liftForTheme(color: Rgb, theme: TerrainTheme): Rgb {
  if (theme === 'noir') return color;
  return mixRgb(color, { r: 248, g: 246, b: 240 }, 0.34);
}

const SNOW_TINT: Record<TerrainSeasonId, Rgb> = {
  winter: { r: 236, g: 242, b: 248 },
  spring: { r: 244, g: 247, b: 252 },
  summer: { r: 246, g: 248, b: 252 },
  fall: { r: 232, g: 236, b: 242 },
};

function groundColor(elevationFt: number, season: TerrainSeasonId): Rgb {
  if (season === 'winter') {
    const t = clamp01((elevationFt - 4489) / 400);
    return mixRgb({ r: 78, g: 96, b: 88 }, { r: 168, g: 186, b: 190 }, t);
  }
  if (season === 'spring') {
    if (elevationFt < 5600) return mixRgb({ r: 28, g: 112, b: 68 }, { r: 36, g: 138, b: 76 }, clamp01((elevationFt - 4489) / 1100));
    return mixRgb({ r: 32, g: 128, b: 72 }, { r: 54, g: 118, b: 78 }, clamp01((elevationFt - 5600) / 1800));
  }
  if (season === 'summer') {
    if (elevationFt < 5000) {
      return mixRgb({ r: 92, g: 84, b: 48 }, { r: 64, g: 98, b: 58 }, clamp01((elevationFt - 4489) / 520));
    }
    if (elevationFt < 8200) {
      return mixRgb({ r: 42, g: 86, b: 54 }, { r: 96, g: 102, b: 94 }, clamp01((elevationFt - 5000) / 3200));
    }
    return { r: 134, g: 130, b: 122 };
  }
  const aspenLow = 5200;
  const aspenHigh = 8500;
  if (elevationFt < aspenLow) {
    return mixRgb({ r: 122, g: 86, b: 48 }, { r: 196, g: 132, b: 46 }, clamp01((elevationFt - 4489) / (aspenLow - 4489)));
  }
  if (elevationFt <= aspenHigh) {
    const t = (elevationFt - aspenLow) / (aspenHigh - aspenLow);
    return mixRgb({ r: 214, g: 158, b: 46 }, { r: 166, g: 52, b: 40 }, t);
  }
  return { r: 124, g: 118, b: 112 };
}

export function elevationColor(elevationFt: number, season: TerrainSeasonId, theme: TerrainTheme = 'noir'): Rgb {
  const cover = snowCover(elevationFt, season);
  return liftForTheme(mixRgb(groundColor(elevationFt, season), SNOW_TINT[season], cover), theme);
}

const RIVER_TINTS: Record<TerrainSeasonId, Rgb> = {
  winter: { r: 150, g: 188, b: 206 },
  spring: { r: 42, g: 138, b: 132 },
  summer: { r: 24, g: 176, b: 184 },
  fall: { r: 32, g: 104, b: 122 },
};

export function seasonRiverTint(season: TerrainSeasonId, theme: TerrainTheme = 'noir'): Rgb {
  const base = RIVER_TINTS[season];
  return theme === 'snow' ? mixRgb(base, { r: 236, g: 248, b: 250 }, 0.22) : base;
}

export function rgbCss(color: Rgb, alpha = 1): string {
  if (alpha >= 1) return `rgb(${color.r}, ${color.g}, ${color.b})`;
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
}

function makePose(
  id: CameraPresetId,
  yaw: number,
  pitch: number,
  distance: number,
  focal: number,
  u: number,
  v: number,
  elevationFt: number,
): CameraPose {
  return Object.freeze({
    id,
    yaw,
    pitch,
    distance,
    focal,
    target: Object.freeze(elevationToWorld(u, v, elevationFt)),
  });
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPose> = {
  overview: makePose('overview', 2.72, 0.58, 178, 500, 0.5, 0.46, 6200),
  canyon: makePose('canyon', 2.48, 0.4, 96, 540, 0.56, 0.52, 5300),
  summit: makePose('summit', 2.15, 0.46, 84, 520, 0.84, 0.86, 9000),
  valley: makePose('valley', 2.95, 0.52, 108, 480, 0.14, 0.16, 4600),
};

export const CAMERA_PRESET_LIST: readonly { id: CameraPresetId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'canyon', label: 'Provo Canyon Close-Up' },
  { id: 'summit', label: 'Sundance Summit' },
  { id: 'valley', label: 'Valley & Lake' },
];

export function clonePose(pose: CameraPose): CameraPose {
  return { ...pose, target: { ...pose.target } };
}

export function projectWorld(
  world: WorldPoint,
  camera: CameraPose,
  viewport: { width: number; height: number },
): ProjectedPoint {
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);
  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const eyeX = camera.target.x + camera.distance * cosPitch * sinYaw;
  const eyeY = camera.target.y + camera.distance * sinPitch;
  const eyeZ = camera.target.z + camera.distance * cosPitch * cosYaw;

  let forwardX = camera.target.x - eyeX;
  let forwardY = camera.target.y - eyeY;
  let forwardZ = camera.target.z - eyeZ;
  const forwardLength = Math.hypot(forwardX, forwardY, forwardZ) || 1;
  forwardX /= forwardLength;
  forwardY /= forwardLength;
  forwardZ /= forwardLength;

  let rightX = -forwardZ;
  let rightY = 0;
  let rightZ = forwardX;
  const rightLength = Math.hypot(rightX, rightY, rightZ);
  if (rightLength < 1e-4) {
    rightX = 1;
    rightY = 0;
    rightZ = 0;
  } else {
    rightX /= rightLength;
    rightY /= rightLength;
    rightZ /= rightLength;
  }

  const upX = rightY * forwardZ - rightZ * forwardY;
  const upY = rightZ * forwardX - rightX * forwardZ;
  const upZ = rightX * forwardY - rightY * forwardX;

  const dx = world.x - eyeX;
  const dy = world.y - eyeY;
  const dz = world.z - eyeZ;
  const camX = dx * rightX + dy * rightY + dz * rightZ;
  const camY = dx * upX + dy * upY + dz * upZ;
  const camZ = dx * forwardX + dy * forwardY + dz * forwardZ;

  if (camZ <= 0.45) return { x: 0, y: 0, depth: camZ, visible: false };

  const scale = camera.focal / camZ;
  return {
    x: viewport.width / 2 + camX * scale,
    y: viewport.height * 0.58 - camY * scale,
    depth: camZ,
    visible: true,
  };
}

export function projectLandmark(
  landmark: TerrainLandmark,
  camera: CameraPose,
  viewport: { width: number; height: number },
): ProjectedPoint {
  return projectWorld(elevationToWorld(landmark.u, landmark.v, landmark.elevationFt), camera, viewport);
}

export function nearestLandmarkId(
  hits: readonly { id: string; x: number; y: number; visible: boolean }[],
  point: { x: number; y: number },
  maxPx: number,
): string | null {
  let best: string | null = null;
  let bestDistance = maxPx;
  for (const hit of hits) {
    if (!hit.visible) continue;
    const distance = Math.hypot(hit.x - point.x, hit.y - point.y);
    if (distance <= bestDistance) {
      best = hit.id;
      bestDistance = distance;
    }
  }
  return best;
}

export function houseOriginId(house: HouseId): string {
  return house === 'river' ? 'vivian' : house;
}

export function terrainDistance(a: { u: number; v: number }, b: { u: number; v: number }): number {
  const dx = (a.u - b.u) * TERRAIN_SPAN_X;
  const dz = (a.v - b.v) * TERRAIN_SPAN_Z;
  return Math.hypot(dx, dz);
}

/**
 * World-unit radius of a planning ring. Scaled from `CANYON_PINS` typical minutes
 * for this house — not a live traffic isochrone.
 */
export function isochroneRadius(house: HouseId, minutes: IsochroneMinutes): number {
  const origin = landmarkById(houseOriginId(house));
  const samples = CANYON_PINS.filter((pin) => pin.minutes[house] > 0)
    .map((pin) => ({
      minutes: pin.minutes[house],
      distance: terrainDistance(origin, pinUv(pin)),
    }))
    .sort((a, b) => a.minutes - b.minutes || a.distance - b.distance);

  const first = samples[0];
  if (!first) return 16;
  if (minutes <= first.minutes) return first.distance * (minutes / first.minutes);
  const last = samples[samples.length - 1]!;
  if (minutes >= last.minutes) return last.distance * (minutes / last.minutes);

  for (let i = 0; i < samples.length - 1; i += 1) {
    const left = samples[i]!;
    const right = samples[i + 1]!;
    if (minutes >= left.minutes && minutes <= right.minutes) {
      const span = right.minutes - left.minutes;
      const t = span === 0 ? 0 : (minutes - left.minutes) / span;
      return left.distance + (right.distance - left.distance) * t;
    }
  }
  return last.distance;
}

export function isochroneLoop(house: HouseId, minutes: IsochroneMinutes, steps = 56): WorldPoint[] {
  const origin = landmarkById(houseOriginId(house));
  const elevationFt = sampleCanyonElevation(origin.u, origin.v);
  const center = elevationToWorld(origin.u, origin.v, elevationFt + 70);
  const radius = isochroneRadius(house, minutes);
  const loop: WorldPoint[] = [];
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    loop.push({
      x: center.x + Math.cos(angle) * radius,
      y: center.y,
      z: center.z + Math.sin(angle) * radius,
    });
  }
  return loop;
}

export function driveMinutes(landmark: TerrainLandmark, house: HouseId): number | null {
  return landmark.minutes ? landmark.minutes[house] : null;
}

export function landmarkWithinIsochrone(
  landmark: TerrainLandmark,
  house: HouseId,
  minutes: IsochroneMinutes,
): boolean {
  const drive = driveMinutes(landmark, house);
  return drive !== null && drive <= minutes;
}

export function landmarkDriveLine(landmark: TerrainLandmark, house: HouseId): string {
  if (landmark.id === 'sundance-peak') {
    const mins = landmark.minutes?.[house];
    const time =
      mins === undefined ? 'the same planning time as the resort' : mins === 0 ? 'the resort road below you' : `about ${mins} minutes from this house`;
    return `Sundance Peak is the 8,250 ft high point above the base. The drive is to the resort, ${time}, not a road up to the summit. Not live traffic.`;
  }
  if (landmark.id === 'timpanogos') {
    const mins = pinById('sundance').minutes[house];
    const trail =
      mins === 0
        ? 'you are already on the SR-92 side of the mountain'
        : `about ${mins} minutes from this house to the Sundance / SR-92 side`;
    return `Mt. Timpanogos is a hike, not a driveway. Planning time to the trailhead side is ${trail}. Not live traffic. Check UDOT in winter.`;
  }
  if (!landmark.minutes) {
    return 'Typical drive minutes are not listed for this point. House pins carry the planning figures. Not live traffic.';
  }
  const mins = landmark.minutes[house];
  if (mins === 0) return 'This is the house. Other times on the model are typical planning figures, not live traffic.';
  return `About ${mins} minutes from this house. Typical planning figure, not live traffic.`;
}

export function landmarkDirections(house: HouseId, landmark: TerrainLandmark): { google: string; apple: string } {
  const origin = HOUSE_DESTINATION_QUERY[house];
  return {
    google: googleDirectionsUrl(origin, landmark.mapsQuery),
    apple: appleDirectionsUrl(origin, landmark.mapsQuery),
  };
}

export const ISOCHRONE_BANDS: readonly IsochroneMinutes[] = [10, 20, 30];
