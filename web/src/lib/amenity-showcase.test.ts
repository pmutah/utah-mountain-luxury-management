import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { houseGallery } from './house-photos.ts';
import { SLEEPS } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  AMENITY_TABS,
  DRIVE_RINGS,
  DRIVE_TIME_DISCLAIMER,
  amenityShowcase,
  radarPoint,
  ringForDriveMinutes,
  type AmenityChapterId,
  type AmenityShowcase,
  type DriveRingId,
} from './amenity-showcase.ts';

const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const here = dirname(fileURLToPath(import.meta.url));
const libSrc = readFileSync(join(here, 'amenity-showcase.ts'), 'utf8');
const componentSrc = readFileSync(join(here, '..', 'components', 'LuxuryAmenityShowcase.tsx'), 'utf8');
const currency = String.fromCharCode(36);
const booking = /book now|instantly book|pay now/i;
const secrets = /password|door\s*code|api[_-]?key|\bsecret\b/i;

/** A price mark is a dollar sign that is not the start of a template interpolation. */
function hasStaticPrice(source: string): boolean {
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) === 36 && source.charCodeAt(i + 1) !== 123) return true;
  }
  return false;
}

function chapter(showcase: AmenityShowcase, id: AmenityChapterId) {
  const found = showcase.chapters.find((entry) => entry.id === id);
  assert.ok(found, id);
  return found;
}

function claims(showcase: AmenityShowcase): string {
  return showcase.chapters
    .map((entry) =>
      [entry.title, entry.tab, entry.publishedLine ?? '', ...entry.items, ...entry.photos.map((photo) => photo.caption)].join(
        '\n',
      ),
    )
    .concat(showcase.checklist.map((group) => [group.title, ...group.items].join('\n')))
    .join('\n');
}

test('drive-time rings are the published planning bands, and gaps stay unlabeled', () => {
  assert.deepEqual(
    DRIVE_RINGS.map((ring) => ring.label),
    ['5\u201310 min', '15\u201320 min', '25\u201335 min', '45\u201360 min'],
  );
  assert.match(DRIVE_TIME_DISCLAIMER, /typical planning/i);
  assert.match(DRIVE_TIME_DISCLAIMER, /not live traffic/i);

  const cases: Array<[number, DriveRingId | null]> = [
    [4, null],
    [5, 'close'],
    [10, 'close'],
    [11, null],
    [14, null],
    [15, 'short'],
    [20, 'short'],
    [21, null],
    [22, null],
    [24, null],
    [25, 'mid'],
    [35, 'mid'],
    [36, null],
    [38, null],
    [44, null],
    [45, 'long'],
    [60, 'long'],
    [61, null],
  ];
  for (const [minutes, id] of cases) {
    assert.equal(ringForDriveMinutes(minutes)?.id ?? null, id, String(minutes));
  }

  const top = radarPoint(0, 1, 100, 100, 40);
  assert.ok(Math.abs(top.x - 100) < 0.0001);
  assert.ok(Math.abs(top.y - 60) < 0.0001);
});

