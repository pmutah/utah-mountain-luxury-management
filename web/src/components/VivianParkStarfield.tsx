import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { HouseId } from '../lib/market/types';
import { denverToday } from '../lib/market/dates';
import {
  CONSTELLATIONS,
  FIELD_STARS,
  NIGHT_SLIDER_MINUTES,
  azimuthToDirection,
  equatorialToHorizontal,
  formatNightClock,
  formatSidereal,
  nightSliderHour,
  projectNightSky,
  seasonalAim,
  shortestAzimuthDelta,
  wrapDegrees,
  type NightSky,
  type PlacedConstellation,
} from '../lib/night-sky';

const GOLD = '#e6d7a8';
const INK = '#f3e6c4';
const AMBER = '#ffb089';
const NAVY = '#070b14';
const FOV = 112;
const LANDMARKS = new Set([
  'sirius',
  'betelgeuse',
  'rigel',
  'vega',
  'deneb',
  'altair',
  'antares',
  'polaris',
  'arcturus',
  'capella',
  'procyon',
  'aldebaran',
  'regulus',
  'spica',
  'pleiades',
]);

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

type LiveScene = {
  sky: NightSky | null;
  panAz: number;
  panAlt: number;
  showLines: boolean;
  showMilky: boolean;
  hotTub: boolean;
  selectedId: string | null;
  reduced: boolean;
  twinkle: number;
  house: HouseId;
};

type ScreenPoint = { x: number; y: number; visible: boolean };

type Dome = {
  width: number;
  height: number;
  azimuth: number;
  altitude: number;
};

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function formatTripDate(iso: string): string {
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const name = MONTHS[month - 1];
  if (!name || !Number.isInteger(day)) return iso;
  return name + ' ' + String(day) + ', ' + iso.slice(0, 4);
}

function titleFor(house: HouseId): string {
  if (house === 'river') return 'Vivian Park Observatory';
  if (house === 'ranch') return 'Lindon Ranch Observatory';
  return 'Lindon Observatory';
}

function initialNight(date: string | undefined): string {
  return date && date.length === 10 ? date : denverToday();
}

function aimFacing(iso: string): string {
  return azimuthToDirection(seasonalAim(iso).azimuth);
}

function altitudePhrase(altitude: number, above: boolean): string {
  if (!above || altitude <= 0) return 'Below the canyon rim';
  const rounded = String(Math.round(altitude));
  if (altitude >= 60) return 'Overhead · ' + rounded + '° up';
  if (altitude >= 35) return 'High · ' + rounded + '° up';
  if (altitude >= 15) return 'Climbing · ' + rounded + '° up';
  return 'On the ridge · ' + rounded + '° up';
}

function ridgeAltitude(azimuth: number): number {
  const bump = (target: number, width: number, height: number) => {
    const delta = Math.abs(shortestAzimuthDelta(azimuth, target));
    const x = delta / width;
    return height * Math.exp(-x * x);
  };
  return (
    2.6 +
    bump(8, 24, 18) +
    bump(72, 16, 10.5) +
    bump(286, 16, 11.5) +
    bump(188, 36, 3.4)
  );
}

function horizontalVector(azimuth: number, altitude: number): [number, number, number] {
  const az = azimuth * (Math.PI / 180);
  const alt = altitude * (Math.PI / 180);
  const cosAlt = Math.cos(alt);
  return [cosAlt * Math.sin(az), cosAlt * Math.cos(az), Math.sin(alt)];
}

