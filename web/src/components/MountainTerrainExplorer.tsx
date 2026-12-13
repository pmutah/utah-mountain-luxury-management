import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Mountain, Navigation } from 'lucide-react';
import type { MapPinKind } from '../lib/canyon-map';
import { denverToday } from '../lib/market/dates';
import type { HouseId } from '../lib/market/types';
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_LIST,
  clonePose,
  DEFAULT_MESH_COLS,
  DEFAULT_MESH_ROWS,
  ISOCHRONE_BANDS,
  UTAH_LAKE_ELEVATION_FT,
  TIMPANOGOS_ELEVATION_FT,
  buildTerrainMesh,
  elevationColor,
  elevationToWorld,
  formatFeet,
  houseOriginId,
  isUtahLake,
  isochroneLoop,
  landmarkDirections,
  landmarkDriveLine,
  landmarkWithinIsochrone,
  landmarksFor,
  nearestLandmarkId,
  projectLandmark,
  projectWorld,
  rgbCss,
  riverCourseSamples,
  riverRibbonMotion,
  seasonRiverTint,
  snowCover,
  snowlineProfile,
  terrainSeasonFromDataset,
  type CameraPose,
  type IsochroneMinutes,
  type ProjectedPoint,
  type Rgb,
  type TerrainMesh,
  type TerrainSeasonId,
  type TerrainTheme,
  type WorldPoint,
} from '../lib/mountain-terrain';
import { detectDatasetSeason, type DatasetSeason } from '../lib/seasonal-experience';
import { usePublicConditions } from '../lib/public-conditions';

const FILTERS: readonly { id: MapPinKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'house', label: 'Houses' },
  { id: 'ski', label: 'Ski' },
  { id: 'river', label: 'River' },
  { id: 'trails', label: 'Trails' },
  { id: 'food', label: 'Food' },
];

const SEASON_WORD: Record<TerrainSeasonId, string> = {
  winter: 'Winter powder',
  spring: 'Spring runoff',
  summer: 'Summer river',
  fall: 'Autumn aspens',
};

type Drag = { id: number; x: number; y: number; yaw: number; pitch: number };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const u = clamp(t, 0, 1);
  return {
    r: clampChannel(a.r + (b.r - a.r) * u),
    g: clampChannel(a.g + (b.g - a.g) * u),
    b: clampChannel(a.b + (b.b - a.b) * u),
  };
}

function lambert(a: WorldPoint, b: WorldPoint, c: WorldPoint): number {
  const ax = b.x - a.x;
  const ay = b.y - a.y;
  const az = b.z - a.z;
  const bx = c.x - a.x;
  const by = c.y - a.y;
  const bz = c.z - a.z;
  let nx = ay * bz - az * by;
  let ny = az * bx - ax * bz;
  let nz = ax * by - ay * bx;
  const length = Math.hypot(nx, ny, nz) || 1;
  nx /= length;
  ny /= length;
  nz /= length;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const sunX = -0.42;
  const sunY = 0.84;
  const sunZ = 0.32;
  const sunLength = Math.hypot(sunX, sunY, sunZ);
  const dot = Math.max(0, (nx * sunX + ny * sunY + nz * sunZ) / sunLength);
  return 0.46 + dot * 0.74;
}

function skyFor(theme: TerrainTheme, season: TerrainSeasonId): { top: string; horizon: string; fog: Rgb } {
  if (theme === 'snow') {
    return { top: '#f7f4ee', horizon: '#d7e4ea', fog: { r: 232, g: 238, b: 236 } };
  }
  if (season === 'winter') return { top: '#07131b', horizon: '#1c3a48', fog: { r: 12, g: 28, b: 38 } };
  if (season === 'fall') return { top: '#140e0c', horizon: '#3a241c', fog: { r: 32, g: 18, b: 14 } };
  if (season === 'spring') return { top: '#071610', horizon: '#16382e', fog: { r: 10, g: 34, b: 28 } };
  return { top: '#071816', horizon: '#123832', fog: { r: 8, g: 32, b: 28 } };
}

