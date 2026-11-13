import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { resolveEdgeSeo } from '../../functions/_lib/seo-edge.ts';
import {
  buildCampaignLandingUrl,
  formatAttributionLine,
  parseCampaignAttribution,
  sanitizeCampaignAttribution,
} from './campaign-attribution.ts';
import { SLEEPS } from './house-stay.ts';

const ORIGIN = 'https://wilhite-portfolio.pages.dev';

test('edge SEO resolves house-specific titles, canonicals, images, and VacationRental JSON-LD before JS runs', () => {
  const river = resolveEdgeSeo('/houses/river/', '', ORIGIN);
  assert.ok(river);
  assert.match(river.title, /The River House/);
  assert.match(river.title, new RegExp(`Sleeps ${SLEEPS.river}`));
  assert.equal(river.canonical, `${ORIGIN}/houses/river/`);
  assert.equal(river.image, `${ORIGIN}/houses/river/exterior-01.jpg`);
  assert.equal(river.jsonLd[0]?.['@type'], 'VacationRental');
  assert.equal(river.jsonLd[1]?.['@type'], 'BreadcrumbList');

  // Shared /book/?house=river quote links resolve canonical back to /houses/river/
  const bookRiver = resolveEdgeSeo('/book/', '?house=river&in=2026-12-10&out=2026-12-13', ORIGIN);
  assert.ok(bookRiver);
  assert.equal(bookRiver.canonical, `${ORIGIN}/houses/river/`);

  // Houses index resolves ItemList
  const index = resolveEdgeSeo('/houses/', '', ORIGIN);
  assert.ok(index);
  assert.equal(index.canonical, `${ORIGIN}/houses/`);
  assert.equal(index.jsonLd[0]?.['@type'], 'ItemList');

  // `/` is the guest front door. A dashboard hash never reaches the server, so the host desk is `/#/overview` and `/login`.
  const door = resolveEdgeSeo('/', '', ORIGIN);
  assert.ok(door);
  assert.equal(door.canonical, `${ORIGIN}/`);
  assert.equal(door.jsonLd[0]?.['@type'], 'WebSite');
  const lindon = resolveEdgeSeo('/houses/lindon/', '', ORIGIN);
  assert.equal((lindon?.jsonLd[0]?.address as { streetAddress?: string } | undefined)?.streetAddress, '143 Harcliff Circle');
  assert.equal(resolveEdgeSeo('/stay/secret-token', '', ORIGIN), null);

  for (const h of ['river', 'ranch', 'lindon'] as const) {
    const meta = resolveEdgeSeo(`/houses/${h}/`, '', ORIGIN)!;
    const text = JSON.stringify(meta);
    assert.equal(text.includes('$'), false, `${h} edge SEO leaked a price`);
    assert.equal(/door\s*code|wi-?fi\s*password/i.test(text), false, `${h} edge SEO leaked access`);
  }
});

test('every image in sitemap.xml exists on disk so Google Images never hits a 404', () => {
  const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
  const imageLocs = [...sitemap.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1]!);
  assert.ok(imageLocs.length >= 8, `expected at least 8 sitemap images, got ${imageLocs.length}`);
  for (const url of imageLocs) {
    const pathname = new URL(url).pathname;
    const diskPath = join(process.cwd(), 'public', pathname);
    assert.ok(existsSync(diskPath), `sitemap image ${pathname} is missing on disk`);
  }
});

test('campaign attribution parses UTM and gclid/fbclid signals without storing raw click IDs or unsafe text', () => {
  const utm = parseCampaignAttribution(
    '?utm_source=google&utm_medium=cpc&utm_campaign=river-ski-2026&utm_content=sauna-ad',
    '/houses/river/',
  );
  assert.deepEqual(utm, {
    source: 'google',
    medium: 'cpc',
    campaign: 'river-ski-2026',
    content: 'sauna-ad',
    landingPath: '/houses/river/',
  });
  assert.equal(
    formatAttributionLine(utm),
    'Campaign: google / cpc / river-ski-2026 / sauna-ad (landed /houses/river/)',
  );

  // Raw gclid/fbclid values are never stored — only the channel kind
  const gclidOnly = parseCampaignAttribution('?gclid=CjwKCAiA9999999999999', '/houses/river/');
  assert.deepEqual(gclidOnly, {
    source: 'google',
    medium: 'cpc',
    clickIdKind: 'gclid',
    landingPath: '/houses/river/',
  });
  assert.equal(JSON.stringify(gclidOnly).includes('CjwKCAiA'), false);

  const fbOnly = parseCampaignAttribution('?fbclid=IwAR123456789', '/houses/river/');
  assert.equal(fbOnly?.source, 'meta');
  assert.equal(fbOnly?.medium, 'paid-social');
  assert.equal(fbOnly?.clickIdKind, 'fbclid');

  assert.equal(parseCampaignAttribution('?in=2026-12-01&out=2026-12-04', '/houses/river/'), null);
  assert.equal(sanitizeCampaignAttribution({ bogus: 123 }), null);

  const riverAdUrl = buildCampaignLandingUrl({
    house: 'river',
    source: 'google',
    medium: 'cpc',
    campaign: 'river-large-groups',
    content: 'provo-canyon-lodge',
  });
  assert.equal(
    riverAdUrl,
    'https://wilhite-portfolio.pages.dev/houses/river/?utm_source=google&utm_medium=cpc&utm_campaign=river-large-groups&utm_content=provo-canyon-lodge',
  );

  const bookRoute = readFileSync(join(process.cwd(), 'functions', 'api', 'book', 'index.ts'), 'utf8');
  assert.match(bookRoute, /sanitizeCampaignAttribution/);
  assert.match(bookRoute, /formatAttributionLine\(entry\.attribution\)/);
});
