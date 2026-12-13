import { useEffect, useRef, useState } from 'react';
import {
  SOUNDSCAPE_DEFAULT_VOLUME,
  SOUNDSCAPE_PRESETS,
  createSoundscapeEngine,
  type SoundscapeEngine,
  type SoundscapePreset,
} from '../lib/soundscape-engine';

/**
 * A quiet transport for the mountain ambiances. Off until the guest presses play.
 * Colors follow Alpine Pine and html[data-theme="snow"] through the UML tokens.
 */

type MountainSoundscapeProps = {
  className?: string;
  preset?: SoundscapePreset;
};

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);
  return reduced;
}

export function MountainSoundscape({ className, preset: initialPreset = 'provo-river' }: MountainSoundscapeProps) {
  const reduced = usePrefersReducedMotion();
  const engineRef = useRef<SoundscapeEngine | null>(null);
  const [preset, setPreset] = useState<SoundscapePreset>(initialPreset);
  const [volume, setVolumeState] = useState(SOUNDSCAPE_DEFAULT_VOLUME);
  const [playing, setPlaying] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const detail = SOUNDSCAPE_PRESETS.find((item) => item.id === preset)?.detail ?? '';

  useEffect(() => () => engineRef.current?.dispose(), []);

  function engine(): SoundscapeEngine {
    if (!engineRef.current) engineRef.current = createSoundscapeEngine();
    return engineRef.current;
  }

  function toggle() {
    const current = engine();
    if (playing) {
      current.stop();
      setPlaying(false);
      return;
    }
    current.start(preset, volume);
    const heard = current.playing;
    setPlaying(heard);
    setQuiet(!heard);
  }

  function choose(next: SoundscapePreset) {
    setPreset(next);
    if (!playing) return;
    const current = engine();
    current.start(next, volume);
    setPlaying(current.playing);
    setQuiet(!current.playing);
  }

  function onVolume(next: number) {
    setVolumeState(next);
    if (playing) engine().setVolume(next);
  }

  return (
    <div className={className} data-uml="soundscape">
      <style>{`
        @keyframes uml-sound-wave {
          0%, 100% { transform: scaleY(0.3); }
          50% { transform: scaleY(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .uml-sound-bar { animation: none !important; transform: scaleY(0.55) !important; }
        }
      `}</style>
      <div className="inline-flex max-w-full flex-wrap items-center gap-3 rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2 text-[var(--uml-ink)] shadow-[var(--uml-shadow)]">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={playing}
          aria-label={playing ? 'Pause ambiance' : 'Play ambiance'}
          className={`flex h-9 w-9 items-center justify-center rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
            playing ? 'border-[var(--uml-gold)] text-[var(--uml-gold)]' : 'border-[var(--uml-line)]'
          }`}
        >
          {playing ? (
            <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
              <path d="M2.5 1.5h2.2v9H2.5zm4.8 0h2.2v9H7.3z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 12 12" className="ml-0.5 h-3 w-3" aria-hidden="true">
              <path d="M3 1.5v9l8-4.5-8-4.5Z" fill="currentColor" />
            </svg>
          )}
          <span className="sr-only">{playing ? 'Pause' : 'Play'}</span>
        </button>

        <span className="flex h-4 w-5 items-end justify-between" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((index) => (
            <span
              key={index}
              className="uml-sound-bar block w-px bg-[var(--uml-gold)]"
              style={{
                height: '1rem',
                transformOrigin: 'bottom',
                animation: playing && !reduced ? `uml-sound-wave 1.15s ease-in-out ${index * 0.12}s infinite` : 'none',
                transform: playing && !reduced ? undefined : `scaleY(${0.35 + (index % 3) * 0.12})`,
              }}
            />
          ))}
        </span>

        <div
          role="radiogroup"
          aria-label={SOUNDSCAPE_PRESETS.map((item) => item.label).join(' · ')}
          aria-orientation="horizontal"
          className="flex flex-wrap items-center gap-1"
          onKeyDown={(event) => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            event.preventDefault();
            const ids = SOUNDSCAPE_PRESETS.map((item) => item.id);
            const index = ids.indexOf(preset);
            const delta = event.key === 'ArrowRight' ? 1 : -1;
            const next = ids[(index + delta + ids.length) % ids.length];
            if (next) choose(next);
          }}
        >
          {SOUNDSCAPE_PRESETS.map((item) => {
            const selected = item.id === preset;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(item.id)}
                className={`rounded-full px-3 py-1 text-[10px] tracking-[0.16em] uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
                  selected ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'text-[var(--uml-muted)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2">
          <span className="sr-only">Volume</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(volume * 100)}
            aria-label="Volume"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(volume * 100)}
            className="h-1 w-24 cursor-pointer accent-[var(--uml-gold)]"
            onChange={(event) => onVolume(Number(event.target.value) / 100)}
          />
        </label>
        <p className="text-[10px] tracking-[0.18em] text-[var(--uml-muted)] uppercase">{detail}</p>
      </div>
      {quiet ? (
        <p className="mt-2 text-[10px] tracking-[0.16em] text-[var(--uml-muted)] uppercase">Sound rests on this browser.</p>
      ) : null}
    </div>
  );
}