function shortName(name: string): string {
  return name.split('—')[0]?.split('·')[0]?.trim() || name;
}

type Quad = {
  points: [ProjectedPoint, ProjectedPoint, ProjectedPoint, ProjectedPoint];
  covers: [number, number, number, number];
  color: Rgb;
  depth: number;
};

function buildQuads(
  mesh: TerrainMesh,
  pose: CameraPose,
  viewport: { width: number; height: number },
  season: TerrainSeasonId,
  theme: TerrainTheme,
): Quad[] {
  const sky = skyFor(theme, season);
  const water = seasonRiverTint(season, theme);
  const projected = mesh.vertices.map((vertex) => projectWorld(vertex.world, pose, viewport));
  const quads: Quad[] = [];

  for (let j = 0; j < mesh.rows - 1; j += 1) {
    for (let i = 0; i < mesh.cols - 1; i += 1) {
      const i00 = j * mesh.cols + i;
      const i10 = i00 + 1;
      const i01 = i00 + mesh.cols;
      const i11 = i01 + 1;
      const p00 = projected[i00];
      const p10 = projected[i10];
      const p11 = projected[i11];
      const p01 = projected[i01];
      const v00 = mesh.vertices[i00];
      const v10 = mesh.vertices[i10];
      const v11 = mesh.vertices[i11];
      const v01 = mesh.vertices[i01];
      if (!p00 || !p10 || !p11 || !p01 || !v00 || !v10 || !v11 || !v01) continue;
      if (!p00.visible || !p10.visible || !p11.visible || !p01.visible) continue;

      const elevation = (v00.elevationFt + v10.elevationFt + v11.elevationFt + v01.elevationFt) / 4;
      const u = (v00.u + v10.u + v11.u + v01.u) / 4;
      const v = (v00.v + v10.v + v11.v + v01.v) / 4;
      let color = isUtahLake(u, v, elevation) ? mix(water, { r: 18, g: 64, b: 78 }, 0.35) : elevationColor(elevation, season, theme);
      const light = lambert(v00.world, v10.world, v01.world);
      const depth = (p00.depth + p10.depth + p11.depth + p01.depth) / 4;
      color = shadeColor(color, light, sky.fog, depth);

      const covers: [number, number, number, number] = [
        snowCover(v00.elevationFt, season),
        snowCover(v10.elevationFt, season),
        snowCover(v11.elevationFt, season),
        snowCover(v01.elevationFt, season),
      ];

      quads.push({ points: [p00, p10, p11, p01], covers, color, depth });
    }
  }

  quads.sort((a, b) => b.depth - a.depth);
  return quads;
}

function shadeColor(color: Rgb, light: number, fog: Rgb, depth: number): Rgb {
  const lit = clamp(light, 0.38, 1.2);
  const body = {
    r: clampChannel(color.r * lit),
    g: clampChannel(color.g * lit),
    b: clampChannel(color.b * lit),
  };
  const fogT = clamp((depth - 90) / 300, 0, 0.48);
  return mix(body, fog, fogT);
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  points: ProjectedPoint[],
  color: string,
  width: number,
  alpha: number,
  dash: number[] | null,
  dashOffset: number,
) {
  ctx.save();
  ctx.beginPath();
  let open = false;
  for (const point of points) {
    if (!point.visible) {
      open = false;
      continue;
    }
    if (!open) {
      ctx.moveTo(point.x, point.y);
      open = true;
    } else {
      ctx.lineTo(point.x, point.y);
    }
  }
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash ?? []);
  ctx.lineDashOffset = dashOffset;
  ctx.stroke();
  ctx.restore();
}

function drawTerrainLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mesh: TerrainMesh,
  pose: CameraPose,
  season: TerrainSeasonId,
  theme: TerrainTheme,
  band: IsochroneMinutes | null,
  house: HouseId,
  gold: string,
) {
  const sky = skyFor(theme, season);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, sky.top);
  gradient.addColorStop(0.72, sky.horizon);
  gradient.addColorStop(1, theme === 'snow' ? '#e7e1d6' : '#06110f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const quads = buildQuads(mesh, pose, { width, height }, season, theme);
  for (const quad of quads) {
    const [a, b, c, d] = quad.points;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = rgbCss(quad.color);
    ctx.fill();
    ctx.strokeStyle = theme === 'snow' ? 'rgba(255,255,255,0.7)' : 'rgba(244,248,252,0.45)';
    ctx.lineWidth = 1.15;
    const edges: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ];
    for (const [from, to] of edges) {
      const left = quad.covers[from] ?? 0;
      const right = quad.covers[to] ?? 0;
      if ((left - 0.5) * (right - 0.5) >= 0) continue;
      const start = quad.points[from];
      const end = quad.points[to];
      if (!start || !end) continue;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
  }

  if (band) {
    const loop = isochroneLoop(house, band).map((point) => projectWorld(point, pose, { width, height }));
    const closed = [...loop, loop[0]].filter((point): point is ProjectedPoint => Boolean(point));
    strokePolyline(ctx, closed, gold || '#d4b56a', 1.4, 0.8, [5, 7], 0);
  }
}

function drawRiver(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pose: CameraPose,
  season: TerrainSeasonId,
  theme: TerrainTheme,
  widthScale: number,
  phase: number,
  animate: boolean,
) {
  const tint = seasonRiverTint(season, theme);
  const samples = riverCourseSamples(4).map((sample) =>
    projectWorld(elevationToWorld(sample.u, sample.v, sample.elevationFt + 36), pose, { width, height }),
  );
  strokePolyline(ctx, samples, rgbCss(tint, 0.28), 7.5 * widthScale, 0.9, null, 0);
  strokePolyline(
    ctx,
    samples,
    rgbCss(tint),
    2.4 * widthScale,
    0.95,
    animate ? [7, 11] : null,
    animate ? -phase : 0,
  );
}

/**
 * Interactive Wasatch relief, from Utah Lake to Mt. Timpanogos.
 * Season follows `document.documentElement.dataset.season` unless `season` is passed.
 */
