import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { HouseId } from '../lib/market/types';
import {
  DAYLIGHT_GRADE,
  EVENT_MODES,
  HONEST_NOTE,
  HOUSE_LABEL,
  SEASONAL_MOODS,
  SHOWCASE_SPACES,
  SPLIT_PRESETS,
  TWILIGHT_GRADE,
  capacityLine,
  clampSplit,
  defaultEventMode,
  defaultSeason,
  eventSetup,
  nudgeSplit,
  showcasePhoto,
  spaceNote,
  type EventModeId,
  type SeasonId,
  type ShowcaseSpaceId,
} from '../lib/virtual-staging';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * The photograph grades stay on the picture. Chrome uses the theme tokens.
 */
const STUDIO_CSS = `
/* Alpine Pine: dark tokens on :root. Fresh Snow: light tokens on html[data-theme="snow"]. */
[data-bot="virtual-staging-studio"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="virtual-staging-studio"] .vss-handle {
  box-shadow: 0 10px 28px rgba(28, 43, 39, 0.16);
}
:root:not([data-theme="snow"]) [data-bot="virtual-staging-studio"] .vss-handle {
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
}
[data-bot="virtual-staging-studio"] .vss-curtain {
  transition: clip-path 180ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="virtual-staging-studio"] .vss-curtain,
  [data-bot="virtual-staging-studio"] .vss-glow,
  [data-bot="virtual-staging-studio"] .vss-pin,
  [data-bot="virtual-staging-studio"] .vss-handle {
    transition: none !important;
    animation: none !important;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

export function VirtualStagingStudio({ house }: { house: HouseId }) {
  const uid = useId().replace(/:/g, '');
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [trackedHouse, setTrackedHouse] = useState(house);
  const [space, setSpace] = useState<ShowcaseSpaceId>('exterior');
  const [mode, setMode] = useState<EventModeId>(defaultEventMode(house));
  const [season, setSeason] = useState<SeasonId>(defaultSeason(house));
  const [split, setSplit] = useState(50);
  const [pinId, setPinId] = useState<string | null>(null);

  if (house !== trackedHouse) {
    setTrackedHouse(house);
    setSpace('exterior');
    setMode(defaultEventMode(house));
    setSeason(defaultSeason(house));
    setPinId(null);
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  const shot = showcasePhoto(house, space);
  const setup = eventSetup(house, mode);
  const mood = SEASONAL_MOODS.find((item) => item.id === season) ?? SEASONAL_MOODS[0];
  const note = spaceNote(house, space, shot.match);
  const activePin = setup.pins.find((item) => item.id === pinId) ?? setup.pins[0] ?? null;
  const dayGrad = `vss-day-${uid}`;
  const nightGrad = `vss-night-${uid}`;
  const hearthGrad = `vss-hearth-${uid}`;
  const spaceTabId = `${uid}-space-${space}`;

  function moveTo(clientX: number) {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0) return;
    setSplit(clampSplit(((clientX - rect.left) / rect.width) * 100));
  }

  function beginDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest('[data-staging-pin]')) return;
    draggingRef.current = true;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  }

  function dragSplit(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    moveTo(event.clientX);
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = false;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function onSplitKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    const next = nudgeSplit(split, event.key);
    if (next == null) return;
    event.preventDefault();
    setSplit(next);
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="virtual-staging-studio"
      data-house={house}
      data-space={space}
      data-mode={mode}
      data-season={season}
      data-split={split}
      data-themes="alpine-pine fresh-snow"
    >
      <style>{STUDIO_CSS}</style>
      <header>
        <p className="uml-kicker">Virtual staging studio</p>
        <h2 className="font-display mt-1 text-3xl">Stage {HOUSE_LABEL[house]}</h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">
          Morning alpine daylight against alpenglow and fireside twilight, then lay out the rooms a group actually uses.
        </p>
      </header>
      <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="virtual-staging-honest">
        {HONEST_NOTE}
      </p>
      <p className="sr-only">
        Drag the divider across the photograph, or focus it and use the arrow keys. Home is full twilight. End is full daylight.
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Showcase spaces">
        {SHOWCASE_SPACES.map((item) => {
          const selected = space === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${uid}-space-${item.id}`}
              aria-selected={selected}
              aria-controls={`${uid}-stage`}
              data-bot={`virtual-staging-room-${item.id}`}
              onClick={() => setSpace(item.id)}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors motion-reduce:transition-none ${chipClass(selected)}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div
        ref={stageRef}
        className="relative mt-4 touch-none select-none"
        onPointerDown={beginDrag}
        onPointerMove={dragSplit}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          id={`${uid}-stage`}
          role="tabpanel"
          aria-labelledby={spaceTabId}
          className="relative aspect-[16/10] min-h-[280px] overflow-hidden rounded-3xl bg-[var(--uml-surface-2)]"
        >
          <img
            src={shot.src}
            srcSet={shot.srcSet}
            sizes={shot.sizes}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            style={{ filter: TWILIGHT_GRADE.filter }}
          />
          <div className="vss-glow pointer-events-none absolute inset-0" style={{ opacity: (100 - split) / 100 }} aria-hidden="true">
            <svg className="h-full w-full">
              <defs>
                <linearGradient id={nightGrad} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0c1430" stopOpacity="0.62" />
                  <stop offset="48%" stopColor="#1a1840" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0c1430" stopOpacity="0" />
                </linearGradient>
                <radialGradient id={hearthGrad} cx="50%" cy="110%" r="70%">
                  <stop offset="0%" stopColor="#ffb15a" stopOpacity="0.62" />
                  <stop offset="38%" stopColor="#ff7a32" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#ff7a32" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${nightGrad})`} />
              <rect width="100%" height="100%" fill={mood?.nightTint} />
              <rect width="100%" height="100%" fill={`url(#${hearthGrad})`} />
              <circle cx="18%" cy="16%" r="1.5" fill="#f4f1ea" opacity="0.8" />
              <circle cx="32%" cy="10%" r="1" fill="#f4f1ea" opacity="0.7" />
              <circle cx="70%" cy="14%" r="1.5" fill="#f4f1ea" opacity="0.85" />
              <circle cx="84%" cy="8%" r="1" fill="#f4f1ea" opacity="0.6" />
            </svg>
          </div>

          <div
            className="vss-curtain pointer-events-none absolute inset-0"
            style={{
              clipPath: `inset(0 ${100 - split}% 0 0)`,
              transition: reduced || dragging ? 'none' : undefined,
            }}
          >
            <img
              src={shot.src}
              srcSet={shot.srcSet}
              sizes={shot.sizes}
              alt={shot.caption}
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ filter: DAYLIGHT_GRADE.filter }}
            />
            <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
              <defs>
                <linearGradient id={dayGrad} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d7ecff" stopOpacity="0.34" />
                  <stop offset="46%" stopColor="#fff1d2" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#fff1d2" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${dayGrad})`} />
              <rect width="100%" height="100%" fill={mood?.dayTint} />
            </svg>
          </div>

          <p className="pointer-events-none absolute left-3 top-3 z-30 max-w-[46%] rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-1 text-[11px] text-[var(--uml-ink)]">
            {DAYLIGHT_GRADE.label}
          </p>
          <p className="pointer-events-none absolute right-3 top-3 z-30 max-w-[46%] rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-1 text-right text-[11px] text-[var(--uml-ink)]">
            {TWILIGHT_GRADE.label}
          </p>

          {setup.pins.map((item) => {
            const selected = activePin?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-staging-pin=""
                data-bot={`virtual-staging-pin-${item.id}`}
                aria-pressed={selected}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => setPinId(item.id)}
                className={`vss-pin absolute z-30 max-w-[160px] -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-1 text-left text-[11px] shadow-[var(--uml-shadow)] ${
                  selected
                    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
                    : 'border-[var(--uml-line)] bg-[var(--uml-card)] text-[var(--uml-ink)]'
                }`}
                style={{ left: `${item.x}%`, top: `${item.y}%` }}
              >
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={split}
          aria-orientation="horizontal"
          aria-valuetext={`${split} percent daylight`}
          aria-label={`${DAYLIGHT_GRADE.label} versus ${TWILIGHT_GRADE.label}`}
          data-bot="virtual-staging-split"
          className="vss-handle absolute inset-y-0 z-30 flex w-11 -translate-x-1/2 cursor-ew-resize items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
          style={{ left: `${split}%` }}
          onKeyDown={onSplitKey}
        >
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--uml-gold)]" />
          <span className="relative grid h-11 w-11 place-items-center rounded-full border border-[var(--uml-gold)] bg-[var(--uml-card)] text-[var(--uml-ink)]">
            <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
              <path d="M6 3v10M10 3v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="uml-num text-xs text-[var(--uml-muted)]" data-bot="virtual-staging-readout">
          {split}% daylight · {100 - split}% twilight
        </p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Split presets">
          {SPLIT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={split === preset.split}
              data-bot={`virtual-staging-preset-${preset.id}`}
              onClick={() => setSplit(preset.split)}
              className={`rounded-full border px-3 py-1 text-xs motion-reduce:transition-none ${chipClass(split === preset.split)}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Seasonal mood">
        {SEASONAL_MOODS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={season === item.id}
            data-bot={`virtual-staging-season-${item.id}`}
            onClick={() => setSeason(item.id)}
            className={`rounded-full border px-3 py-1 text-xs motion-reduce:transition-none ${chipClass(season === item.id)}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {shot.renderingLabel ? (
          <p
            className="inline-flex rounded-full border border-[var(--uml-gold)] px-3 py-1 text-xs text-[var(--uml-ink)]"
            data-bot="virtual-staging-rendering"
          >
            {shot.renderingLabel}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="virtual-staging-caption">
          {shot.caption}
        </p>
        {note ? (
          <p className="mt-1 text-xs text-[var(--uml-muted)]" data-bot="virtual-staging-photo-note">
            {note}
          </p>
        ) : null}
        {activePin ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="virtual-staging-pin-detail">
            <span className="font-medium text-[var(--uml-ink)]">{activePin.label}. </span>
            {activePin.detail}
          </p>
        ) : null}
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Event setups">
        {EVENT_MODES.map((item) => {
          const selected = mode === item.id;
          const card = selected ? setup : null;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              data-bot={`virtual-staging-mode-${item.id}`}
              onClick={() => {
                setMode(item.id);
                setPinId(null);
              }}
              className={`rounded-2xl border p-3 text-left transition-colors motion-reduce:transition-none ${
                selected
                  ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)] text-[var(--uml-ink)]'
                  : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
              }`}
            >
              <span className="block text-sm font-medium text-[var(--uml-ink)]">{item.title}</span>
              <span className="mt-1 block text-xs leading-relaxed">{card ? card.summary : item.intent}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-medium text-[var(--uml-ink)]">Wings to open</h3>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">{setup.summary}</p>
          <ul className="mt-3 grid gap-2" data-bot="virtual-staging-wings">
            {setup.wings.map((wing) => (
              <li
                key={wing.id}
                data-bot={`virtual-staging-wing-${wing.id}`}
                className="rounded-2xl border border-[var(--uml-line)] px-3 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--uml-ink)]">{wing.name}</p>
                  <span className="text-xs text-[var(--uml-muted)]">{wing.recommended ? 'Open' : 'Optional'}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--uml-muted)]">{wing.where}</p>
                <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="virtual-staging-capacity">
                  {capacityLine(wing)}
                </p>
                {wing.layout ? <p className="mt-1 text-xs text-[var(--uml-muted)]">{wing.layout}</p> : null}
                <p className="mt-2 text-sm text-[var(--uml-muted)]">{wing.role}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-medium text-[var(--uml-ink)]">Setup checklist</h3>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">
            Published amenities for this setup. Nothing is added that the house page does not already list.
          </p>
          <ul className="mt-3 grid gap-2" data-bot="virtual-staging-checklist">
            {setup.checklist.map((item) => (
              <li key={item} className="flex gap-2 text-sm text-[var(--uml-ink)]">
                <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--uml-gold)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
