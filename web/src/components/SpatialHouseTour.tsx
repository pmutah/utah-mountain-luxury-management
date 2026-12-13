import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { photoSrcSet } from '../lib/house-photos';
import type { HouseId } from '../lib/market/types';
import {
  clampCamera,
  hotspotHighlights,
  integrateOrbit,
  levelCapacity,
  paintableFaces,
  photosForHotspot,
  prefersReducedMotion,
  presentedCenter,
  presentedHotspot,
  projectPoint3D,
  readThemePalette,
  riverCourse,
  roomsForHotspot,
  shortestAngle,
  spatialModel,
  springCamera,
  volumeAlpha,
  zeroVelocity,
  type CameraPose,
  type OrbitVelocity,
  type PaintableFace,
  type SpatialHotspot,
  type SpatialLevel,
  type SpatialPalette,
  type SpatialVolume,
  type Vec3,
  type VolumeKind,
} from '../lib/spatial-tour';

const FRAME_CSS =
  '@keyframes spatial-fade{from{opacity:.45}to{opacity:1}}.spatial-frame{animation:spatial-fade 800ms ease}@keyframes spatial-pulse{0%{transform:scale(1);opacity:.65}70%{transform:scale(2.1);opacity:0}100%{opacity:0}}.spatial-pulse{animation:spatial-pulse 2.6s ease-out infinite}@media (prefers-reduced-motion:reduce){.spatial-frame,.spatial-pulse{animation:none}}';

const MATERIALS: Record<VolumeKind, { alpine: string; snow: string }> = {
  mass: { alpine: '#2c4a45', snow: '#e4ddd2' },
  roof: { alpine: '#3d2c24', snow: '#7d5a45' },
  slab: { alpine: '#31483f', snow: '#efe6d6' },
  wall: { alpine: '#243833', snow: '#d9d0c2' },
  wood: { alpine: '#8a623c', snow: '#a97848' },
  water: { alpine: '#3d8f8a', snow: '#2e7a76' },
  fire: { alpine: '#d4b56a', snow: '#c4923a' },
  metal: { alpine: '#6e857f', snow: '#5e6f6a' },
  yard: { alpine: '#173028', snow: '#d5e3d4' },
  ground: { alpine: '#101c1a', snow: '#e4eee6' },
  hedge: { alpine: '#1b4038', snow: '#b7cfc6' },
  neighbor: { alpine: '#1a333c', snow: '#d5e4e2' },
};

type Wisp = { x: number; y: number; z: number; life: number; seed: number };
type Drag = { active: boolean; x: number; y: number; t: number; pointer: number };

/**
 * An orbitable architectural dollhouse and a panoramic room stage.
 *
 * The canvas is a perspective model of the published layout. Room photographs come from the house gallery.
 * Drag orbits. A level opens that floor. A pin flies the camera and starts the room pan.
 */
