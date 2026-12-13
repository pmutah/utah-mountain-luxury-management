/* Preview math is exported for the suite. A second module is outside this screen's file. */
/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Camera, Move } from 'lucide-react';
import { houseGallery, photoSrcSet } from '../lib/house-photos';
import type { HouseId } from '../lib/market/types';
import { HOUSE_LABEL } from '../lib/property-moods';
import { architecturalLabel } from '../lib/welcome-reel';

/**
 * Alpine Pine and Fresh Snow both frame the photograph.
 * html[data-theme="snow"] is the light theme. prefers-reduced-motion keeps the frame still.
 * The camera opens only from the camera button. A declined camera leaves the drag preview.
 */

export type CameraGate = 'button' | 'mount' | 'effect';

export type ArFrame = {
  src: string;
  caption: string;
  srcSet?: string;
  sizes?: string;
  honesty: string | null;
};

export type ArTilt = { x: number; y: number };

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(min, value));
}

export function mayOpenCamera(source: CameraGate): boolean {
  return source === 'button';
}

export function tiltFromOrientation(beta: number | null, gamma: number | null): ArTilt {
  const pitch = typeof beta === 'number' && Number.isFinite(beta) ? beta : 60;
  const roll = typeof gamma === 'number' && Number.isFinite(gamma) ? gamma : 0;
  return { x: clamp(roll / 30, -1, 1), y: clamp((pitch - 60) / 35, -1, 1) };
}

export function tiltFromDrag(dx: number, dy: number, width: number, height: number): ArTilt {
  if (!(width > 0) || !(height > 0)) return { x: 0, y: 0 };
  return { x: clamp(dx / width, -1, 1), y: clamp(dy / height, -1, 1) };
}

export function nudgeTilt(tilt: ArTilt, key: string): ArTilt | null {
  const step = 0.08;
  if (key === 'ArrowRight') return { x: clamp(tilt.x + step, -1, 1), y: tilt.y };
  if (key === 'ArrowLeft') return { x: clamp(tilt.x - step, -1, 1), y: tilt.y };
  if (key === 'ArrowUp') return { x: tilt.x, y: clamp(tilt.y - step, -1, 1) };
  if (key === 'ArrowDown') return { x: tilt.x, y: clamp(tilt.y + step, -1, 1) };
  if (key === 'Home') return { x: 0, y: 0 };
  return null;
}

export function previewFrames(house: HouseId): ArFrame[] {
  return houseGallery(house).map((photo) => ({
    src: photo.src,
    caption: photo.caption,
    ...photoSrcSet(photo.src, '(max-width: 800px) 100vw, 800px'),
    honesty: architecturalLabel(photo.caption),
  }));
}

const AR_CSS = `
[data-bot="ar-property-preview"] { color: var(--uml-ink); background: var(--uml-card); border: 1px solid var(--uml-line); }
html[data-theme="snow"] [data-bot="ar-property-preview"] { box-shadow: 0 18px 40px rgba(28, 43, 39, 0.08); }
[data-bot="ar-property-preview"] .ar-stage { touch-action: none; background-color: var(--uml-surface-2); }
@media (prefers-reduced-motion: reduce) {
  [data-bot="ar-property-preview"] .ar-stage,
  [data-bot="ar-property-preview"] .ar-photo { transition: none !important; animation: none !important; }
}
`;

type MotionState = 'off' | 'live' | 'declined' | 'unavailable';
type CameraState = 'off' | 'live' | 'declined';

