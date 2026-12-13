import { houseProfile } from './house-catalog';
import type { HouseHighlight, HouseRoom } from './house-catalog';
import { houseGallery } from './house-photos';
import type { GalleryPhoto, PhotoRoom } from './house-photos';
import { SLEEPS } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Spatial walkthrough model for the three houses.
 *
 * The dollhouse is a published-layout diagram, not a measured survey. Sleep counts are read from `SLEEPS` and
 * `RIVER_UNIT_DETAIL` at call time. Room names come from `houseProfile`. Photos are chosen from `houseGallery`.
 * Nothing here is a price or a request to reserve.
 */

export const HONEST_NOTE =
  'Interactive 3D spatial model from published layouts — room photos are real listing photographs';

export const EXPLODE_GAP = 0.85;

export const CAMERA_LIMITS = {
  pitchMin: 0.2,
  pitchMax: 1.2,
  distanceMin: 6.5,
  distanceMax: 40,
  targetSpan: 28,
  targetYMin: 0,
  targetYMax: 12,
  fovMin: 0.45,
  fovMax: 1.2,
} as const;

export type Vec3 = { x: number; y: number; z: number };

export type CameraPose = {
  yaw: number;
  pitch: number;
  distance: number;
  target: Vec3;
  fov: number;
};

export type OrbitVelocity = {
  yaw: number;
  pitch: number;
  distance: number;
  target: Vec3;
};

export type ProjectedPoint = {
  x: number;
  y: number;
  depth: number;
  visible: boolean;
};

export type Viewport = { width: number; height: number };

export type VolumeRole = 'shell' | 'roof' | 'interior' | 'grounds';

export type VolumeKind =
  | 'mass'
  | 'roof'
  | 'slab'
  | 'wall'
  | 'wood'
  | 'water'
  | 'fire'
  | 'metal'
  | 'yard'
  | 'ground'
  | 'hedge'
  | 'neighbor';

export type SpatialVolume = {
  id: string;
  levelId: string;
  role: VolumeRole;
  kind: VolumeKind;
  stack: number;
  center: Vec3;
  size: Vec3;
};

export type SpatialHotspot = {
  id: string;
  label: string;
  levelId: string;
  stack: number;
  position: Vec3;
  keywords: readonly string[];
  rooms: readonly PhotoRoom[];
  profileRooms: readonly string[];
  detail: string;
  camera: CameraPose;
};

export type SpatialLevel = {
  id: string;
  label: string;
  note: string;
  sleeps: number | null;
  stack: number;
  camera: CameraPose;
};

export type SpatialModel = {
  house: HouseId;
  title: string;
  intro: string;
  houseSleeps: number;
  levels: readonly SpatialLevel[];
  volumes: readonly SpatialVolume[];
  hotspots: readonly SpatialHotspot[];
  honestNote: string;
};

export type SpatialPalette = {
  bg: string;
  gold: string;
  glacier: string;
  ink: string;
  muted: string;
  snow: boolean;
};

export type PaintableFace = {
  polygon: { x: number; y: number }[];
  depth: number;
  kind: VolumeKind;
  alpha: number;
  windows: boolean;
  lit: number;
};

export const ALPINE_PALETTE: SpatialPalette = {
  bg: '#07110f',
  gold: '#d4b56a',
  glacier: '#3d8f8a',
  ink: '#f4f1ea',
  muted: '#8fa39c',
  snow: false,
};

export const SNOW_PALETTE: SpatialPalette = {
  bg: '#f6f3ec',
  gold: '#8c6b2f',
  glacier: '#2e7a76',
  ink: '#1c2b27',
  muted: '#5e6f6a',
  snow: true,
};

const SMALL_COUNTS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
};

const SUN = unit({ x: -0.42, y: 0.86, z: 0.28 }) ?? { x: 0, y: 1, z: 0 };

const FACE: ReadonlyArray<readonly number[]> = [
  [3, 7, 6, 2],
  [0, 1, 5, 4],
  [0, 4, 7, 3],
  [1, 2, 6, 5],
  [0, 3, 2, 1],
  [4, 5, 6, 7],
];

export function defaultCamera(): CameraPose {
  return {
    yaw: 0.62,
    pitch: 0.64,
    distance: 18,
    target: { x: 0, y: 1.2, z: 0 },
    fov: 0.78,
  };
}

export function zeroVelocity(): OrbitVelocity {
  return { yaw: 0, pitch: 0, distance: 0, target: { x: 0, y: 0, z: 0 } };
}

export function cameraEye(camera: CameraPose): Vec3 {
  const pitch = camera.pitch;
  const yaw = camera.yaw;
  const distance = camera.distance;
  return {
    x: camera.target.x + distance * Math.cos(pitch) * Math.sin(yaw),
    y: camera.target.y + distance * Math.sin(pitch),
    z: camera.target.z + distance * Math.cos(pitch) * Math.cos(yaw),
  };
}

export function shortestAngle(from: number, to: number): number {
  const turn = Math.PI * 2;
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  let delta = (to - from) % turn;
  if (delta > Math.PI) delta -= turn;
  if (delta < -Math.PI) delta += turn;
  return delta;
}

export function clampCamera(camera: CameraPose): CameraPose {
  const home = defaultCamera();
  const yaw = Number.isFinite(camera.yaw) ? camera.yaw : home.yaw;
  const pitch = clamp(finite(camera.pitch, home.pitch), CAMERA_LIMITS.pitchMin, CAMERA_LIMITS.pitchMax);
  const distance = clamp(finite(camera.distance, home.distance), CAMERA_LIMITS.distanceMin, CAMERA_LIMITS.distanceMax);
  const fov = clamp(finite(camera.fov, home.fov), CAMERA_LIMITS.fovMin, CAMERA_LIMITS.fovMax);
  const span = CAMERA_LIMITS.targetSpan;
  const target = camera.target ?? home.target;
  return {
    yaw,
    pitch,
    distance,
    fov,
    target: {
      x: clamp(finite(target.x, home.target.x), -span, span),
      y: clamp(finite(target.y, home.target.y), CAMERA_LIMITS.targetYMin, CAMERA_LIMITS.targetYMax),
      z: clamp(finite(target.z, home.target.z), -span, span),
    },
  };
}

export function projectPoint3D(point: Vec3, camera: CameraPose, viewport: Viewport): ProjectedPoint {
  const hidden: ProjectedPoint = { x: 0, y: 0, depth: 0, visible: false };
  if (viewport.width < 2 || viewport.height < 2) return hidden;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.z)) return hidden;
  const eye = cameraEye(camera);
  const forward = unit(sub(camera.target, eye));
  if (!forward) return hidden;
  let right = unit(cross(forward, { x: 0, y: 1, z: 0 }));
  if (!right) right = { x: 1, y: 0, z: 0 };
  const up = unit(cross(right, forward));
  if (!up) return hidden;
  const rel = sub(point, eye);
  const camX = dot(rel, right);
  const camY = dot(rel, up);
  const camZ = dot(rel, forward);
  if (camZ <= 0.15) return { x: 0, y: 0, depth: camZ, visible: false };
  const fov = Number.isFinite(camera.fov) ? camera.fov : defaultCamera().fov;
  const focal = 1 / Math.tan(Math.max(0.2, fov) / 2);
  const aspect = viewport.width / viewport.height;
  const ndcX = (camX / camZ) * (focal / aspect);
  const ndcY = (camY / camZ) * focal;
  return {
    x: (ndcX + 1) * 0.5 * viewport.width,
    y: (1 - ndcY) * 0.5 * viewport.height,
    depth: camZ,
    visible: true,
  };
}

