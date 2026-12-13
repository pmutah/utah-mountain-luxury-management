import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CANYON_PINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { houseRules, petRule } from './house-rules.ts';
import { houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { PetStayGuideCard } from '../components/PetStayGuideCard.tsx';
import {
  PAW_SEASONS,
  PET_ASK_NORA,
  PET_BRIEF_CLOSE,
  PET_GUIDE_TITLE,
  PET_HOLD_LINE,
  PET_PACK_ITEMS,
  PET_TRAIL_CATEGORIES,
  PROVO_LEASH_CONTRAST,
  WARM_PAW_TIPS,
  WATERSHED_DOG_BAN,
  WINTER_PAW_TIPS,
  googleMapsSearchUrl,
  guestPetCopyOk,
  normalizePacked,
  normalizePawSeason,
  normalizePetCategory,
  normalizePetScope,
  petStayGuide,
  petStayViolations,
  petTrailStops,
  petTravelBrief,
  type PawSeason,
  type PetStayGuide,
  type PetTrailCategory,
} from './pet-stay-guide.ts';

const SOURCE = readFileSync(new URL('./pet-stay-guide.ts', import.meta.url), 'utf8');
const CARD = readFileSync(new URL('../components/PetStayGuideCard.tsx', import.meta.url), 'utf8');
const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const CATEGORIES = PET_TRAIL_CATEGORIES.map((item) => item.id);
const SEASONS = PAW_SEASONS.map((item) => item.id);

function amenity(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    const hit = group.items.find((item) => pattern.test(item));
    if (hit) return hit;
  }
  return null;
}

function nearby(house: HouseId, name: string) {
  const place = houseStay(house).nearby.find((item) => item.name === name);
  assert.ok(place, `${house} ${name}`);
  return place;
}

function everyGuide(): PetStayGuide[] {
  const guides: PetStayGuide[] = [];
  const scopes = [undefined, 'together', ...HOUSES] as const;
  for (const house of scopes) {
    for (const category of CATEGORIES) {
      for (const season of SEASONS) {
        guides.push(petStayGuide({ house, category, season, packed: ['leash', 'towel'] }));
      }
    }
  }
  return guides;
}

function html(house?: HouseId | 'together'): string {
  return renderToStaticMarkup(createElement(PetStayGuideCard, house ? { house } : {}));
}

test('filters, scopes, and map links stay on the published set', () => {
  assert.deepEqual(CATEGORIES, ['leashed_canyon_valley', 'watershed_no_dogs', 'dog_parks_stops']);
  assert.deepEqual(SEASONS, ['winter', 'warm']);
  assert.equal(normalizePetScope('river'), 'river');
  assert.equal(normalizePetScope('together'), 'together');
  assert.equal(normalizePetScope('hotel'), 'portfolio');
  assert.equal(normalizePetScope(undefined), 'portfolio');
  assert.equal(normalizePetCategory('watershed_no_dogs'), 'watershed_no_dogs');
  assert.equal(normalizePetCategory('sauna'), 'leashed_canyon_valley');
  assert.equal(normalizePawSeason('warm'), 'warm');
  assert.equal(normalizePawSeason('july'), 'winter');
  assert.deepEqual(normalizePacked(['towel', 'nope', 'leash', 'leash']), ['leash', 'towel']);

  const portfolio = petStayGuide();
  const together = petStayGuide({ house: 'together' });
  assert.equal(portfolio.scope, 'portfolio');
  assert.equal(portfolio.stayLabel, 'All three Utah Mountain Luxury houses');
  assert.equal(together.stayLabel, 'River, Ranch, and Lindon together');
  assert.deepEqual(
    portfolio.policies.map((policy) => policy.house),
    ['river', 'ranch', 'lindon'],
  );
  assert.deepEqual(
    petStayGuide({ house: 'ranch' }).policies.map((policy) => policy.house),
    ['ranch'],
  );
  assert.equal(portfolio.category, 'leashed_canyon_valley');
  assert.equal(portfolio.season, 'winter');
  assert.equal(portfolio.title, PET_GUIDE_TITLE);

  const query = 'Vivian Park, Provo Canyon, UT 84604';
  const url = googleMapsSearchUrl(query);
  assert.equal(url, `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query }).toString()}`);
  assert.equal(new URL(url).pathname, '/maps/search/');
});

