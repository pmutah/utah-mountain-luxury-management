import { useEffect, useRef, useState } from 'react';
import { GuestThemeToggle } from './GuestThemeToggle';
import {
  defaultBookingFormSelector,
  formatQuickSummaryBar,
  prefersReducedMotion,
  resolveNextBestAction,
  stageById,
  type GuestJourneyContext,
  type GuestPage,
} from '../lib/luxury-ux-flow';
import type { HouseId } from '../lib/market/types';

export type LuxuryFloatingBarProps = {
  page: GuestPage;
  houseId?: HouseId | null;
  checkIn?: string;
  checkOut?: string;
  guests?: number | string | null;
  datesChosen?: boolean;
  guestsChosen?: boolean;
  preferencesReady?: boolean;
  stayHref?: string;
  /**
   * Element that already holds the request form. The dock hides while that
   * element is on screen. Pass an empty string to keep the dock visible.
   */
  formSelector?: string;
  onAskNora?: () => void;
  className?: string;
};

function useGoldMagnet() {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion()) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const onMove = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      node.style.transform = `translate3d(${(x * 0.08).toFixed(2)}px, ${(y * 0.14).toFixed(2)}px, 0)`;
    };
    const reset = () => {
      node.style.transform = '';
    };

    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerleave', reset);
    return () => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', reset);
      node.style.transform = '';
    };
  }, []);

  return ref;
}

/**
 * Sticky guest dock. One summary, one gold action, theme, and Nora.
 * It steps aside while the page's own request form is already in view.
 */
export function LuxuryFloatingBar({
  page,
  houseId = null,
  checkIn = '',
  checkOut = '',
  guests = null,
  datesChosen = false,
  guestsChosen = false,
  preferencesReady = false,
  stayHref,
  formSelector,
  onAskNora,
  className = '',
}: LuxuryFloatingBarProps) {
  const ctaRef = useGoldMagnet();
  const [concealed, setConcealed] = useState(false);
  const context: GuestJourneyContext = {
    page,
    houseId,
    datesChosen,
    guestsChosen,
    preferencesReady,
    stayHref,
  };
  const action = resolveNextBestAction(context);
  const summary = formatQuickSummaryBar(houseId, checkIn, checkOut, guests);
  const selector = formSelector === undefined ? defaultBookingFormSelector(page) : formSelector;

  useEffect(() => {
    if (!selector || typeof IntersectionObserver === 'undefined' || typeof document === 'undefined') return;

    let observer: IntersectionObserver | null = null;
    let current: Element | null = null;
    let scheduled = 0;

    const watch = () => {
      const next = document.querySelector(selector);
      if (next === current) return;
      observer?.disconnect();
      current = next;
      if (!next) {
        setConcealed(false);
        return;
      }
      observer = new IntersectionObserver(
        ([entry]) => {
          setConcealed(Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.2));
        },
        { threshold: [0, 0.2, 0.45, 0.75] },
      );
      observer.observe(next);
    };

    const schedule = () => {
      cancelAnimationFrame(scheduled);
      scheduled = requestAnimationFrame(watch);
    };

    watch();
    const mo = new MutationObserver(schedule);
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(scheduled);
      observer?.disconnect();
      mo.disconnect();
    };
  }, [selector]);

  function askNora() {
    onAskNora?.();
    window.dispatchEvent(new CustomEvent('uml:open-concierge'));
  }

  return (
    <div
      className={`uml-luxury-dock-slot ${className}`.trim()}
      data-page={page}
      data-hidden={concealed ? 'true' : 'false'}
      data-bot="luxury-dock"
      aria-hidden={concealed ? true : undefined}
      inert={concealed ? true : undefined}
    >
      <div className="uml-luxury-dock" role="region" aria-label="Your next step">
        <div className="uml-dock-copy">
          <p className="uml-dock-kicker">{stageById(action.stageId).label}</p>
          <p className="uml-dock-summary" data-bot="luxury-dock-summary" aria-live="polite">
            {summary}
          </p>
        </div>
        <div className="uml-dock-actions">
          <GuestThemeToggle />
          <button
            type="button"
            className="uml-dock-nora uml-pill uml-focus-ring"
            data-bot="luxury-dock-nora"
            onClick={askNora}
          >
            Ask Nora
          </button>
          <a
            ref={ctaRef}
            href={action.href}
            className="uml-dock-cta uml-gold-shimmer uml-focus-ring"
            data-bot="luxury-dock-cta"
          >
            {action.label}
          </a>
        </div>
      </div>
    </div>
  );
}