export function ArPropertyPreview({ house = 'river' }: { house?: HouseId }) {
  const frames = previewFrames(house);
  const [index, setIndex] = useState(0);
  const [tilt, setTilt] = useState<ArTilt>({ x: 0, y: 0 });
  const [motion, setMotion] = useState<MotionState>('off');
  const [camera, setCamera] = useState<CameraState>('off');
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [seenHouse, setSeenHouse] = useState(house);
  if (house !== seenHouse) {
    setSeenHouse(house);
    setIndex(0);
    setTilt({ x: 0, y: 0 });
    setCamera('off');
    setMotion('off');
  }
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const drag = useRef<{ x: number; y: number; tilt: ArTilt } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frame = frames[index] ?? frames[0];

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setReduced(media.matches);
    media.addEventListener('change', onMotion);
    return () => media.removeEventListener('change', onMotion);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || camera !== 'live') return;
    video.srcObject = stream;
    return () => {
      video.srcObject = null;
    };
  }, [camera]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [house]);

  useEffect(() => {
    if (motion !== 'live') return;
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (reduced) return;
      setTilt(tiltFromOrientation(event.beta, event.gamma));
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [motion, reduced]);

  async function onMotionButton() {
    const ctor = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      setMotion('unavailable');
      return;
    }
    if (typeof ctor.requestPermission === 'function') {
      try {
        const result = await ctor.requestPermission();
        if (result !== 'granted') {
          setMotion('declined');
          return;
        }
      } catch {
        setMotion('declined');
        return;
      }
    }
    setMotion('live');
  }

  async function onCameraButton() {
    if (!mayOpenCamera('button')) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera('declined');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      setCamera('live');
    } catch {
      setCamera('declined');
    }
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = frame ? nudgeTilt(tilt, event.key) : null;
    if (!next) return;
    event.preventDefault();
    setTilt(next);
  }

  if (!frame) return null;
  const position = `${50 + tilt.x * 18}% ${50 + tilt.y * 18}%`;

  return (
    <section data-bot="ar-property-preview" data-themes="alpine-pine fresh-snow" className="rounded-3xl p-5 sm:p-7" aria-label="Spatial preview">
      <style>{AR_CSS}</style>
      <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Spatial preview</p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Alpine Pine and Fresh Snow both hold this frame. Drag to look around, or use phone motion. The camera stays off until you tap it. River House drawings stay labeled as architectural renderings.
      </p>
      <div
        ref={stageRef}
        className="ar-stage relative mt-5 aspect-video overflow-hidden rounded-2xl border border-[var(--uml-line)]"
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, tilt };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          const stage = stageRef.current;
          if (!start || !stage) return;
          const next = tiltFromDrag(event.clientX - start.x, event.clientY - start.y, stage.clientWidth, stage.clientHeight);
          setTilt({ x: clamp(start.tilt.x + next.x, -1, 1), y: clamp(start.tilt.y + next.y, -1, 1) });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        {camera === 'live' ? <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" autoPlay playsInline muted /> : null}
        <img
          src={frame.src}
          srcSet={frame.srcSet}
          sizes={frame.sizes}
          alt={frame.caption}
          className={`ar-photo absolute object-cover ${camera === 'live' ? 'left-[12%] top-[18%] h-[64%] w-[76%] rounded-xl border border-white/70 shadow-2xl' : 'inset-0 h-full w-full'}`}
          style={{ objectPosition: position, transition: reduced ? 'none' : 'object-position 80ms linear' }}
        />
        {frame.honesty ? (
          <p data-bot="ar-rendering-label" className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-white">
            {frame.honesty}
          </p>
        ) : null}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setIndex((value) => (value - 1 + frames.length) % frames.length)} className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
          Previous
        </button>
        <button type="button" onClick={() => setIndex((value) => (value + 1) % frames.length)} className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
          Next
        </button>
        <button type="button" data-bot="ar-motion" onClick={() => void onMotionButton()} className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
          <Move size={16} aria-hidden="true" />
          Use phone motion
        </button>
        <button type="button" data-bot="ar-camera" onClick={() => void onCameraButton()} className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]">
          <Camera size={16} aria-hidden="true" />
          Use camera backdrop
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{frame.caption}</p>
      {motion === 'unavailable' || motion === 'declined' ? <p className="mt-2 text-sm text-[var(--uml-muted)]">No gyroscope reading. Drag the photograph to look around.</p> : null}
      {camera === 'declined' ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Camera stayed off. Drag the frame to look around the photograph.</p> : null}
      {camera === 'live' ? <p className="mt-2 text-sm text-[var(--uml-muted)]">The photograph is a scale overlay on your camera. It is a preview frame, not a measured room.</p> : null}
    </section>
  );
}