test('chapters, checklist, and radar stay inside published facts for every house', () => {
  assert.deepEqual(
    AMENITY_TABS.map((tab) => tab.label),
    ['All', 'Wellness & Outdoors', 'Culinary & Dining', 'Play & Recreation', 'Work, Tech & Parking'],
  );

  for (const house of houses) {
    const showcase = amenityShowcase(house);
    const profile = houseProfile(house);
    const blob = JSON.stringify(showcase);
    const text = claims(showcase);

    assert.equal(showcase.house, house);
    assert.equal(showcase.sleeps, SLEEPS[house]);
    assert.equal(showcase.setting, profile.setting);
    assert.deepEqual(showcase.checklist, profile.amenityGroups);
    assert.equal(showcase.chapters.length, 4);
    assert.equal(showcase.radar.disclaimer, DRIVE_TIME_DISCLAIMER);
    assert.equal(blob.includes(currency), false);
    assert.equal(booking.test(blob), false);
    assert.equal(secrets.test(blob), false);
    assert.equal(booking.test(text), false);

    const published = new Set(profile.amenityGroups.flatMap((group) => group.items));
    for (const entry of showcase.chapters) {
      assert.ok(entry.items.length > 0);
      for (const item of entry.items) assert.equal(published.has(item), true, `${house} ${item}`);
      for (const photo of entry.photos) {
        const source = houseGallery(house).find((row) => row.src === photo.src);
        assert.ok(source, photo.src);
        assert.equal(photo.caption, source?.caption);
        assert.equal(photo.room, source?.room);
        assert.notEqual(photo.caption, 'Listing photo');
      }
    }

    const blips = showcase.radar.blips;
    assert.equal(new Set(blips.map((blip) => blip.id)).size, blips.length);
    assert.equal(blips.some((blip) => blip.minutes <= 0), false);
    const sorted = [...blips].sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));
    assert.deepEqual(
      blips.map((blip) => blip.id),
      sorted.map((blip) => blip.id),
    );
    assert.equal(blips[0]?.angleDeg, ((0 + 0.5) / blips.length) * 360);
    assert.equal(new Set(blips.map((blip) => blip.angleDeg)).size, blips.length);

    for (const pin of CANYON_PINS) {
      const blip = blips.find((row) => row.id === `pin-${pin.id}`);
      if (pin.minutes[house] <= 0) {
        assert.equal(blip, undefined);
        continue;
      }
      assert.ok(blip);
      assert.equal(blip?.minutes, pin.minutes[house]);
      assert.equal(blip?.name, pin.name);
      assert.equal(blip?.elevationFt, pin.elevationFt);
      assert.equal(blip?.corridor, pin.corridor);
      assert.equal(blip?.note, pin.note);
      assert.equal(blip?.miles, null);
      assert.equal(blip?.ringId ?? null, ringForDriveMinutes(pin.minutes[house])?.id ?? null);
      assert.equal(blip?.radius, Math.min(1, pin.minutes[house] / 60));
    }

    for (const origin of TRAVEL_ORIGINS) {
      const blip = blips.find((row) => row.id === `origin-${origin.id}`);
      if (origin.id === 'sundance-origin') {
        assert.equal(blip, undefined);
        continue;
      }
      assert.ok(blip, origin.id);
      assert.equal(blip?.minutes, origin.minutesTo[house]);
      assert.equal(blip?.miles, origin.milesTo[house]);
      assert.equal(blip?.corridor, origin.routeTo[house]);
      assert.equal(blip?.note, origin.winterNote);
      assert.equal(blip?.elevationFt, null);
      assert.equal(blip?.name, origin.label);
    }

    const sundance = blips.filter((blip) => /sundance/i.test(blip.name));
    assert.equal(sundance.length, 1);
    assert.equal(sundance[0]?.elevationFt, 6100);
  }
});

test('each house keeps its own amenities and does not borrow the others', () => {
  const river = amenityShowcase('river');
  const ranch = amenityShowcase('ranch');
  const lindon = amenityShowcase('lindon');

  assert.deepEqual(chapter(river, 'wellness').items, ['Hot tub', 'Barrel sauna', 'Fire pit']);
  assert.deepEqual(chapter(river, 'culinary').items, ['Two kitchens', 'Dining for the full group']);
  assert.deepEqual(chapter(river, 'recreation').items, [
    'Heated game garage',
    'Recreation room and den',
    'Provo River frontage',
    'Provo River Parkway trail',
  ]);
  assert.deepEqual(chapter(river, 'tech-arrival').items, [
    'Dedicated workspace',
    'Fast Wi-Fi',
    'Three EV chargers',
    'Parking for a crowd',
  ]);
  assert.match(chapter(river, 'recreation').publishedLine ?? '', /850 sq ft/);
  assert.match(chapter(river, 'culinary').publishedLine ?? '', /second in the recreation wing/);
  assert.doesNotMatch(claims(river), /aquatics center|hot tub under a pergola/i);

  assert.deepEqual(chapter(ranch, 'wellness').items, [
    'Hot tub under a pergola',
    'Gas fire pit with seating',
    'Garden beds',
    'Patio furniture',
  ]);
  assert.match(claims(ranch), /pergola/i);
  assert.match(claims(ranch), /pool table/i);
  assert.match(claims(ranch), /large driveway/i);
  assert.doesNotMatch(claims(ranch), /barrel sauna|\bsauna\b|provo river|river frontage|two kitchens|ev charger|game garage|heated game/i);
  const vivian = ranch.radar.blips.find((blip) => blip.id === 'pin-vivian');
  assert.match(vivian?.note ?? '', /Provo River frontage/);
  assert.equal(vivian?.minutes, 22);
  assert.equal(vivian?.ringId, null);

  assert.deepEqual(chapter(lindon, 'wellness').items, [
    'Stone fireplace',
    'Private balcony with bistro seating',
    'Covered front porch',
    'Fenced yard',
  ]);
  assert.deepEqual(chapter(lindon, 'tech-arrival').items, ['Off-street parking', 'Air conditioning']);
  assert.match(claims(lindon), /stone fireplace/i);
  assert.match(claims(lindon), /mountain view out the kitchen window/i);
  assert.match(claims(lindon), /Lindon Aquatics Center next door/);
  assert.match(claims(lindon), /Utah Lake minutes away/);
  assert.match(claims(lindon), /Lazy river, slides/);
  assert.doesNotMatch(claims(lindon), /hot tub|barrel sauna|\bsauna\b|provo river|river frontage|ev charger|game garage|heated game|fast wi-fi/i);

  const bridal = river.radar.blips.find((blip) => blip.id === 'pin-bridal');
  assert.equal(bridal?.minutes, 6);
  assert.equal(bridal?.ringId, 'close');
  assert.equal(bridal?.elevationFt, 5080);

  const slc = lindon.radar.blips.find((blip) => blip.id === 'origin-slc');
  assert.equal(slc?.minutes, 45);
  assert.equal(slc?.ringId, 'long');
  assert.equal(slc?.elevationFt, null);

  const park = river.radar.blips.find((blip) => blip.id === 'origin-parkcity');
  assert.equal(park?.minutes, 38);
  assert.equal(park?.ringId, null);
  assert.equal(park?.miles, 31);
});