export function integrateOrbit(
  pose: CameraPose,
  velocity: OrbitVelocity,
  dt: number,
): { pose: CameraPose; velocity: OrbitVelocity } {
  const step = clamp(finite(dt, 0), 0, 0.05);
  const damp = Math.exp(-2.6 * step);
  const nextVelocity: OrbitVelocity = {
    yaw: velocity.yaw * damp,
    pitch: velocity.pitch * damp,
    distance: velocity.distance * damp,
    target: {
      x: velocity.target.x * damp,
      y: velocity.target.y * damp,
      z: velocity.target.z * damp,
    },
  };
  return {
    pose: clampCamera({
      yaw: pose.yaw + nextVelocity.yaw * step,
      pitch: pose.pitch + nextVelocity.pitch * step,
      distance: pose.distance + nextVelocity.distance * step,
      fov: pose.fov,
      target: {
        x: pose.target.x + nextVelocity.target.x * step,
        y: pose.target.y + nextVelocity.target.y * step,
        z: pose.target.z + nextVelocity.target.z * step,
      },
    }),
    velocity: nextVelocity,
  };
}

export function springCamera(
  current: CameraPose,
  goal: CameraPose,
  velocity: OrbitVelocity,
  dt: number,
): { pose: CameraPose; velocity: OrbitVelocity } {
  const step = clamp(finite(dt, 0), 0.001, 0.05);
  const yaw = dampSpring(current.yaw, current.yaw + shortestAngle(current.yaw, goal.yaw), velocity.yaw, step);
  const pitch = dampSpring(current.pitch, goal.pitch, velocity.pitch, step);
  const distance = dampSpring(current.distance, goal.distance, velocity.distance, step);
  const tx = dampSpring(current.target.x, goal.target.x, velocity.target.x, step);
  const ty = dampSpring(current.target.y, goal.target.y, velocity.target.y, step);
  const tz = dampSpring(current.target.z, goal.target.z, velocity.target.z, step);
  const raw: CameraPose = {
    yaw: yaw.value,
    pitch: pitch.value,
    distance: distance.value,
    fov: goal.fov,
    target: { x: tx.value, y: ty.value, z: tz.value },
  };
  const pose = clampCamera(raw);
  return {
    pose,
    velocity: {
      yaw: yaw.velocity,
      pitch: pose.pitch === raw.pitch ? pitch.velocity : 0,
      distance: pose.distance === raw.distance ? distance.velocity : 0,
      target: {
        x: pose.target.x === raw.target.x ? tx.velocity : 0,
        y: pose.target.y === raw.target.y ? ty.velocity : 0,
        z: pose.target.z === raw.target.z ? tz.velocity : 0,
      },
    },
  };
}

export function paletteFromCss(
  style: { getPropertyValue(name: string): string },
  theme: string | null,
): SpatialPalette {
  const snow = theme === 'snow';
  const fallback = snow ? SNOW_PALETTE : ALPINE_PALETTE;
  return {
    bg: token(style, '--uml-bg', fallback.bg),
    gold: token(style, '--uml-gold', fallback.gold),
    glacier: token(style, '--uml-glacier', fallback.glacier),
    ink: token(style, '--uml-ink', fallback.ink),
    muted: token(style, '--uml-muted', fallback.muted),
    snow,
  };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function readThemePalette(): SpatialPalette {
  if (typeof document === 'undefined') return ALPINE_PALETTE;
  return paletteFromCss(window.getComputedStyle(document.documentElement), document.documentElement.getAttribute('data-theme'));
}

/** A flowing ribbon for the Provo River. Reduced motion keeps the same curve at every time. */
export function riverCourse(time: number, motion: boolean): Vec3[] {
  const phase = motion ? time * 0.6 : 0.35;
  const points: Vec3[] = [];
  const count = 18;
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const wave = Math.sin(t * 6.2 + phase) * 0.32 + Math.sin(t * 2.1 + phase * 0.7) * 0.16;
    points.push({
      x: -10.8 + t * 21.6,
      y: 0.07,
      z: 6.35 + wave,
    });
  }
  return points;
}

export function volumeAlpha(volume: SpatialVolume, active: { id: string; stack: number }): number {
  if (active.id === 'all') return volume.role === 'interior' ? 0 : 1;
  if (volume.levelId === active.id) {
    if (volume.role === 'shell' || volume.role === 'roof') return 0;
    return 1;
  }
  if (volume.role === 'interior') return 0;
  if (active.stack > 0 && volume.stack > active.stack) return 0;
  if (volume.kind === 'ground' || volume.kind === 'yard') return 0.9;
  return 0.14;
}

export function presentedCenter(volume: SpatialVolume, activeLevelId: string): Vec3 {
  const lift =
    volume.levelId === activeLevelId && activeLevelId !== 'all' && volume.role === 'interior'
      ? Math.max(0, volume.stack - 1) * EXPLODE_GAP
      : 0;
  return { x: volume.center.x, y: volume.center.y + lift, z: volume.center.z };
}

export function presentedHotspot(hotspot: SpatialHotspot, activeLevelId: string): Vec3 {
  const lift =
    hotspot.levelId === activeLevelId && activeLevelId !== 'all' ? Math.max(0, hotspot.stack - 1) * EXPLODE_GAP : 0;
  return { x: hotspot.position.x, y: hotspot.position.y + lift, z: hotspot.position.z };
}

export function volumesForLevel(model: SpatialModel, levelId: string): SpatialVolume[] {
  if (levelId === 'all') return model.volumes.filter((volume) => volume.role !== 'interior');
  return model.volumes.filter((volume) => volume.levelId === levelId);
}

export function levelCapacity(level: SpatialLevel): string {
  if (level.sleeps == null) return '';
  return 'Sleeps ' + String(level.sleeps);
}

export function photosForHotspot(
  house: HouseId,
  hotspot: { keywords: readonly string[]; rooms: readonly PhotoRoom[] },
): GalleryPhoto[] {
  const gallery = houseGallery(house);
  const keys = hotspot.keywords.map((key) => key.toLowerCase()).filter((key) => key.length >= 3);
  const ranked = gallery
    .map((photo, index) => {
      const hay = (photo.caption + ' ' + photo.src).toLowerCase();
      let score = 0;
      for (const key of keys) {
        if (hay.includes(key)) score += key.length;
      }
      return { photo, score, index };
    })
    .filter((row) => row.score >= 3)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  if (ranked.length > 0) return ranked.slice(0, 8).map((row) => row.photo);
  const byRoom = gallery.filter((photo) => hotspot.rooms.includes(photo.room));
  if (byRoom.length > 0) return byRoom.slice(0, 8);
  return gallery.slice(0, 8);
}

