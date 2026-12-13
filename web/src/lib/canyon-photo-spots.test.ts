import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, HOUSE_DESTINATION_QUERY } from './canyon-map.ts';
import {
  ALPINE_LOOP_SEASONAL_URL,
  ALPINE_LOOP_WINTER_CAUTION,
  GROUP_TYPES,
  LIGHT_WINDOWS,
  PHOTO_SEASONS,
  PHOTO_SPOTS,
  PLANNING_DRIVE_NOTE,
  SHOT_LIST_AUDIENCE,
  SHOT_LIST_TITLE,
  buildReunionShotList,
  closestHouse,
  driveBadge,
  filterPhotoSpots,
  googleMapsSearchUrl,
  photoSpotById,
  suggestedPhotoSeason,
  type PhotoSpot,
} from './canyon-photo-spots.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const houses: HouseId[] = ['ranch', 'lindon', 'river'];

const pin = (id: string) => {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, `missing canyon pin ${id}`);
  return row;
};

const spot = (id: string): PhotoSpot => {
  const row = photoSpotById(id);
  assert.ok(row, `missing photo spot ${id}`);
  return row;
};

function spotBlob(row: PhotoSpot): string {
  return [row.name, row.frame, row.note, row.seasonalCaution ?? '', row.mapsQuery].join('\n');
}

const alpinePortal = CANYON_LIVE_PORTALS.find((item) => item.id === 'alpine-loop');
assert.ok(alpinePortal);

test('the deck names the canyon overlooks and each house portrait', () => {
  assert.equal(PHOTO_SPOTS.length, 10);
  assert.equal(new Set(PHOTO_SPOTS.map((row) => row.id)).size, 10);
  assert.deepEqual(
    PHOTO_SPOTS.map((row) => row.id),
    [
      'vivian-shoreline',
      'bridal-veil-overlook',
      'sundance-aspens',
      'deer-creek-sunset',
      'alpine-loop-overlooks',
      'river-deck',
      'river-sauna-steam',
      'ranch-lawn-pergola',
      'lindon-balcony',
      'lindon-hearth',
    ],
  );

  assert.equal(SHOT_LIST_TITLE, 'Reunion Photo Shot-List');
  assert.match(SHOT_LIST_AUDIENCE, /family photographer/);
  assert.match(SHOT_LIST_AUDIENCE, /group chat/);
  assert.match(PLANNING_DRIVE_NOTE, /does not report live road status/);
  assert.match(PLANNING_DRIVE_NOTE, /not live traffic/);

  assert.equal(spot('vivian-shoreline').kind, 'canyon');
  assert.match(spot('vivian-shoreline').note, /Steps from the River House/);
  assert.match(spot('vivian-shoreline').note, /Vivian Park/);
  assert.match(spot('bridal-veil-overlook').name, /paved overlook/);
  assert.match(spot('bridal-veil-overlook').note, /paved/i);
  assert.match(spot('sundance-aspens').name, /aspens/i);
  assert.match(spot('sundance-aspens').name, /canyon rim/);
  assert.match(spot('deer-creek-sunset').name, /sunset shoreline/);
  assert.match(spot('deer-creek-sunset').note, /Mount Timpanogos views/);

  const riverDeck = spot('river-deck');
  assert.equal(riverDeck.house, 'river');
  assert.match(riverDeck.name, /deck/i);
  assert.match(riverDeck.note, /riverside lodge/i);
  assert.match(riverDeck.note, /River frontage at Vivian Park/);
  assert.match(houseProfile('river').tagline, /riverside lodge/i);

  const sauna = spot('river-sauna-steam');
  assert.equal(sauna.house, 'river');
  assert.deepEqual(sauna.seasons, ['winter']);
  assert.match(sauna.name, /Barrel sauna snow steam/);
  assert.match(sauna.note, /Barrel sauna/);
  assert.equal(sauna.groups.includes('kids-and-grandparents'), false);

  const lawn = spot('ranch-lawn-pergola');
  assert.equal(lawn.house, 'ranch');
  assert.match(lawn.name, /lawn/i);
  assert.match(lawn.name, /pergola/i);
  assert.match(lawn.note, /Fenced yard and lawn/);
  assert.match(lawn.note, /Hot tub under a pergola/);
  assert.match(lawn.note, /Mount Timpanogos rises to the east/);
  assert.match(houseProfile('ranch').amenityGroups.flatMap((group) => group.items).join('\n'), /Fenced yard and lawn/);

  const balcony = spot('lindon-balcony');
  assert.equal(balcony.house, 'lindon');
  assert.match(balcony.name, /Valley sunset balcony/);
  assert.match(balcony.note, /Private balcony with bistro seating/);
  assert.match(balcony.note, /Mount Timpanogos fills the kitchen window/);
  assert.deepEqual(balcony.lights, ['golden-hour', 'blue-hour']);

  const hearth = spot('lindon-hearth');
  assert.equal(hearth.house, 'lindon');
  assert.match(hearth.name, /Stone hearth/);
  assert.match(hearth.note, /stone fireplace in the living room/i);
  assert.match(houseProfile('lindon').story.join('\n'), /stone fireplace in the living room/i);

  assert.equal(suggestedPhotoSeason(11), 'winter');
  assert.equal(suggestedPhotoSeason(0), 'winter');
  assert.equal(suggestedPhotoSeason(1), 'winter');
  assert.equal(suggestedPhotoSeason(2), 'spring');
  assert.equal(suggestedPhotoSeason(4), 'spring');
  assert.equal(suggestedPhotoSeason(5), 'summer');
  assert.equal(suggestedPhotoSeason(7), 'summer');
  assert.equal(suggestedPhotoSeason(8), 'fall');
  assert.equal(suggestedPhotoSeason(10), 'fall');
});

