import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FamilyKidsGuideCard } from '../components/FamilyKidsGuideCard.tsx';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  FAMILY_AGE_BANDS,
  FAMILY_SEASONS,
  FAMILY_SHEET_CLOSE,
  FAMILY_SHEET_HEADING,
  INFANT_GEAR_ASK,
  SUNDAY_ERRAND_REMINDER,
  buildFamilyKidsGuide,
  familyKidsViolations,
  formatFamilyKidsSheet,
  googleMapsFamilySearch,
  normalizeFamilyAge,
  normalizeFamilySeason,
  publishedFamilyFacts,
  type FamilyAgeBand,
  type FamilyKidsGuide,
  type FamilySeason,
} from './family-kids-guide.ts';
import type { HouseId } from './market/types.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const AGES = FAMILY_AGE_BANDS.map((item) => item.id);
const SEASONS = FAMILY_SEASONS.map((item) => item.id);

const SECRET =
  /\$|door\s*code|\bwi-?fi\b|\bwifi\b|\bpassword\b|801-|435-|\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

const RATINGS = /\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?-star\b|\bstar rating\b|\brated\b|\breview score\b/i;

function everyGuide(): FamilyKidsGuide[] {
  const guides: FamilyKidsGuide[] = [];
  for (const house of HOUSES) {
    for (const age of AGES) {
      for (const season of SEASONS) guides.push(buildFamilyKidsGuide({ house, age, season }));
    }
  }
  return guides;
}

function amenity(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).amenityGroups.flatMap((group) => group.items).find((item) => pattern.test(item));
  assert.ok(hit, `${house} amenity ${pattern}`);
  return hit;
}

function guideBlob(guide: FamilyKidsGuide): string {
  return JSON.stringify(guide);
}

test('published facts follow the listing and refuse gear the house did not name', () => {
  const river = publishedFamilyFacts('river');
  const ranch = publishedFamilyFacts('ranch');
  const lindon = publishedFamilyFacts('lindon');

  assert.equal(river.sauna, amenity('river', /^Barrel sauna$/i));
  assert.equal(river.hotTub, amenity('river', /^Hot tub$/i));
  assert.equal(river.gameGarage, amenity('river', /^Heated game garage$/i));
  assert.equal(river.riverFrontage, true);
  assert.equal(river.fencedYard, null);
  assert.equal(river.gameRoom, false);
  assert.equal(river.packPlay, null);
  assert.equal(river.highChair, null);
  assert.equal(river.crib, null);
  assert.equal(river.stairGate, null);
  assert.equal(river.babyMonitor, null);

  assert.equal(ranch.sauna, null);
  assert.equal(ranch.gameGarage, null);
  assert.equal(ranch.hotTub, amenity('ranch', /hot tub/i));
  assert.equal(ranch.pergolaHotTub, amenity('ranch', /pergola/i));
  assert.equal(ranch.fencedYard, amenity('ranch', /fenced yard/i));
  assert.equal(ranch.gameRoom, true);
  assert.equal(ranch.packPlay, amenity('ranch', /pack\s*.?\s*n play/i));
  assert.equal(ranch.highChair, amenity('ranch', /\bhigh chair\b/i));
  assert.equal(ranch.crib, null);
  assert.equal(ranch.stairGate, null);
  assert.equal(ranch.babyMonitor, null);
  assert.equal(ranch.stoneFireplace, null);

  assert.equal(lindon.sauna, null);
  assert.equal(lindon.hotTub, null);
  assert.equal(lindon.gameGarage, null);
  assert.equal(lindon.gameRoom, false);
  assert.equal(lindon.fencedYard, amenity('lindon', /^Fenced yard$/i));
  assert.equal(lindon.stoneFireplace, amenity('lindon', /stone fireplace/i));
  assert.equal(lindon.aquaticsAcrossStreet, true);
  assert.equal(lindon.packPlay, null);
  assert.equal(lindon.highChair, null);
  assert.equal(lindon.crib, null);
  assert.equal(lindon.stairGate, null);
  assert.equal(lindon.babyMonitor, null);
});

test('unknown house throws, and unknown age or season falls back', () => {
  assert.equal(normalizeFamilyAge('young_kids'), 'young_kids');
  assert.equal(normalizeFamilyAge('babies'), 'mixed_ages');
  assert.equal(normalizeFamilyAge(null), 'mixed_ages');
  assert.equal(normalizeFamilySeason('warm'), 'warm');
  assert.equal(normalizeFamilySeason('fall'), 'winter');
  assert.equal(normalizeFamilySeason(undefined), 'winter');
  const guide = buildFamilyKidsGuide({ house: 'ranch', age: 'nope', season: 'monsoon' });
  assert.equal(guide.age, 'mixed_ages');
  assert.equal(guide.season, 'winter');
  assert.throws(() => buildFamilyKidsGuide({ house: 'cabin' as HouseId }), /not in the portfolio/);
});

