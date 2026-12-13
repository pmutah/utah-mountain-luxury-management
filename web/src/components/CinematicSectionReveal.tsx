import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { prefersReducedMotion } from '../lib/luxury-ux-flow';

export type RevealVariant = 'fade-up' | 'curtain' | 'parallax-frame' | 'editorial-stagger';

export type ParallaxAspect = 'cinema' | 'editorial' | 'mosaic';

type CinematicSectionRevealProps = {
  children: ReactNode;
  enabled?: boolean;
  variant?: RevealVariant;
  className?: string;
  /** 1–6. Maps to `.uml-reveal-d1` … `.uml-reveal-d6`. */
  stagger?: number;
  id?: string;
};

/**
 * Scroll choreography. Content stays visible when there is no window, no
 * IntersectionObserver, or the guest prefers reduced motion. JS only adds
 * `.uml-reveal-pending` once it knows a below-fold section can animate.
 *
 * `editorial-stagger` fades direct element children. Pass elements, not a fragment.
 */
export function CinematicSectionReveal({
  children,
  enabled = true,
  variant = 'fade-up',
  className = '',
  stagger = 0,
  id,
}: CinematicSectionRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const delayClass = stagger > 0 ? `uml-reveal-d${Math.min(6, Math.floor(stagger))}` : '';

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;

    const show = () => {
      node.classList.add('uml-reveal-visible');
      node.classList.remove('uml-reveal-pending');
    };

    if (!enabled || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      show();
      return;
    }

    const rect = node.getBoundingClientRect();
    const inView = rect.top < window.innerHeight * 0.92 && rect.bottom > 32;
    if (inView) {
      show();
      return;
    }

    node.classList.add('uml-reveal-pending');
    let observer: IntersectionObserver;
    try {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) show();
        },
        { threshold: 0.16, rootMargin: '0px 0px -6% 0px' },
      );
    } catch {
      show();
      return;
    }
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, variant]);

  return (
    <section
      ref={ref}
      id={id}
      className={enabled ? `uml-reveal uml-reveal-${variant} ${delayClass} ${className}`.trim() : className}
      data-bot="cinematic-reveal"
      data-uml-reveal={variant}
    >
      {children}
    </section>
  );
}

type ParallaxPhotoFrameProps = {
  src: string;
  alt: string;
  caption?: string;
  aspect?: ParallaxAspect;
  className?: string;
  priority?: boolean;
};

/**
 * A still photograph with a few pixels of vertical travel. The shift is a
 * composited translate. Reduced motion, and a missing window, leave the
 * picture still inside the frame.
 */
export function ParallaxPhotoFrame({
  src,
  alt,
  caption,
  aspect = 'cinema',
  className = '',
  priority = false,
}: ParallaxPhotoFrameProps) {
  const frameRef = useRef<HTMLElement>(null);
  const photoRef = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const photo = photoRef.current;
    if (!frame || !photo) return;

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frameId = 0;

    const paint = () => {
      if (media.matches) {
        photo.style.transform = '';
        return;
      }
      const rect = frame.getBoundingClientRect();
      const view = window.innerHeight || 1;
      if (rect.bottom < -120 || rect.top > view + 120) return;
      const progress = (rect.top + rect.height / 2 - view / 2) / view;
      const shift = Math.max(-14, Math.min(14, progress * -16));
      photo.style.transform = `translate3d(0, ${shift}px, 0) scale(1.06)`;
    };

    const onScroll = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(paint);
    };

    paint();
    if (media.matches) return;

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const onChange = () => {
      if (media.matches) photo.style.transform = '';
      else paint();
    };
    media.addEventListener('change', onChange);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      media.removeEventListener('change', onChange);
    };
  }, []);

  return (
    <figure
      ref={frameRef}
      className={`uml-parallax-frame uml-aspect-${aspect} ${className}`.trim()}
      data-bot="parallax-photo"
    >
      <img
        ref={photoRef}
        src={src}
        alt={alt}
        className="uml-parallax-photo"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
      />
      {caption ? <figcaption className="uml-parallax-caption">{caption}</figcaption> : null}
    </figure>
  );
}
