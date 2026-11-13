/**
 * The brand domain, when it points here.
 *
 * `utahmountainluxury.com` still serves Hospitable Direct. This map does not move DNS. It only says where an old
 * property URL should land once the domain does point at this app, so those links do not 404 on the day it moves.
 * The cutover checklist stays unfinished until a test booking and the 30-day rollback window.
 */

export const BRAND_HOST = 'utahmountainluxury.com';

/** Hospitable Direct paths we have actually published, and the page that replaces each one. */
const HOSPITABLE_PATHS: Record<string, string> = {
  '/property/provo-riverhouse-6-king-beds-sleeps-24': '/houses/river/',
};

export function hospitableRedirect(hostname: string, pathname: string): string | null {
  const host = hostname.replace(/^www\./i, '').toLowerCase();
  if (host !== BRAND_HOST) return null;
  const path = pathname.replace(/\/+$/, '') || '/';
  return HOSPITABLE_PATHS[path] ?? null;
}

export function cutoverMap(): { from: string; to: string }[] {
  return Object.entries(HOSPITABLE_PATHS).map(([from, to]) => ({ from, to }));
}