test('chapter photographs keep the gallery caption and stay on the right house', () => {
  const ranch = amenityShowcase('ranch');
  assert.deepEqual(
    chapter(ranch, 'wellness').photos.map((photo) => photo.caption),
    [
      'Hot tub under the pergola at night',
      'The lit hot tub and fire pit after dark',
      'The fenced yard, garden beds, and pergola',
      'Fire pit seating on the patio',
    ],
  );
  assert.deepEqual(
    chapter(ranch, 'culinary').photos.map((photo) => photo.caption),
    [
      'The kitchen, open to the dining room',
      'Kitchen with stainless appliances and a wide island',
      'Dining for a full house under the round chandelier',
    ],
  );
  assert.deepEqual(
    chapter(ranch, 'recreation').photos.map((photo) => photo.caption),
    ['Pool table in the game room', 'Theater seating and a bar', 'Stand-up arcade', 'The arcade and the bar'],
  );
  assert.deepEqual(chapter(ranch, 'tech-arrival').photos, []);

  const lindon = amenityShowcase('lindon');
  assert.deepEqual(
    chapter(lindon, 'wellness').photos.map((photo) => photo.caption),
    [
      'Living room with a floor-to-ceiling stone fireplace',
      'Brick entry and covered front porch',
      'Private balcony with bistro seating',
    ],
  );
  assert.deepEqual(
    chapter(lindon, 'recreation').photos.map((photo) => photo.caption),
    ['The Lindon Aquatics Center across the street', 'Utah Lake is minutes away'],
  );
  assert.deepEqual(
    chapter(lindon, 'tech-arrival').photos.map((photo) => photo.caption),
    ['Bedroom with a wall-mounted air conditioner'],
  );
  assert.doesNotMatch(chapter(lindon, 'wellness').photos.map((photo) => photo.caption).join('\n'), /hot tub|sauna/i);

  const river = amenityShowcase('river');
  assert.deepEqual(
    chapter(river, 'recreation').photos.map((photo) => photo.caption),
    ['Architectural rendering of the game room'],
  );
  assert.deepEqual(chapter(river, 'wellness').photos, []);
  assert.deepEqual(chapter(river, 'culinary').photos, []);
  assert.deepEqual(chapter(river, 'tech-arrival').photos, []);
});

test('the showcase source has no prices, booking demands, or secrets', () => {
  assert.equal(hasStaticPrice(libSrc), false);
  assert.equal(hasStaticPrice(componentSrc), false);
  assert.equal(libSrc.includes(currency + currency), false);
  assert.equal(componentSrc.includes(currency + currency), false);
  assert.equal(booking.test(libSrc), false);
  assert.equal(booking.test(componentSrc), false);
  assert.equal(secrets.test(libSrc), false);
  assert.equal(secrets.test(componentSrc), false);
  assert.match(componentSrc, /data-bot="luxury-amenity-showcase"/);
  assert.match(componentSrc, /photoSrcSet/);
  assert.match(componentSrc, /amenity-radar-readout/);
  assert.match(componentSrc, /amenity-checklist/);
  assert.match(componentSrc, /var\(--uml-ink\)/);
  assert.match(componentSrc, /var\(--uml-gold\)/);
  assert.doesNotMatch(componentSrc, /#[0-9a-fA-F]{3,8}/);
});
