/**
 * The public front door.
 *
 * `/` with no dashboard hash is the guest homepage. `/#/overview` and every other `#/` route stay the host desk,
 * which is how the bots and the bookmarks already get there. A hash is not sent to the server, so this decision
 * is made in the browser.
 */

export function isGuestFrontDoor(pathname: string, hash: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path !== '/') return false;
  return !hash.startsWith('#/');
}

/** The host desk, from the guest site. */
export function hostDeskHref(): string {
  return '/#/overview';
}