export function roomsForHotspot(house: HouseId, hotspot: { profileRooms: readonly string[] }): HouseRoom[] {
  const wanted = new Set(hotspot.profileRooms);
  return houseProfile(house).rooms.filter((room) => wanted.has(room.name));
}

export function hotspotHighlights(house: HouseId, hotspot: { keywords: readonly string[] }): HouseHighlight[] {
  const highlights = houseProfile(house).highlights;
  const keys = hotspot.keywords.map((key) => key.toLowerCase()).filter((key) => key.length > 3);
  const matched = highlights.filter((item) => {
    const hay = (item.title + ' ' + item.detail).toLowerCase();
    return keys.some((key) => hay.includes(key));
  });
  if (matched.length > 0) return matched;
  return highlights.slice(0, 3);
}

export function amenityCount(house: HouseId, pattern: RegExp): number {
  const line = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((item) => pattern.test(item));
  if (!line) return 0;
  const digit = /\d+/.exec(line);
  if (digit) return Number(digit[0]);
  for (const part of line.toLowerCase().split(/[^a-z]+/)) {
    const count = SMALL_COUNTS[part];
    if (count) return count;
  }
  return 0;
}

export function paintableFaces(
  volumes: readonly SpatialVolume[],
  camera: CameraPose,
  viewport: Viewport,
  active: { id: string; stack: number },
  ribbon: readonly Vec3[] = [],
): PaintableFace[] {
  const eye = cameraEye(camera);
  const forward = unit(sub(camera.target, eye));
  if (!forward) return [];
  const faces: PaintableFace[] = [];
  for (const volume of volumes) {
    const alpha = volumeAlpha(volume, active);
    if (alpha <= 0) continue;
    const center = presentedCenter(volume, active.id);
    const points = corners(center, volume.size);
    for (const indices of FACE) {
      const quad = indices.map((index) => points[index]!);
      const normal = unit(cross(sub(quad[1]!, quad[0]!), sub(quad[2]!, quad[0]!)));
      if (!normal) continue;
      const mid = average(quad);
      if (dot(normal, sub(eye, mid)) <= 0) continue;
      const depths = quad.map((point) => dot(sub(point, eye), forward));
      if (depths.some((depth) => depth <= 0.2)) continue;
      const polygon: { x: number; y: number }[] = [];
      let visible = true;
      for (const point of quad) {
        const projected = projectPoint3D(point, camera, viewport);
        if (!projected.visible) {
          visible = false;
          break;
        }
        polygon.push({ x: projected.x, y: projected.y });
      }
      if (!visible) continue;
      const lit = Math.max(0, dot(normal, SUN));
      faces.push({
        polygon,
        depth: depths.reduce((sum, depth) => sum + depth, 0) / depths.length,
        kind: volume.kind,
        alpha,
        windows: volume.role === 'shell' && volume.kind === 'mass' && normal.y < 0.65,
        lit,
      });
    }
  }
  pushRibbon(faces, ribbon, camera, viewport, eye, forward);
  faces.sort((a, b) => b.depth - a.depth);
  return faces;
}

export function spatialModel(house: HouseId): SpatialModel {
  if (house === 'river') return riverModel();
  if (house === 'ranch') return ranchModel();
  return lindonModel();
}

