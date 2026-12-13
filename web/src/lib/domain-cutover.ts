import { experiencePaths } from './experience-hubs';

/** Apex host for the public guest site after the Hospitable cutover. */
export const BRAND_HOST = 'utahmountainluxury.com';

/** Cloudflare Pages host that keeps serving the app during and after cutover. */
export const PAGES_HOST = 'wilhite-portfolio.pages.dev';

export const BRAND_ORIGIN = `https://${BRAND_HOST}`;
export const PAGES_ORIGIN = `https://${PAGES_HOST}`;

/**
 * Hospitable property slugs and the one mistyped river path, matched after the
 * path is lowercased and the trailing slash is removed.
 */
const LEGACY_PATHS: Record<string, string> = {
  '/property/provo-riverhouse-6-king-beds-sleeps-24': '/houses/river/',
  '/property/6-king-bedrooms-sleeps-20-8-rooms-bikes-hottub': '/houses/ranch/',
  '/property/the-lindon-house': '/houses/lindon/',
  '/properties/river-house': '/properties/river/',
};

export type ExperienceSitemapEntry = { loc: string };

/** Lowercase host, without a port or a single trailing dot. */
export function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
}

/** Path only: no query, no hash, lowercase, no trailing slash. `/` stays `/`. */
export function normalizePath(pathname: string): string {
  const bare = pathname.split('?')[0]?.split('#')[0] ?? '/';
  const slashed = bare.startsWith('/') ? bare : `/${bare}`;
  const collapsed = slashed.replace(/\/{2,}/g, '/');
  return collapsed.replace(/\/+$/, '').toLowerCase() || '/';
}

/** True for the apex brand host and its `www` name. */
export function isBrandHost(hostname: string): boolean {
  const host = normalizeHost(hostname);
  return host === BRAND_HOST || host === `www.${BRAND_HOST}`;
}

/**
 * Where a legacy Hospitable URL should land.
 *
 * Returns a site path (always with the trailing slash the app serves), or null
 * when this request should stay put. The caller sends the 301. The brand-host
 * homepage is the houses index; every other host keeps `/`.
 */
export function hospitableRedirect(hostname: string, pathname: string): string | null {
  const path = normalizePath(pathname);
  const legacy = LEGACY_PATHS[path];
  if (legacy) return legacy;
  if (isBrandHost(hostname) && path === '/') return '/houses/';
  return null;
}

/**
 * Origin a search engine should treat as canonical for this request.
 * `www` resolves to the apex. Every other host stays on the Pages origin.
 */
export function canonicalOriginFor(hostname: string): string {
  return isBrandHost(hostname) ? BRAND_ORIGIN : PAGES_ORIGIN;
}

/** Absolute experience-hub URLs for the sitemap, index first, then each destination. */
export function experienceHubSitemapEntries(origin: string): ExperienceSitemapEntry[] {
  const base = origin.trim().replace(/\/+$/, '');
  return experiencePaths().map((path) => ({ loc: `${base}${path}` }));
}
