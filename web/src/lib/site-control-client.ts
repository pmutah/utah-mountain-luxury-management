import { useEffect, useState } from 'react';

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

export async function loadPublicSiteControl(): Promise<PublicSiteControl | null> {
  if (cachedControl) return cachedControl;
  if (inflight) return inflight;
  inflight = fetch('/api/public/site-control')
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as PublicSiteControl;
      if (!data || typeof data !== 'object') return null;
      cachedControl = data;
      return data;
    })
    .catch(() => null)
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

export function isFeatureLive(control: PublicSiteControl | null, moduleId: string, fallback = true): boolean {
  if (!control?.liveFlags || !(moduleId in control.liveFlags)) return fallback;
  return Boolean(control.liveFlags[moduleId]);
}

export function useSiteControl(): PublicSiteControl | null {
  const [control, setControl] = useState<PublicSiteControl | null>(cachedControl);
  useEffect(() => {
    let active = true;
    void loadPublicSiteControl().then((next) => {
      if (!active || !next) return;
      applyDesignOverrides(next);
      setControl(next);
    });
    return () => {
      active = false;
    };
  }, []);
  return control;
}