export function SpatialHouseTour({ house }: { house: HouseId }) {
  const model = useMemo(() => spatialModel(house), [house]);
  const [levelId, setLevelId] = useState('all');
  const [hotspotId, setHotspotId] = useState(model.hotspots[0]?.id ?? '');
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [reduced, setReduced] = useState(() => prefersReducedMotion());
  const [palette, setPalette] = useState<SpatialPalette>(() => readThemePalette());
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const pinRefs = useRef(new Map<string, HTMLButtonElement>());
  const cameraRef = useRef<CameraPose>(model.levels[0]?.camera ?? model.hotspots[0]?.camera ?? zeroPose());
  const goalRef = useRef<CameraPose>(cameraRef.current);
  const velRef = useRef<OrbitVelocity>(zeroVelocity());
  const flyRef = useRef(false);
  const dragRef = useRef<Drag>({ active: false, x: 0, y: 0, t: 0, pointer: -1 });
  const driftStart = useRef(0);
  const wispsRef = useRef<Wisp[]>([]);
  const paletteRef = useRef(palette);
  const modelRef = useRef(model);
  const levelRef = useRef(levelId);
  const reducedRef = useRef(reduced);
  const playingRef = useRef(playing);
  const seenHouse = useRef(house);

  paletteRef.current = palette;
  modelRef.current = model;
  levelRef.current = levelId;
  reducedRef.current = reduced;
  playingRef.current = playing;

  if (seenHouse.current !== house) {
    seenHouse.current = house;
    const home = model.levels[0]?.camera ?? cameraRef.current;
    cameraRef.current = home;
    goalRef.current = home;
    velRef.current = zeroVelocity();
    flyRef.current = false;
    wispsRef.current = [];
  }

  const level = model.levels.find((item) => item.id === levelId) ?? model.levels[0] ?? null;
  const hotspot = model.hotspots.find((item) => item.id === hotspotId) ?? model.hotspots[0] ?? null;
  const photos = useMemo(
    () => (hotspot ? photosForHotspot(house, hotspot) : []),
    [house, hotspot],
  );
  const photo = photos.length > 0 ? photos[frame % photos.length] ?? null : null;
  const rooms = hotspot ? roomsForHotspot(house, hotspot) : [];
  const highlights = hotspot ? hotspotHighlights(house, hotspot) : [];
  const drawing = photo ? /rendering|floor plan|site plan/i.test(photo.caption) : false;
  const sources = photo ? photoSrcSet(photo.src, '(min-width: 1024px) 40vw, 100vw') : {};

  useEffect(() => {
    setLevelId('all');
    setHotspotId(model.hotspots[0]?.id ?? '');
    setFrame(0);
    setPlaying(!prefersReducedMotion());
  }, [house, model]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      const next = media.matches;
      setReduced(next);
      if (next) setPlaying(false);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => setPalette(readThemePalette());
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    driftStart.current = performance.now();
  }, [frame, hotspotId]);

  useEffect(() => {
    if (!playing || reduced || photos.length < 2) return;
    const count = photos.length;
    const timer = window.setTimeout(() => {
      setFrame((current) => (current + 1) % count);
    }, 7200);
    return () => window.clearTimeout(timer);
  }, [playing, reduced, frame, photos.length]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      flyRef.current = false;
      const camera = cameraRef.current;
      cameraRef.current = clampCamera({
        ...camera,
        distance: camera.distance * (event.deltaY > 0 ? 1.08 : 0.92),
      });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const drag = dragRef.current;
      if (!drag.active && flyRef.current) {
        const next = springCamera(cameraRef.current, goalRef.current, velRef.current, dt);
        cameraRef.current = next.pose;
        velRef.current = next.velocity;
        if (arrived(next.pose, goalRef.current)) {
          flyRef.current = false;
          velRef.current = zeroVelocity();
        }
      } else if (!drag.active) {
        const next = integrateOrbit(cameraRef.current, velRef.current, dt);
        cameraRef.current = next.pose;
        velRef.current = next.velocity;
      }
      paint(now);
      placePins();
      driftPhoto(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  function aim(camera: CameraPose) {
    goalRef.current = camera;
    if (reducedRef.current) {
      cameraRef.current = clampCamera(camera);
      velRef.current = zeroVelocity();
      flyRef.current = false;
      return;
    }
    flyRef.current = true;
  }

  function selectLevel(next: SpatialLevel) {
    setLevelId(next.id);
    const pins = model.hotspots.filter((item) => next.id === 'all' || item.levelId === next.id);
    if (!pins.some((item) => item.id === hotspotId) && pins[0]) {
      setHotspotId(pins[0].id);
      setFrame(0);
    }
    aim(next.camera);
  }

  function selectHotspot(next: SpatialHotspot) {
    setHotspotId(next.id);
    setLevelId(next.levelId);
    setFrame(0);
    if (!reduced) setPlaying(true);
    aim(next.camera);
  }

  function stepRoom(direction: number) {
    const list = model.hotspots;
    if (list.length === 0) return;
    const index = Math.max(0, list.findIndex((item) => item.id === hotspot?.id));
    const next = list[(index + direction + list.length) % list.length];
    if (next) selectHotspot(next);
  }

  function nudgeDistance(scale: number) {
    flyRef.current = false;
    cameraRef.current = clampCamera({ ...cameraRef.current, distance: cameraRef.current.distance * scale });
  }

  function resetView() {
    const home = model.levels[0]?.camera;
    if (!home) return;
    setLevelId('all');
    aim(home);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const stage = stageRef.current;
    if (!stage) return;
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      /* The pointer can vanish before capture. Drag still tracks move events. */
    }
    dragRef.current = { active: true, x: event.clientX, y: event.clientY, t: performance.now(), pointer: event.pointerId };
    flyRef.current = false;
    velRef.current = zeroVelocity();
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag.active || drag.pointer !== event.pointerId) return;
    const now = performance.now();
    const step = Math.max(16, now - drag.t) / 1000;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const yaw = -dx * 0.005;
    const pitch = dy * 0.0035;
    cameraRef.current = clampCamera({
      ...cameraRef.current,
      yaw: cameraRef.current.yaw + yaw,
      pitch: cameraRef.current.pitch + pitch,
    });
    velRef.current = { ...zeroVelocity(), yaw: yaw / step, pitch: pitch / step };
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY, t: now };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current.pointer !== event.pointerId) return;
    dragRef.current = { ...dragRef.current, active: false, pointer: -1 };
    setDragging(false);
  }

  function onStageKey(event: ReactKeyboardEvent) {
    const camera = cameraRef.current;
    if (event.key === 'ArrowLeft') {
      cameraRef.current = clampCamera({ ...camera, yaw: camera.yaw - 0.08 });
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      cameraRef.current = clampCamera({ ...camera, yaw: camera.yaw + 0.08 });
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      cameraRef.current = clampCamera({ ...camera, pitch: camera.pitch - 0.06 });
      event.preventDefault();
    } else if (event.key === 'ArrowDown') {
      cameraRef.current = clampCamera({ ...camera, pitch: camera.pitch + 0.06 });
      event.preventDefault();
    } else if (event.key === '+' || event.key === '=') {
      nudgeDistance(0.9);
      event.preventDefault();
    } else if (event.key === '-' || event.key === '_') {
      nudgeDistance(1.1);
      event.preventDefault();
    } else if (event.key === 'Home') {
      resetView();
      event.preventDefault();
    }
  }

  function paint(now: number) {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (width < 2 || height < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bitmapW = Math.max(1, Math.floor(width * dpr));
    const bitmapH = Math.max(1, Math.floor(height * dpr));
    if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
      canvas.width = bitmapW;
      canvas.height = bitmapH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = paletteRef.current;
    const current = modelRef.current;
    const activeLevel = current.levels.find((item) => item.id === levelRef.current) ?? current.levels[0];
    const active = { id: activeLevel?.id ?? 'all', stack: activeLevel?.stack ?? 0 };
    const camera = cameraRef.current;
    const viewport = { width, height };
    const motion = !reducedRef.current;
    const ribbon = current.house === 'river' ? riverCourse(now / 1000, motion) : [];

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, mixHex(colors.bg, colors.glacier, colors.snow ? 0.16 : 0.22));
    sky.addColorStop(0.45, colors.bg);
    sky.addColorStop(1, mixHex(colors.bg, colors.gold, colors.snow ? 0.08 : 0.12));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width * 0.82, height * 0.08, 10, width * 0.82, height * 0.08, width * 0.55);
    glow.addColorStop(0, hexAlpha(colors.gold, 0.16));
    glow.addColorStop(1, hexAlpha(colors.gold, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = 1;
    ctx.strokeStyle = hexAlpha(colors.gold, colors.snow ? 0.12 : 0.16);
    for (let step = -12; step <= 12; step += 2) {
      strokeLine(ctx, camera, viewport, { x: step, y: 0.03, z: -8 }, { x: step, y: 0.03, z: 8 });
      strokeLine(ctx, camera, viewport, { x: -12, y: 0.03, z: step }, { x: 12, y: 0.03, z: step });
    }

    const faces = paintableFaces(current.volumes, camera, viewport, active, ribbon);
    for (const face of faces) {
      drawFace(ctx, face, colors);
    }
    drawFire(ctx, current.volumes, camera, viewport, active, colors, now, motion);
    drawSteam(ctx, current.volumes, camera, viewport, active, colors, now, motion);

    const vignette = ctx.createRadialGradient(width / 2, height * 0.55, width * 0.2, width / 2, height * 0.55, width * 0.72);
    vignette.addColorStop(0, hexAlpha(colors.bg, 0));
    vignette.addColorStop(1, hexAlpha(colors.bg, colors.snow ? 0.18 : 0.28));
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  function placePins() {
    const stage = stageRef.current;
    const current = modelRef.current;
    if (!stage) return;
    const viewport = { width: stage.clientWidth, height: stage.clientHeight };
    const active = levelRef.current;
    for (const pin of current.hotspots) {
      const node = pinRefs.current.get(pin.id);
      if (!node) continue;
      const shown = active === 'all' || pin.levelId === active;
      const point = presentedHotspot(pin, active);
      const projected = projectPoint3D(point, cameraRef.current, viewport);
      const visible = shown && projected.visible && projected.x > -40 && projected.y > -40 && projected.x < viewport.width + 40 && projected.y < viewport.height + 40;
      node.style.transform = 'translate(' + projected.x.toFixed(1) + 'px, ' + projected.y.toFixed(1) + 'px) translate(-50%, -50%)';
      node.style.opacity = visible ? '1' : '0';
      node.style.pointerEvents = visible ? 'auto' : 'none';
      node.tabIndex = visible ? 0 : -1;
      node.setAttribute('aria-hidden', visible ? 'false' : 'true');
      node.style.zIndex = String(Math.max(1, Math.round(2000 - projected.depth)));
    }
  }

  function driftPhoto(now: number) {
    const img = imgRef.current;
    if (!img) return;
    if (playingRef.current && !reducedRef.current) {
      const t = ((now - driftStart.current) % 7200) / 7200;
      const shift = Math.sin(t * Math.PI);
      img.style.transform = 'scale(1.12) translate(' + (shift * 3.2).toFixed(2) + '%, ' + (shift * 1.3).toFixed(2) + '%)';
    } else {
      img.style.transform = 'scale(1)';
    }
  }

  function drawSteam(
    ctx: CanvasRenderingContext2D,
    volumes: readonly SpatialVolume[],
    camera: CameraPose,
    viewport: { width: number; height: number },
    active: { id: string; stack: number },
    colors: SpatialPalette,
    now: number,
    motion: boolean,
  ) {
    const tubs = volumes.filter((volume) => volume.kind === 'water' && volume.id.includes('tub') && volumeAlpha(volume, active) > 0.45);
    if (tubs.length === 0) {
      wispsRef.current = [];
      return;
    }
    const origin = presentedCenter(tubs[0]!, active.id);
    if (!motion) {
      for (const lift of [0.35, 0.7]) {
        const projected = projectPoint3D({ x: origin.x, y: origin.y + lift, z: origin.z }, camera, viewport);
        if (!projected.visible) continue;
        ctx.fillStyle = hexAlpha(colors.ink, 0.14);
        ctx.beginPath();
        ctx.ellipse(projected.x, projected.y, 10, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const wisps = wispsRef.current;
    if (wisps.length < 12 && Math.random() < 0.35) {
      wisps.push({
        x: origin.x + (Math.random() - 0.5) * 0.45,
        y: origin.y + 0.2,
        z: origin.z + (Math.random() - 0.5) * 0.45,
        life: 1,
        seed: Math.random() * Math.PI * 2,
      });
    }
    const next: Wisp[] = [];
    for (const wisp of wisps) {
      const life = wisp.life - 0.008;
      if (life <= 0) continue;
      const point = {
        x: wisp.x + Math.sin(now * 0.001 + wisp.seed) * 0.02,
        y: wisp.y + 0.012,
        z: wisp.z,
      };
      next.push({ ...wisp, ...point, life });
      const projected = projectPoint3D(point, camera, viewport);
      if (!projected.visible) continue;
      ctx.fillStyle = hexAlpha(colors.ink, 0.22 * life);
      ctx.beginPath();
      ctx.ellipse(projected.x, projected.y, 6 + (1 - life) * 10, 4 + (1 - life) * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    wispsRef.current = next;
  }

  return (
    <section
      className="uml-panel overflow-hidden rounded-3xl p-5 sm:p-7"
      data-bot="spatial-house-tour"
      data-house={house}
      data-level={levelId}
    >
      <style>{FRAME_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="uml-kicker">Spatial studio</p>
          <h2 className="mt-1 font-display text-4xl leading-none sm:text-5xl">{model.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{model.intro}</p>
        </div>
        <p className="font-display text-3xl text-[var(--uml-gold)]">Sleeps {model.houseSleeps}</p>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Floors and wings">
        {model.levels.map((item) => {
          const selected = item.id === levelId;
          const capacity = item.id === 'all' ? '' : levelCapacity(item);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-bot={'spatial-level-' + item.id}
              onClick={() => selectLevel(item)}
              className={
                selected
                  ? 'shrink-0 rounded-full bg-[var(--uml-gold)] px-3.5 py-2 text-left text-xs font-semibold text-[var(--uml-gold-ink)]'
                  : 'shrink-0 rounded-full border border-[var(--uml-line)] px-3.5 py-2 text-left text-xs text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
              }
            >
              <span className="block">{item.label}</span>
              {capacity ? <span className="mt-0.5 block text-[10px] uppercase tracking-[0.14em] opacity-80">{capacity}</span> : null}
            </button>
          );
        })}
      </div>
      {level ? <p className="mt-3 max-w-3xl text-sm text-[var(--uml-muted)]">{level.note}</p> : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.85fr)]">
        <div
          ref={stageRef}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onStageKey}
          className={
            'relative h-[28rem] overflow-hidden rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] outline-none touch-none select-none focus-visible:ring-2 focus-visible:ring-[var(--uml-gold)] sm:h-[36rem] ' +
            (dragging ? 'cursor-grabbing' : 'cursor-grab')
          }
          aria-label={'Orbit ' + model.title}
        >
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" role="img" aria-label={model.title + '. ' + model.honestNote} />
          <div className="pointer-events-none absolute inset-0">
            {model.hotspots.map((pin) => {
              const selected = pin.id === hotspot?.id;
              return (
                <button
                  key={pin.id}
                  type="button"
                  data-bot={'spatial-hotspot-' + pin.id}
                  aria-pressed={selected}
                  aria-label={pin.label}
                  ref={(node) => {
                    if (node) pinRefs.current.set(pin.id, node);
                    else pinRefs.current.delete(pin.id);
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => selectHotspot(pin)}
                  className="group pointer-events-auto absolute left-0 top-0"
                >
                  <span className="relative block h-3.5 w-3.5">
                    {selected && !reduced ? (
                      <span className="spatial-pulse absolute inset-0 rounded-full bg-[var(--uml-gold)]" aria-hidden="true" />
                    ) : null}
                    <span
                      className={
                        'absolute inset-0 rounded-full ring-2 ring-[var(--uml-bg)] ' +
                        (selected ? 'bg-[var(--uml-gold)]' : 'bg-[var(--uml-gold)]/80')
                      }
                    />
                    <span
                      className={
                        'absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-2.5 py-1 text-[11px] text-[var(--uml-ink)] shadow-[var(--uml-shadow)] ' +
                        (selected ? 'opacity-100' : 'opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100')
                      }
                    >
                      {pin.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="pointer-events-none absolute right-3 top-3 uml-kicker">Drag to orbit</p>
          <div className="absolute bottom-3 left-3 z-20 flex gap-2" onPointerDown={(event) => event.stopPropagation()}>
            <button type="button" data-bot="spatial-zoom-in" aria-label="Zoom in" onClick={() => nudgeDistance(0.86)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] text-[var(--uml-ink)]">
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" data-bot="spatial-zoom-out" aria-label="Zoom out" onClick={() => nudgeDistance(1.16)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] text-[var(--uml-ink)]">
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" data-bot="spatial-reset-view" aria-label="Reset view" onClick={resetView} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] text-[var(--uml-ink)]">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <aside className="flex min-h-[24rem] flex-col rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/80 p-4" data-bot="spatial-inspection" aria-live="polite">
          <p className="uml-kicker">Room inspection</p>
          <h3 className="mt-1 font-display text-4xl leading-none">{hotspot ? hotspot.label : model.title}</h3>
          {hotspot?.detail ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{hotspot.detail}</p> : null}
          <div className="relative mt-3 aspect-[16/10] overflow-hidden rounded-2xl bg-[var(--uml-bg)]">
            {photo ? (
              <img
                ref={imgRef}
                key={photo.src}
                src={photo.src}
                alt={photo.caption}
                srcSet={sources.srcSet}
                sizes={sources.sizes}
                className={'h-full w-full object-cover ' + (reduced ? '' : 'spatial-frame')}
                draggable={false}
              />
            ) : null}
            {drawing ? <p className="absolute left-3 top-3 rounded-full bg-[var(--uml-card)] px-2.5 py-1 uml-kicker">Published drawing</p> : null}
          </div>
          {photo ? <p className="mt-2 text-sm leading-snug">{photo.caption}</p> : null}
          {photos.length > 1 ? (
            <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              {String((frame % photos.length) + 1) + ' of ' + String(photos.length)}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" data-bot="spatial-room-prev" aria-label="Previous room" onClick={() => stepRoom(-1)} className="inline-flex h-10 items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 text-xs text-[var(--uml-ink)]">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Room
            </button>
            <button
              type="button"
              data-bot="spatial-walkthrough-toggle"
              aria-pressed={playing && !reduced}
              onClick={() => {
                if (reduced) return;
                setPlaying((value) => !value);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--uml-gold)] px-3 text-xs font-semibold text-[var(--uml-gold-ink)]"
            >
              {playing && !reduced ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              {playing && !reduced ? 'Pause' : 'Play'}
            </button>
            <button type="button" data-bot="spatial-room-next" aria-label="Next room" onClick={() => stepRoom(1)} className="inline-flex h-10 items-center gap-1 rounded-full border border-[var(--uml-line)] px-3 text-xs text-[var(--uml-ink)]">
              Room
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {reduced ? <p className="mt-2 text-xs text-[var(--uml-muted)]">Ambient pan is off while motion is reduced.</p> : null}
          {rooms.length > 0 ? (
            <ul className="mt-4 space-y-2 border-t border-[var(--uml-line)] pt-3">
              {rooms.map((room) => (
                <li key={room.name} data-bot="spatial-room-spec">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span>{room.name}</span>
                    <span className="shrink-0 text-xs text-[var(--uml-muted)]">{room.beds}</span>
                  </div>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{room.where}</p>
                  {room.note ? <p className="text-xs text-[var(--uml-muted)]">{room.note}</p> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {highlights.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {highlights.map((item) => (
                <li key={item.title}>
                  <p className="text-sm">{item.title}</p>
                  <p className="text-xs leading-relaxed text-[var(--uml-muted)]">{item.detail}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--uml-muted)]" data-bot="spatial-honest-note">
        {model.honestNote}
      </p>
    </section>
  );
}

function drawFace(ctx: CanvasRenderingContext2D, face: PaintableFace, colors: SpatialPalette) {
  const polygon = face.polygon;
  if (polygon.length < 3) return;
  trace(ctx, polygon);
  ctx.globalAlpha = face.alpha;
  ctx.fillStyle = faceFill(face, colors);
  ctx.fill();
  if (face.windows) drawWindows(ctx, polygon, colors, face.alpha);
  ctx.strokeStyle = hexAlpha(colors.gold, colors.snow ? 0.28 : 0.4);
  ctx.lineWidth = face.kind === 'water' ? 1.25 : 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawWindows(
  ctx: CanvasRenderingContext2D,
  polygon: { x: number; y: number }[],
  colors: SpatialPalette,
  alpha: number,
) {
  if (polygon.length < 4) return;
  ctx.fillStyle = hexAlpha(colors.glacier, 0.55);
  ctx.globalAlpha = alpha;
  for (const pane of [0.16, 0.54]) {
    trace(ctx, [
      bilinear(polygon, pane, 0.28),
      bilinear(polygon, pane + 0.28, 0.28),
      bilinear(polygon, pane + 0.28, 0.74),
      bilinear(polygon, pane, 0.74),
    ]);
    ctx.fill();
  }
}

function drawFire(
  ctx: CanvasRenderingContext2D,
  volumes: readonly SpatialVolume[],
  camera: CameraPose,
  viewport: { width: number; height: number },
  active: { id: string; stack: number },
  colors: SpatialPalette,
  now: number,
  motion: boolean,
) {
  for (const volume of volumes) {
    if (volume.kind !== 'fire' || volumeAlpha(volume, active) < 0.4) continue;
    const center = presentedCenter(volume, active.id);
    const projected = projectPoint3D({ x: center.x, y: center.y + volume.size.y * 0.35, z: center.z }, camera, viewport);
    if (!projected.visible) continue;
    const flicker = motion ? 18 + Math.sin(now * 0.008) * 4 : 18;
    const glow = ctx.createRadialGradient(projected.x, projected.y, 1, projected.x, projected.y, flicker);
    glow.addColorStop(0, hexAlpha(colors.gold, 0.9));
    glow.addColorStop(0.45, hexAlpha(colors.gold, 0.28));
    glow.addColorStop(1, hexAlpha(colors.gold, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(projected.x, projected.y, flicker, 0, Math.PI * 2);
    ctx.fill();
  }
}

function strokeLine(
  ctx: CanvasRenderingContext2D,
  camera: CameraPose,
  viewport: { width: number; height: number },
  a: Vec3,
  b: Vec3,
) {
  const start = projectPoint3D(a, camera, viewport);
  const end = projectPoint3D(b, camera, viewport);
  if (!start.visible || !end.visible) return;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
}

function faceFill(face: PaintableFace, colors: SpatialPalette): string {
  const lit = face.kind === 'fire' || face.kind === 'water' ? 0.72 + face.lit * 0.4 : 0.42 + face.lit * 0.78;
  if (face.kind === 'water') return scaleHex(colors.glacier, lit);
  if (face.kind === 'fire') return scaleHex(colors.gold, lit);
  const row = MATERIALS[face.kind];
  return scaleHex(colors.snow ? row.snow : row.alpine, lit);
}

function trace(ctx: CanvasRenderingContext2D, polygon: { x: number; y: number }[]) {
  const first = polygon[0];
  if (!first) return;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let index = 1; index < polygon.length; index += 1) {
    const point = polygon[index];
    if (!point) continue;
    ctx.lineTo(point.x, point.y);
  }
  ctx.closePath();
}

function bilinear(polygon: { x: number; y: number }[], u: number, v: number): { x: number; y: number } {
  const top = lerp(polygon[0]!, polygon[1]!, u);
  const bottom = lerp(polygon[3]!, polygon[2]!, u);
  return lerp(top, bottom, v);
}

function lerp(a: { x: number; y: number }, b: { x: number; y: number }, t: number): { x: number; y: number } {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function arrived(current: CameraPose, goal: CameraPose): boolean {
  const gap = Math.hypot(current.target.x - goal.target.x, current.target.y - goal.target.y, current.target.z - goal.target.z);
  return Math.abs(shortestAngle(current.yaw, goal.yaw)) < 0.012 && Math.abs(current.pitch - goal.pitch) < 0.012 && Math.abs(current.distance - goal.distance) < 0.08 && gap < 0.08;
}

function zeroPose(): CameraPose {
  return clampCamera({ yaw: 0.6, pitch: 0.6, distance: 18, fov: 0.78, target: { x: 0, y: 1, z: 0 } });
}

type ReactKeyboardEvent = { key: string; preventDefault(): void };

function scaleHex(hex: string, scale: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value * scale)));
  return 'rgb(' + channel(rgb.r) + ', ' + channel(rgb.g) + ', ' + channel(rgb.b) + ')';
}

function hexAlpha(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return 'rgba(0, 0, 0, ' + String(alpha) + ')';
  return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + String(alpha) + ')';
}

function mixHex(base: string, tint: string, amount: number): string {
  const a = parseHex(base);
  const b = parseHex(tint);
  if (!a || !b) return base;
  const channel = (from: number, to: number) => Math.round(from + (to - from) * amount);
  return 'rgb(' + channel(a.r, b.r) + ', ' + channel(a.g, b.g) + ', ' + channel(a.b, b.b) + ')';
}

function parseHex(hex: string): { r: number; g: number; b: number } | null {
  const raw = hex.trim().replace('#', '');
  if (raw.length < 6) return null;
  const value = Number.parseInt(raw.slice(0, 6), 16);
  if (!Number.isFinite(value)) return null;
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}