export function MountainTerrainExplorer({ house, season }: { house: HouseId; season?: DatasetSeason }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cacheRef = useRef<HTMLCanvasElement | null>(null);
  const cacheKeyRef = useRef('');
  const poseRef = useRef<CameraPose>(clonePose(CAMERA_PRESETS.overview));
  const dragRef = useRef<Drag | null>(null);
  const movedRef = useRef(false);

  const [pose, setPose] = useState<CameraPose>(() => clonePose(CAMERA_PRESETS.overview));
  const [kind, setKind] = useState<MapPinKind | 'all'>('all');
  const [activeId, setActiveId] = useState(() => houseOriginId(house));
  const [band, setBand] = useState<IsochroneMinutes | null>(null);
  const [theme, setTheme] = useState<TerrainTheme>('noir');
  const [observedSeason, setObservedSeason] = useState<DatasetSeason>(() => detectDatasetSeason(denverToday()));
  const [reduced, setReduced] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);

  const mesh = useMemo(() => buildTerrainMesh(DEFAULT_MESH_COLS, DEFAULT_MESH_ROWS), []);
  const marks = useMemo(() => landmarksFor(kind), [kind]);
  const datasetSeason = season ?? observedSeason;
  const terrainSeason = terrainSeasonFromDataset(datasetSeason) ?? 'summer';
  const profile = snowlineProfile(terrainSeason);
  const conditions = usePublicConditions();
  const cfs = conditions.kind === 'live' && conditions.data.river.ok ? conditions.data.river.cfs : null;
  const motion = riverRibbonMotion(cfs);

  poseRef.current = pose;

  useEffect(() => {
    setActiveId(houseOriginId(house));
  }, [house]);

  useEffect(() => {
    const root = document.documentElement;
    const pull = () => {
      setTheme(root.dataset.theme === 'snow' ? 'snow' : 'noir');
      if (season) return;
      const next = root.dataset.season;
      if (next === 'ski' || next === 'spring' || next === 'river' || next === 'fall') setObservedSeason(next);
    };
    pull();
    const observer = new MutationObserver(pull);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-season'] });
    return () => observer.disconnect();
  }, [season]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pull = () => setReduced(query.matches);
    pull();
    query.addEventListener('change', pull);
    return () => query.removeEventListener('change', pull);
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setSize({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setPose((current) => ({
        ...current,
        id: 'custom',
        distance: clamp(current.distance + event.deltaY * 0.12, 64, 240),
      }));
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cache = cacheRef.current ?? document.createElement('canvas');
    cacheRef.current = cache;

    const paint = (time: number) => {
      const fitted = fit(canvas);
      if (!fitted) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const key = [
        pose.yaw,
        pose.pitch,
        pose.distance,
        pose.target.x,
        pose.target.y,
        pose.target.z,
        terrainSeason,
        theme,
        band ?? 'off',
        house,
        fitted.width,
        fitted.height,
        fitted.dpr,
      ].join('|');

      if (cacheKeyRef.current !== key || cache.width !== canvas.width || cache.height !== canvas.height) {
        cache.width = canvas.width;
        cache.height = canvas.height;
        const cacheCtx = cache.getContext('2d');
        if (cacheCtx) {
          const gold = getComputedStyle(document.documentElement).getPropertyValue('--uml-gold').trim() || '#d4b56a';
          cacheCtx.setTransform(fitted.dpr, 0, 0, fitted.dpr, 0, 0);
          cacheCtx.clearRect(0, 0, fitted.width, fitted.height);
          drawTerrainLayer(cacheCtx, fitted.width, fitted.height, mesh, pose, terrainSeason, theme, band, house, gold);
        }
        cacheKeyRef.current = key;
      }

      ctx.setTransform(fitted.dpr, 0, 0, fitted.dpr, 0, 0);
      ctx.clearRect(0, 0, fitted.width, fitted.height);
      ctx.drawImage(cache, 0, 0, fitted.width, fitted.height);
      drawRiver(ctx, fitted.width, fitted.height, pose, terrainSeason, theme, motion.width, time * 0.04 * motion.speed, !reduced);
    };

    if (reduced) {
      paint(0);
      return;
    }
    let frame = 0;
    let stopped = false;
    const loop = (time: number) => {
      if (stopped) return;
      paint(time);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [pose, terrainSeason, theme, band, house, mesh, motion.width, motion.speed, reduced, size.width, size.height]);

  const projected = useMemo(() => {
    if (size.width < 2 || size.height < 2) return [];
    return marks.map((mark) => ({ mark, ...projectLandmark(mark, pose, size) }));
  }, [marks, pose, size]);

  const active = marks.find((mark) => mark.id === activeId) ?? marks[0] ?? null;
  const links = active ? landmarkDirections(house, active) : null;
  const riverCaption =
    conditions.kind === 'loading'
      ? 'Reading the public Provo River gauge. The ribbon stays on a calm planning flow until that read finishes.'
      : motion.live && conditions.kind === 'live' && conditions.data.river.ok && conditions.data.river.tempF !== null
        ? `${motion.caption} Water is ${conditions.data.river.tempF}°F.`
        : motion.caption;

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="mountain-terrain-explorer"
      data-house={house}
      data-season={datasetSeason}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="uml-kicker">Wasatch relief</p>
          <h2 className="font-display mt-1 text-3xl">Provo Canyon in relief</h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--uml-muted)]">
            Utah Lake at {formatFeet(UTAH_LAKE_ELEVATION_FT)} to Mt. Timpanogos at {formatFeet(TIMPANOGOS_ELEVATION_FT)}. Drag to orbit, scroll to move closer.
            Drive times are typical planning figures, not live traffic.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]" data-bot="terrain-season">
          {SEASON_WORD[terrainSeason]} · snowline {formatFeet(profile.snowlineFt)}
          {profile.aspenLowFt && profile.aspenHighFt
            ? ` · aspen ${formatFeet(profile.aspenLowFt)}–${formatFeet(profile.aspenHighFt)}`
            : ''}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Camera presets">
        {CAMERA_PRESET_LIST.map((preset) => (
          <button
            key={preset.id}
            type="button"
            data-bot={`terrain-preset-${preset.id}`}
            aria-pressed={pose.id === preset.id}
            onClick={() => setPose(clonePose(CAMERA_PRESETS[preset.id]))}
            className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
              pose.id === preset.id
                ? 'bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                : 'border border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Landmark filters">
        {FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            className="uml-nav"
            data-bot={`terrain-filter-${filter.id}`}
            aria-pressed={kind === filter.id}
            onClick={() => setKind(filter.id)}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Drive-time planning rings">
        <button
          type="button"
          data-bot="terrain-isochrone-off"
          aria-pressed={band === null}
          onClick={() => setBand(null)}
          className={`rounded-full px-3 py-1.5 text-xs ${
            band === null ? 'bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]' : 'border border-[var(--uml-line)] text-[var(--uml-muted)]'
          }`}
        >
          Rings off
        </button>
        {ISOCHRONE_BANDS.map((minutes) => (
          <button
            key={minutes}
            type="button"
            data-bot={`terrain-isochrone-${minutes}`}
            aria-pressed={band === minutes}
            onClick={() => setBand(minutes)}
            className={`rounded-full px-3 py-1.5 text-xs ${
              band === minutes
                ? 'bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                : 'border border-[var(--uml-line)] text-[var(--uml-muted)]'
            }`}
          >
            {minutes} min
          </button>
        ))}
        <span className="text-[11px] text-[var(--uml-muted)]">Planning rings from this house. Not live traffic.</span>
      </div>

      <div
        ref={stageRef}
        className={`relative mt-4 aspect-[16/10] min-h-[280px] overflow-hidden rounded-2xl border border-[var(--uml-line)] ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        tabIndex={0}
        aria-label="Interactive topographic model of Provo Canyon. Drag to orbit. Arrow keys orbit. Double-click returns to the overview."
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest('[data-terrain-pin]')) return;
          movedRef.current = false;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: poseRef.current.yaw, pitch: poseRef.current.pitch };
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag || drag.id !== event.pointerId) return;
          const dx = event.clientX - drag.x;
          const dy = event.clientY - drag.y;
          if (Math.hypot(dx, dy) > 3) movedRef.current = true;
          setPose({
            ...poseRef.current,
            id: 'custom',
            yaw: drag.yaw - dx * 0.007,
            pitch: clamp(drag.pitch + dy * 0.0045, 0.22, 1.05),
          });
        }}
        onPointerUp={(event) => {
          if (dragRef.current?.id === event.pointerId) {
            dragRef.current = null;
            setDragging(false);
          }
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onDoubleClick={(event) => {
          if ((event.target as HTMLElement).closest('[data-terrain-pin]')) return;
          setPose(clonePose(CAMERA_PRESETS.overview));
        }}
        onClick={(event) => {
          if (movedRef.current) return;
          if ((event.target as HTMLElement).closest('[data-terrain-pin]')) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const hit = nearestLandmarkId(
            projected.map((pin) => ({ id: pin.mark.id, x: pin.x, y: pin.y, visible: pin.visible })),
            { x: event.clientX - rect.left, y: event.clientY - rect.top },
            26,
          );
          if (hit) setActiveId(hit);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') setPose((current) => ({ ...current, id: 'custom', yaw: current.yaw + 0.08 }));
          if (event.key === 'ArrowRight') setPose((current) => ({ ...current, id: 'custom', yaw: current.yaw - 0.08 }));
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setPose((current) => ({ ...current, id: 'custom', pitch: clamp(current.pitch + 0.05, 0.22, 1.05) }));
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setPose((current) => ({ ...current, id: 'custom', pitch: clamp(current.pitch - 0.05, 0.22, 1.05) }));
          }
        }}
      >
        <canvas ref={canvasRef} data-bot="terrain-canvas" className="absolute inset-0 h-full w-full touch-none" />
        {projected.map((pin) => {
          if (!pin.visible) return null;
          if (pin.x < -20 || pin.y < -20 || pin.x > size.width + 20 || pin.y > size.height + 20) return null;
          const selected = active?.id === pin.mark.id;
          const inside = band ? landmarkWithinIsochrone(pin.mark, house, band) : false;
          const isHouse = pin.mark.kind === 'house' || pin.mark.id === 'vivian';
          return (
            <button
              key={pin.mark.id}
              type="button"
              data-terrain-pin="true"
              data-bot={`terrain-pin-${pin.mark.id}`}
              aria-pressed={selected}
              aria-label={`${pin.mark.name}, ${formatFeet(pin.mark.elevationFt)}`}
              onClick={(event) => {
                event.stopPropagation();
                setActiveId(pin.mark.id);
              }}
              className="absolute z-10"
              style={{ left: pin.x, top: pin.y, transform: 'translate(-50%, -50%)' }}
            >
              <span
                className={`block rounded-full border-2 ${
                  selected
                    ? 'h-3.5 w-3.5 border-[var(--uml-bg)] bg-[var(--uml-gold)]'
                    : inside
                      ? 'h-3 w-3 border-[var(--uml-gold)] bg-[var(--uml-ink)]'
                      : isHouse
                        ? 'h-3 w-3 border-[var(--uml-bg)] bg-[var(--uml-glacier)]'
                        : 'h-2.5 w-2.5 border-[var(--uml-bg)] bg-[var(--uml-ink)]'
                }`}
              />
              {selected ? (
                <span className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--uml-bg)]/85 px-2 py-0.5 text-[10px] text-[var(--uml-ink)]">
                  {shortName(pin.mark.name)}
                </span>
              ) : null}
            </button>
          );
        })}
        <p className="pointer-events-none absolute bottom-2 left-3 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          <Mountain className="mr-1 inline h-3 w-3" aria-hidden="true" />
          Drag to orbit
        </p>
      </div>

      <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="terrain-river">
        {riverCaption}
      </p>

      {active && links ? (
        <div
          className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[var(--uml-line)] px-4 py-3"
          data-bot="terrain-readout"
          aria-live="polite"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold">{active.name}</p>
              <span className="uml-num rounded-full border border-[var(--uml-line)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--uml-muted)]" data-bot="terrain-elevation">
                {formatFeet(active.elevationFt)} · {active.corridor}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--uml-muted)]" data-bot="terrain-minutes">
              {landmarkDriveLine(active, house)}
            </p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">{active.note}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <a
              href={links.google}
              target="_blank"
              rel="noreferrer"
              data-bot="terrain-google"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs hover:border-[var(--uml-gold)] hover:text-[var(--uml-gold)]"
            >
              <Navigation className="h-3 w-3" aria-hidden="true" />
              Google Maps
            </a>
            <a
              href={links.apple}
              target="_blank"
              rel="noreferrer"
              data-bot="terrain-apple"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs hover:border-[var(--uml-gold)] hover:text-[var(--uml-gold)]"
            >
              <Compass className="h-3 w-3" aria-hidden="true" />
              Apple Maps
            </a>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function fit(canvas: HTMLCanvasElement): { width: number; height: number; dpr: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const widthPx = Math.max(1, Math.round(rect.width * dpr));
  const heightPx = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== widthPx || canvas.height !== heightPx) {
    canvas.width = widthPx;
    canvas.height = heightPx;
  }
  return { width: rect.width, height: rect.height, dpr };
}
