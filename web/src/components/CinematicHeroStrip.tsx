import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDayTimeline, colorAlong, formatTimelineDate, type DayTimeline } from '../lib/day-timeline';
import { photoSrcSet } from '../lib/house-photos';
import type { HouseId } from '../lib/market/types';

/**
 * Scroll-choreographed architectural strip.
 * Typography and chrome use font-display, --uml-gold, and --uml-card so Alpine Pine
 * and html[data-theme="snow"] both stay legible.
 */

type CinematicHeroStripProps = {
  house: HouseId;
  checkIn?: string;
  className?: string;
};

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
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

export function CinematicHeroStrip({ house, checkIn, className }: CinematicHeroStripProps) {
  const timeline = useMemo(() => buildDayTimeline(house, checkIn), [house, checkIn]);
  if (!timeline) {
    return (
      <section
        className={`uml-panel rounded-3xl p-8 text-[var(--uml-ink)] ${className ?? ''}`.trim()}
        data-uml="cinematic-hero"
        data-house={house}
      >
        <p className="uml-kicker text-[var(--uml-gold)]">{HOUSE_LABEL[house]}</p>
        <h2 className="mt-2 font-display text-4xl">That date is not on the calendar.</h2>
        <p className="mt-3 max-w-md text-[var(--uml-muted)]">Choose a check-in that falls on a real day.</p>
      </section>
    );
  }
  return <HeroBody key={`${timeline.house}-${timeline.date}`} timeline={timeline} className={className} />;
}

function HeroBody({ timeline, className }: { timeline: DayTimeline; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const chapter = timeline.chapters[active] ?? timeline.chapters[0];
  const accent = chapter ? colorAlong(timeline.skyline, chapter.minuteOfDay) : 'var(--uml-gold)';

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const panels = [...root.querySelectorAll<HTMLElement>('[data-chapter-index]')];
    const latest = new Map<number, IntersectionObserverEntry>();
    const count = timeline.chapters.length;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!(entry.target instanceof HTMLElement)) continue;
          const index = Number(entry.target.dataset.chapterIndex);
          if (!Number.isInteger(index)) continue;
          latest.set(index, entry);
        }
        let bestIndex = 0;
        let bestRatio = -1;
        for (const [index, entry] of latest) {
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestIndex = index;
          }
        }
        const current = latest.get(bestIndex);
        if (!current) return;
        const rect = current.boundingClientRect;
        const view = current.rootBounds?.height || 1;
        const traveled = (view - rect.top) / (view + rect.height);
        const local = Math.min(1, Math.max(0, traveled));
        const nextProgress = Math.min(1, Math.max(0, (bestIndex + local) / count));
        setActive((prev) => (prev === bestIndex ? prev : bestIndex));
        setProgress((prev) => (Math.abs(prev - nextProgress) < 0.001 ? prev : nextProgress));
      },
      { threshold: Array.from({ length: 21 }, (_, index) => index / 20) },
    );
    for (const panel of panels) observer.observe(panel);
    return () => observer.disconnect();
  }, [timeline]);

  if (!chapter) return null;

  return (
    <section
      ref={rootRef}
      className={`mx-auto w-full max-w-6xl text-[var(--uml-ink)] ${className ?? ''}`.trim()}
      data-uml="cinematic-hero"
      data-house={timeline.house}
      data-date={timeline.date}
      aria-label={`Architectural day at ${timeline.houseName}`}
    >
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .uml-hero-photo { transform: none !important; }
        }
      `}</style>

      <div className="sticky top-4 z-20 mb-6">
        <div className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-5 py-4 shadow-[var(--uml-shadow)] backdrop-blur-md">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="uml-kicker text-[var(--uml-gold)]">
                {String(active + 1).padStart(2, '0')} / {String(timeline.chapters.length).padStart(2, '0')} · {formatTimelineDate(timeline.date)}
              </p>
              <h2 className="mt-1 font-display text-3xl leading-none sm:text-5xl">{chapter.title}</h2>
            </div>
            <p className="uml-num text-sm text-[var(--uml-gold)]">{chapter.clock}</p>
          </div>
          <div
            className="mt-4 h-1 overflow-hidden rounded-full bg-[var(--uml-line)]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            aria-valuetext={chapter.title}
          >
            <div className="h-full bg-[var(--uml-gold)]" style={{ width: `${progress * 100}%` }} />
          </div>
          <ol className="mt-3 flex gap-1.5" aria-label="Chapter progress">
            {timeline.chapters.map((item, index) => (
              <li key={item.id} className="min-w-0 flex-1">
                <span
                  className={`block rounded-full ${index <= active ? 'bg-[var(--uml-gold)]' : 'bg-[var(--uml-line)]'}`}
                  style={{ height: index === active ? 3 : 1 }}
                />
                <span className="sr-only">
                  {item.title}
                  {index === active ? ', current' : ''}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-3 h-1 rounded-full" style={{ background: accent }} aria-hidden="true" />
        </div>
      </div>

      <div className="space-y-8">
        {timeline.chapters.map((item, index) => {
          const shift = (progress - (index + 0.5) / timeline.chapters.length) * -48;
          return (
            <article
              key={item.id}
              data-chapter-index={index}
              className="relative min-h-[72vh] overflow-hidden rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)]"
            >
              <img
                src={item.photo.src}
                alt={item.photo.caption || item.title}
                {...photoSrcSet(item.photo.src, '(min-width: 1024px) 72vw, 100vw')}
                className="uml-hero-photo absolute inset-0 h-full w-full object-cover"
                style={reduced ? undefined : { transform: `translate3d(0, ${shift}px, 0) scale(1.08)` }}
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to top, var(--uml-card) 0%, color-mix(in srgb, var(--uml-card) 78%, transparent) 28%, transparent 62%)',
                }}
                aria-hidden="true"
              />
              <div className="relative flex min-h-[72vh] flex-col justify-end p-8 sm:p-12">
                <p className="uml-num text-sm text-[var(--uml-gold)]">{String(index + 1).padStart(2, '0')}</p>
                <p className="uml-kicker mt-3 text-[var(--uml-gold)]">{item.clock}</p>
                <h3 className="mt-2 max-w-3xl font-display text-4xl leading-[0.95] sm:text-6xl">{item.title}</h3>
                <p className="mt-4 max-w-xl text-base leading-relaxed">{item.narrative}</p>
                <p className="uml-kicker mt-4 text-[var(--uml-muted)]">{item.photo.caption}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