function projectDome(azimuth: number, altitude: number, dome: Dome): ScreenPoint {
  const star = horizontalVector(azimuth, altitude);
  const forward = horizontalVector(dome.azimuth, dome.altitude);
  let rightX = forward[1];
  let rightY = -forward[0];
  const rightLen = Math.hypot(rightX, rightY) || 1;
  rightX /= rightLen;
  rightY /= rightLen;
  const rightZ = 0;
  const upX = rightY * forward[2] - rightZ * forward[1];
  const upY = rightZ * forward[0] - rightX * forward[2];
  const upZ = rightX * forward[1] - rightY * forward[0];
  const dotForward = star[0] * forward[0] + star[1] * forward[1] + star[2] * forward[2];
  if (dotForward <= 0.05) return { x: 0, y: 0, visible: false };
  const dotRight = star[0] * rightX + star[1] * rightY + star[2] * rightZ;
  const dotUp = star[0] * upX + star[1] * upY + star[2] * upZ;
  const scale = (dome.width * 0.48) / Math.tan((FOV * Math.PI) / 360);
  return {
    x: dome.width * 0.5 + (dotRight / dotForward) * scale,
    y: dome.height * 0.48 - (dotUp / dotForward) * scale,
    visible: true,
  };
}

function domeFrom(scene: LiveScene, width: number, height: number): Dome | null {
  if (!scene.sky) return null;
  const aim = seasonalAim(scene.sky.date);
  return {
    width,
    height,
    azimuth: wrapDegrees(aim.azimuth + scene.panAz),
    altitude: clamp(aim.altitude + scene.panAlt, 8, 78),
  };
}

function starRadius(magnitude: number): number {
  return clamp(3.15 - magnitude * 0.62, 0.35, 4.4);
}