test('Google Maps links are search URLs', () => {
  const query = 'Thanksgiving Point Museum of Natural Curiosity, Lehi, Utah';
  const url = googleMapsFamilySearch(query);
  assert.equal(url, `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query }).toString()}`);
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://www.google.com');
  assert.equal(parsed.pathname, '/maps/search/');
  assert.equal(parsed.searchParams.get('api'), '1');
  assert.equal(parsed.searchParams.get('query'), query);
});

test('River House keeps the game garage, cold river, barrel sauna, and hot tub', () => {
  const water = houseStay('river').notes.find((note) => /river/i.test(note.title));
  assert.ok(water);
  for (const age of AGES) {
    for (const season of SEASONS) {
      const guide = buildFamilyKidsGuide({ house: 'river', age, season });
      const blob = guideBlob(guide);
      assert.match(blob, /Heated game garage/);
      assert.match(blob, /850 sq ft/);
      assert.match(blob, /Barrel sauna/);
      assert.match(blob, /Hot tub/);
      assert.match(blob, /cold and fast/);
      assert.match(blob, /Adult supervision is required/);
      assert.match(blob, /does not describe these bunks as toddler beds/);
      assert.match(blob, /Vivian Park/);
      assert.match(blob, /Provo River Parkway/);
      assert.equal(blob.includes(water.body), true);
      assert.equal(guide.stops.some((stop) => stop.mapsQuery === 'Vivian Park, Provo Canyon, Utah'), true);
      assert.equal(guide.gear.find((line) => line.id === 'gear-pack-play')?.status, 'unpublished');
      assert.equal(guide.gear.find((line) => line.id === 'gear-high-chair')?.status, 'unpublished');
      assert.match(guide.gear.find((line) => line.id === 'gear-crib')?.detail ?? '', /does not publish a crib/);
      assert.match(guide.gear.find((line) => line.id === 'gear-stair-gate')?.detail ?? '', /does not publish a stair gate/);
      assert.match(guide.gear.find((line) => line.id === 'gear-baby-monitor')?.detail ?? '', /does not publish a baby monitor/);
      assert.equal(blob.includes(amenity('ranch', /pack\s*.?\s*n play/i)), false);
      assert.equal(blob.includes(amenity('ranch', /\bhigh chair\b/i)), false);
      assert.doesNotMatch(blob, /fenced yard/i);
      assert.doesNotMatch(blob, /game room/i);
      assert.equal(guide.askNora, INFANT_GEAR_ASK);
    }
  }
});

test('Ranch House keeps the game room, fenced lawn, pergola cover, and published infant gear', () => {
  const pack = amenity('ranch', /pack\s*.?\s*n play/i);
  const chair = amenity('ranch', /\bhigh chair\b/i);
  const tub = houseStay('ranch').notes.find((note) => note.title === 'Hot tub');
  assert.ok(tub);
  for (const age of AGES) {
    for (const season of SEASONS) {
      const guide = buildFamilyKidsGuide({ house: 'ranch', age, season });
      const blob = guideBlob(guide);
      assert.match(blob, /game room/i);
      assert.match(blob, /Fenced yard and lawn/);
      assert.match(blob, /open for play/);
      assert.match(blob, /short drive to the Provo Canyon mouth/);
      assert.match(blob, /Hot tub under a pergola/);
      assert.match(blob, /Keep the cover on when not in use/);
      assert.match(blob, /Kids with an adult only/);
      assert.match(blob, /Adult supervision is required/);
      assert.equal(guide.gear.find((line) => line.id === 'gear-pack-play')?.status, 'published');
      assert.equal(guide.gear.find((line) => line.id === 'gear-pack-play')?.label, pack);
      assert.equal(guide.gear.find((line) => line.id === 'gear-high-chair')?.label, chair);
      assert.match(guide.gear.find((line) => line.id === 'gear-crib')?.detail ?? '', /does not publish a crib/);
      assert.match(guide.gear.find((line) => line.id === 'gear-stair-gate')?.detail ?? '', /does not publish a stair gate/);
      assert.match(guide.gear.find((line) => line.id === 'gear-baby-monitor')?.detail ?? '', /does not publish a baby monitor/);
      assert.equal(blob.includes(tub.body), true);
      assert.doesNotMatch(blob, /sauna/i);
      assert.doesNotMatch(blob, /barrel/i);
      assert.doesNotMatch(blob, /game garage/i);
      assert.doesNotMatch(blob, /cold and fast/i);
      assert.equal(guide.stops.some((stop) => stop.name === 'Thanksgiving Point'), true);
    }
  }
});