function riverModel(): SpatialModel {
  const order = [
    'main-lodge',
    'recreation-wing',
    'garage-suite',
  ];
  const units = order.flatMap((id) => {
    const unit = RIVER_UNIT_DETAIL.find((item) => item.id === id);
    return unit ? [unit] : [];
  });
  const profile = houseProfile('river');
  const whole = profile.rooms.find((room) => /whole house/i.test(room.name));
  const volumes: SpatialVolume[] = [];
  const hotspots: SpatialHotspot[] = [];

  volumes.push(box('site', 'grounds', 'grounds', 'ground', 0, { x: 0, y: 0.02, z: 1.4 }, { x: 24, y: 0.05, z: 16 }));
  volumes.push(box('lodge-shell', 'main-lodge', 'shell', 'mass', 1, { x: -4, y: 1.65, z: -0.5 }, { x: 7.2, y: 3.1, z: 4.8 }));
  volumes.push(box('lodge-roof', 'main-lodge', 'roof', 'roof', 4, { x: -4, y: 3.4, z: -0.5 }, { x: 7.7, y: 0.38, z: 5.3 }));
  slab(volumes, 'lodge-main', 'main-lodge', 1, 0.18, -4, -0.5, 6.8, 4.3);
  slab(volumes, 'lodge-upper', 'main-lodge', 2, 1.72, -4, -0.5, 6.5, 4.1);
  perimeter(volumes, 'lodge-main', 'main-lodge', 1, 0.22, -4, -0.5, 6.8, 4.3);
  perimeter(volumes, 'lodge-upper', 'main-lodge', 2, 1.76, -4, -0.5, 6.5, 4.1);
  volumes.push(box('hearth', 'main-lodge', 'interior', 'fire', 1, { x: -6.3, y: 0.55, z: -1.7 }, { x: 1.3, y: 0.7, z: 0.55 }));
  volumes.push(box('island', 'main-lodge', 'interior', 'wood', 1, { x: -3.2, y: 0.42, z: -0.35 }, { x: 1.9, y: 0.28, z: 0.72 }));
  volumes.push(box('dining', 'main-lodge', 'interior', 'wood', 1, { x: -4.2, y: 0.36, z: 0.85 }, { x: 2.1, y: 0.14, z: 0.85 }));
  volumes.push(box('bed-a', 'main-lodge', 'interior', 'wood', 2, { x: -6.1, y: 1.98, z: -1.5 }, { x: 1.35, y: 0.26, z: 0.95 }));
  volumes.push(box('bed-b', 'main-lodge', 'interior', 'wood', 2, { x: -4.2, y: 1.98, z: -1.55 }, { x: 1.25, y: 0.26, z: 0.95 }));
  volumes.push(box('bed-c', 'main-lodge', 'interior', 'wood', 2, { x: -2.3, y: 1.98, z: -1.4 }, { x: 1.25, y: 0.26, z: 0.95 }));
  volumes.push(box('bunk', 'main-lodge', 'interior', 'wood', 2, { x: -5.6, y: 2.05, z: 0.7 }, { x: 0.9, y: 0.42, z: 0.7 }));

  volumes.push(box('rec-shell', 'recreation-wing', 'shell', 'mass', 1, { x: 3.1, y: 1.2, z: 0.15 }, { x: 5, y: 2.2, z: 4 }));
  volumes.push(box('rec-roof', 'recreation-wing', 'roof', 'roof', 3, { x: 3.1, y: 2.45, z: 0.15 }, { x: 5.4, y: 0.32, z: 4.4 }));
  slab(volumes, 'rec-floor', 'recreation-wing', 1, 0.18, 3.1, 0.15, 4.6, 3.6);
  perimeter(volumes, 'rec-floor', 'recreation-wing', 1, 0.22, 3.1, 0.15, 4.6, 3.6);
  volumes.push(box('game-table', 'recreation-wing', 'interior', 'wood', 1, { x: 3, y: 0.42, z: 0.2 }, { x: 1.7, y: 0.26, z: 0.9 }));

  volumes.push(box('garage-shell', 'garage-suite', 'shell', 'mass', 1, { x: 4.7, y: 0.72, z: 3.9 }, { x: 4.3, y: 1.25, z: 2.5 }));
  volumes.push(box('suite-shell', 'garage-suite', 'shell', 'mass', 2, { x: 4.7, y: 2.05, z: 3.9 }, { x: 4.1, y: 1.15, z: 2.3 }));
  volumes.push(box('suite-roof', 'garage-suite', 'roof', 'roof', 3, { x: 4.7, y: 2.75, z: 3.9 }, { x: 4.5, y: 0.28, z: 2.7 }));
  slab(volumes, 'bay-floor', 'garage-suite', 1, 0.16, 4.7, 3.9, 3.8, 2.1);
  slab(volumes, 'suite-floor', 'garage-suite', 2, 1.48, 4.7, 3.9, 3.6, 2);
  volumes.push(box('bay', 'garage-suite', 'interior', 'metal', 1, { x: 4.7, y: 0.4, z: 3.9 }, { x: 2.2, y: 0.35, z: 1.1 }));
  volumes.push(box('suite-bed', 'garage-suite', 'interior', 'wood', 2, { x: 4.7, y: 1.72, z: 3.9 }, { x: 1.4, y: 0.26, z: 0.95 }));

  volumes.push(box('deck', 'grounds', 'grounds', 'wood', 0, { x: -2.6, y: 0.16, z: 2.75 }, { x: 7.2, y: 0.1, z: 1.7 }));
  volumes.push(box('fire-pit', 'grounds', 'grounds', 'fire', 0, { x: -4.8, y: 0.32, z: 3.15 }, { x: 0.9, y: 0.28, z: 0.9 }));
  volumes.push(box('hot-tub', 'grounds', 'grounds', 'water', 0, { x: -2.2, y: 0.4, z: 3.45 }, { x: 1.45, y: 0.42, z: 1.45 }));
  volumes.push(box('sauna', 'grounds', 'grounds', 'wood', 0, { x: 0.15, y: 0.7, z: 3.4 }, { x: 1.25, y: 1.15, z: 1.25 }));
  hedgeRow(volumes);
  const chargers = amenityCount('river', /ev charger/i);
  for (let index = 0; index < chargers; index += 1) {
    volumes.push(
      box(
        'charger-' + String(index + 1),
        'grounds',
        'grounds',
        'metal',
        0,
        { x: 7.15, y: 0.22, z: 2.7 + index * 0.95 },
        { x: 0.55, y: 0.32, z: 0.7 },
      ),
    );
  }

  const lodge = units[0];
  const rec = units[1];
  const garage = units[2];
  if (!lodge || !rec || !garage) {
    return finish('river', 'The River House', profile.tagline, [], [], []);
  }
  const lodgeRoom = wingRooms(lodge.id);
  const recRoom = wingRooms(rec.id);
  const garageRoom = wingRooms(garage.id);
  hotspots.push(
    pin('lodge-exterior', lodge.name, lodge.id, 1, { x: -4, y: 2.4, z: 1.2 }, ['architectural rendering'], ['exterior'], lodgeRoom, wingSentence(lodge), 0.5),
    pin('great-room', 'Great room', lodge.id, 1, { x: -5.4, y: 0.9, z: -0.4 }, ['rendering', 'living'], ['exterior', 'living'], lodgeRoom, storyLine('river', /great room|fireplace|kitchen/i), 0.48),
    pin('kitchen', 'Kitchen', lodge.id, 1, { x: -3.2, y: 0.85, z: -0.35 }, ['kitchen', 'island'], ['exterior', 'living'], [], storyLine('river', /kitchen/i), 0.7),
    pin('dining-table', 'Dining', lodge.id, 1, { x: -4.2, y: 0.7, z: 0.85 }, ['dining'], ['living', 'exterior'], [], storyLine('river', /dining/i), 0.55),
    pin('upper-suites', 'Upper suites', lodge.id, 2, { x: -4.2, y: 2.3, z: -1.2 }, ['floor plan', 'bedroom level'], ['amenities'], lodgeRoom, 'Upper floor of the main lodge.', 0.4),
    pin('recreation', rec.name, rec.id, 1, { x: 3.1, y: 1.6, z: 1.4 }, ['rendering'], ['exterior'], recRoom, wingSentence(rec), 0.85),
    pin('game-garage', 'Heated game garage', rec.id, 1, { x: 3, y: 0.8, z: 0.2 }, ['game room', 'game garage'], ['exterior', 'amenities'], recRoom, highlightLine('river', /game/i), 0.9),
    pin(
      'suite-pin',
      garage.name,
      garage.id,
      2,
      { x: 4.7, y: 2.1, z: 4.6 },
      ['rendering'],
      ['exterior'],
      garageRoom,
      wingSentence(garage),
      1.05,
    ),
    pin('river', 'Provo River', 'grounds', 0, { x: -1, y: 0.4, z: 6.2 }, ['architectural rendering', 'river'], ['exterior'], [], highlightLine('river', /provo river|river frontage/i), 0.35),
    pin('sauna-pin', 'Barrel sauna', 'grounds', 0, { x: 0.15, y: 1.15, z: 3.4 }, ['sauna', 'barrel'], ['exterior'], [], highlightLine('river', /sauna|hot tub/i), 0.6),
    pin('tub-pin', 'Hot tub', 'grounds', 0, { x: -2.2, y: 0.85, z: 3.45 }, ['hot tub'], ['exterior'], [], highlightLine('river', /hot tub|sauna/i), 0.45),
    pin('fire-pin', 'Fire pit', 'grounds', 0, { x: -4.8, y: 0.7, z: 3.15 }, ['fire pit', 'fire'], ['exterior'], [], 'Fire pit on the river deck.', 0.4),
    pin('chargers', 'EV chargers', 'grounds', 0, { x: 7.15, y: 0.6, z: 3.6 }, ['charger'], ['exterior'], [], amenityLine('river', /ev charger/i), 1.15),
    pin('plans', 'Floor plans', 'main-lodge', 1, { x: -6.6, y: 1.4, z: 0.4 }, ['floor plan', 'site plan'], ['amenities'], whole ? [whole.name] : [], 'Published drawings of the lodge.', 0.3),
  );

  const levels: SpatialLevel[] = [
    {
      id: 'all',
      label: 'All Wings',
      note: whole ? 'Whole compound. ' + whole.beds + '. ' + (whole.note ?? '') : 'Whole compound.',
      sleeps: SLEEPS.river,
      stack: 0,
      camera: pose(0.58, 0.56, 26, 0.2, 1.4, 0.8),
    },
    wingLevel(lodge, pose(0.48, 0.72, 15, -4, 1.3, -0.2)),
    wingLevel(rec, pose(0.9, 0.7, 13, 3.1, 1, 0.2)),
    wingLevel(garage, pose(1.05, 0.74, 12, 4.7, 1.2, 3.9)),
    {
      id: 'grounds',
      label: 'Grounds & Provo Riverfront',
      note: 'Provo River frontage, hot tub, barrel sauna, fire pit, and the EV chargers.',
      sleeps: null,
      stack: 0,
      camera: pose(0.42, 0.62, 16, -1.2, 0.6, 3.2),
    },
  ];

  return finish('river', 'The River House', profile.tagline, levels, volumes, hotspots);
}