test('planning minutes are copied from the canyon-map pins', () => {
  for (const row of PHOTO_SPOTS) {
    assert.deepEqual(row.minutes, pin(row.minutePinId).minutes, row.id);
    for (const house of houses) {
      assert.equal(Number.isInteger(row.minutes[house]), true, row.id);
      assert.ok(row.minutes[house] >= 0 && row.minutes[house] < 90, row.id);
    }
  }

  assert.equal(spot('vivian-shoreline').minutes.river, 0);
  assert.equal(spot('vivian-shoreline').minutes.ranch, pin('vivian').minutes.ranch);
  assert.equal(spot('vivian-shoreline').minutes.lindon, pin('vivian').minutes.lindon);
  assert.deepEqual(spot('bridal-veil-overlook').minutes, pin('bridal').minutes);
  assert.deepEqual(spot('sundance-aspens').minutes, pin('sundance').minutes);
  assert.deepEqual(spot('deer-creek-sunset').minutes, pin('deercreek').minutes);
  assert.deepEqual(spot('alpine-loop-overlooks').minutes, pin('sundance').minutes);
  assert.notEqual(spot('alpine-loop-overlooks').mapsQuery, pin('sundance').mapsQuery);
  assert.match(spot('alpine-loop-overlooks').frame, /published Sundance pin/);
  assert.match(spot('alpine-loop-overlooks').note, /not a separate live drive time/);

  assert.equal(spot('river-deck').minutes.river, 0);
  assert.equal(spot('river-sauna-steam').minutes.river, 0);
  assert.equal(spot('ranch-lawn-pergola').minutes.ranch, 0);
  assert.equal(spot('lindon-balcony').minutes.lindon, 0);
  assert.equal(spot('lindon-hearth').minutes.lindon, 0);
  assert.equal(spot('river-deck').mapsQuery, HOUSE_DESTINATION_QUERY.river);
  assert.equal(spot('ranch-lawn-pergola').mapsQuery, HOUSE_DESTINATION_QUERY.ranch);
  assert.equal(spot('lindon-balcony').mapsQuery, HOUSE_DESTINATION_QUERY.lindon);
  assert.equal(spot('lindon-hearth').mapsQuery, HOUSE_DESTINATION_QUERY.lindon);
  assert.equal(spot('vivian-shoreline').mapsQuery, pin('vivian').mapsQuery);
  assert.equal(spot('bridal-veil-overlook').mapsQuery, pin('bridal').mapsQuery);
  assert.equal(spot('sundance-aspens').mapsQuery, pin('sundance').mapsQuery);
  assert.equal(spot('deer-creek-sunset').mapsQuery, pin('deercreek').mapsQuery);

  const before = PHOTO_SPOTS.map((row) => row.id).join('|');
  filterPhotoSpots({ house: 'river', season: 'fall' });
  assert.equal(PHOTO_SPOTS.map((row) => row.id).join('|'), before);
});

