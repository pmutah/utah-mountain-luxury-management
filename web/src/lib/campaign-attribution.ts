import type { HouseId } from './market/types';

export type CampaignAttribution = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  clickIdKind?: 'gclid' | 'fbclid' | 'msclkid';
  landingPath?: string;
};

const STORAGE_KEY = 'uml-campaign-attribution';

function cleanToken(raw: unknown, maxLen = 64): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw
    .trim()
    .replace(/[^\w\-. /+:]/g, '')
    .slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Extract clean UTM and ad-click signals from a URL without storing raw click IDs or PII.
 */
export function parseCampaignAttribution(search: string, pathname = '/houses/'): CampaignAttribution | null {
  const params = new URLSearchParams(search);
  let source = cleanToken(params.get('utm_source'));
  let medium = cleanToken(params.get('utm_medium'));
  const campaign = cleanToken(params.get('utm_campaign'));
  const content = cleanToken(params.get('utm_content'));
  const term = cleanToken(params.get('utm_term'));

  let clickIdKind: CampaignAttribution['clickIdKind'];
  if (params.has('gclid')) {
    clickIdKind = 'gclid';
    source = source ?? 'google';
    medium = medium ?? 'cpc';
  } else if (params.has('fbclid')) {
    clickIdKind = 'fbclid';
    source = source ?? 'meta';
    medium = medium ?? 'paid-social';
  } else if (params.has('msclkid')) {
    clickIdKind = 'msclkid';
    source = source ?? 'bing';
    medium = medium ?? 'cpc';
  }

  if (!source && !medium && !campaign && !content && !term && !clickIdKind) {
    return null;
  }

  const cleanPath = cleanToken(pathname, 80);
  return {
    ...(source ? { source } : {}),
    ...(medium ? { medium } : {}),
    ...(campaign ? { campaign } : {}),
    ...(content ? { content } : {}),
    ...(term ? { term } : {}),
    ...(clickIdKind ? { clickIdKind } : {}),
    ...(cleanPath ? { landingPath: cleanPath } : {}),
  };
}

/**
 * Sanitize an untrusted `attribution` payload arriving at `POST /api/book`.
 */
export function sanitizeCampaignAttribution(raw: unknown): CampaignAttribution | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const source = cleanToken(obj.source);
  const medium = cleanToken(obj.medium);
  const campaign = cleanToken(obj.campaign);
  const content = cleanToken(obj.content);
  const term = cleanToken(obj.term);
  const landingPath = cleanToken(obj.landingPath, 80);
  const clickIdKind =
    obj.clickIdKind === 'gclid' || obj.clickIdKind === 'fbclid' || obj.clickIdKind === 'msclkid'
      ? obj.clickIdKind
      : undefined;

  if (!source && !medium && !campaign && !content && !term && !clickIdKind) {
    return null;
  }

  return {
    ...(source ? { source } : {}),
    ...(medium ? { medium } : {}),
    ...(campaign ? { campaign } : {}),
    ...(content ? { content } : {}),
    ...(term ? { term } : {}),
    ...(clickIdKind ? { clickIdKind } : {}),
    ...(landingPath ? { landingPath } : {}),
  };
}

/**
 * Format a single human-readable line for the host's booking-request notification email.
 */
export function formatAttributionLine(attr: CampaignAttribution | null | undefined): string {
  if (!attr) return '';
  const parts = [attr.source, attr.medium, attr.campaign, attr.content, attr.term].filter(Boolean);
  if (parts.length === 0 && attr.clickIdKind) parts.push(attr.clickIdKind);
  if (parts.length === 0) return '';
  return `Campaign: ${parts.join(' / ')}${attr.landingPath ? ` (landed ${attr.landingPath})` : ''}`;
}

type BrowserGlobals = {
  location?: { search: string; pathname: string };
  sessionStorage?: { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void };
};

/**
 * Record first-touch session attribution in `sessionStorage` (no cookies, no third-party trackers).
 */
export function captureCampaignAttribution(): CampaignAttribution | null {
  const g = globalThis as unknown as BrowserGlobals;
  if (!g.location) return null;
  const parsed = parseCampaignAttribution(g.location.search, g.location.pathname);
  if (parsed) {
    try {
      g.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore storage restrictions
    }
    return parsed;
  }
  return readCampaignAttribution();
}

export function readCampaignAttribution(): CampaignAttribution | null {
  try {
    const g = globalThis as unknown as BrowserGlobals;
    const raw = g.sessionStorage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeCampaignAttribution(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Build a canonical UTM-tagged landing URL for Google Ads, Meta/Instagram Ads, or partner referrals.
 */
export function buildCampaignLandingUrl(input: {
  origin?: string;
  house?: HouseId | 'all';
  source: string;
  medium: string;
  campaign: string;
  content?: string;
}): string {
  const base = (input.origin ?? 'https://wilhite-portfolio.pages.dev').replace(/\/+$/, '');
  const path = !input.house || input.house === 'all' ? '/houses/' : `/houses/${input.house}/`;
  const params = new URLSearchParams({
    utm_source: input.source,
    utm_medium: input.medium,
    utm_campaign: input.campaign,
  });
  if (input.content) params.set('utm_content', input.content);
  return `${base}${path}?${params.toString()}`;
}
