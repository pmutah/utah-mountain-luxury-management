import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import {
  BRAND_HOST,
  BRAND_ORIGIN,
  PAGES_HOST,
  PAGES_ORIGIN,
  canonicalOriginFor,
  experienceHubSitemapEntries,
  hospitableRedirect,
} from './domain-cutover.ts';
import { houseGallery } from './house-photos.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  EXPERIENCE_SLUGS,
  experienceHub,
  experienceHubSchema,
  experienceHubs,
  experienceIndexSchema,
  experiencePaths,
  experienceShare,
  parseExperiencePath,
} from './experience-hubs.ts';

const BANNED = /door\s*code|wi-?fi|password|aggregateRating|Book now|Instantly book|pay now/i;
const PHONE = /\b\d{3}[-.)]\s*\d{3}[-.\s]\d{4}\b/;

const LEGACY: Array<[string, string]> = [
  ['/property/provo-riverhouse-6-king-beds-sleeps-24', '/houses/river/'],
  ['/property/6-king-bedrooms-sleeps-20-8-rooms-bikes-hottub', '/houses/ranch/'],
  ['/property/the-lindon-house', '/houses/lindon/'],
  ['/properties/river-house', '/properties/river/'],
];

test('Hospitable legacy URLs redirect, including case, slash, and www', () => {
  assert.equal(BRAND_HOST, 'utahmountainluxury.com');
  assert.equal(PAGES_HOST, 'wilhite-portfolio.pages.dev');
  for (const [path, dest] of LEGACY) {
    for (const host of [BRAND_HOST, `www.${BRAND_HOST}`, PAGES_HOST, `WWW.${BRAND_HOST}`]) {
      assert.equal(hospitableRedirect(host, path), dest, `${host} ${path}`);
      assert.equal(hospitableRedirect(host, `${path}/`), dest, `${host} ${path}/`);
      assert.equal(hospitableRedirect(host, path.toUpperCase()), dest, `${host} ${path.toUpperCase()}`);
    }
  }
  assert.equal(hospitableRedirect(BRAND_HOST, '/'), '/houses/');
  assert.equal(hospitableRedirect(`www.${BRAND_HOST}`, '/'), '/houses/');
  assert.equal(hospitableRedirect(`www.${BRAND_HOST}`, '/?utm=hospitable'), '/houses/');
  assert.equal(hospitableRedirect('WWW.UtahMountainLuxury.com', '/'), '/houses/');
  assert.equal(hospitableRedirect(`${BRAND_HOST}:443`, '/'), '/houses/');
  assert.equal(hospitableRedirect(PAGES_HOST, '/'), null);
  assert.equal(hospitableRedirect(PAGES_HOST, '/houses/river/'), null);
  assert.equal(hospitableRedirect(BRAND_HOST, '/houses/river/'), null);
  assert.equal(hospitableRedirect(BRAND_HOST, '/property/not-a-house'), null);
});

test('canonical origin uses the apex on the brand host and Pages everywhere else', () => {
  assert.equal(canonicalOriginFor(BRAND_HOST), BRAND_ORIGIN);
  assert.equal(canonicalOriginFor(`www.${BRAND_HOST}`), BRAND_ORIGIN);
  assert.equal(canonicalOriginFor('WWW.UtahMountainLuxury.com'), BRAND_ORIGIN);
  assert.equal(canonicalOriginFor(`${BRAND_HOST}:443`), BRAND_ORIGIN);
  assert.equal(canonicalOriginFor(`www.${BRAND_HOST}.`), BRAND_ORIGIN);
  assert.equal(BRAND_ORIGIN, 'https://utahmountainluxury.com');
  assert.equal(canonicalOriginFor(PAGES_HOST), PAGES_ORIGIN);
  assert.equal(canonicalOriginFor('localhost'), PAGES_ORIGIN);
  assert.equal(PAGES_ORIGIN, 'https://wilhite-portfolio.pages.dev');
  assert.equal(BRAND_ORIGIN.includes('www.'), false);
});

test('sitemap entries list the index and all four hubs on the origin given', () => {
  const brand = experienceHubSitemapEntries(BRAND_ORIGIN);
  const pages = experienceHubSitemapEntries(`${PAGES_ORIGIN}/`);
  assert.deepEqual(
    brand.map((entry) => entry.loc),
    experiencePaths().map((path) => `${BRAND_ORIGIN}${path}`),
  );
  assert.equal(brand.length, 5);
  for (const slug of EXPERIENCE_SLUGS) {
    assert.ok(brand.some((entry) => entry.loc === `${BRAND_ORIGIN}/experiences/${slug}/`));
  }
  assert.equal(pages[0]?.loc, `${PAGES_ORIGIN}/experiences/`);
  assert.equal(pages.some((entry) => entry.loc.includes('//experiences')), false);
});

test('experience paths parse the index and each slug', () => {
  assert.equal(parseExperiencePath('/experiences/'), 'index');
  assert.equal(parseExperiencePath('/experiences'), 'index');
  assert.equal(parseExperiencePath('/Experiences/'), 'index');
  for (const slug of EXPERIENCE_SLUGS) {
    assert.equal(parseExperiencePath(`/experiences/${slug}/`), slug);
    assert.equal(parseExperiencePath(`/experiences/${slug}`), slug);
    assert.equal(parseExperiencePath(`/Experiences/${slug.toUpperCase()}/`), slug);
  }
  assert.equal(parseExperiencePath('/experiences/not-a-hub/'), null);
  assert.equal(parseExperiencePath('/houses/river/'), null);
  assert.equal(experienceHubs().map((hub) => hub.slug).join(','), EXPERIENCE_SLUGS.join(','));
});

