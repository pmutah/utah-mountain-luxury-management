import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseGallery } from './house-photos.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  LOOKBOOK_SEASONS,
  PLANNING_DISCLAIMER,
  VENUE_CATALOG,
  VENUE_CATEGORIES,
  bestBaseHouse,
  bestHouseForVenue,
  buildShareableItinerary,
  houseExploreHref,
  lookbookHero,
  lookbookRenderingNote,
  lookbookSeasonForMonth,
  lookbookSeasonLine,
  lookbookStats,
  rankHousesForVenue,
  venueById,
  venueMatrixPublicCopy,
  venuesForCategory,
} from './venue-matrix.ts';

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const CATEGORIES = ['wedding', 'ski', 'sports_campus', 'water_trails', 'airports'] as const;
const REQUIRED_IDS = [
  'sundance',
  'lavell-edwards',
  'bridal-veil',
  'deer-creek',
  'park-city',
  'slc-airport',
  'timpanogos-cave',
  'aspen-grove',
  'uvu',
  'thanksgiving-point',
  'provo-canyon-trailheads',
  'lindon-aquatics',
] as const;

const FORBIDDEN =
  /\$\s?\d|door\s*code|wi-?fi|password|\b801\b|book now|instantly book|confirm booking|pay now|we will charge/i;

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function origin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8').replace(/^.*\bUNSAFE\b.*$/gm, '');
}

test('every category has venues and the published list is present', () => {
  assert.deepEqual(
    VENUE_CATEGORIES.map((item) => item.id),
    ['all', ...CATEGORIES],
  );
  for (const category of CATEGORIES) {
    const rows = venuesForCategory(category);
    assert.ok(rows.length > 0, category);
    assert.equal(
      rows.every((row) => row.categories.includes(category)),
      true,
      category,
    );
  }
  assert.equal(venuesForCategory('all').length, VENUE_CATALOG.length);
  const ids = new Set(VENUE_CATALOG.map((row) => row.id));
  assert.equal(ids.size, VENUE_CATALOG.length);
  for (const id of REQUIRED_IDS) assert.ok(ids.has(id), id);
  assert.equal(venueById('missing'), null);
  assert.deepEqual(rankHousesForVenue('missing'), []);
});

test('canyon-table venues keep the published minutes and the closest house', () => {
  const sundance = pin('sundance');
  const sundanceRanks = rankHousesForVenue('sundance');
  assert.equal(bestHouseForVenue('sundance'), 'river');
  assert.equal(sundanceRanks[0]?.house, 'river');
  assert.equal(sundanceRanks[0]?.closest, true);
  for (const house of HOUSES) {
    assert.equal(venueById('sundance')?.drives[house].minutes, sundance.minutes[house]);
    assert.equal(venueById('sundance')?.drives[house].miles, origin('sundance-origin').milesTo[house]);
  }

  const aquaticsPin = pin('lindon');
  const aquatics = rankHousesForVenue('lindon-aquatics');
  assert.equal(bestHouseForVenue('lindon-aquatics'), 'lindon');
  assert.equal(aquatics[0]?.timeLabel, 'Across the street');
  for (const house of HOUSES) {
    assert.equal(venueById('lindon-aquatics')?.drives[house].minutes, aquaticsPin.minutes[house]);
  }

  const bridal = pin('bridal');
  const deer = pin('deercreek');
  const vivian = pin('vivian');
  for (const house of HOUSES) {
    assert.equal(venueById('bridal-veil')?.drives[house].minutes, bridal.minutes[house]);
    assert.equal(venueById('deer-creek')?.drives[house].minutes, deer.minutes[house]);
    assert.equal(venueById('provo-canyon-trailheads')?.drives[house].minutes, vivian.minutes[house]);
    assert.equal(venueById('park-city')?.drives[house].minutes, origin('parkcity').minutesTo[house]);
    assert.equal(venueById('park-city')?.drives[house].miles, origin('parkcity').milesTo[house]);
    assert.equal(venueById('slc-airport')?.drives[house].minutes, origin('slc').minutesTo[house]);
    assert.equal(venueById('pvu-airport')?.drives[house].minutes, origin('pvu').minutesTo[house]);
    assert.equal(venueById('thanksgiving-point')?.drives[house].minutes, origin('siliconslopes').minutesTo[house]);
    assert.equal(venueById('lavell-edwards')?.drives[house].minutes, origin('byu').minutesTo[house]);
  }
  assert.equal(bestHouseForVenue('bridal-veil'), 'river');
  assert.equal(bestHouseForVenue('deer-creek'), 'river');
  assert.equal(bestHouseForVenue('provo-canyon-trailheads'), 'river');
  assert.equal(venueById('provo-canyon-trailheads')?.drives.river.timeLabel, 'At the trailhead');
  assert.equal(bestHouseForVenue('park-city'), 'river');
  assert.equal(bestHouseForVenue('slc-airport'), 'ranch');
  assert.equal(bestHouseForVenue('thanksgiving-point'), 'ranch');
});