function paintSky(
  ctx: CanvasRenderingContext2D,
  cssWidth: number,
  cssHeight: number,
  scene: LiveScene,
): Dome | null {
  const dome = domeFrom(scene, cssWidth, cssHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const canvas = ctx.canvas;
  const pixelWidth = Math.max(1, Math.floor(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.floor(cssHeight * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const sky = ctx.createLinearGradient(0, 0, 0, cssHeight);
  sky.addColorStop(0, '#02030c');
  sky.addColorStop(0.42, '#0a1433');
  sky.addColorStop(0.72, '#14102a');
  sky.addColorStop(1, '#1a120e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const airglow = ctx.createLinearGradient(0, cssHeight * 0.62, 0, cssHeight);
  airglow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  airglow.addColorStop(1, 'rgba(62, 48, 78, 0.35)');
  ctx.fillStyle = airglow;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  if (!dome || !scene.sky) return dome;
  const relief = scene.house === 'river' ? 1 : 0.62;
  const starById = new Map(scene.sky.stars.map((entry) => [entry.id, entry]));

  if (scene.showMilky && scene.sky.milkyWay.contrast > 0.04) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(186, 198, 255, 0.45)';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = 'rgba(214, 220, 255, ' + String(0.05 + scene.sky.milkyWay.contrast * 0.16) + ')';
    ctx.lineWidth = 34 + scene.sky.milkyWay.contrast * 28;
    ctx.beginPath();
    let drawing = false;
    for (const point of scene.sky.milkyWay.band) {
      if (point.altitudeDeg < -4) {
        drawing = false;
        continue;
      }
      const projected = projectDome(point.azimuthDeg, point.altitudeDeg, dome);
      if (!projected.visible || projected.x < -80 || projected.x > cssWidth + 80) {
        drawing = false;
        continue;
      }
      if (!drawing) {
        ctx.moveTo(projected.x, projected.y);
        drawing = true;
      } else ctx.lineTo(projected.x, projected.y);
    }
    ctx.stroke();
    ctx.restore();

    if (scene.sky.milkyWay.coreAbove) {
      const core = projectDome(scene.sky.milkyWay.coreAzimuth, scene.sky.milkyWay.coreAltitude, dome);
      if (core.visible) {
        const glow = ctx.createRadialGradient(core.x, core.y, 0, core.x, core.y, 110);
        const strength = scene.sky.milkyWay.contrast;
        glow.addColorStop(0, 'rgba(255, 236, 214, ' + String(0.22 * strength + 0.05) + ')');
        glow.addColorStop(0.35, 'rgba(176, 186, 255, ' + String(0.16 * strength) + ')');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(core.x, core.y, 110, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const time = scene.reduced ? 0 : scene.twinkle;
  for (let index = 0; index < FIELD_STARS.length; index += 1) {
    const field = FIELD_STARS[index];
    if (!field) continue;
    const horizontal = equatorialToHorizontal(
      field.raDeg,
      field.decDeg,
      scene.sky.lstDegrees,
      scene.sky.latitude,
    );
    if (horizontal.altitudeDeg < 1) continue;
    const projected = projectDome(horizontal.azimuthDeg, horizontal.altitudeDeg, dome);
    if (!projected.visible) continue;
    if (projected.x < -4 || projected.y < -4 || projected.x > cssWidth + 4 || projected.y > cssHeight + 4) continue;
    const flicker = scene.reduced ? 0.7 : 0.55 + 0.45 * Math.sin(time * (1.1 + (index % 7) * 0.13) + index);
    const horizonDim = clamp(0.35 + horizontal.altitudeDeg / 28, 0.35, 1);
    ctx.globalAlpha = clamp(flicker * horizonDim * (0.85 - field.magnitude * 0.08), 0.08, 0.7);
    ctx.fillStyle = '#d5def8';
    ctx.beginPath();
    ctx.arc(projected.x, projected.y, field.magnitude > 5.6 ? 0.45 : 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (scene.showLines) {
    ctx.save();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = 'rgba(230, 215, 168, 0.72)';
    for (const figure of CONSTELLATIONS) {
      const selected = figure.id === scene.selectedId;
      ctx.strokeStyle = selected ? 'rgba(255, 236, 196, 0.95)' : 'rgba(230, 215, 168, 0.62)';
      ctx.lineWidth = selected ? 1.7 : 1.05;
      ctx.beginPath();
      for (const [fromId, toId] of figure.lines) {
        const from = starById.get(fromId);
        const to = starById.get(toId);
        if (!from || !to || from.altitudeDeg < -1 || to.altitudeDeg < -1) continue;
        const a = projectDome(from.azimuthDeg, from.altitudeDeg, dome);
        const b = projectDome(to.azimuthDeg, to.altitudeDeg, dome);
        if (!a.visible || !b.visible) continue;
        if (Math.hypot(b.x - a.x, b.y - a.y) > cssWidth * 0.72) continue;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  const named = [...scene.sky.stars].sort((a, b) => b.magnitude - a.magnitude);
  for (let index = 0; index < named.length; index += 1) {
    const entry = named[index];
    if (!entry || entry.altitudeDeg < 0) continue;
    const projected = projectDome(entry.azimuthDeg, entry.altitudeDeg, dome);
    if (!projected.visible) continue;
    if (projected.x < -20 || projected.y < -20 || projected.x > cssWidth + 20 || projected.y > cssHeight + 20) continue;
    const radius = starRadius(entry.magnitude);
    const flicker = scene.reduced
      ? 1
      : 0.78 + (entry.magnitude < 1.6 ? 0.22 : 0.08) * Math.sin(time * (1.6 + (index % 5) * 0.2) + index * 1.3);
    const horizonDim = clamp(0.42 + entry.altitudeDeg / 22, 0.42, 1);
    const alpha = clamp(flicker * horizonDim, 0.35, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.33;
    ctx.fillStyle = entry.color;
    ctx.beginPath();
    ctx.arc(projected.x, projected.y, radius * 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(projected.x, projected.y, radius, 0, Math.PI * 2);
    ctx.fill();
    if (entry.magnitude < 0.9) {
      const spike = radius * 7;
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = entry.color;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(projected.x - spike, projected.y);
      ctx.lineTo(projected.x + spike, projected.y);
      ctx.moveTo(projected.x, projected.y - spike);
      ctx.lineTo(projected.x, projected.y + spike);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.font = '600 15px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 6;
  if (scene.showLines) {
    for (const figure of scene.sky.constellations) {
      if (!figure.aboveHorizon) continue;
      const projected = projectDome(figure.centroidAzimuth, figure.centroidAltitude, dome);
      if (!projected.visible) continue;
      if (projected.y < 16 || projected.y > cssHeight - 24) continue;
      ctx.fillStyle = figure.id === scene.selectedId ? '#fff6dd' : GOLD;
      ctx.fillText(figure.name, projected.x, projected.y - 12);
    }
  }
  ctx.font = '500 12px "Cormorant Garamond", Georgia, serif';
  for (const entry of scene.sky.stars) {
    if (!LANDMARKS.has(entry.id) || entry.altitudeDeg < 2) continue;
    if (!scene.showLines && entry.id !== 'polaris') continue;
    const projected = projectDome(entry.azimuthDeg, entry.altitudeDeg, dome);
    if (!projected.visible) continue;
    ctx.fillStyle = entry.id === 'polaris' ? '#fff8e8' : 'rgba(243, 230, 196, 0.88)';
    ctx.fillText(entry.name, projected.x, projected.y - starRadius(entry.magnitude) - 7);
  }
  ctx.restore();

  drawRidges(ctx, dome, relief, scene.sky.moon.illuminationPct);
  drawCompass(ctx, dome, relief);

  if (scene.hotTub) {
    const tub = ctx.createRadialGradient(cssWidth * 0.5, cssHeight * 1.02, 8, cssWidth * 0.5, cssHeight, cssWidth * 0.34);
    tub.addColorStop(0, 'rgba(255, 150, 70, 0.62)');
    tub.addColorStop(0.28, 'rgba(160, 42, 18, 0.28)');
    tub.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tub;
    ctx.fillRect(0, cssHeight * 0.62, cssWidth, cssHeight * 0.38);
    if (!scene.reduced) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 186, 140, 0.35)';
      ctx.lineWidth = 1.2;
      for (let plume = 0; plume < 3; plume += 1) {
        ctx.beginPath();
        const baseX = cssWidth * (0.42 + plume * 0.08);
        for (let step = 0; step <= 16; step += 1) {
          const y = cssHeight * 0.9 - step * 4.2;
          const x = baseX + Math.sin(time * 1.4 + step * 0.45 + plume) * (4 + step * 0.35);
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    const vignette = ctx.createRadialGradient(
      cssWidth * 0.5,
      cssHeight * 0.4,
      cssWidth * 0.2,
      cssWidth * 0.5,
      cssHeight * 0.45,
      cssWidth * 0.75,
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(90, 18, 8, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, cssWidth, cssHeight);
  }

  return dome;
}

function drawRidges(
  ctx: CanvasRenderingContext2D,
  dome: Dome,
  relief: number,
  illuminationPct: number,
): void {
  const trace = (scale: number) => {
    const points: ScreenPoint[] = [];
    for (let azimuth = dome.azimuth - 78; azimuth <= dome.azimuth + 78; azimuth += 2.5) {
      const altitude = ridgeAltitude(azimuth) * scale * relief;
      const projected = projectDome(azimuth, altitude, dome);
      if (!projected.visible) continue;
      points.push(projected);
    }
    return points;
  };
  const fillRidge = (points: ScreenPoint[], top: string, bottom: string) => {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(0, dome.height);
    ctx.lineTo(points[0]!.x, dome.height);
    for (const point of points) ctx.lineTo(point.x, point.y);
    const last = points[points.length - 1]!;
    ctx.lineTo(last.x, dome.height);
    ctx.lineTo(dome.width, dome.height);
    ctx.closePath();
    const shade = ctx.createLinearGradient(0, dome.height * 0.45, 0, dome.height);
    shade.addColorStop(0, top);
    shade.addColorStop(1, bottom);
    ctx.fillStyle = shade;
    ctx.fill();
    return;
  };
  fillRidge(trace(1), '#1c2433', '#07080d');
  fillRidge(trace(0.42), '#10141d', '#05060a');

  ctx.beginPath();
  let snowing = false;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = illuminationPct > 45 ? 'rgba(226, 234, 245, 0.7)' : 'rgba(186, 198, 214, 0.28)';
  for (let azimuth = dome.azimuth - 78; azimuth <= dome.azimuth + 78; azimuth += 2.5) {
    if (Math.abs(shortestAzimuthDelta(azimuth, 8)) > 32) {
      snowing = false;
      continue;
    }
    const projected = projectDome(azimuth, ridgeAltitude(azimuth) * relief, dome);
    if (!projected.visible) {
      snowing = false;
      continue;
    }
    if (!snowing) {
      ctx.moveTo(projected.x, projected.y);
      snowing = true;
    } else ctx.lineTo(projected.x, projected.y);
  }
  ctx.stroke();
}

function drawCompass(ctx: CanvasRenderingContext2D, dome: Dome, relief: number): void {
  const marks: Array<[number, string]> = [
    [0, 'N'],
    [45, 'NE'],
    [90, 'E'],
    [135, 'SE'],
    [180, 'S'],
    [225, 'SW'],
    [270, 'W'],
    [315, 'NW'],
  ];
  ctx.save();
  ctx.font = '600 11px Outfit, ui-sans-serif, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  for (const [azimuth, label] of marks) {
    const projected = projectDome(azimuth, ridgeAltitude(azimuth) * relief + 4.2, dome);
    if (!projected.visible) continue;
    if (projected.x < 16 || projected.x > dome.width - 16 || projected.y < 12 || projected.y > dome.height - 8) continue;
    ctx.fillText(label, projected.x, projected.y);
  }
  const peak = projectDome(8, ridgeAltitude(8) * relief + 6, dome);
  if (peak.visible && peak.x > 24 && peak.x < dome.width - 24 && peak.y > 18 && peak.y < dome.height - 12) {
    ctx.font = '600 13px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = 'rgba(230, 215, 168, 0.78)';
    ctx.fillText('Timpanogos', peak.x, peak.y);
  }
  ctx.restore();
}

function hitConstellation(scene: LiveScene, dome: Dome, x: number, y: number): string | null {
  if (!scene.sky) return null;
  let bestId: string | null = null;
  let best = 46;
  for (const figure of scene.sky.constellations) {
    if (!figure.aboveHorizon) continue;
    const projected = projectDome(figure.centroidAzimuth, figure.centroidAltitude, dome);
    if (!projected.visible) continue;
    const distance = Math.hypot(projected.x - x, projected.y - y);
    if (distance < best) {
      best = distance;
      bestId = figure.id;
    }
  }
  return bestId;
}

export function VivianParkStarfield({
  house = 'river',
  date,
}: {
  house?: HouseId;
  date?: string;
}) {
  const [night, setNight] = useState(() => initialNight(date));
  const [minuteIndex, setMinuteIndex] = useState(90);
  const [showLines, setShowLines] = useState(true);
  const [showMilky, setShowMilky] = useState(true);
  const [hotTub, setHotTub] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [sizeTick, setSizeTick] = useState(0);
  const [facing, setFacing] = useState(() => aimFacing(initialNight(date)));
  const [trackedDate, setTrackedDate] = useState(date);
  const [trackedNight, setTrackedNight] = useState(() => initialNight(date));

  if (date !== trackedDate) {
    setTrackedDate(date);
    if (date && date.length === 10) setNight(date);
  }
  if (night !== trackedNight) {
    setTrackedNight(night);
    setFacing(aimFacing(night));
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const live = useRef<LiveScene>({
    sky: null,
    panAz: 0,
    panAlt: 0,
    showLines: true,
    showMilky: true,
    hotTub: false,
    selectedId: null,
    reduced: false,
    twinkle: 0,
    house,
  });

  const hour = nightSliderHour(minuteIndex);
  const sky = projectNightSky(night, hour, house);

  useEffect(() => {
    live.current.panAz = 0;
    live.current.panAlt = 0;
  }, [night]);

  useEffect(() => {
    live.current.sky = sky;
    live.current.showLines = showLines;
    live.current.showMilky = showMilky;
    live.current.hotTub = hotTub;
    live.current.selectedId = selectedId;
    live.current.reduced = reduced;
    live.current.house = house;
  }, [sky, showLines, showMilky, hotTub, selectedId, reduced, house]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => {
      setSizeTick((value) => value + 1);
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const frame = () => {
      const width = wrap.clientWidth;
      const height = wrap.clientHeight;
      if (width < 2 || height < 2) return;
      paintSky(ctx, width, height, live.current);
    };
    frame();
    if (reduced) return;
    let handle = 0;
    let stopped = false;
    const loop = (now: number) => {
      if (stopped) return;
      live.current.twinkle = now / 1000;
      frame();
      handle = requestAnimationFrame(loop);
    };
    handle = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(handle);
    };
  }, [reduced, sizeTick, night, minuteIndex, house, showLines, showMilky, hotTub, selectedId]);

  const repaint = () => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !wrap || !ctx) return;
    paintSky(ctx, wrap.clientWidth, wrap.clientHeight, live.current);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const wrap = wrapRef.current;
    if (!drag || !wrap) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const width = Math.max(wrap.clientWidth, 1);
    const height = Math.max(wrap.clientHeight, 1);
    live.current.panAz -= dx * (FOV / width);
    live.current.panAlt = clamp(live.current.panAlt + dy * ((FOV * 0.62) / height), -28, 36);
    const nextFacing = azimuthToDirection(wrapDegrees(seasonalAim(night).azimuth + live.current.panAz));
    setFacing((current) => (current === nextFacing ? current : nextFacing));
    repaint();
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved || !sky) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dome = domeFrom(live.current, rect.width, rect.height);
    if (!dome) return;
    const hit = hitConstellation(live.current, dome, event.clientX - rect.left, event.clientY - rect.top);
    if (hit) setSelectedId(hit);
  };

  const active: PlacedConstellation | null =
    sky?.constellations.find((figure) => figure.id === selectedId) ?? null;
  const visible = sky ? sky.constellations.filter((figure) => figure.aboveHorizon) : [];
  visible.sort((a, b) => b.centroidAltitude - a.centroidAltitude);

  const accent = hotTub ? AMBER : GOLD;
  const ink = hotTub ? '#ffd2bc' : INK;
  const skyLabel = sky
    ? 'Night sky over ' +
      sky.placeLabel +
      ' at ' +
      formatNightClock(hour) +
      '. Dark sky ' +
      String(sky.darkSky.score) +
      ' out of 10.'
    : 'Night sky observatory';

  const toggleClass = (on: boolean) =>
    on
      ? 'rounded-full border px-3 py-1.5 text-xs tracking-wide'
      : 'rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs tracking-wide text-[#cbbd9a]';

  return (
    <section
      data-bot="vivian-park-starfield"
      data-house={house}
      data-hour={hour.toFixed(2)}
      data-dark-sky={sky ? String(sky.darkSky.score) : ''}
      data-hot-tub={hotTub ? 'on' : 'off'}
      data-constellation={selectedId ?? ''}
      aria-label="Vivian Park night sky observatory"
      className="overflow-hidden rounded-3xl border shadow-[0_24px_70px_rgba(0,0,0,0.45)]"
      style={{
        background: NAVY,
        borderColor: 'var(--uml-line)',
        color: ink,
        colorScheme: 'dark',
        fontFamily: 'Outfit, ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <header className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5 sm:px-7">
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: hotTub ? accent : 'var(--uml-gold)' }}>
            Wasatch night sky
          </p>
          <h2
            className="mt-1 text-4xl leading-none sm:text-5xl"
            style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', color: '#f7edd4', fontWeight: 500 }}
          >
            {titleFor(house)}
          </h2>
          <p className="mt-2 text-sm" style={{ color: '#c9b98a' }}>
            {sky ? sky.placeLabel : 'Utah Valley'}
            {' · '}
            {formatTripDate(night)}
            {' · '}
            {formatNightClock(hour)}
          </p>
        </div>
        {sky ? (
          <div className="min-w-[180px] text-right">
            <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: accent }}>
              {sky.darkSky.label}
            </p>
            <p
              className="text-4xl leading-none"
              style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', color: '#f7edd4' }}
              data-bot="vivian-park-starfield-score"
            >
              {sky.darkSky.score.toFixed(1)}
              <span className="text-lg"> / 10</span>
            </p>
            <div className="mt-2 ml-auto h-1 w-36 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full"
                style={{ width: String((sky.darkSky.score / 10) * 100) + '%', background: accent }}
              />
            </div>
          </div>
        ) : null}
      </header>

      <div
        ref={wrapRef}
        className="relative mx-4 mt-4 h-[420px] overflow-hidden rounded-2xl sm:mx-6 sm:h-[540px]"
        style={{ background: '#05070f', touchAction: 'none' }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={skyLabel}
          data-bot="vivian-park-starfield-canvas"
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        />
        <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] uppercase tracking-[0.18em]" style={{ color: accent }}>
          {'Facing ' + facing}
        </div>
        <div className="pointer-events-none absolute right-3 top-3 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] tracking-[0.14em]" style={{ color: '#d9ccaa' }}>
          {sky ? 'LST ' + formatSidereal(sky.lstHours) : ''}
        </div>
      </div>

      <div className="space-y-4 px-5 py-5 sm:px-7">
        <div>
          <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-[0.18em]" style={{ color: '#cbbd9a' }}>
            <span>{formatNightClock(nightSliderHour(0))}</span>
            <span data-bot="vivian-park-starfield-clock" style={{ color: accent }}>
              {formatNightClock(hour)}
            </span>
            <span>{formatNightClock(nightSliderHour(NIGHT_SLIDER_MINUTES))}</span>
          </div>
          <label className="sr-only" htmlFor="vivian-park-night-hour">
            Night time from 8:30 PM to 2:30 AM
          </label>
          <input
            id="vivian-park-night-hour"
            data-bot="vivian-park-starfield-hour"
            type="range"
            min={0}
            max={NIGHT_SLIDER_MINUTES}
            step={1}
            value={minuteIndex}
            aria-valuetext={formatNightClock(hour)}
            onChange={(event) => setMinuteIndex(Number(event.target.value))}
            className="w-full"
            style={{ accentColor: accent }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-bot="vivian-park-starfield-lines"
            aria-pressed={showLines}
            onClick={() => setShowLines((value) => !value)}
            className={toggleClass(showLines)}
            style={showLines ? { borderColor: accent, color: accent, background: 'rgba(230, 215, 168, 0.08)' } : undefined}
          >
            Constellation lines & names
          </button>
          <button
            type="button"
            data-bot="vivian-park-starfield-milky"
            aria-pressed={showMilky}
            onClick={() => setShowMilky((value) => !value)}
            className={toggleClass(showMilky)}
            style={showMilky ? { borderColor: accent, color: accent, background: 'rgba(230, 215, 168, 0.08)' } : undefined}
          >
            Milky Way core glow
          </button>
          <button
            type="button"
            data-bot="vivian-park-starfield-hottub"
            aria-pressed={hotTub}
            onClick={() => setHotTub((value) => !value)}
            className={toggleClass(hotTub)}
            style={hotTub ? { borderColor: AMBER, color: AMBER, background: 'rgba(255, 120, 60, 0.12)' } : undefined}
          >
            Hot-tub stargazing
          </button>
          <button
            type="button"
            data-bot="vivian-park-starfield-reset"
            onClick={() => {
              live.current.panAz = 0;
              live.current.panAlt = 0;
              setFacing(aimFacing(night));
              repaint();
            }}
            className="rounded-full border border-white/15 px-3 py-1.5 text-xs tracking-wide"
            style={{ color: '#cbbd9a' }}
          >
            Reset view
          </button>
          <label className="ml-auto flex items-center gap-2 text-xs" style={{ color: '#cbbd9a' }}>
            <span className="uppercase tracking-[0.16em]">Trip night</span>
            <input
              type="date"
              data-bot="vivian-park-starfield-date"
              value={night}
              onChange={(event) => {
                const next = event.target.value;
                if (next.length !== 10) return;
                live.current.panAz = 0;
                live.current.panAlt = 0;
                setFacing(aimFacing(next));
                setNight(next);
              }}
              className="rounded-lg border border-white/15 bg-[#101828] px-2 py-1"
              style={{ color: ink, colorScheme: 'dark' }}
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2" data-bot="vivian-park-starfield-pills">
          {visible.map((figure) => {
            const on = figure.id === selectedId;
            return (
              <button
                key={figure.id}
                type="button"
                data-bot={'vivian-park-constellation-' + figure.id}
                aria-pressed={on}
                onClick={() => setSelectedId(on ? null : figure.id)}
                className="rounded-full border px-3 py-1 text-left text-xs"
                style={{
                  borderColor: on ? accent : 'rgba(255,255,255,0.14)',
                  color: on ? '#1a1408' : ink,
                  background: on ? accent : 'rgba(255,255,255,0.04)',
                }}
              >
                {figure.name + ' · ' + figure.direction}
              </button>
            );
          })}
        </div>

        <article
          data-bot="vivian-park-starfield-detail"
          className="rounded-2xl border border-white/10 px-4 py-4"
          style={{ background: hotTub ? '#1a0d0a' : '#0c1222' }}
          aria-live="polite"
        >
          {active ? (
            <>
              <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: accent }}>
                {active.season + ' · best view ' + active.direction}
              </p>
              <h3
                className="mt-1 text-3xl"
                style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', color: '#f7edd4', fontWeight: 500 }}
              >
                {active.name}
              </h3>
              <p className="mt-1 text-sm" style={{ color: accent }}>
                {altitudePhrase(active.centroidAltitude, active.aboveHorizon)}
                {' · '}
                {formatNightClock(hour)}
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed" style={{ color: ink }}>
                {active.story}
              </p>
            </>
          ) : (
            <p className="text-sm leading-relaxed" style={{ color: '#d9ccaa' }}>
              Drag the dome to pan Mount Timpanogos and the canyon walls. Scrub the night and the figures arc over the ridge. Tap a constellation to read its direction.
            </p>
          )}
        </article>

        {sky ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-3" data-bot="vivian-park-starfield-facts">
            <div>
              <dt className="text-[11px] uppercase tracking-[0.16em]" style={{ color: '#b5a684' }}>
                Stargazing starts
              </dt>
              <dd style={{ color: ink }}>{sky.stargazingStart}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.16em]" style={{ color: '#b5a684' }}>
                Moon
              </dt>
              <dd style={{ color: ink }}>
                {sky.moon.name + ' · ' + String(sky.moon.illuminationPct) + '% lit'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.16em]" style={{ color: '#b5a684' }}>
                {'Bortle ' + String(sky.darkSky.bortle)}
              </dt>
              <dd style={{ color: ink }}>{sky.darkSky.siteNote}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm" style={{ color: '#d9ccaa' }}>
            That date is not on the calendar.
          </p>
        )}
      </div>
    </section>
  );
}
