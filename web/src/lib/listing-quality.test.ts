import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseFacts, houseProfile } from './house-catalog.ts';
import { experienceHubs } from './experience-hubs.ts';
import { houseGallery } from './house-photos.ts';
import { houseRules, quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS } from './house-stay.ts';
import {
  auditListingQuality,
  LISTING_AUDIT_TITLE,
  LISTING_CHECK_IDS,
  LISTING_FORBIDDEN_BOOKING,
  listingBrandIssues,
  listingDeskLead,
  listingPublicLines,
  listingReadinessScore,
  portfolioReadiness,
  visibleListingHouses,
  type ListingHouseId,
} from './listing-quality.ts';

const HOUSES: ListingHouseId[] = ['river', 'ranch', 'lindon'];

function capture(): string {
  return JSON.stringify({
    sleeps: { river: SLEEPS.river, ranch: SLEEPS.ranch, lindon: SLEEPS.lindon },
    houses: HOUSES.map((house) => ({
      profile: houseProfile(house),
      facts: houseFacts(house),
      stay: houseStay(house),
      rules: houseRules(house),
      quiet: quietHoursSentence(house),
      gallery: houseGallery(house),
      lines: listingPublicLines(house),
    })),
    hubs: experienceHubs(),
  });
}

test('live catalogs score 100 for River, Ranch, and Lindon', () => {
  const report = auditListingQuality();
  assert.equal(report.title, LISTING_AUDIT_TITLE);
  assert.equal(report.hideLindon, false);
  assert.equal(report.ready, true);
  assert.equal(report.score, 100);
  assert.equal(report.checksPassed, 18);
  assert.equal(report.checksTotal, 18);
  assert.deepEqual(
    report.houses.map((house) => house.id),
    ['river', 'ranch', 'lindon'],
  );

  for (const house of report.houses) {
    assert.equal(house.score, 100);
    assert.equal(house.passed, 6);
    assert.equal(house.total, 6);
    assert.deepEqual(
      house.checks.map((item) => item.id),
      [...LISTING_CHECK_IDS],
    );
    assert.equal(house.checks.every((item) => item.status === 'pass'), true);
  }

  assert.equal(report.text.startsWith(LISTING_AUDIT_TITLE), true);
  assert.match(report.text, /Portfolio readiness: 100 \/ 100/);
  assert.match(report.text, /Checks: 18 \/ 18/);
  assert.match(report.text, /Status: Ready/);
  assert.match(report.text, /River House, Ranch House, and Lindon House/);
  assert.equal(report.text.includes('Attention'), false);
  assert.deepEqual(auditListingQuality(), report);
});

test('each live check reads the published gallery, facts, clocks, rules, and hubs', () => {
  const report = auditListingQuality();
  for (const house of HOUSES) {
    const card = report.houses.find((item) => item.id === house);
    assert.ok(card);
    const gallery = houseGallery(house);
    const stay = houseStay(house);
    const covering = experienceHubs().filter((hub) => hub.houses.some((item) => item.id === house));
    assert.equal(card.checks.find((item) => item.id === 'gallery')?.detail, `${gallery.length} captioned photos`);
    assert.ok(gallery.length >= 2);
    assert.equal(gallery.every((photo) => photo.src.trim() && photo.caption.trim()), true);
    assert.match(card.checks.find((item) => item.id === 'facts')?.detail ?? '', new RegExp(`^Sleeps ${SLEEPS[house]}, \\d+ bedrooms, \\d+ baths, \\d+ highlights$`));
    assert.equal(card.checks.find((item) => item.id === 'stay')?.detail, `Check-in ${stay.checkIn}, check-out ${stay.checkOut}`);
    assert.equal(card.checks.find((item) => item.id === 'rules')?.detail, quietHoursSentence(house));
    assert.equal(card.checks.find((item) => item.id === 'brand')?.detail, 'Public catalog copy is clean');
    assert.equal(card.checks.find((item) => item.id === 'hubs')?.detail, `${covering.length} hubs link to /houses/${house}/`);
    assert.ok(covering.length >= 1);
  }

  assert.equal(report.hubs.length, 4);
  assert.equal(report.hubs.every((hub) => hub.linked), true);
  for (const hub of experienceHubs()) {
    assert.equal(hub.path, `/experiences/${hub.slug}/`);
    assert.equal(hub.headline.trim().length > 0, true);
    assert.equal(hub.seoTitle.trim().length > 0, true);
    assert.equal(hub.description.trim().length > 0, true);
    for (const card of hub.houses) {
      assert.equal(card.href, `/houses/${card.id}/`);
      assert.equal(card.sleeps, SLEEPS[card.id]);
      assert.equal(card.photo.src.trim().length > 0, true);
      assert.equal(card.photo.caption.trim().length > 0, true);
    }
  }
  const fishing = report.hubs.find((hub) => hub.slug === 'provo-river-fly-fishing');
  assert.deepEqual(fishing?.houses, ['river', 'lindon']);
});

