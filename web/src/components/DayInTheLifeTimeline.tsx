import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  buildDayTimeline,
  chapterAtMinute,
  colorAlong,
  formatDayClock,
  formatTimelineDate,
  skyGradientCss,
  type DayTimeline,
  type TimelineChapter,
} from '../lib/day-timeline';
import { photoSrcSet } from '../lib/house-photos';
import type { HouseId } from '../lib/market/types';

/**
 * Scrubbable golden-hour day. Type and surfaces use the Alpine Pine / snow tokens
 * (`--uml-gold`, `--uml-card`, `--uml-ink`), including html[data-theme="snow"].
 */

type DayInTheLifeTimelineProps = {
  house: HouseId;
  checkIn?: string;
  className?: string;
};

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

function holdDeadline(msAhead: number): number {
  return Date.now() + msAhead;
}

function holdIsActive(deadline: number): boolean {
  return Date.now() < deadline;
}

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

export function DayInTheLifeTimeline({ house, checkIn, className }: DayInTheLifeTimelineProps) {
  const timeline = useMemo(() => buildDayTimeline(house, checkIn), [house, checkIn]);
  if (!timeline) {
    return (
      <section
        className={`uml-panel rounded-3xl p-8 text-[var(--uml-ink)] ${className ?? ''}`.trim()}
        data-uml="day-timeline"
        data-house={house}
      >
        <p className="uml-kicker text-[var(--uml-gold)]">{HOUSE_LABEL[house]}</p>
        <h2 className="mt-2 font-display text-4xl">That date is not on the calendar.</h2>
        <p className="mt-3 max-w-md text-[var(--uml-muted)]">Choose a check-in that falls on a real day.</p>
      </section>
    );
  }
  return <TimelineBody key={`${timeline.house}-${timeline.date}`} timeline={timeline} className={className} />;
}

