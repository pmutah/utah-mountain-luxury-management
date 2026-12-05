import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  EMPTY_GALLERY_SLOTS,
  galleryFrames,
  propertyBySlug,
  propertyImageAttrs,
  propertyPagePath,
  propertyPageProblems,
  propertyPages,
} from '../content/properties.ts';
import { firstPaintInner, PRERENDER_PATHS } from './elite-paint.ts';
import { resolveEdgeSeo } from '../../functions/_lib/seo-edge.ts';

const ORIGIN = 'https://wilhite-portfolio.pages.dev';

test('the property registry is a short, safe list with a page for each house', () => {
  assert.deepEqual(propertyPageProblems(), []);
  const pages = propertyPages();
  assert.deepEqual(
    pages.map((page) => page.slug),
    ['river', 'ranch', 'lindon'],
  );
  for (const page of pages) {
    assert.equal(propertyPagePath(page.slug), `/properties/${page.slug}/`);
    assert.equal(propertyBySlug(page.slug)?.name, page.name);
    assert.ok(page.photos.length >= 8, `${page.slug} should open with a real gallery`);
    assert.equal(page.booking.house, page.slug);
    assert.equal(page.description.includes('$'), false);
    for (const photo of page.photos) {
      assert.ok(existsSync(join(process.cwd(), 'public', photo.src)), `${photo.src} is missing`);
    }
  }
});

test('an alias opens the same property, and an unknown slug does not', () => {
  assert.equal(propertyBySlug('provo-riverhouse')?.slug, 'river');
  assert.equal(propertyBySlug('ranch-house')?.slug, 'ranch');
  assert.equal(propertyBySlug('lindon-house')?.slug, 'lindon');
  assert.equal(propertyBySlug('not-a-house'), null);
});

test('an empty photo list is placeholder frames, and a filled list is the photos', () => {
  const empty = galleryFrames([]);
  assert.equal(empty.length, EMPTY_GALLERY_SLOTS);
  assert.ok(empty.every((frame) => frame.kind === 'slot'));
  const filled = galleryFrames([{ src: '/houses/ranch/outdoors-01.jpg', alt: 'Hot tub' }]);
  assert.deepEqual(filled, [{ kind: 'photo', src: '/houses/ranch/outdoors-01.jpg', alt: 'Hot tub' }]);
});

test('only curated house jpegs get a srcset', () => {
  const set = propertyImageAttrs('/houses/ranch/outdoors-01.jpg');
  assert.match(set.srcSet ?? '', /outdoors-01-640\.webp 640w/);
  assert.deepEqual(propertyImageAttrs('/houses/new-cabin/front.jpg'), {});
});

test('the share url is prerendered, linked, and described for a crawler', () => {
  for (const slug of ['river', 'ranch', 'lindon']) {
    const path = `/properties/${slug}/`;
    assert.ok(PRERENDER_PATHS.includes(path), path);
    const paint = firstPaintInner(path);
    assert.match(paint, new RegExp(propertyBySlug(slug)!.name));
    assert.equal(paint.includes('$'), false);
    const seo = resolveEdgeSeo(path, '', ORIGIN);
    assert.equal(seo?.canonical, `${ORIGIN}${path}`);
    assert.equal(seo?.jsonLd[0]?.['@type'], 'WebPage');
    assert.equal(JSON.stringify(seo).includes('$'), false);
  }
  assert.match(firstPaintInner('/properties/provo-riverhouse/'), /The River House/);
  assert.equal(resolveEdgeSeo('/properties/provo-riverhouse/', '', ORIGIN)?.canonical, `${ORIGIN}/properties/river/`);
  assert.match(firstPaintInner('/properties/missing-cabin/'), /not listed/);
  assert.equal(resolveEdgeSeo('/properties/missing-cabin/', '', ORIGIN), null);

  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /PropertyLanding slug=\{propertyMatch/);
  const redirects = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8');
  assert.match(redirects, /^\/properties \/properties\/ 301$/m);
  assert.match(redirects, /^\/properties\/\* \/index\.html 200$/m);
  const sitemap = readFileSync(new URL('../../public/sitemap.xml', import.meta.url), 'utf8');
  for (const slug of ['river', 'ranch', 'lindon']) {
    assert.match(sitemap, new RegExp(`/properties/${slug}/`));
    assert.equal(sitemap.includes(`/properties/${slug}<`), false);
  }
});