test('every house quotes the published pet rule and no fee amount', () => {
  for (const house of HOUSES) {
    const policy = petStayGuide({ house }).policies[0];
    assert.ok(policy);
    assert.equal(policy.rule, petRule(house));
    assert.match(policy.rule, /Dogs only, up to 2, under 50 lb each/);
    assert.match(policy.rule, /No cats/);
    assert.match(policy.rule, /A pet fee applies per stay/);
    assert.equal(policy.rule.includes('$'), false);
    assert.doesNotMatch(policy.rule, /breed/i);
    assert.equal(policy.rule.replace(/under 50 lb each/g, '').includes('lb'), false);
  }
  const together = petStayGuide({ house: 'together' });
  assert.equal(new Set(together.policies.map((policy) => policy.rule)).size, 1);
  assert.equal(guestPetCopyOk('Dogs only, up to 2, under 50 lb each. No cats. A pet fee applies per stay.'), true);
  assert.equal(guestPetCopyOk('Pets: dogs only. $149 per stay.'), false);
  assert.equal(guestPetCopyOk('Call 801-555-0100'), false);
  assert.equal(guestPetCopyOk('Book now'), false);
  assert.equal(guestPetCopyOk('About 10 minutes up the canyon'), false);
});

test('grounds quote the listing yard and keep the river on the River House', () => {
  const lindonYard = amenity('lindon', /\bfenced yard\b/i);
  const ranchYard = amenity('ranch', /\bfenced yard\b/i);
  assert.equal(lindonYard, 'Fenced yard');
  assert.equal(ranchYard, 'Fenced yard and lawn');
  assert.equal(amenity('river', /\bfenced yard\b/i), null);

  const lindon = petStayGuide({ house: 'lindon' }).policies[0];
  const ranch = petStayGuide({ house: 'ranch' }).policies[0];
  const river = petStayGuide({ house: 'river' }).policies[0];
  assert.ok(lindon && ranch && river);
  assert.match(lindon.grounds, /publishes Fenced yard/);
  assert.match(lindon.grounds, /supervised yard breaks in the valley/);
  assert.match(lindon.grounds, /across the street from the Lindon Aquatics Center/i);
  assert.match(lindon.grounds, /Provo Canyon mouth is close enough for a canyon day/);
  assert.match(lindon.grounds, /is not on the Provo River/);
  assert.doesNotMatch(lindon.grounds, /US-189/);
  assert.doesNotMatch(lindon.grounds, /deer and moose/i);

  assert.ok(ranch.grounds.includes(ranchYard));
  assert.match(ranch.grounds, /half-acre lot in Lindon/);
  assert.match(ranch.grounds, /a short drive to the Provo Canyon mouth/);
  assert.match(ranch.grounds, /is not on the Provo River/);
  assert.match(ranch.grounds, /deer and moose/);
  assert.match(ranch.grounds, /US-189/);
  assert.match(ranch.grounds, /cold, fast Provo River water/);

  const water = houseRules('river').find((rule) => rule.id === 'river')?.text ?? '';
  assert.match(water, /The Provo River runs cold and fast, especially in spring/);
  assert.ok(river.grounds.includes(water));
  assert.match(river.grounds, /does not publish a fenced yard/);
  assert.match(river.grounds, /paved river trail ends/);
  assert.match(river.grounds, /River frontage at Vivian Park/);
  assert.match(river.grounds, /US-189/);
  assert.match(river.grounds, /deer and moose/);
  assert.doesNotMatch(river.grounds, /is not on the Provo River/);
  assert.equal(ranch.grounds.includes(water), false);
  assert.equal(lindon.grounds.includes(water), false);

  for (const policy of [lindon, ranch, river]) {
    assert.match(policy.grounds, /leashed/i);
    assert.match(policy.grounds, /never leave pets unattended outside/i);
    assert.doesNotMatch(policy.grounds, /sauna|hot tub|pergola|fire pit|wi-?fi|\$/i);
  }
});