function TimelineBody({ timeline, className }: { timeline: DayTimeline; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const scrubId = useId();
  const listRef = useRef<HTMLDivElement | null>(null);
  const hold = useRef(0);
  const [minute, setMinute] = useState(timeline.chapters[0]?.minuteOfDay ?? 0);
  const active = chapterAtMinute(timeline.chapters, minute);
  const live = colorAlong(timeline.skyline, minute);
  const marker = (minute / 1439) * 100;

  useEffect(() => {
    const root = listRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (holdIsActive(hold.current)) return;
        const best = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!best || !(best.target instanceof HTMLElement)) return;
        const id = best.target.dataset.chapterId;
        const chapter = timeline.chapters.find((item) => item.id === id);
        if (!chapter) return;
        setMinute((current) => (current === chapter.minuteOfDay ? current : chapter.minuteOfDay));
      },
      { threshold: [0.35, 0.55, 0.75], rootMargin: '-10% 0px -30% 0px' },
    );
    for (const node of root.querySelectorAll('[data-chapter-id]')) observer.observe(node);
    return () => observer.disconnect();
  }, [timeline]);

  function focusChapter(chapter: TimelineChapter) {
    hold.current = holdDeadline(1800);
    setMinute(chapter.minuteOfDay);
    const node = document.getElementById(`day-chapter-${timeline.house}-${chapter.id}`);
    if (!(node instanceof HTMLElement)) return;
    node.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  }

  return (
    <section
      className={`mx-auto w-full max-w-6xl space-y-12 text-[var(--uml-ink)] ${className ?? ''}`.trim()}
      data-uml="day-timeline"
      data-house={timeline.house}
      data-date={timeline.date}
      aria-label={`Twenty-four hours at ${timeline.houseName}`}
    >
      <style>{`
        .uml-chapter-reveal {
          opacity: 0;
          transform: translateY(1.5rem);
          transition: opacity 700ms ease, transform 700ms ease;
        }
        .uml-chapter-reveal[data-revealed='true'] {
          opacity: 1;
          transform: none;
        }
        @media (prefers-reduced-motion: reduce) {
          .uml-chapter-reveal {
            opacity: 1;
            transform: none;
            transition: none;
          }
        }
      `}</style>

      <header className="max-w-3xl">
        <p className="uml-kicker text-[var(--uml-gold)]">Utah Mountain Luxury</p>
        <h2 className="mt-3 font-display text-5xl leading-[0.92] sm:text-7xl">Twenty-four hours at {timeline.houseName}</h2>
        <p className="mt-5 text-lg leading-relaxed text-[var(--uml-muted)]">{timeline.tagline}</p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{timeline.setting}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">{timeline.scale}</p>
      </header>

      <div className="overflow-hidden rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)] shadow-[var(--uml-shadow)]">
        <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="uml-kicker text-[var(--uml-gold)]">
              {formatTimelineDate(timeline.date)} · {timeline.light.daylightHours} hours of mountain light
            </p>
            <p className="mt-4 font-display text-sm tracking-[0.18em] text-[var(--uml-gold)] uppercase">{active.eyebrow}</p>
            <h3 className="mt-2 font-display text-4xl leading-none sm:text-6xl">{active.title}</h3>
            <p className="uml-num mt-4 text-2xl text-[var(--uml-gold)]">{formatDayClock(minute)}</p>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]">{timeline.light.alpenglowLine}</p>
            <p className="mt-2 text-sm text-[var(--uml-ink)]">
              {timeline.light.moon.name} · {timeline.light.moon.illuminationPct}% illuminated
            </p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">{timeline.light.moon.stargazingNote}</p>
          </div>
          <figure className="overflow-hidden rounded-2xl border border-[var(--uml-line)]">
            <img
              key={active.photo.src}
              src={active.photo.src}
              alt={active.photo.caption || active.title}
              {...photoSrcSet(active.photo.src, '(min-width: 1024px) 38vw, 100vw')}
              className="aspect-[5/4] w-full object-cover"
              decoding="async"
            />
            <figcaption className="uml-kicker px-4 py-3 text-[var(--uml-muted)]">{active.photo.caption}</figcaption>
          </figure>
        </div>

        <div className="space-y-4 px-6 pb-8 sm:px-10">
          <div
            className="relative h-14 overflow-hidden rounded-full border border-[var(--uml-line)]"
            style={{ background: skyGradientCss(timeline.sky) }}
            aria-hidden="true"
          >
            <span
              className="absolute top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--uml-ink)]"
              style={{ left: `${marker}%`, background: live, boxShadow: `0 0 22px ${live}` }}
            />
          </div>
          <div className="flex gap-px" aria-hidden="true">
            {timeline.sky.map((stop) => (
              <span
                key={stop.hour}
                className="h-1 flex-1 rounded-full"
                style={{
                  background: stop.color,
                  opacity: Math.floor(minute / 60) === stop.hour ? 1 : 0.4,
                }}
              />
            ))}
          </div>
          <label className="sr-only" htmlFor={scrubId}>
            Hour of the day
          </label>
          <input
            id={scrubId}
            type="range"
            min={0}
            max={1439}
            step={1}
            value={minute}
            aria-valuemin={0}
            aria-valuemax={1439}
            aria-valuenow={minute}
            aria-valuetext={formatDayClock(minute)}
            className="w-full accent-[var(--uml-gold)]"
            onChange={(event) => {
              hold.current = holdDeadline(1600);
              setMinute(Number(event.target.value));
            }}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {timeline.chapters.map((chapter) => {
              const current = chapter.id === active.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  aria-current={current ? 'true' : undefined}
                  onClick={() => focusChapter(chapter)}
                  className={`rounded-2xl border px-3 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
                    current
                      ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)]/10'
                      : 'border-[var(--uml-line)] hover:border-[var(--uml-gold)]'
                  }`}
                >
                  <span className="uml-kicker text-[var(--uml-gold)]">{chapter.clock}</span>
                  <span className="mt-1 block font-display text-lg leading-tight">{chapter.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div ref={listRef} className="space-y-16">
        {timeline.chapters.map((chapter, index) => (
          <ChapterCard key={chapter.id} chapter={chapter} house={timeline.house} index={index} sky={colorAlong(timeline.skyline, chapter.minuteOfDay)} />
        ))}
      </div>
    </section>
  );
}

function ChapterCard({
  chapter,
  house,
  index,
  sky,
}: {
  chapter: TimelineChapter;
  house: HouseId;
  index: number;
  sky: string;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <article
      ref={ref}
      id={`day-chapter-${house}-${chapter.id}`}
      data-chapter-id={chapter.id}
      data-revealed={revealed ? 'true' : 'false'}
      className="uml-chapter-reveal scroll-mt-28 rounded-3xl border border-[var(--uml-line)] border-t-[3px] bg-[var(--uml-card)] p-6 sm:p-10"
      style={{ borderTopColor: sky }}
    >
      <div className={`flex flex-col gap-8 lg:flex-row lg:items-center ${index % 2 === 1 ? 'lg:flex-row-reverse' : ''}`}>
        <figure className="overflow-hidden rounded-2xl border border-[var(--uml-line)] lg:w-[46%]">
          <img
            src={chapter.photo.src}
            alt={chapter.photo.caption || chapter.title}
            {...photoSrcSet(chapter.photo.src, '(min-width: 1024px) 46vw, 100vw')}
            className="aspect-[5/4] w-full object-cover"
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding="async"
          />
          <figcaption className="uml-kicker px-4 py-3 text-[var(--uml-muted)]">{chapter.photo.caption}</figcaption>
        </figure>
        <div className="lg:flex-1">
          <p className="uml-num text-sm text-[var(--uml-gold)]">{String(index + 1).padStart(2, '0')}</p>
          <p className="uml-kicker mt-3 text-[var(--uml-gold)]">{chapter.eyebrow}</p>
          <p className="uml-num mt-3 text-sm text-[var(--uml-gold)]">{chapter.clock}</p>
          <h3 className="mt-2 font-display text-4xl leading-none sm:text-5xl">{chapter.title}</h3>
          <p className="mt-5 max-w-prose text-base leading-relaxed">{chapter.narrative}</p>
        </div>
      </div>
    </article>
  );
}