test('each hub schema is BreadcrumbList, FAQPage, and TouristDestination from real places', () => {
  const gallery = new Set(
    (['river', 'ranch', 'lindon'] as const).flatMap((house) => houseGallery(house).map((photo) => photo.src)),
  );
  const reunion = experienceHub('provo-canyon-family-reunions');
  assert.ok(reunion);
  const reunionText = JSON.stringify(reunion);
  assert.match(reunionText, new RegExp(String(SLEEPS.river)));
  assert.match(reunionText, new RegExp(String(SLEEPS.ranch)));
  assert.match(reunionText, new RegExp(String(SLEEPS.lindon)));
  assert.match(reunionText, new RegExp(String(SLEEPS_TOGETHER)));
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);

  for (const slug of EXPERIENCE_SLUGS) {
    const hub = experienceHub(slug);
    assert.ok(hub, slug);
    assert.equal(hub.path, `/experiences/${slug}/`);
    assert.ok(gallery.has(hub.hero.src), `${slug} hero is not a house gallery photo`);
    assert.match(hub.seoTitle, /Utah Mountain Luxury/);
    assert.ok(hub.description.length > 40, slug);
    assert.ok(hub.faq.length >= 3, slug);
    for (const house of hub.houses) {
      assert.equal(house.sleeps, SLEEPS[house.id]);
      assert.ok(gallery.has(house.photo.src), `${house.id} card photo`);
      assert.match(house.href, new RegExp(`^/houses/${house.id}/$`));
      assert.match(house.amenities.join(' '), new RegExp(`Sleeps ${SLEEPS[house.id]}`));
    }
    for (const stop of hub.distances) {
      const pin = CANYON_PINS.find((item) => item.name === stop.place);
      const origin = TRAVEL_ORIGINS.find((item) => item.label === stop.place);
      assert.ok(pin || origin, `${slug} distance ${stop.place} is not on the canyon map`);
      if (pin) assert.equal(stop.minutes, pin.minutes[stop.house], `${slug} ${stop.place}`);
      if (origin) {
        assert.equal(stop.minutes, origin.minutesTo[stop.house], `${slug} ${stop.place}`);
        assert.equal(stop.miles, origin.milesTo[stop.house]);
      }
    }

    const schema = experienceHubSchema(slug, BRAND_ORIGIN);
    assert.deepEqual(
      schema.map((block) => block['@type']),
      ['BreadcrumbList', 'FAQPage', 'TouristDestination'],
    );
    const faq = schema[1];
    assert.equal((faq?.mainEntity as unknown[]).length, hub.faq.length);
    const destination = schema[2];
    assert.equal(destination?.url, `${BRAND_ORIGIN}${hub.path}`);
    assert.match(JSON.stringify(destination?.includesAttraction), new RegExp(hub.distances[0]?.place ?? 'missing'));
    const share = experienceShare(slug, BRAND_ORIGIN);
    assert.equal(share.canonical, `${BRAND_ORIGIN}${hub.path}`);
    assert.equal(share.title, hub.seoTitle);
    assert.equal(share.url?.includes('?'), false);
  }

  const index = experienceIndexSchema(PAGES_ORIGIN);
  assert.equal(index[0]?.['@type'], 'BreadcrumbList');
  assert.equal(index[1]?.['@type'], 'ItemList');
  assert.equal((index[1]?.itemListElement as unknown[]).length, 4);
  const indexShare = experienceShare('index', PAGES_ORIGIN);
  assert.equal(indexShare.canonical, `${PAGES_ORIGIN}/experiences/`);
});

test('hub copy, schema, and the page source carry no price, rating, secret, or instant-book pitch', () => {
  const blobs = [
    JSON.stringify(experienceHubs()),
    JSON.stringify(EXPERIENCE_SLUGS.flatMap((slug) => experienceHubSchema(slug, BRAND_ORIGIN))),
    JSON.stringify(experienceIndexSchema(BRAND_ORIGIN)),
    JSON.stringify(experienceShare('index', BRAND_ORIGIN)),
    ...EXPERIENCE_SLUGS.map((slug) => JSON.stringify(experienceShare(slug, BRAND_ORIGIN))),
  ];
  for (const blob of blobs) {
    assert.equal(blob.includes('$'), false);
    assert.equal(blob.includes('aggregateRating'), false);
    assert.equal(BANNED.test(blob), false);
    assert.equal(PHONE.test(blob), false);
  }

  const root = process.cwd();
  for (const file of ['src/lib/domain-cutover.ts', 'src/lib/experience-hubs.ts', 'src/components/ExperienceHubPage.tsx']) {
    const source = readFileSync(join(root, file), 'utf8');
    assert.equal(/\$\s*\d/.test(source), false, `${file} writes a price`);
    assert.equal(BANNED.test(source), false, file);
    assert.equal(PHONE.test(source), false, file);
  }
});