function ranchModel(): SpatialModel {
  const profile = houseProfile('ranch');
  const volumes: SpatialVolume[] = [];
  volumes.push(box('yard', 'grounds', 'grounds', 'yard', 0, { x: 1.2, y: 0.02, z: 1.6 }, { x: 18, y: 0.04, z: 14 }));
  volumes.push(box('lower-shell', 'lower', 'shell', 'mass', 1, { x: 0, y: 0.7, z: 0 }, { x: 8, y: 1.25, z: 5.4 }));
  volumes.push(box('main-shell', 'main', 'shell', 'mass', 2, { x: 0, y: 2.15, z: 0 }, { x: 8.2, y: 1.45, z: 5.5 }));
  volumes.push(box('upper-shell', 'upper', 'shell', 'mass', 3, { x: 0, y: 3.6, z: 0 }, { x: 7.6, y: 1.2, z: 5 }));
  volumes.push(box('roof', 'upper', 'roof', 'roof', 4, { x: 0, y: 4.45, z: 0 }, { x: 8.6, y: 0.5, z: 5.8 }));
  volumes.push(box('chimney', 'upper', 'roof', 'mass', 4, { x: -2.4, y: 4.9, z: -1.4 }, { x: 0.7, y: 0.7, z: 0.7 }));
  slab(volumes, 'lower-floor', 'lower', 1, 0.16, 0, 0, 7.5, 5);
  slab(volumes, 'main-floor', 'main', 2, 1.5, 0, 0, 7.6, 5.1);
  slab(volumes, 'upper-floor', 'upper', 3, 2.95, 0, 0, 7.1, 4.6);
  perimeter(volumes, 'lower-floor', 'lower', 1, 0.2, 0, 0, 7.5, 5);
  perimeter(volumes, 'main-floor', 'main', 2, 1.54, 0, 0, 7.6, 5.1);
  perimeter(volumes, 'upper-floor', 'upper', 3, 2.99, 0, 0, 7.1, 4.6);
  volumes.push(box('brick-fire', 'main', 'interior', 'fire', 2, { x: -2.6, y: 1.9, z: -1.7 }, { x: 1.5, y: 0.7, z: 0.55 }));
  volumes.push(box('island', 'main', 'interior', 'wood', 2, { x: 1.8, y: 1.72, z: 0.15 }, { x: 1.7, y: 0.26, z: 0.7 }));
  volumes.push(box('dining', 'main', 'interior', 'wood', 2, { x: 1.5, y: 1.66, z: -1.45 }, { x: 1.6, y: 0.14, z: 0.85 }));
  volumes.push(box('master-bed', 'main', 'interior', 'wood', 2, { x: -2.5, y: 1.74, z: 1.35 }, { x: 1.5, y: 0.26, z: 1.05 }));
  volumes.push(box('pool', 'lower', 'interior', 'wood', 1, { x: -1.6, y: 0.42, z: -0.2 }, { x: 1.6, y: 0.22, z: 0.9 }));
  volumes.push(box('theater', 'lower', 'interior', 'wood', 1, { x: 1.8, y: 0.4, z: -1.4 }, { x: 1.5, y: 0.28, z: 0.7 }));
  volumes.push(box('bar', 'lower', 'interior', 'wood', 1, { x: 2.4, y: 0.48, z: 0.8 }, { x: 1.4, y: 0.4, z: 0.45 }));
  volumes.push(box('arcade', 'lower', 'interior', 'metal', 1, { x: -2.4, y: 0.5, z: 1.3 }, { x: 0.45, y: 0.55, z: 0.4 }));
  volumes.push(box('upper-bed-a', 'upper', 'interior', 'wood', 3, { x: -2.2, y: 3.18, z: -1.2 }, { x: 1.35, y: 0.24, z: 0.95 }));
  volumes.push(box('upper-bed-b', 'upper', 'interior', 'wood', 3, { x: 0.2, y: 3.18, z: -1.2 }, { x: 1.35, y: 0.24, z: 0.95 }));
  volumes.push(box('upper-bunk', 'upper', 'interior', 'wood', 3, { x: 2.1, y: 3.25, z: 1 }, { x: 1, y: 0.4, z: 0.75 }));
  volumes.push(box('casita-shell', 'grounds', 'shell', 'mass', 1, { x: 6.4, y: 0.75, z: 1.2 }, { x: 2.6, y: 1.4, z: 2.3 }));
  volumes.push(box('casita-roof', 'grounds', 'roof', 'roof', 2, { x: 6.4, y: 1.55, z: 1.2 }, { x: 2.9, y: 0.28, z: 2.6 }));
  slab(volumes, 'casita-floor', 'grounds', 1, 0.16, 6.4, 1.2, 2.2, 1.9);
  volumes.push(box('casita-bed', 'grounds', 'interior', 'wood', 1, { x: 6.4, y: 0.4, z: 1.2 }, { x: 1.2, y: 0.24, z: 0.9 }));
  volumes.push(box('pergola', 'grounds', 'grounds', 'wood', 0, { x: 3.8, y: 1.15, z: 3.7 }, { x: 2.4, y: 0.12, z: 2.2 }));
  volumes.push(box('pergola-post-a', 'grounds', 'grounds', 'wood', 0, { x: 2.8, y: 0.6, z: 2.8 }, { x: 0.12, y: 1.1, z: 0.12 }));
  volumes.push(box('pergola-post-b', 'grounds', 'grounds', 'wood', 0, { x: 4.8, y: 0.6, z: 4.6 }, { x: 0.12, y: 1.1, z: 0.12 }));
  volumes.push(box('tub', 'grounds', 'grounds', 'water', 0, { x: 3.8, y: 0.38, z: 3.7 }, { x: 1.4, y: 0.4, z: 1.4 }));
  volumes.push(box('fire-pit', 'grounds', 'grounds', 'fire', 0, { x: 1.5, y: 0.28, z: 3.9 }, { x: 0.85, y: 0.26, z: 0.85 }));
  fence(volumes, 1.2, 1.6, 16, 12);

  const mainRooms = namesWhere('ranch', 'Main level');
  const upperRooms = namesWhere('ranch', 'Upper level');
  const lowerRooms = namesWhere('ranch', 'Lower level');
  const casitaRooms = profile.rooms.filter((room) => room.where.startsWith('Detached')).map((room) => room.name);
  const hotspots: SpatialHotspot[] = [
    pin('kitchen', 'Kitchen', 'main', 2, { x: 1.8, y: 2.05, z: 0.15 }, ['kitchen', 'island', 'stainless'], ['kitchen'], [], 'The main floor kitchen, open to the dining room.', 0.7),
    pin('dining', 'Dining', 'main', 2, { x: 1.5, y: 1.95, z: -1.45 }, ['dining', 'chandelier'], ['kitchen'], [], 'Dining for the group on the main floor.', 0.55),
    pin('fireplace', 'Brick fireplace', 'main', 2, { x: -2.6, y: 2.2, z: -1.7 }, ['fireplace', 'living room', 'leather'], ['living'], [], 'Living room with a brick fireplace.', 0.4),
    pin('master', 'Master bedroom', 'main', 2, { x: -2.5, y: 2.05, z: 1.35 }, ['bright bedroom', 'king bed'], ['bedrooms'], mainRooms, roomDetail('ranch', 'Master bedroom'), 0.85),
    pin('upper-kings', 'Upper bedrooms', 'upper', 3, { x: -1, y: 3.5, z: -1.2 }, ['king bedroom', 'bird prints', 'blue walls', 'mountain mural'], ['bedrooms'], upperRooms.filter((name) => !/bunk/i.test(roomBeds('ranch', name))), 'King rooms on the upper level.', 0.5),
    pin('upper-bunk', 'Upper bunk room', 'upper', 3, { x: 2.1, y: 3.55, z: 1 }, ['bunk'], ['bedrooms'], upperRooms.filter((name) => /bunk/i.test(roomBeds('ranch', name))), roomDetail('ranch', upperRooms.find((name) => /bunk/i.test(roomBeds('ranch', name))) ?? ''), 0.95),
    pin('pool', 'Pool table', 'lower', 1, { x: -1.6, y: 0.75, z: -0.2 }, ['pool table'], ['amenities'], lowerRooms, 'Pool table in the game room.', 0.6),
    pin('theater', 'Theater and bar', 'lower', 1, { x: 2, y: 0.8, z: -0.4 }, ['theater', 'bar'], ['amenities'], lowerRooms, 'Theater seating and a bar.', 0.8),
    pin('arcade', 'Arcade', 'lower', 1, { x: -2.4, y: 0.9, z: 1.3 }, ['arcade'], ['amenities'], lowerRooms, 'Stand-up arcade on the lower level.', 0.45),
    pin('casita', 'Casita', 'grounds', 1, { x: 6.4, y: 1.2, z: 1.2 }, ['casita'], ['outdoors', 'exterior'], casitaRooms, roomDetail('ranch', casitaRooms[0] ?? ''), 1.1),
    pin('tub', 'Hot tub', 'grounds', 0, { x: 3.8, y: 0.85, z: 3.7 }, ['hot tub', 'pergola'], ['outdoors'], [], highlightLine('ranch', /hot tub|pergola/i), 0.7),
    pin('fire', 'Gas fire pit', 'grounds', 0, { x: 1.5, y: 0.6, z: 3.9 }, ['fire pit'], ['outdoors'], [], 'Gas fire pit with seating on the patio.', 0.5),
    pin('yard', 'Fenced yard', 'grounds', 0, { x: 0.4, y: 0.4, z: 5.2 }, ['fenced yard', 'garden', 'pergola'], ['outdoors'], [], profile.scale, 0.35),
  ];

  const levels: SpatialLevel[] = [
    {
      id: 'all',
      label: 'All Levels',
      note: profile.tagline + ' ' + profile.scale,
      sleeps: SLEEPS.ranch,
      stack: 0,
      camera: pose(0.72, 0.62, 18, 0.4, 1.6, 0.4),
    },
    {
      id: 'main',
      label: 'Main Level',
      note: sentence('Kitchen, dining, and the brick fireplace.', mainRooms),
      sleeps: null,
      stack: 2,
      camera: pose(0.62, 0.9, 12, 0, 2.2, 0),
    },
    {
      id: 'upper',
      label: 'Upper Level',
      note: sentence('Bedrooms on this level:', upperRooms),
      sleeps: null,
      stack: 3,
      camera: pose(0.66, 0.95, 12, 0, 3.4, 0),
    },
    {
      id: 'lower',
      label: 'Lower Level',
      note: sentence('Game room with a pool table, theater, arcade, and bar.', lowerRooms),
      sleeps: null,
      stack: 1,
      camera: pose(0.7, 0.95, 12, 0, 0.8, 0),
    },
    {
      id: 'grounds',
      label: 'Detached Casita & Pergola Grounds',
      note: 'Hot tub under the pergola, gas fire pit, and the fenced yard. ' + profile.scale,
      sleeps: null,
      stack: 0,
      camera: pose(0.55, 0.68, 16, 3.2, 0.8, 2.4),
    },
  ];
  return finish('ranch', 'The Ranch House', profile.tagline, levels, volumes, hotspots);
}