test('on-property portraits do not leak a sauna or a hot tub onto the wrong house', () => {
  for (const row of PHOTO_SPOTS) {
    const text = spotBlob(row);
    if (/sauna/i.test(text)) assert.equal(row.id, 'river-sauna-steam');
    if (/hot tub/i.test(text)) assert.equal(row.id, 'ranch-lawn-pergola');
    if (/\bdeck\b/i.test(text)) assert.equal(row.id, 'river-deck');
    if (/pergola/i.test(text)) assert.equal(row.house, 'ranch');
    if (/balcony/i.test(text)) assert.equal(row.house, 'lindon');
    if (/hearth|stone fireplace/i.test(text)) assert.equal(row.id, 'lindon-hearth');
    if (row.kind === 'canyon') {
      assert.equal(row.house, null, row.id);
      assert.equal(/sauna|hot tub|pergola|balcony|hearth/i.test(text), false, row.id);
    }
  }

  for (const season of PHOTO_SEASONS) {
    for (const light of LIGHT_WINDOWS) {
      for (const group of GROUP_TYPES) {
        for (const house of houses) {
          const rows = filterPhotoSpots({ house, season, lightWindow: light, groupType: group });
          const list = buildReunionShotList({ house, season, lightWindow: light, groupType: group });
          for (const row of rows) {
            if (row.house) assert.equal(row.house, house, row.id);
          }
          if (house !== 'river') assert.equal(/sauna/i.test(list.text), false, `${house} ${season} ${light} ${group}`);
          if (house !== 'ranch') assert.equal(/hot tub/i.test(list.text), false, `${house} ${season} ${light} ${group}`);
          if (house !== 'lindon') {
            assert.equal(/stone fireplace|stone hearth|bistro seating/i.test(list.text), false, house);
          }
          if (house !== 'ranch') assert.equal(/pergola/i.test(list.text), false, house);
          if (house !== 'river') assert.equal(/\bdeck\b/i.test(list.text), false, house);
        }
      }
    }
  }

  const ranch = buildReunionShotList({
    house: 'ranch',
    season: 'summer',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
  });
  assert.match(ranch.text, /Fenced yard and lawn/);
  assert.match(ranch.text, /Hot tub under a pergola/);
  assert.equal(/sauna/i.test(ranch.text), false);

  const lindon = buildReunionShotList({
    house: 'lindon',
    season: 'fall',
    lightWindow: 'golden-hour',
    groupType: 'kids-and-grandparents',
  });
  assert.match(lindon.text, /Private balcony with bistro seating/);
  assert.match(lindon.text, /Stone hearth/);
  assert.equal(/sauna|hot tub/i.test(lindon.text), false);

  const summerRiver = buildReunionShotList({
    house: 'river',
    season: 'summer',
    lightWindow: 'morning',
    groupType: 'reunion',
  });
  assert.match(summerRiver.text, /Riverside deck portraits/);
  assert.equal(/sauna/i.test(summerRiver.text), false);

  const winterCouples = buildReunionShotList({
    house: 'river',
    season: 'winter',
    lightWindow: 'blue-hour',
    groupType: 'couples',
  });
  assert.match(winterCouples.text, /Barrel sauna snow steam/);
  assert.equal(/hot tub|pergola|bistro seating/i.test(winterCouples.text), false);

  const kids = filterPhotoSpots({
    house: 'river',
    season: 'winter',
    lightWindow: 'morning',
    groupType: 'kids-and-grandparents',
  });
  assert.equal(kids.some((row) => row.id === 'river-sauna-steam'), false);
  assert.equal(kids.some((row) => row.id === 'river-deck'), true);
});