test('closest-house scoring handles ties and composed figures', () => {
  const byu = rankHousesForVenue('lavell-edwards');
  assert.equal(byu[0]?.closest, true);
  assert.equal(byu[1]?.closest, true);
  assert.equal(byu[2]?.closest, false);
  assert.equal(byu[0]?.minutes, byu[1]?.minutes);
  assert.equal(bestHouseForVenue('lavell-edwards'), 'lindon');
  assert.ok((byu[2]?.minutes ?? 0) > (byu[0]?.minutes ?? 0));

  const uvu = venueById('uvu');
  const stadium = venueById('lavell-edwards');
  assert.ok(uvu && stadium);
  assert.equal(uvu.drives.lindon.minutes, 10);
  const gap = stadium.drives.lindon.minutes - uvu.drives.lindon.minutes;
  assert.equal(uvu.drives.ranch.minutes, stadium.drives.ranch.minutes - gap);
  assert.equal(uvu.drives.river.minutes, stadium.drives.river.minutes - gap);
  const uvuRanks = rankHousesForVenue('uvu');
  assert.equal(uvuRanks[0]?.closest && uvuRanks[1]?.closest, true);
  assert.equal(bestHouseForVenue('uvu'), 'lindon');

  const resort = venueById('sundance');
  const aspen = venueById('aspen-grove');
  assert.ok(resort && aspen);
  const extra = aspen.drives.river.minutes - resort.drives.river.minutes;
  assert.ok(extra > 0);
  assert.equal(aspen.drives.ranch.minutes - resort.drives.ranch.minutes, extra);
  assert.equal(aspen.drives.lindon.minutes - resort.drives.lindon.minutes, extra);
  assert.equal(bestHouseForVenue('aspen-grove'), 'river');
  assert.equal(aspen.provenance, 'composed');

  const cave = venueById('timpanogos-cave');
  const lindonHouse = pin('lindon');
  assert.ok(cave);
  assert.equal(cave.drives.ranch.minutes - cave.drives.lindon.minutes, lindonHouse.minutes.ranch);
  assert.equal(cave.drives.river.minutes - cave.drives.lindon.minutes, lindonHouse.minutes.river);
  assert.equal(bestHouseForVenue('timpanogos-cave'), 'lindon');
  assert.equal(cave.provenance, 'composed');

  for (const row of VENUE_CATALOG) {
    const ranks = rankHousesForVenue(row.id);
    assert.equal(ranks.length, 3);
    for (let index = 1; index < ranks.length; index += 1) {
      assert.ok((ranks[index - 1]?.minutes ?? 0) <= (ranks[index]?.minutes ?? 0));
    }
    const closest = ranks.filter((rank) => rank.closest);
    assert.ok(closest.length >= 1);
    assert.equal(
      closest.every((rank) => rank.minutes === ranks[0]?.minutes),
      true,
    );
    for (const rank of ranks) {
      assert.equal(rank.sleeps, SLEEPS[rank.house]);
      assert.equal(Number.isInteger(rank.minutes), true);
      assert.ok(rank.minutes >= 0);
      assert.match(rank.mapsUrl, /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
      assert.match(rank.mapsUrl, /travelmode=driving/);
      assert.equal(rank.exploreHref, `/houses/${rank.house}/`);
    }
  }
});

test('the shuttle plan names a base house, orders stops, and states capacity from SLEEPS', () => {
  assert.equal(bestBaseHouse(['sundance']), 'river');
  assert.equal(bestBaseHouse(['lindon-aquatics']), 'lindon');
  assert.equal(bestBaseHouse(['slc-airport']), 'ranch');
  assert.equal(houseExploreHref('ranch'), '/houses/ranch/');

  const canyon = buildShareableItinerary({ house: 'river', venueIds: ['sundance', 'bridal-veil', 'nope'] });
  assert.equal(canyon.legs.length, 1 + 1);
  assert.equal(canyon.legs[0]?.venueId, 'bridal-veil');
  assert.equal(canyon.legs[1]?.venueId, 'sundance');
  assert.match(canyon.shareText, /The River House/);
  assert.match(canyon.shareText, /Not live traffic/);
  assert.match(canyon.shuttleSummary, /Provo Canyon loop/);
  assert.equal(canyon.sleeps, SLEEPS.river);
  assert.equal(canyon.sleepsTogether, SLEEPS_TOGETHER);
  assert.equal(canyon.partyFits, null);

  const fitted = buildShareableItinerary({ house: 'river', guests: SLEEPS.river, venueIds: ['sundance'] });
  assert.equal(fitted.partyFits, true);
  assert.match(fitted.partyNote, /This party fits/);
  assert.match(fitted.shareText, new RegExp(String(SLEEPS_TOGETHER)));

  const overflow = buildShareableItinerary({
    house: 'lindon',
    guests: SLEEPS.lindon + 1,
    venueIds: ['lindon-aquatics'],
  });
  assert.equal(overflow.partyFits, false);
  assert.match(overflow.shareText, /together sleep/);
  assert.match(overflow.shareText, new RegExp(String(SLEEPS_TOGETHER)));
  assert.match(overflow.legs[0]?.timeLabel ?? '', /Across the street/);

  const emptyParty = buildShareableItinerary({ house: 'ranch', guests: 0, venueIds: ['uvu'] });
  assert.equal(emptyParty.partyFits, false);
  assert.match(emptyParty.partyNote, /overnight guests/);
});

test('lookbook photos, seasons, and sleep stats stay on the published sources', () => {
  for (const house of HOUSES) {
    const hero = lookbookHero(house);
    const gallery = houseGallery(house);
    assert.ok(hero.src.startsWith('/houses/'));
    assert.ok(gallery.some((photo) => photo.src === hero.src));
    assert.equal(hero.drawing, false);
    assert.equal(/rendering|floor plan|site plan/i.test(hero.caption), false);
    const stats = lookbookStats(house);
    assert.match(stats.map((stat) => stat.value).join(' '), new RegExp(`Sleeps ${SLEEPS[house]}`));
    for (const season of LOOKBOOK_SEASONS) {
      const line = lookbookSeasonLine(house, season);
      assert.ok(line.title.length > 0);
      assert.match(line.body, /typical planning/);
    }
  }
  assert.match(lookbookRenderingNote('river'), /architectural renderings/i);
  assert.match(lookbookRenderingNote('river'), /drawings/i);
  assert.equal(lookbookRenderingNote('ranch'), '');
  assert.equal(lookbookRenderingNote('lindon'), '');
  assert.equal(lookbookSeasonForMonth(12), 'winter');
  assert.equal(lookbookSeasonForMonth(3), 'winter');
  assert.equal(lookbookSeasonForMonth(4), 'spring');
  assert.equal(lookbookSeasonForMonth(7), 'summer');
  assert.equal(lookbookSeasonForMonth(10), 'fall');
  assert.match(lookbookHero('ranch').caption, /pergola/i);
});

test('guest copy has no prices, secrets, phone numbers, or forbidden booking phrases', () => {
  const copy = venueMatrixPublicCopy();
  assert.match(copy, /Not live traffic/);
  assert.doesNotMatch(copy.replaceAll(PLANNING_DISCLAIMER, ''), /live traffic/i);
  assert.doesNotMatch(copy, FORBIDDEN);
  assert.doesNotMatch(copy, /real-time traffic|current traffic/i);

  const files = [
    'src/lib/venue-matrix.ts',
    'src/components/VenueDistanceMatrix.tsx',
    'src/components/PropertyLookbookBanner.tsx',
  ];
  for (const file of files) {
    const text = source(file);
    assert.doesNotMatch(text, FORBIDDEN, file);
    assert.doesNotMatch(text, /\b[Ss]leeps\s+\d+/);
    assert.doesNotMatch(text, /river:\s*2[245]\b/);
    assert.doesNotMatch(text, /together sleep \d/);
  }
});

test('the matrix and lookbook support both themes, reduced motion, maps, and a direct hold', () => {
  const matrix = source('src/components/VenueDistanceMatrix.tsx');
  const banner = source('src/components/PropertyLookbookBanner.tsx');
  for (const text of [matrix, banner]) {
    assert.match(text, /data-themes="alpine-pine fresh-snow"/);
    assert.match(text, /Alpine Pine/);
    assert.match(text, /Fresh Snow/);
    assert.match(text, /html\[data-theme="snow"\]/);
    assert.match(text, /prefers-reduced-motion:\s*reduce/);
    assert.match(text, /motion-reduce:transition-none/);
    assert.match(text, /var\(--uml-ink\)/);
    assert.match(text, /var\(--uml-card\)/);
    assert.match(text, /var\(--uml-gold\)/);
    assert.match(text, /Explore this house/);
    assert.match(text, /PLANNING_DISCLAIMER/);
    assert.match(text, /HOLD_CTA/);
  }
  assert.match(matrix, /rankHousesForVenue/);
  assert.match(matrix, /buildShareableItinerary/);
  assert.match(matrix, /Google Maps/);
  assert.match(matrix, /venue-directions-/);
  assert.match(matrix, /houseExploreHref/);
  assert.match(banner, /houseGallery/);
  assert.match(banner, /photoSrcSet/);
  assert.match(banner, /lookbook-rendering/);
  assert.match(banner, /#book/);
  assert.match(banner, /HOLD_REASSURANCE/);
});
