import { propertyBySlug, propertyPagePath, propertyPages } from '../content/properties';
import { OCCASIONS } from './elite-occasions';
import { houseProfile } from './house-catalog';
import { SLEEPS } from './house-stay';
import type { HouseId } from './market/types';

/**
 * The HTML a guest sees before the script loads.
 *
 * React replaces this node. It is not hydrated, so it only has to be true: the same houses, the same
 * sleep counts, and no price. Inline styles are the only ones available before the stylesheet arrives.
 */

const NAMES: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function shell(title: string, body: string): string {
  return `<main style="min-height:100vh;background:#07110f;color:#f4f1ea;font-family:Georgia,serif;padding:48px 20px"><p style="letter-spacing:.28em;text-transform:uppercase;color:#d4b56a;font:600 11px/1 sans-serif">${esc(title)}</p>${body}</main>`;
}

function houseCards(): string {
  const houses: HouseId[] = ['river', 'ranch', 'lindon'];
  return houses
    .map((id) => {
      const profile = houseProfile(id);
      return `<a href="/houses/${id}/" style="display:block;margin-top:16px;color:#f4f1ea;text-decoration:none"><strong>${esc(NAMES[id])}</strong> · sleeps ${SLEEPS[id]}<br><span style="color:#c8c2b4">${esc(profile.tagline)}</span></a>`;
    })
    .join('');
}

/** Inner HTML for `#root` on a public path. An unknown path returns the front door. */
export function firstPaintInner(pathname: string): string {
  const path = pathname.replace(/\/+$/, '') || '/';
  const house = /^\/houses\/(river|ranch|lindon)$/.exec(path)?.[1] as HouseId | undefined;
  if (house) {
    const profile = houseProfile(house);
    return shell(
      'Utah Mountain Luxury',
      `<h1 style="font-weight:500;font-size:40px;margin:16px 0 8px">${esc(NAMES[house])}</h1><p style="max-width:40rem;color:#c8c2b4">${esc(profile.tagline)} Sleeps ${SLEEPS[house]}.</p>`,
    );
  }
  const occasion = /^\/stays\/([a-z0-9-]+)$/.exec(path)?.[1];
  const page = occasion ? OCCASIONS.find((row) => row.slug === occasion) : null;
  if (path === '/stays') {
    const links = OCCASIONS.map(
      (row) => `<a href="/stays/${row.slug}/" style="display:block;margin-top:12px;color:#f4f1ea">${esc(row.title)}</a>`,
    ).join('');
    return shell('Utah Mountain Luxury', `<h1 style="font-weight:500;font-size:40px;margin:16px 0">Stays</h1>${links}`);
  }
  if (page) {
    return shell('Utah Mountain Luxury', `<h1 style="font-weight:500;font-size:40px;margin:16px 0 8px">${esc(page.title)}</h1><p style="max-width:40rem;color:#c8c2b4">${esc(page.summary)}</p>`);
  }
  if (path === '/properties') {
    const links = propertyPages()
      .map(
        (property) =>
          `<a href="${propertyPagePath(property.slug)}" style="display:block;margin-top:16px;color:#f4f1ea;text-decoration:none"><strong>${esc(property.name)}</strong></a>`,
      )
      .join('');
    return shell('Utah Mountain Luxury', `<h1 style="font-weight:500;font-size:40px;margin:16px 0">Properties</h1>${links}`);
  }
  const propertySlug = /^\/properties\/([a-z0-9-]+)$/.exec(path)?.[1];
  if (propertySlug) {
    const property = propertyBySlug(propertySlug);
    if (!property) return shell('Utah Mountain Luxury', '<h1 style="font-weight:500;font-size:40px;margin:16px 0">That property is not listed.</h1>');
    return shell(
      'Utah Mountain Luxury',
      `<h1 style="font-weight:500;font-size:40px;margin:16px 0 8px">${esc(property.name)}</h1><p style="max-width:40rem;color:#c8c2b4">${esc(property.description)}</p>`,
    );
  }
  return shell(
    'Utah Mountain Luxury',
    `<h1 style="font-weight:500;font-size:44px;margin:16px 0 8px">Three houses for the people you travel with.</h1><p style="max-width:40rem;color:#c8c2b4">Book direct in Provo Canyon and Utah Valley. No platform fee.</p>${houseCards()}`,
  );
}

export const PRERENDER_PATHS = [
  '/',
  '/houses/',
  '/houses/river/',
  '/houses/ranch/',
  '/houses/lindon/',
  '/stays/',
  ...OCCASIONS.map((row) => `/stays/${row.slug}/`),
  '/properties/',
  ...propertyPages().map((property) => propertyPagePath(property.slug)),
];