test('Lindon House keeps the fenced yard, stone hearth, and valley family stops', () => {
  for (const age of AGES) {
    for (const season of SEASONS) {
      const guide = buildFamilyKidsGuide({ house: 'lindon', age, season });
      const blob = guideBlob(guide);
      assert.match(blob, /Fenced yard/);
      assert.match(blob, /younger kids/i);
      assert.match(blob, /stone fireplace/i);
      assert.match(blob, /\bhearth\b/i);
      assert.match(blob, /Adult supervision is required/);
      assert.match(blob, /Thanksgiving Point/);
      assert.match(blob, /Museum of Natural Curiosity/);
      assert.match(blob, /Lindon Aquatics Center/);
      assert.match(blob, /across the street/i);
      assert.match(blob, /Provo River Parkway/);
      assert.match(guide.gear.find((line) => line.id === 'gear-pack-play')?.detail ?? '', /does not publish a pack/);
      assert.match(guide.gear.find((line) => line.id === 'gear-high-chair')?.detail ?? '', /does not publish a high chair/);
      assert.doesNotMatch(blob, /sauna/i);
      assert.doesNotMatch(blob, /hot tub/i);
      assert.doesNotMatch(blob, /\bbunk/i);
      assert.doesNotMatch(blob, /game garage/i);
      assert.doesNotMatch(blob, /game room/i);
      assert.equal(blob.includes(amenity('ranch', /pack\s*.?\s*n play/i)), false);
      assert.equal(guide.stops.some((stop) => stop.mapsQuery.includes('Thanksgiving Point Museum of Natural Curiosity')), true);
    }
  }
});

test('every house, age, and season stays free of prices, secrets, ratings, and booking phrases', () => {
  for (const guide of everyGuide()) {
    const blob = guideBlob(guide);
    assert.deepEqual(familyKidsViolations(guide), []);
    assert.equal(SECRET.test(blob), false);
    assert.equal(RATINGS.test(blob), false);
    assert.equal(guide.sheet.startsWith(FAMILY_SHEET_HEADING), true);
    assert.equal(guide.sheet.endsWith(FAMILY_SHEET_CLOSE), true);
    assert.equal(guide.sheet.includes(INFANT_GEAR_ASK), true);
    assert.equal(guide.sheet.includes(SUNDAY_ERRAND_REMINDER), true);
    assert.match(guide.sundayErrand, /diapers/i);
    assert.match(guide.sundayErrand, /groceries/i);
    assert.match(guide.sundayErrand, /pharmacy/i);
    assert.match(guide.sundayErrand, /Sunday/);
    const { sheet, ...draft } = guide;
    assert.equal(sheet, formatFamilyKidsSheet(draft));
    for (const stop of guide.stops) {
      const parsed = new URL(stop.mapsUrl);
      assert.equal(parsed.searchParams.get('api'), '1');
      assert.equal(parsed.searchParams.get('query'), stop.mapsQuery);
      assert.equal(guide.sheet.includes(stop.mapsUrl), true);
    }
  }
});

test('season swaps snow-play layers and sun and river layers', () => {
  for (const house of HOUSES) {
    for (const age of AGES) {
      const winter = buildFamilyKidsGuide({ house, age, season: 'winter' satisfies FamilySeason });
      const warm = buildFamilyKidsGuide({ house, age, season: 'warm' });
      assert.equal(winter.layers.title, 'Snow-play layers');
      assert.match(winter.layers.detail, /Snow-play layers/);
      assert.equal(winter.layers.items.includes('Waterproof shell'), true);
      assert.equal(warm.layers.title, 'Sun and river layers');
      assert.match(warm.layers.detail, /Sun and river layers/);
      assert.equal(warm.layers.items.includes('Sun hat'), true);
      assert.equal(guideBlob(winter).toLowerCase().includes('sun and river layers'), false);
      assert.equal(guideBlob(warm).toLowerCase().includes('snow-play layers'), false);
      if (house === 'river') {
        assert.equal(warm.layers.items.includes('Life jackets you bring if anyone enters the water'), true);
      } else {
        assert.match(warm.layers.detail, /not on the river/i);
        assert.equal(warm.layers.items.includes('Life jackets you bring if anyone enters the water'), false);
      }
    }
  }
});