test('public catalog lines stay free of secrets and booking pushes', () => {
  for (const house of HOUSES) {
    const lines = listingPublicLines(house);
    assert.ok(lines.length > 20);
    for (const line of lines) {
      assert.deepEqual(listingBrandIssues(line), [], `${house}: ${line}`);
    }
  }
});

test('the brand checker catches synthetic secrets and instant-booking phrases', () => {
  assert.deepEqual(listingBrandIssues('The door code is 4491'), ['door-code']);
  assert.deepEqual(listingBrandIssues('Door codes rotate nightly'), ['door-code']);
  assert.deepEqual(listingBrandIssues('Wi-Fi password: Alpine-Trail'), ['wifi-password']);
  assert.deepEqual(listingBrandIssues('wifi password secret'), ['wifi-password']);
  assert.deepEqual(listingBrandIssues('password AlpineGuest'), ['wifi-password']);
  assert.deepEqual(listingBrandIssues('Call 801-555-0199 for the lock'), ['phone']);
  assert.deepEqual(listingBrandIssues('Shop line 801-210-0096'), ['phone']);
  for (const phrase of LISTING_FORBIDDEN_BOOKING) {
    assert.deepEqual(listingBrandIssues(`Please ${phrase} today.`), ['instant-booking'], phrase);
  }
  assert.deepEqual(listingBrandIssues('door code 1, Wi-Fi password snow, 801-210-0096, book now'), [
    'door-code',
    'wifi-password',
    'phone',
    'instant-booking',
  ]);
  assert.deepEqual(listingBrandIssues('Fast Wi-Fi in the lodge. Reserve ahead. Sleeps 22. Book ahead.'), []);
  assert.deepEqual(listingBrandIssues(''), []);
  assert.deepEqual(listingBrandIssues('   '), []);
});

