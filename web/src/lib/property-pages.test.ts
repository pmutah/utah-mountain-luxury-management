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
  propertyShareInstructions,
  propertyShareUrl,
} from '../content/properties.ts';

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

test('the share url is routed, redirected, and listed in the sitemap', () => {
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

test('a share link is the live gallery address, and the agents are given that address', async () => {
  assert.equal(propertyShareUrl('river'), 'https://wilhite-portfolio.pages.dev/properties/river/');
  assert.equal(propertyShareUrl('ranch-house'), 'https://wilhite-portfolio.pages.dev/properties/ranch/');
  assert.equal(propertyShareUrl('lindon-house'), 'https://wilhite-portfolio.pages.dev/properties/lindon/');
  assert.equal(propertyShareUrl('river-house'), null);
  const told = propertyShareInstructions();
  assert.match(told, /https:\/\/wilhite-portfolio\.pages\.dev\/properties\/river\//);
  assert.match(told, /\/properties\/river-house\/ is not a page/);
  assert.match(told, /utahmountainluxury\.com does not serve/);
  const muse = readFileSync(new URL('../../functions/_lib/muse/instructions.ts', import.meta.url), 'utf8');
  const persona = readFileSync(new URL('../../functions/_lib/agent/system-prompt.ts', import.meta.url), 'utf8');
  const tools = readFileSync(new URL('../../functions/_lib/agent/tool-registry.ts', import.meta.url), 'utf8');
  assert.match(muse, /propertyShareInstructions/);
  assert.match(persona, /propertyShareInstructions/);
  assert.match(tools, /property_share_links/);
  const header = readFileSync(new URL('../components/Header.tsx', import.meta.url), 'utf8');
  const landing = readFileSync(new URL('../components/PropertyLanding.tsx', import.meta.url), 'utf8');
  assert.match(header, /data-bot="share-links"/);
  assert.match(header, /copy-share-\$\{page\.slug\}/);
  assert.match(landing, /bot="property-copy-link"/);
  const { executeAgentTool } = await import('../../functions/_lib/agent/execute-tool.ts');
  const listed = await executeAgentTool({} as never, 'property_share_links', {});
  const links = (listed.result as { links: Array<{ slug: string; url: string }> }).links;
  assert.deepEqual(
    links.map((page) => page.url),
    [
      'https://wilhite-portfolio.pages.dev/properties/river/',
      'https://wilhite-portfolio.pages.dev/properties/ranch/',
      'https://wilhite-portfolio.pages.dev/properties/lindon/',
    ],
  );
  const one = await executeAgentTool({} as never, 'property_share_links', { house: 'ranch' });
  assert.equal((one.result as { url: string }).url, 'https://wilhite-portfolio.pages.dev/properties/ranch/');
});