test('leashed stops cite the guest guide and do not invent a drive time', () => {
  const pin = CANYON_PINS.find((item) => item.id === 'vivian');
  assert.ok(pin);
  for (const house of HOUSES) {
    const stops = petTrailStops('leashed_canyon_valley', house);
    const parkway = stops.find((stop) => stop.id === 'provo-river-parkway');
    const vivian = stops.find((stop) => stop.id === 'vivian-lower-canyon');
    const valley = stops.find((stop) => stop.id === 'lindon-valley-corridors');
    assert.ok(parkway && vivian && valley);
    const published = nearby(house, 'Provo River Parkway');
    assert.ok(parkway.note.includes(published.note));
    if (published.area) assert.ok(parkway.note.includes(published.area));
    const bridal = nearby(house, 'Bridal Veil Falls');
    assert.ok(vivian.note.includes(bridal.note));
    assert.ok(vivian.note.includes(pin.note));
    assert.equal(vivian.mapsQuery, pin.mapsQuery);
    assert.equal(valley.mapsQuery, 'Utah Valley Lindon neighborhood trails');
    for (const stop of stops) {
      assert.equal(stop.access, 'leashed');
      assert.equal(stop.mapsUrl, googleMapsSearchUrl(stop.mapsQuery));
      assert.doesNotMatch(stop.note, /\bminutes?\b|\b\d+\s*hours?\b/i);
      assert.doesNotMatch(stop.note, new RegExp(`\\b${pin.minutes[house]}\\s+minutes\\b`));
    }
  }
  const both = petTrailStops('leashed_canyon_valley', 'together').find((stop) => stop.id === 'provo-river-parkway');
  assert.ok(both);
  assert.match(both.note, /The River House guest guide/);
  assert.match(both.note, /The Ranch House and The Lindon House guest guide/);
  assert.doesNotMatch(petTrailStops('leashed_canyon_valley', 'river').map((stop) => stop.id).join(), /cottonwood|dog-park/);
});

test('watershed stops warn that Salt Lake County prohibits dogs', () => {
  const stops = petTrailStops('watershed_no_dogs', 'portfolio');
  assert.deepEqual(
    stops.map((stop) => stop.id),
    ['big-cottonwood', 'little-cottonwood', 'parleys-watershed', 'city-creek-watershed'],
  );
  const notes = stops.map((stop) => stop.note).join('\n');
  assert.match(notes, /Big Cottonwood Canyon/);
  assert.match(notes, /Little Cottonwood Canyon/);
  assert.match(notes, /Parleys Canyon watershed zone/);
  assert.match(notes, /City Creek watershed zone/);
  assert.match(notes, /Salt Lake County watershed ordinance/);
  assert.match(notes, /prohibits dogs/);
  assert.match(notes, /citation or a wasted trip/);
  assert.doesNotMatch(notes, /\$|fine of|801-|435-/i);
  for (const stop of stops) {
    assert.equal(stop.access, 'prohibited');
    assert.equal(stop.source, 'Salt Lake County watershed ordinance');
    assert.equal(stop.mapsUrl, googleMapsSearchUrl(stop.mapsQuery));
  }
  const warning = petStayGuide({ category: 'leashed_canyon_valley' }).watershedWarning;
  assert.ok(warning.includes(PROVO_LEASH_CONTRAST));
  assert.ok(warning.includes(WATERSHED_DOG_BAN));
  assert.doesNotMatch(warning, /Provo Canyon[^.]*prohibit/i);
});

test('dog-park stops are map searches without hours or a score', () => {
  const stops = petTrailStops('dog_parks_stops');
  assert.deepEqual(
    stops.map((stop) => stop.mapsQuery),
    ['dog park Lindon UT', 'dog park Provo UT', 'leashed dog walk Utah Valley'],
  );
  for (const stop of stops) {
    assert.equal(stop.access, 'confirm');
    assert.equal(stop.source, 'Map search only');
    assert.match(stop.note, /Confirm the stop before you go/);
    assert.match(stop.note, /does not publish hours or a drive time/);
    assert.match(stop.note, /does not score this stop/);
    assert.doesNotMatch(stop.note, /\b\d{1,2}:\d{2}\b|\bstars?\b|\brated\b|\bopen daily\b/i);
    assert.equal(stop.mapsUrl.startsWith('https://www.google.com/maps/search/?'), true);
  }
});