function lindonModel(): SpatialModel {
  const profile = houseProfile('lindon');
  const volumes: SpatialVolume[] = [];
  volumes.push(box('yard', 'grounds', 'grounds', 'yard', 0, { x: 0, y: 0.02, z: 2.2 }, { x: 14, y: 0.04, z: 14 }));
  volumes.push(box('lower-shell', 'lower', 'shell', 'mass', 1, { x: 0, y: 0.65, z: 0 }, { x: 6.2, y: 1.15, z: 4.4 }));
  volumes.push(box('main-shell', 'main', 'shell', 'mass', 2, { x: 0, y: 1.95, z: 0 }, { x: 6.4, y: 1.35, z: 4.6 }));
  volumes.push(box('roof', 'main', 'roof', 'roof', 4, { x: 0, y: 2.9, z: 0 }, { x: 6.9, y: 0.42, z: 5.1 }));
  slab(volumes, 'lower-floor', 'lower', 1, 0.16, 0, 0, 5.7, 4);
  slab(volumes, 'main-floor', 'main', 2, 1.35, 0, 0, 5.9, 4.2);
  perimeter(volumes, 'lower-floor', 'lower', 1, 0.2, 0, 0, 5.7, 4);
  perimeter(volumes, 'main-floor', 'main', 2, 1.39, 0, 0, 5.9, 4.2);
  volumes.push(box('stone-fire', 'main', 'interior', 'fire', 2, { x: -1.8, y: 1.75, z: -1.3 }, { x: 1.3, y: 0.7, z: 0.5 }));
  volumes.push(box('kitchen', 'main', 'interior', 'wood', 2, { x: 1.6, y: 1.55, z: -0.2 }, { x: 1.5, y: 0.24, z: 0.7 }));
  volumes.push(box('bed-a', 'main', 'interior', 'wood', 2, { x: -1.6, y: 1.58, z: 1.15 }, { x: 1.25, y: 0.22, z: 0.9 }));
  volumes.push(box('bed-b', 'main', 'interior', 'wood', 2, { x: 0.2, y: 1.58, z: 1.2 }, { x: 1.15, y: 0.22, z: 0.85 }));
  volumes.push(box('bed-c', 'main', 'interior', 'wood', 2, { x: 1.8, y: 1.58, z: 1.15 }, { x: 1.15, y: 0.22, z: 0.85 }));
  volumes.push(box('suite-bed', 'lower', 'interior', 'wood', 1, { x: 0.4, y: 0.42, z: 0.2 }, { x: 1.45, y: 0.24, z: 1 }));
  volumes.push(box('porch', 'grounds', 'grounds', 'wood', 0, { x: 0, y: 0.18, z: 2.75 }, { x: 3.4, y: 0.1, z: 1.3 }));
  volumes.push(box('porch-roof', 'grounds', 'grounds', 'roof', 0, { x: 0, y: 1.35, z: 2.75 }, { x: 3.6, y: 0.1, z: 1.45 }));
  volumes.push(box('balcony', 'grounds', 'grounds', 'wood', 0, { x: 1.9, y: 2.05, z: 2.45 }, { x: 2, y: 0.1, z: 0.85 }));
  volumes.push(box('aquatics', 'grounds', 'grounds', 'neighbor', 0, { x: 0, y: 0.55, z: 7.3 }, { x: 6.4, y: 0.9, z: 2.1 }));
  volumes.push(box('pool', 'grounds', 'grounds', 'water', 0, { x: 0, y: 0.16, z: 6.15 }, { x: 3.1, y: 0.08, z: 1.3 }));

  const mainBeds = profile.rooms.filter((room) => room.where === 'Main level' && /^bedroom/i.test(room.name)).map((room) => room.name);
  const living = profile.rooms.filter((room) => /living/i.test(room.name)).map((room) => room.name);
  const suite = profile.rooms.filter((room) => room.where === 'Lower level').map((room) => room.name);
  const view = highlightLine('lindon', /timpanogos|mountain/i);
  const pool = profile.highlights.find((item) => /aquatic/i.test(item.title + ' ' + item.detail));
  const hotspots: SpatialHotspot[] = [
    pin('fireplace', 'Stone fireplace', 'main', 2, { x: -1.8, y: 2.15, z: -1.3 }, ['fireplace', 'stone', 'living'], ['living'], living, 'Living room with a floor-to-ceiling stone fireplace.', 0.45),
    pin('kitchen', 'Kitchen', 'main', 2, { x: 1.6, y: 1.9, z: -0.2 }, ['kitchen', 'dining'], ['kitchen'], [], view || 'Kitchen with the mountain view.', 0.75),
    pin('bedrooms', 'Main bedrooms', 'main', 2, { x: 0.2, y: 1.9, z: 1.2 }, ['bedroom'], ['bedrooms'], mainBeds, String(mainBeds.length) + ' bedrooms on the main level.', 0.8),
    pin('suite', 'Private suite', 'lower', 1, { x: 0.4, y: 0.75, z: 0.2 }, ['suite', 'bedroom'], ['bedrooms'], suite, roomDetail('lindon', suite[0] ?? ''), 0.6),
    pin('porch', 'Covered porch', 'grounds', 0, { x: 0, y: 0.7, z: 2.75 }, ['porch', 'brick entry', 'exterior'], ['exterior'], [], 'Brick entry and covered front porch.', 0.4),
    pin('balcony', 'Bistro balcony', 'grounds', 0, { x: 1.9, y: 2.3, z: 2.45 }, ['balcony', 'bistro'], ['outdoors'], [], 'Private balcony with bistro seating.', 0.85),
    pin('aquatics', 'Lindon Aquatics Center', 'grounds', 0, { x: 0, y: 0.9, z: 6.8 }, ['aquatics', 'across the street'], ['outdoors'], [], pool ? pool.title + '. ' + pool.detail : 'Across the street from the aquatics center.', 0.3),
  ];

  const levels: SpatialLevel[] = [
    {
      id: 'all',
      label: 'All Levels',
      note: profile.tagline + ' ' + profile.scale,
      sleeps: SLEEPS.lindon,
      stack: 0,
      camera: pose(0.68, 0.6, 15, 0, 1.2, 0.8),
    },
    {
      id: 'main',
      label: 'Main Level',
      note: sentence('Stone fireplace and kitchen. ' + view, mainBeds),
      sleeps: null,
      stack: 2,
      camera: pose(0.6, 0.92, 11, 0, 1.8, 0),
    },
    {
      id: 'lower',
      label: 'Lower Level',
      note: sentence('Private suite.', suite),
      sleeps: null,
      stack: 1,
      camera: pose(0.64, 0.95, 11, 0, 0.6, 0),
    },
    {
      id: 'grounds',
      label: 'Grounds & Balcony',
      note: 'Covered porch and bistro balcony. ' + (pool ? pool.detail : profile.setting),
      sleeps: null,
      stack: 0,
      camera: pose(0.4, 0.58, 14, 0.4, 1, 3.4),
    },
  ];
  return finish('lindon', 'The Lindon House', profile.tagline, levels, volumes, hotspots);
}