test('Alpine Loop overlooks are a fall plan and stay closed in winter snow', () => {
  const alpine = spot('alpine-loop-overlooks');
  assert.deepEqual(alpine.seasons, ['fall']);
  assert.deepEqual(alpine.lights, ['morning', 'golden-hour']);
  assert.equal(alpine.lights.includes('blue-hour'), false);
  assert.equal(alpine.seasonalCaution, ALPINE_LOOP_WINTER_CAUTION);
  assert.equal(alpine.officialUrl, ALPINE_LOOP_SEASONAL_URL);
  assert.equal(alpine.officialUrl, alpinePortal.href);
  assert.match(alpine.officialUrl, /^https:\/\/www\.udot\.utah\.gov\//);
  assert.match(ALPINE_LOOP_WINTER_CAUTION, /Alpine Loop fall overlooks/);
  assert.match(ALPINE_LOOP_WINTER_CAUTION, /closed in winter snow/);
  assert.match(ALPINE_LOOP_WINTER_CAUTION, /does not report live road status/);
  assert.equal(ALPINE_LOOP_WINTER_CAUTION.includes(alpinePortal.detail), true);
  assert.match(alpinePortal.detail, /closes in winter/);
  assert.match(alpinePortal.detail, /Sundance year-round/);
  assert.equal(/currently open|open tonight|open today|road is clear|drive is fine/i.test(ALPINE_LOOP_WINTER_CAUTION), false);

  for (const season of ['winter', 'spring', 'summer'] as const) {
    const rows = filterPhotoSpots({
      house: 'river',
      season,
      lightWindow: 'golden-hour',
      groupType: 'reunion',
    });
    assert.equal(rows.some((row) => row.id === 'alpine-loop-overlooks'), false, season);
  }

  const fall = filterPhotoSpots({
    house: 'ranch',
    season: 'fall',
    lightWindow: 'morning',
    groupType: 'reunion',
  });
  assert.equal(fall.some((row) => row.id === 'alpine-loop-overlooks'), true);

  const blueHour = filterPhotoSpots({
    house: 'river',
    season: 'fall',
    lightWindow: 'blue-hour',
    groupType: 'reunion',
  });
  assert.equal(blueHour.some((row) => row.id === 'alpine-loop-overlooks'), false);

  const winter = buildReunionShotList({
    house: 'lindon',
    season: 'winter',
    lightWindow: 'morning',
    groupType: 'ski-crew',
  });
  assert.equal(winter.caution, ALPINE_LOOP_WINTER_CAUTION);
  assert.match(winter.text, /closed in winter snow/);
  assert.match(winter.text, /does not report live road status/);
  assert.equal(winter.text.includes(alpinePortal.href), true);
  assert.equal(winter.spots.some((row) => row.id === 'alpine-loop-overlooks'), false);
  assert.equal(/currently open|open tonight|open today|road is clear|drive is fine/i.test(winter.text), false);

  const fallList = buildReunionShotList({
    house: 'river',
    season: 'fall',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
  });
  assert.equal(fallList.caution, ALPINE_LOOP_WINTER_CAUTION);
  assert.equal(fallList.spots.some((row) => row.id === 'alpine-loop-overlooks'), true);
  assert.match(fallList.text, /closed in winter snow/);
  assert.equal(fallList.text.includes(alpinePortal.href), true);

  const spring = buildReunionShotList({
    house: 'river',
    season: 'spring',
    lightWindow: 'golden-hour',
    groupType: 'couples',
  });
  assert.equal(spring.caution, null);
  assert.equal(spring.spots.some((row) => row.id === 'alpine-loop-overlooks'), false);
  assert.match(spring.text, /does not report live road status/);
  assert.equal(/closed in winter snow/i.test(spring.text), false);
});

test('Google Maps search URLs are valid for every frame', () => {
  assert.equal(
    googleMapsSearchUrl('Vivian Park, Provo Canyon, UT 84604'),
    'https://www.google.com/maps/search/?api=1&query=Vivian+Park%2C+Provo+Canyon%2C+UT+84604',
  );

  for (const row of PHOTO_SPOTS) {
    const url = new URL(googleMapsSearchUrl(row.mapsQuery));
    assert.equal(url.protocol, 'https:', row.id);
    assert.equal(url.host, 'www.google.com', row.id);
    assert.equal(url.pathname, '/maps/search/', row.id);
    assert.equal(url.searchParams.get('api'), '1', row.id);
    assert.equal(url.searchParams.get('query'), row.mapsQuery, row.id);
    assert.ok(row.mapsQuery.length > 8, row.id);
  }

  const list = buildReunionShotList({
    house: 'river',
    season: 'summer',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
  });
  assert.match(list.text, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.equal(list.text.includes(googleMapsSearchUrl(spot('vivian-shoreline').mapsQuery)), true);
  assert.equal(list.text.includes(googleMapsSearchUrl(spot('bridal-veil-overlook').mapsQuery)), true);
});

test('the River House is the closest canyon access', () => {
  for (const row of PHOTO_SPOTS) {
    if (row.kind !== 'canyon') continue;
    assert.ok(row.minutes.river <= row.minutes.ranch, row.id);
    assert.ok(row.minutes.river <= row.minutes.lindon, row.id);
    assert.equal(closestHouse(row), 'river', row.id);
  }

  assert.equal(spot('vivian-shoreline').minutes.river, 0);
  assert.ok(spot('vivian-shoreline').minutes.river < spot('bridal-veil-overlook').minutes.river);
  assert.ok(spot('bridal-veil-overlook').minutes.river < spot('deer-creek-sunset').minutes.river);
  assert.ok(spot('deer-creek-sunset').minutes.river < spot('sundance-aspens').minutes.river);
  assert.equal(spot('bridal-veil-overlook').minutes.river, 6);
  assert.equal(spot('sundance-aspens').minutes.river, 10);
  assert.equal(spot('deer-creek-sunset').minutes.river, 9);

  const badge = driveBadge(spot('vivian-shoreline'), 'ranch');
  assert.equal(badge.minutes, pin('vivian').minutes.ranch);
  assert.equal(badge.closest, 'river');
  assert.equal(badge.closestMinutes, 0);
  assert.match(badge.label, /planning drive from The Ranch House/);

  const onRiver = driveBadge(spot('river-deck'), 'river');
  assert.equal(onRiver.minutes, 0);
  assert.match(onRiver.label, /On the property/);
  assert.match(onRiver.label, /The River House/);

  assert.deepEqual(
    filterPhotoSpots({
      house: 'river',
      season: 'fall',
      lightWindow: 'golden-hour',
      groupType: 'reunion',
    }).map((row) => row.id),
    [
      'river-deck',
      'vivian-shoreline',
      'bridal-veil-overlook',
      'deer-creek-sunset',
      'sundance-aspens',
      'alpine-loop-overlooks',
    ],
  );
  assert.deepEqual(
    filterPhotoSpots({
      house: 'river',
      season: 'summer',
      lightWindow: 'golden-hour',
      groupType: 'reunion',
    }).map((row) => row.id),
    ['river-deck', 'vivian-shoreline', 'bridal-veil-overlook', 'deer-creek-sunset', 'sundance-aspens'],
  );
  assert.deepEqual(
    filterPhotoSpots({
      house: 'river',
      season: 'winter',
      lightWindow: 'golden-hour',
      groupType: 'reunion',
    }).map((row) => row.id),
    [
      'river-deck',
      'river-sauna-steam',
      'vivian-shoreline',
      'bridal-veil-overlook',
      'deer-creek-sunset',
      'sundance-aspens',
    ],
  );
  assert.deepEqual(
    filterPhotoSpots({
      house: 'ranch',
      season: 'fall',
      lightWindow: 'golden-hour',
      groupType: 'reunion',
    }).map((row) => row.id),
    [
      'ranch-lawn-pergola',
      'bridal-veil-overlook',
      'vivian-shoreline',
      'sundance-aspens',
      'alpine-loop-overlooks',
      'deer-creek-sunset',
    ],
  );
  assert.deepEqual(
    filterPhotoSpots({
      house: 'lindon',
      season: 'fall',
      lightWindow: 'morning',
      groupType: 'ski-crew',
    }).map((row) => row.id),
    ['lindon-hearth', 'bridal-veil-overlook', 'vivian-shoreline', 'sundance-aspens', 'alpine-loop-overlooks'],
  );

  const riverCanyon = filterPhotoSpots({
    house: 'river',
    season: 'fall',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
  }).filter((row) => row.kind === 'canyon');
  const ranchCanyon = filterPhotoSpots({
    house: 'ranch',
    season: 'fall',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
  }).filter((row) => row.kind === 'canyon');
  assert.equal(riverCanyon[0]?.id, 'vivian-shoreline');
  assert.equal(riverCanyon[0]?.minutes.river, 0);
  assert.notEqual(ranchCanyon[0]?.id, 'vivian-shoreline');
  assert.ok((ranchCanyon[0]?.minutes.ranch ?? 0) > 0);
  assert.ok((riverCanyon[0]?.minutes.river ?? 1) < (ranchCanyon[0]?.minutes.ranch ?? 0));
});

test('season, light, and group filters narrow the deck', () => {
  const morning = filterPhotoSpots({
    house: 'lindon',
    season: 'summer',
    lightWindow: 'morning',
    groupType: 'reunion',
  });
  assert.equal(morning.some((row) => row.id === 'lindon-balcony'), false);
  assert.equal(morning.some((row) => row.id === 'lindon-hearth'), true);
  assert.equal(morning.some((row) => row.id === 'deer-creek-sunset'), false);

  const sunset = filterPhotoSpots({
    house: 'lindon',
    season: 'summer',
    lightWindow: 'golden-hour',
    groupType: 'couples',
  });
  assert.equal(sunset.some((row) => row.id === 'lindon-balcony'), true);
  assert.equal(sunset.some((row) => row.id === 'deer-creek-sunset'), true);

  const ski = filterPhotoSpots({
    house: 'river',
    season: 'winter',
    lightWindow: 'morning',
    groupType: 'ski-crew',
  });
  assert.deepEqual(
    ski.map((row) => row.id),
    ['river-deck', 'river-sauna-steam', 'vivian-shoreline', 'bridal-veil-overlook', 'sundance-aspens'],
  );

  const unscoped = filterPhotoSpots({ season: 'fall', lightWindow: 'golden-hour', groupType: 'reunion' });
  assert.equal(unscoped.some((row) => row.id === 'river-deck'), true);
  assert.equal(unscoped.some((row) => row.id === 'ranch-lawn-pergola'), true);
  assert.equal(unscoped.some((row) => row.id === 'lindon-balcony'), true);
  assert.equal(unscoped.some((row) => row.id === 'alpine-loop-overlooks'), true);
  for (const row of unscoped) {
    if (row.kind === 'on-property' && row.house) assert.equal(driveBadge(row).minutes, 0, row.id);
  }
});

test('the reunion shot list is copyable and honors checked frames', () => {
  const list = buildReunionShotList({
    house: 'river',
    season: 'fall',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
  });
  assert.equal(list.title, 'Reunion Photo Shot-List');
  assert.equal(list.text.startsWith('Reunion Photo Shot-List\n'), true);
  assert.match(list.text, /For the designated family photographer or the group chat\./);
  assert.match(list.text, /House: The River House/);
  assert.match(list.text, /Season: Fall/);
  assert.match(list.text, /Light: Golden hour/);
  assert.match(list.text, /Group: Reunion/);
  assert.match(list.text, /Frame the whole reunion/);
  assert.match(list.text, /Every frame in this filter is listed/);
  assert.match(list.setting ?? '', /Vivian Park/);
  assert.equal(list.houseName, 'The River House');

  const checked = buildReunionShotList({
    house: 'river',
    season: 'fall',
    lightWindow: 'golden-hour',
    groupType: 'reunion',
    checkedIds: ['sundance-aspens', 'vivian-shoreline', 'not-a-spot', 'river-sauna-steam'],
  });
  assert.deepEqual(
    checked.spots.map((row) => row.id),
    ['vivian-shoreline', 'sundance-aspens'],
  );
  assert.match(checked.text, /The group checked these frames/);
  assert.match(checked.text, /Vivian Park & Provo River shoreline/);
  assert.equal(/Bridal Veil/.test(checked.text), false);
  assert.equal(/sauna/i.test(checked.text), false);

  const empty = buildReunionShotList({
    house: 'ranch',
    season: 'winter',
    lightWindow: 'morning',
    groupType: 'reunion',
    checkedIds: ['lindon-balcony', 'not-a-spot'],
  });
  assert.equal(empty.spots.length, 0);
  assert.match(empty.text, /No frames are on this shot list/);
  assert.match(empty.text, /Reunion Photo Shot-List/);
  assert.match(empty.text, /closed in winter snow/);
  assert.equal(/sauna|hot tub/i.test(empty.text), false);

  const defaults = buildReunionShotList({ house: 'ranch' });
  assert.equal(defaults.groupType, 'reunion');
  assert.equal(defaults.lightWindow, 'golden-hour');
  assert.equal(defaults.season, suggestedPhotoSeason());
  assert.match(defaults.text, /The Ranch House/);
});

test('lists and source stay free of prices, rates, secrets, and instant booking', () => {
  const lists = houses.flatMap((house) =>
    PHOTO_SEASONS.flatMap((season) =>
      LIGHT_WINDOWS.flatMap((lightWindow) =>
        GROUP_TYPES.map(
          (groupType) => buildReunionShotList({ house, season, lightWindow, groupType }).text,
        ),
      ),
    ),
  );
  const blob = [
    read('src', 'lib', 'canyon-photo-spots.ts'),
    read('src', 'components', 'CanyonPhotoSpotsGuide.tsx'),
    ...lists,
    buildReunionShotList().text,
  ].join('\n');

  assert.equal(/\$\d/.test(blob), false);
  assert.equal(/\b(per hour|hourly|session fee|photographer fee|sitting fee)\b/i.test(blob), false);
  assert.equal(/\brates?\b/i.test(blob), false);
  assert.equal(/\b(price|priced|pricing|dollar|usd)\b/i.test(blob), false);
  assert.equal(/\b\d\.\d\s*\/\s*5\b/.test(blob), false);
  assert.equal(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(blob), false);
  assert.equal(/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(blob), false);
  assert.equal(/\b(801|435)[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
  assert.equal(/tel:/i.test(blob), false);
  assert.equal(/\b(wi-?fi|door\s*code|password|passcode)\b/i.test(blob), false);
  assert.equal(/\b(book now|instant book|reserve now|pay now|book instantly)\b/i.test(blob), false);
  assert.equal(/we'll book|we will book/i.test(blob), false);
  assert.equal(lists.length, houses.length * PHOTO_SEASONS.length * LIGHT_WINDOWS.length * GROUP_TYPES.length);
});

test('the guide component is an editorial deck with tokens, filters, drive badges, and copy', () => {
  const component = read('src', 'components', 'CanyonPhotoSpotsGuide.tsx');
  const lib = read('src', 'lib', 'canyon-photo-spots.ts');

  assert.match(component, /data-bot="canyon-photo-spots-guide"/);
  assert.match(component, /data-bot="canyon-photo-spots-season"/);
  assert.match(component, /data-bot="canyon-photo-spots-light"/);
  assert.match(component, /data-bot="canyon-photo-spots-group"/);
  assert.match(component, /data-bot="canyon-photo-spots-drive"/);
  assert.match(component, /data-bot="canyon-photo-spots-maps"/);
  assert.match(component, /data-bot="canyon-photo-spots-copy"/);
  assert.match(component, /data-bot=\{`canyon-photo-spots-check-/);
  assert.match(component, /data-bot="canyon-photo-spots-caution"/);
  assert.match(component, /data-bot="canyon-photo-spots-list"/);
  assert.match(component, /Copy Shot List/);
  assert.match(component, /Google Maps search/);
  assert.match(component, /On the shot list/);
  assert.match(component, /planning drive/);
  assert.match(component, /Reunion Photo Shot-List/);
  assert.match(component, /googleMapsSearchUrl/);
  assert.match(component, /filterPhotoSpots/);
  assert.match(component, /buildReunionShotList/);
  assert.match(component, /driveBadge/);
  assert.match(component, /initialSeason/);
  assert.match(component, /house\?: HouseId/);
  assert.match(component, /var\(--uml-/);
  assert.match(component, /html\[data-theme="snow"\]/);
  assert.match(component, /prefers-reduced-motion/);
  assert.match(component, /type="checkbox"/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(component), false);
  assert.equal(
    /\b(bg|text|border|fill|stroke)-(white|black|slate|gray|zinc|neutral|emerald|red|green|blue|amber|yellow)-/.test(
      component,
    ),
    false,
  );
  assert.equal(/from ['"].*\/(App|HouseSite|HouseListing|StayApp)['"]/.test(component), false);
  assert.equal(/from ['"].*\/(App|HouseSite|HouseListing|StayApp)['"]/.test(lib), false);
  assert.equal(/Book now|instant book/i.test(component), false);
});