test('winter and warm paw tips cover salt, pavement, foxtails, and snowmelt', () => {
  const winter = petStayGuide({ season: 'winter' });
  const warm = petStayGuide({ season: 'warm' });
  assert.deepEqual(winter.seasonTips, [...WINTER_PAW_TIPS]);
  assert.deepEqual(warm.seasonTips, [...WARM_PAW_TIPS]);
  assert.match(winter.seasonTips.join('\n'), /salt/i);
  assert.match(winter.seasonTips.join('\n'), /ice-melt/i);
  assert.match(winter.seasonTips.join('\n'), /cold snow/i);
  assert.match(warm.seasonTips.join('\n'), /hot valley pavement/i);
  assert.match(warm.seasonTips.join('\n'), /foxtails/i);
  assert.match(warm.seasonTips.join('\n'), /Carry water/);
  assert.match(warm.seasonTips.join('\n'), /snowmelt/i);
  assert.match(warm.seasonTips.join('\n'), /cold and fast/);
  assert.equal(winter.seasonTips.join('\n').includes('foxtails'), false);
  assert.equal(warm.seasonTips.join('\n').includes('ice-melt'), false);
});

test('the packing brief checks chosen items and drops unknown ids', () => {
  const guide = petStayGuide({ house: 'lindon', packed: ['sauna', 'leash', 'towel', 'leash'] });
  assert.deepEqual(
    guide.pack.filter((item) => item.packed).map((item) => item.id),
    ['leash', 'towel'],
  );
  assert.match(guide.brief, /\[x\] Leash/);
  assert.match(guide.brief, /\[ \] Waste bags/);
  assert.match(guide.brief, /\[x\] Towel/);
  assert.match(guide.brief, /\[ \] Paw balm or booties/);
  assert.match(guide.brief, /\[ \] Collapsible water bowl/);
  assert.match(guide.brief, /\[ \] Crate or bed, if you use one/);
  assert.equal(guide.brief.includes('sauna'), false);
  assert.equal(petTravelBrief({ packed: ['water-bowl'] }).includes('[x] Collapsible water bowl'), true);
  assert.ok(guide.brief.endsWith(PET_BRIEF_CLOSE));
  assert.ok(guide.brief.includes(PET_ASK_NORA));
  assert.ok(guide.brief.includes(PET_HOLD_LINE));
});

test('Nora confirms dogs before a hold, and the guide does not book or approve a party', () => {
  const guide = petStayGuide({ house: 'together' });
  assert.equal(guide.askNora, PET_ASK_NORA);
  assert.match(guide.askNora, /Include dogs in your inquiry or stay request/);
  assert.match(guide.askNora, /Nora can confirm house-specific guidelines before holding/);
  assert.match(guide.holdLine, /does not send a request or hold a date/);
  assert.doesNotMatch(guide.brief, /written approval|advance approval|book now|instantly book|instant book|pay now/i);
  assert.doesNotMatch(guide.brief, /No parties/);
  assert.doesNotMatch(guide.brief, /off[-\s]?leash/i);
});

test('every house, filter, and season passes the guest-copy guard', () => {
  const guides = everyGuide();
  assert.equal(guides.length, 30);
  for (const guide of guides) {
    assert.deepEqual(petStayViolations(guide), []);
    assert.equal(guide.brief.includes('$'), false);
    assert.doesNotMatch(guide.brief, /801-|435-|door\s*code|wi-?fi|password|sauna|hot tub|pergola|fire pit/i);
    assert.doesNotMatch(guide.brief, /\bminutes?\b/i);
    assert.doesNotMatch(guide.brief, /Deer Creek/);
    assert.match(guide.brief, /Big Cottonwood Canyon/);
    assert.match(guide.brief, /prohibit dogs under the Salt Lake County watershed ordinance/);
  }
});

test('a leaked price, phone, soak, or rating fails the guard', () => {
  const clean = petStayGuide({ house: 'lindon', season: 'warm' });
  assert.deepEqual(petStayViolations(clean), []);
  assert.ok(petStayViolations({ ...clean, brief: `${clean.brief}\nGear $40` }).includes('secret'));
  assert.ok(petStayViolations({ ...clean, askNora: 'Call 801-555-0199' }).includes('secret'));
  assert.ok(petStayViolations({ ...clean, holdLine: 'Book now' }).includes('booking'));
  assert.ok(petStayViolations({ ...clean, watershedWarning: `${clean.watershedWarning} barrel sauna and hot tub` }).includes('amenity-leak'));
  assert.ok(petStayViolations({ ...clean, seasonTips: ['Rated 5 stars'] }).includes('rating'));
  assert.equal(guestPetCopyOk('Instant book the sauna'), false);
});