function finish(
  house: HouseId,
  title: string,
  intro: string,
  levels: SpatialLevel[],
  volumes: SpatialVolume[],
  hotspots: SpatialHotspot[],
): SpatialModel {
  return {
    house,
    title,
    intro,
    houseSleeps: SLEEPS[house],
    levels,
    volumes,
    hotspots,
    honestNote: HONEST_NOTE,
  };
}

function wingLevel(unit: (typeof RIVER_UNIT_DETAIL)[number] | undefined, camera: CameraPose): SpatialLevel {
  return {
    id: unit?.id ?? 'wing',
    label: unit?.name ?? 'Wing',
    note: unit ? wingSentence(unit) : '',
    sleeps: unit ? unit.sleeps : null,
    stack: 1,
    camera,
  };
}

function wingSentence(unit: (typeof RIVER_UNIT_DETAIL)[number] | undefined): string {
  if (!unit) return '';
  return (
    unit.name +
    ' sleeps ' +
    String(unit.sleeps) +
    ', with ' +
    String(unit.bedrooms) +
    ' bedrooms, ' +
    String(unit.beds) +
    ' beds, and ' +
    String(unit.baths) +
    ' baths.'
  );
}

function wingRooms(id: string): string[] {
  const unit = RIVER_UNIT_DETAIL.find((item) => item.id === id);
  if (!unit) return [];
  const shortName = unit.name.replace('River ', '');
  return houseProfile('river')
    .rooms.filter((room) => room.name === shortName)
    .map((room) => room.name);
}

function namesWhere(house: HouseId, where: string): string[] {
  return houseProfile(house)
    .rooms.filter((room) => room.where === where)
    .map((room) => room.name);
}

function roomBeds(house: HouseId, name: string): string {
  return houseProfile(house).rooms.find((room) => room.name === name)?.beds ?? '';
}

function roomDetail(house: HouseId, name: string): string {
  const room = houseProfile(house).rooms.find((item) => item.name === name);
  if (!room) return name;
  return room.name + '. ' + room.beds + (room.note ? '. ' + room.note : '') + ' ' + room.where + '.';
}

function storyLine(house: HouseId, pattern: RegExp): string {
  return houseProfile(house).story.find((line) => pattern.test(line)) ?? '';
}

function highlightLine(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(item.title + ' ' + item.detail));
  if (!hit) return '';
  return hit.title + '. ' + hit.detail;
}

