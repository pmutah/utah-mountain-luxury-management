import { useSyncExternalStore } from 'react';

export interface PublicHouseOverride {
  headline?: string;
  summary?: string;
  badge?: string;
  notice?: string;
  featuredHighlights?: string[];
}

export interface PublicSiteControl {
  ok: boolean;
  version: number;
  updatedAt?: string;
  content?: {
    heroEyebrow?: string;
    heroHeadline?: string;
    heroSubtitle?: string;
    primaryCtaLabel?: string;
    announcementBanner?: {
      enabled: boolean;
      text: string;
      tone: 'gold' | 'glacier' | 'neutral';
      href?: string;
    };
    houses?: {
      river?: PublicHouseOverride;
      ranch?: PublicHouseOverride;
      lindon?: PublicHouseOverride;
    };
  };
  design?: {
    defaultTheme: 'alpine' | 'snow';
    defaultSeason: 'auto' | 'winter' | 'spring' | 'summer' | 'fall';
    goldAccent?: string;
    glacierAccent?: string;
    heroOverlayOpacity?: number;
    cinematicMotionEnabled: boolean;
    ambientSoundAvailable: boolean;
  };
  bookingRules?: {
    holdWindowMinutes: number;
    requireCardUpfront: false;
    promoBannerLabel?: string;
  };
  liveFlags: Record<string, boolean>;
}

let cachedControl: PublicSiteControl | null = null;
let inflight: Promise<PublicSiteControl | null> | null = null;
const listeners = new Set<() => void>();

export async function loadPublicSiteControl(): Promise<PublicSiteControl | null> {
  if (inflight) return inflight;
  inflight = fetch('/api/public/site-control', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as PublicSiteControl;
      if (data?.ok !== true || !Number.isInteger(data.version) || !data.liveFlags ||
          typeof data.liveFlags !== 'object' || Array.isArray(data.liveFlags)) return null;
      return data;
    })
    .catch(() => null)
    .then((next) => {
      if (next && cachedControl && next.version < cachedControl.version) return cachedControl;
      cachedControl = next;
      applyDesignOverrides(next);
      for (const notify of listeners) notify();
      return next;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/**
 * Applies Muse & Amanda's live design token overrides (if configured) to `:root` safely.
 */
export function applyDesignOverrides(control: PublicSiteControl | null): void {
  if (!control?.design || typeof document === 'undefined') return;
  const root = document.documentElement;
  if (control.design.goldAccent) {
    root.style.setProperty('--uml-gold', control.design.goldAccent);
  }
  if (control.design.glacierAccent) {
    root.style.setProperty('--uml-glacier', control.design.glacierAccent);
  }
  if (!control.design.cinematicMotionEnabled) {
    root.dataset.motion = 'reduced';
  }
}

export function isFeatureLive(control: PublicSiteControl | null, moduleId: string): boolean {
  return control?.ok === true && control.liveFlags?.[moduleId] === true;
}

// One refresh per visible page, even when several surfaces share the same controls.
let stopRefresh: (() => void) | undefined;
function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    const refresh = () => {
      if (!document.hidden) void loadPublicSiteControl();
    };
    refresh();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('uml-public-features', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    stopRefresh = () => {
      window.clearInterval(timer);
      window.removeEventListener('uml-public-features', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      stopRefresh?.();
      stopRefresh = undefined;
      cachedControl = null;
    }
  };
}

export function useSiteControl(): PublicSiteControl | null {
  return useSyncExternalStore(subscribe, () => cachedControl, () => null);
}