test('hideLindon drops Lindon from scorecards, the average, hubs, and the report', () => {
  const shown = auditListingQuality({ hideLindon: false });
  const hidden = auditListingQuality({ hideLindon: true });

  assert.deepEqual(visibleListingHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleListingHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(
    hidden.houses.map((house) => house.id),
    ['river', 'ranch'],
  );
  assert.equal(hidden.houses.some((house) => house.id === 'lindon'), false);
  assert.equal(hidden.score, portfolioReadiness(hidden.houses, { hideLindon: true }));
  assert.equal(hidden.score, 100);
  assert.equal(hidden.checksPassed, 12);
  assert.equal(hidden.checksTotal, 12);
  assert.equal(hidden.ready, true);
  assert.equal(/lindon/i.test(hidden.text), false);
  assert.equal(/lindon/i.test(listingDeskLead(true)), false);
  assert.match(listingDeskLead(true), /River House and Ranch House/);
  assert.match(hidden.text, /Houses: River House and Ranch House/);
  assert.match(hidden.text, /Checks: 12 \/ 12/);
  assert.equal(hidden.text.includes('Lindon House'), false);

  assert.match(shown.text, /Lindon House/);
  assert.match(listingDeskLead(false), /Lindon House/);
  assert.equal(shown.houses.some((house) => house.id === 'lindon'), true);

  const fishing = hidden.hubs.find((hub) => hub.slug === 'provo-river-fly-fishing');
  assert.deepEqual(fishing?.houses, ['river']);
  const reunions = hidden.hubs.find((hub) => hub.slug === 'provo-canyon-family-reunions');
  assert.deepEqual(reunions?.houses, ['river', 'ranch']);
  assert.equal(hidden.hubs.some((hub) => hub.houses.includes('lindon')), false);
  assert.equal(hidden.hubs.length, 4);
  assert.equal(shown.hubs.some((hub) => hub.houses.includes('lindon')), true);
});

test('readiness math is deterministic and ignores a hidden house', () => {
  assert.equal(listingReadinessScore(6, 6), 100);
  assert.equal(listingReadinessScore(5, 6), 83);
  assert.equal(listingReadinessScore(1, 6), 17);
  assert.equal(listingReadinessScore(0, 6), 0);
  assert.equal(listingReadinessScore(-1, 6), 0);
  assert.equal(listingReadinessScore(1, 0), 0);

  const rows = [
    { id: 'river' as const, score: 80 },
    { id: 'ranch' as const, score: 60 },
    { id: 'lindon' as const, score: 0 },
  ];
  assert.equal(portfolioReadiness(rows, { hideLindon: true }), 70);
  assert.equal(portfolioReadiness(rows, { hideLindon: false }), Math.round((80 + 60 + 0) / 3));
  assert.equal(portfolioReadiness(rows), 47);
  assert.equal(portfolioReadiness([], { hideLindon: true }), 0);
});

test('auditing leaves catalog objects unchanged', () => {
  const before = capture();
  const riverProfile = houseProfile('river');
  const riverStory = riverProfile.story[0];
  const ranchNearby = houseStay('ranch').nearby;
  const riverNotes = houseStay('river').notes;
  const lindonRules = houseRules('lindon');
  const hubs = experienceHubs();
  const sleeps = { river: SLEEPS.river, ranch: SLEEPS.ranch, lindon: SLEEPS.lindon };

  auditListingQuality();
  auditListingQuality({ hideLindon: true });
  listingBrandIssues('door code 4491 and Wi-Fi password snow and 801-555-0199 book now');
  listingPublicLines('ranch');
  portfolioReadiness(
    [
      { id: 'river', score: 80 },
      { id: 'ranch', score: 60 },
      { id: 'lindon', score: 10 },
    ],
    { hideLindon: true },
  );

  assert.equal(capture(), before);
  assert.equal(houseProfile('river'), riverProfile);
  assert.equal(riverProfile.story[0], riverStory);
  assert.equal(houseStay('ranch').nearby, ranchNearby);
  assert.equal(houseStay('river').notes, riverNotes);
  assert.equal(houseRules('lindon'), lindonRules);
  assert.equal(experienceHubs(), hubs);
  assert.deepEqual({ river: SLEEPS.river, ranch: SLEEPS.ranch, lindon: SLEEPS.lindon }, sleeps);
  assert.deepEqual(SLEEPS, { river: 22, ranch: 20, lindon: 12 });
});

test('the owner desk exposes the audit root, scorecards, hubs, and copy control', () => {
  const ui = readFileSync(new URL('../components/ListingQualityDesk.tsx', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="listing-quality-desk"/);
  assert.match(ui, /data-bot="listing-quality-portfolio"/);
  assert.match(ui, /data-bot="listing-quality-hubs"/);
  assert.match(ui, /data-bot="listing-quality-copy"/);
  assert.match(ui, /data-bot="listing-quality-report"/);
  assert.match(ui, /Copy Audit Report/);
  assert.match(ui, /auditListingQuality/);
  assert.match(ui, /listingDeskLead/);
  assert.match(ui, /hideLindon/);
  assert.equal(ui.includes('Lindon House'), false);
  assert.match(ui, /listing-quality-house-/);
  assert.match(ui, /listing-quality-check-/);
  assert.match(ui, /Pass/);
  assert.match(ui, /Attention/);
});