function amenityLine(house: HouseId, pattern: RegExp): string {
  return (
    houseProfile(house)
      .amenityGroups.flatMap((group) => group.items)
      .find((item) => pattern.test(item)) ?? ''
  );
}

function sentence(lead: string, names: readonly string[]): string {
  if (names.length === 0) return lead;
  return lead + ' ' + names.join(', ') + '.';
}

function pin(
  id: string,
  label: string,
  levelId: string,
  stack: number,
  position: Vec3,
  keywords: readonly string[],
  rooms: readonly PhotoRoom[],
  profileRooms: readonly string[],
  detail: string,
  yaw: number,
): SpatialHotspot {
  const lifted = {
    x: position.x,
    y: position.y + Math.max(0, stack - 1) * EXPLODE_GAP,
    z: position.z,
  };
  return {
    id,
    label,
    levelId,
    stack,
    position,
    keywords,
    rooms,
    profileRooms,
    detail,
    camera: pose(yaw, 0.86, 11.5, lifted.x, lifted.y, lifted.z),
  };
}

function slab(
  into: SpatialVolume[],
  id: string,
  levelId: string,
  stack: number,
  y: number,
  x: number,
  z: number,
  w: number,
  d: number,
) {
  into.push(box(id, levelId, 'interior', 'slab', stack, { x, y, z }, { x: w, y: 0.1, z: d }));
}

function perimeter(
  into: SpatialVolume[],
  id: string,
  levelId: string,
  stack: number,
  y: number,
  x: number,
  z: number,
  w: number,
  d: number,
) {
  const height = 0.42;
  const thick = 0.1;
  const cy = y + height / 2;
  into.push(box(id + '-n', levelId, 'interior', 'wall', stack, { x, y: cy, z: z - d / 2 }, { x: w, y: height, z: thick }));
  into.push(box(id + '-w', levelId, 'interior', 'wall', stack, { x: x - w / 2, y: cy, z }, { x: thick, y: height, z: d }));
  into.push(box(id + '-e', levelId, 'interior', 'wall', stack, { x: x + w / 2, y: cy, z }, { x: thick, y: height, z: d }));
}

function fence(into: SpatialVolume[], x: number, z: number, w: number, d: number) {
  const y = 0.35;
  const h = 0.55;
  const t = 0.08;
  into.push(box('fence-n', 'grounds', 'grounds', 'hedge', 0, { x, y, z: z - d / 2 }, { x: w, y: h, z: t }));
  into.push(box('fence-s', 'grounds', 'grounds', 'hedge', 0, { x, y, z: z + d / 2 }, { x: w, y: h, z: t }));
  into.push(box('fence-w', 'grounds', 'grounds', 'hedge', 0, { x: x - w / 2, y, z }, { x: t, y: h, z: d }));
  into.push(box('fence-e', 'grounds', 'grounds', 'hedge', 0, { x: x + w / 2, y, z }, { x: t, y: h, z: d }));
}

function hedgeRow(into: SpatialVolume[]) {
  into.push(box('bank-a', 'grounds', 'grounds', 'hedge', 0, { x: -7, y: 0.28, z: 5.4 }, { x: 2.2, y: 0.4, z: 0.45 }));
  into.push(box('bank-b', 'grounds', 'grounds', 'hedge', 0, { x: -2, y: 0.28, z: 5.55 }, { x: 2.4, y: 0.4, z: 0.4 }));
  into.push(box('bank-c', 'grounds', 'grounds', 'hedge', 0, { x: 3.5, y: 0.28, z: 5.7 }, { x: 2, y: 0.4, z: 0.4 }));
}

function box(
  id: string,
  levelId: string,
  role: VolumeRole,
  kind: VolumeKind,
  stack: number,
  center: Vec3,
  size: Vec3,
): SpatialVolume {
  return { id, levelId, role, kind, stack, center, size };
}

function pose(yaw: number, pitch: number, distance: number, x: number, y: number, z: number): CameraPose {
  return clampCamera({
    yaw,
    pitch,
    distance,
    fov: 0.78,
    target: { x, y, z },
  });
}

function pushRibbon(
  faces: PaintableFace[],
  ribbon: readonly Vec3[],
  camera: CameraPose,
  viewport: Viewport,
  eye: Vec3,
  forward: Vec3,
) {
  if (ribbon.length < 2) return;
  const half = 1.05;
  for (let index = 0; index < ribbon.length - 1; index += 1) {
    const a = ribbon[index]!;
    const b = ribbon[index + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = (-dz / length) * half;
    const nz = (dx / length) * half;
    const quad = [
      { x: a.x + nx, y: a.y, z: a.z + nz },
      { x: a.x - nx, y: a.y, z: a.z - nz },
      { x: b.x - nx, y: b.y, z: b.z - nz },
      { x: b.x + nx, y: b.y, z: b.z + nz },
    ];
    const depths = quad.map((point) => dot(sub(point, eye), forward));
    if (depths.some((depth) => depth <= 0.2)) continue;
    const polygon: { x: number; y: number }[] = [];
    let visible = true;
    for (const point of quad) {
      const projected = projectPoint3D(point, camera, viewport);
      if (!projected.visible) {
        visible = false;
        break;
      }
      polygon.push({ x: projected.x, y: projected.y });
    }
    if (!visible) continue;
    faces.push({
      polygon,
      depth: depths.reduce((sum, depth) => sum + depth, 0) / depths.length,
      kind: 'water',
      alpha: 0.82,
      windows: false,
      lit: 0.92,
    });
  }
}

function corners(center: Vec3, size: Vec3): Vec3[] {
  const hx = size.x / 2;
  const hy = size.y / 2;
  const hz = size.z / 2;
  return [
    { x: center.x - hx, y: center.y - hy, z: center.z - hz },
    { x: center.x + hx, y: center.y - hy, z: center.z - hz },
    { x: center.x + hx, y: center.y + hy, z: center.z - hz },
    { x: center.x - hx, y: center.y + hy, z: center.z - hz },
    { x: center.x - hx, y: center.y - hy, z: center.z + hz },
    { x: center.x + hx, y: center.y - hy, z: center.z + hz },
    { x: center.x + hx, y: center.y + hy, z: center.z + hz },
    { x: center.x - hx, y: center.y + hy, z: center.z + hz },
  ];
}

function dampSpring(current: number, target: number, velocity: number, dt: number): { value: number; velocity: number } {
  const omega = 7.5;
  const zeta = 0.86;
  const accel = (target - current) * omega * omega - velocity * 2 * zeta * omega;
  const next = velocity + accel * dt;
  return { value: current + next * dt, velocity: next };
}

function token(style: { getPropertyValue(name: string): string }, name: string, fallback: string): string {
  const value = style.getPropertyValue(name).trim();
  return value || fallback;
}

function average(points: readonly Vec3[]): Vec3 {
  const sum = points.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y, z: acc.z + point.z }),
    { x: 0, y: 0, z: 0 },
  );
  return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length };
}

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function unit(vector: Vec3): Vec3 | null {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  if (length < 1e-8) return null;
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}