test('age bands change the lead and keep the Nora gear boundary', () => {
  const leads = new Set<string>();
  for (const age of AGES) {
    const guide = buildFamilyKidsGuide({ house: 'river', age: age satisfies FamilyAgeBand, season: 'winter' });
    leads.add(guide.ageLead);
    assert.equal(guide.askNora, INFANT_GEAR_ASK);
    assert.equal(guide.checklist.some((item) => item.id === 'ask-nora'), true);
    assert.equal(guide.checklist.some((item) => item.id === 'sunday-errands'), true);
  }
  assert.equal(leads.size, AGES.length);
  const infants = buildFamilyKidsGuide({ house: 'lindon', age: 'infants_toddlers', season: 'warm' });
  const tweens = buildFamilyKidsGuide({ house: 'lindon', age: 'tweens_teens', season: 'warm' });
  assert.match(infants.ageLead, /Infants and toddlers/);
  assert.equal(infants.checklist.some((item) => item.id === 'own-sleep'), true);
  assert.match(tweens.ageLead, /Tweens and teens/);
  assert.equal(tweens.checklist.some((item) => item.id === 'own-sleep'), false);
  assert.equal(tweens.checklist.some((item) => item.id === 'group-agreement'), true);
});

test('a leaked price or a leaked sauna fails the guard', () => {
  const clean = buildFamilyKidsGuide({ house: 'lindon', age: 'young_kids', season: 'warm' });
  const priced = { ...clean, sheet: `${clean.sheet}\nGear $40` };
  assert.ok(familyKidsViolations(priced).includes('secret'));
  const soaked = { ...clean, ageLead: `${clean.ageLead} barrel sauna and hot tub` };
  const soakedErrors = familyKidsViolations(soaked);
  assert.ok(soakedErrors.includes('sauna-leak'));
  assert.ok(soakedErrors.includes('hot-tub-leak'));
});

test('the card renders the prep sheet, checklist, maps, and house boundaries', () => {
  const river = renderToStaticMarkup(createElement(FamilyKidsGuideCard, { house: 'river' }));
  const ranch = renderToStaticMarkup(createElement(FamilyKidsGuideCard, { house: 'ranch' }));
  const lindon = renderToStaticMarkup(createElement(FamilyKidsGuideCard, { house: 'lindon' }));
  const chooser = renderToStaticMarkup(createElement(FamilyKidsGuideCard, {}));

  for (const html of [river, ranch, lindon, chooser]) {
    assert.match(html, /data-bot="family-kids-guide-card"/);
    assert.match(html, /data-themes="alpine-pine fresh-snow"/);
    assert.match(html, /family-kids-sheet/);
    assert.match(html, /Family &amp; Kids Prep Sheet|Family & Kids Prep Sheet/);
    assert.match(html, /focus-visible/);
    assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /--uml-ink/);
    assert.match(html, /--uml-gold/);
    assert.match(html, /--font-display/);
    assert.match(html, /font-display/);
    assert.match(html, /role="checkbox"/);
    assert.match(html, /family-kids-copy/);
    assert.match(html, /family-kids-age-infants_toddlers/);
    assert.match(html, /family-kids-age-young_kids/);
    assert.match(html, /family-kids-age-tweens_teens/);
    assert.match(html, /family-kids-age-mixed_ages/);
    assert.match(html, /family-kids-season-winter/);
    assert.match(html, /family-kids-season-warm/);
    assert.match(html, /Snow-play layers/);
    assert.match(html, /Sun and river layers/);
    assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?/);
    assert.match(html, /Nora before arrival/);
    assert.match(html, /diapers, groceries, and pharmacy/i);
    assert.doesNotMatch(html, /\$/);
    assert.doesNotMatch(html, /801-|435-/);
    assert.doesNotMatch(html, /Book now|Instantly book|pay now/i);
    assert.doesNotMatch(html, /wi-?fi|password|door code/i);
  }

  assert.match(river, /data-house="river"/);
  assert.match(river, /data-age="mixed_ages"/);
  assert.match(river, /data-season="winter"/);
  assert.match(river, /Heated game garage/);
  assert.match(river, /Barrel sauna/);
  assert.match(river, /cold and fast/);
  assert.match(river, /family-kids-maps-vivian-park/);
  assert.doesNotMatch(river, /family-kids-house-ranch/);
  assert.doesNotMatch(river, /sauna-leak/);

  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.match(ranch, /open for play/);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /family-kids-maps-thanksgiving-point/);
  assert.doesNotMatch(ranch, /sauna/i);
  assert.doesNotMatch(ranch, /barrel/i);
  assert.doesNotMatch(ranch, /family-kids-house-lindon/);

  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /Fenced yard/);
  assert.match(lindon, /hearth/i);
  assert.match(lindon, /Thanksgiving Point/);
  assert.match(lindon, /younger kids/i);
  assert.doesNotMatch(lindon, /hot tub/i);
  assert.doesNotMatch(lindon, /sauna/i);
  assert.doesNotMatch(lindon, /\bbunk/i);

  assert.match(chooser, /data-house="river"/);
  assert.match(chooser, /family-kids-house-river/);
  assert.match(chooser, /family-kids-house-ranch/);
  assert.match(chooser, /family-kids-house-lindon/);
});