test('the engine stays free of the DOM and the desk fee', () => {
  assert.doesNotMatch(SOURCE, /\bdocument\b|\bwindow\b|\blocalStorage\b|\bnavigator\b/);
  assert.doesNotMatch(SOURCE, /petRuleLine\(|\bPET_FEE\b|\$149/);
  assert.match(CARD, /data-bot="pet-stay-guide-card"/);
  assert.match(CARD, /data-themes="alpine-pine fresh-snow"/);
  assert.match(CARD, /font-display/);
  assert.match(CARD, /--font-display/);
  assert.match(CARD, /focus-visible/);
  assert.match(CARD, /prefers-reduced-motion/);
  assert.match(CARD, /--uml-ink/);
  assert.match(CARD, /--uml-gold/);
  assert.match(CARD, /<textarea/);
  assert.match(CARD, /\.select\(\)/);
  assert.match(CARD, /Copy Dog-Travel & Trail Brief/);
  assert.match(CARD, /role="checkbox"/);
  assert.doesNotMatch(CARD, /\$149|801-|435-|Book now|Instantly book|pay now|localStorage/i);
});

test('the rendered card is house-honest in Alpine Pine and Fresh Snow tokens', () => {
  const portfolio = html();
  const together = html('together');
  const river = html('river');
  const ranch = html('ranch');
  const lindon = html('lindon');

  for (const page of [portfolio, together, river, ranch, lindon]) {
    assert.match(page, /data-bot="pet-stay-guide-card"/);
    assert.match(page, /data-themes="alpine-pine fresh-snow"/);
    assert.match(page, /Utah Dog-Friendly Stay Rules/);
    assert.match(page, /Wasatch Watershed Trail Guide/);
    assert.match(page, /font-display/);
    assert.match(page, /focus-visible/);
    assert.match(page, /prefers-reduced-motion/);
    assert.match(page, /--uml-ink/);
    assert.match(page, /--uml-gold/);
    assert.match(page, /--font-display/);
    assert.match(page, /pet-stay-copy/);
    assert.match(page, /Copy Dog-Travel (?:&|&amp;) Trail Brief/);
    assert.match(page, /pet-stay-brief/);
    assert.match(page, /pet-trail-leashed_canyon_valley/);
    assert.match(page, /pet-trail-watershed_no_dogs/);
    assert.match(page, /pet-trail-dog_parks_stops/);
    assert.match(page, /pet-season-winter/);
    assert.match(page, /pet-season-warm/);
    assert.match(page, /pet-pack-leash/);
    assert.match(page, /role="checkbox"/);
    assert.match(page, /Salt Lake County watershed ordinance/);
    assert.match(page, /Nora can confirm house-specific guidelines before holding/);
    assert.match(page, /https:\/\/www\.google\.com\/maps\/search\/\?/);
    assert.doesNotMatch(page, /\$/);
    assert.doesNotMatch(page, /801-|435-/);
    assert.doesNotMatch(page, /Book now|Instantly book|pay now/i);
    assert.doesNotMatch(page, /sauna|hot tub|pergola|fire pit|wi-?fi|password|door code/i);
  }

  assert.match(portfolio, /data-house="portfolio"/);
  assert.match(together, /data-house="together"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /does not publish a fenced yard/);
  assert.match(river, /cold and fast, especially in spring/);
  assert.doesNotMatch(river, /The Ranch House|The Lindon House/);
  assert.match(ranch, /Fenced yard and lawn/);
  assert.match(ranch, /is not on the Provo River/);
  assert.match(ranch, /US-189/);
  assert.doesNotMatch(ranch, /The River House|The Lindon House/);
  assert.match(lindon, /publishes Fenced yard/);
  assert.match(lindon, /supervised yard breaks in the valley/);
  assert.match(lindon, /is not on the Provo River/);
  assert.doesNotMatch(lindon, /The River House|The Ranch House/);
  assert.equal((lindon.match(/data-category="leashed_canyon_valley"/g) ?? []).length > 0, true);
  assert.match(lindon, /data-season="winter"/);
});
