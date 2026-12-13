import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_PINS } from './canyon-map.ts';
import {
  CAMERA_PRESETS,
  FIELD_ANCHORS,
  SUNDANCE_PEAK_ELEVATION_FT,
  TERRAIN_LANDMARKS,
  TIMPANOGOS_ELEVATION_FT,
  UTAH_LAKE_ELEVATION_FT,
  buildTerrainMesh,
  clonePose,
  elevationColor,
  formatFeet,
  isochroneRadius,
  landmarkById,
  landmarkDriveLine,
  landmarkDirections,
  landmarkWithinIsochrone,
  landmarksFor,
  minimumAnchorSeparation,
  projectLandmark,
  projectWorld,
  riverCourseSamples,
  riverRibbonMotion,
  sampleCanyonElevation,
  seasonRiverTint,
  snowCover,
  snowlineProfile,
} from './mountain-terrain.ts';
import {
  detectDatasetSeason,
  seasonGuestCopy,
  seasonalExperienceFor,
  type SeasonHouse,
} from './seasonal-experience.ts';

const VIEW = { width: 960, height: 540 };
const SEASONS = ['ski', 'spring', 'river', 'fall'] as const;
const HOUSES = ['river', 'ranch', 'lindon', 'all'] as const;
const TERRAIN_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

test('published elevations are exact on every landmark', () => {
  assert.equal(UTAH_LAKE_ELEVATION_FT, 4489);
  assert.equal(SUNDANCE_PEAK_ELEVATION_FT, 8250);
  assert.equal(TIMPANOGOS_ELEVATION_FT, 11752);
  assert.equal(formatFeet(TIMPANOGOS_ELEVATION_FT), '11,752 ft');

  for (const pin of CANYON_PINS) {
    const mark = landmarkById(pin.id);
    assert.equal(mark.elevationFt, pin.elevationFt);
    assert.equal(mark.minutes?.river, pin.minutes.river);
    assert.equal(sampleCanyonElevation(mark.u, mark.v), pin.elevationFt);
  }

  assert.equal(sampleCanyonElevation(landmarkById('utah-lake').u, landmarkById('utah-lake').v), 4489);
  assert.equal(sampleCanyonElevation(landmarkById('sundance-peak').u, landmarkById('sundance-peak').v), 8250);
  assert.equal(sampleCanyonElevation(landmarkById('timpanogos').u, landmarkById('timpanogos').v), 11752);

  const order = ['utah-lake', 'lindon', 'ranch', 'riverwoods', 'bridal', 'vivian', 'deercreek', 'sundance', 'sundance-peak', 'timpanogos'];
  const elevations = order.map((id) => sampleCanyonElevation(landmarkById(id).u, landmarkById(id).v));
  for (let i = 1; i < elevations.length; i += 1) {
    assert.ok(elevations[i]! > elevations[i - 1]!, `${order[i]} should sit above ${order[i - 1]}`);
  }
});

test('the relief field stays inside the lake-to-summit range and anchors stay apart', () => {
  assert.ok(minimumAnchorSeparation() > 0.03);
  assert.equal(new Set(FIELD_ANCHORS.map((point) => point.id)).size, FIELD_ANCHORS.length);
  for (let row = 0; row <= 16; row += 1) {
    for (let col = 0; col <= 16; col += 1) {
      const elevation = sampleCanyonElevation(col / 16, row / 16);
      assert.ok(elevation >= 4489 && elevation <= 11752, `${col},${row} → ${elevation}`);
    }
  }
});

test('the mesh stamps the Timpanogos summit and the river drops toward Utah Lake', () => {
  const mesh = buildTerrainMesh(40, 28);
  const summit = mesh.vertices.find((vertex) => vertex.landmarkId === 'timpanogos');
  assert.ok(summit);
  assert.equal(summit.elevationFt, 11752);

  const course = riverCourseSamples(4);
  assert.equal(course[0]?.elevationFt, 5417);
  assert.equal(course[course.length - 1]?.elevationFt, 4489);
  assert.ok(course[0]!.elevationFt > course[course.length - 1]!.elevationFt);
});

test('overview puts Timpanogos above Utah Lake and every landmark in frame', () => {
  const camera = CAMERA_PRESETS.overview;
  const target = projectWorld(camera.target, camera, VIEW);
  assert.equal(target.visible, true);
  assert.ok(Math.abs(target.x - VIEW.width / 2) < 0.6);
  assert.ok(Math.abs(target.y - VIEW.height * 0.58) < 0.6);

  for (const mark of TERRAIN_LANDMARKS) {
    const projected = projectLandmark(mark, camera, VIEW);
    assert.equal(projected.visible, true, mark.id);
  }

  const summit = projectLandmark(landmarkById('timpanogos'), camera, VIEW);
  const lake = projectLandmark(landmarkById('utah-lake'), camera, VIEW);
  assert.ok(summit.y < lake.y, `summit y ${summit.y} should be above lake y ${lake.y}`);

  const turned = clonePose(camera);
  turned.yaw += 0.55;
  const shifted = projectLandmark(landmarkById('sundance'), turned, VIEW);
  const original = projectLandmark(landmarkById('sundance'), camera, VIEW);
  assert.ok(Math.abs(shifted.x - original.x) > 8);

  const higher = projectWorld({ ...camera.target, y: camera.target.y + 12 }, camera, VIEW);
  assert.ok(higher.y < target.y);
});

test('camera presets keep their subject in front of the lens', () => {
  assert.equal(projectLandmark(landmarkById('vivian'), CAMERA_PRESETS.canyon, VIEW).visible, true);
  assert.equal(projectLandmark(landmarkById('timpanogos'), CAMERA_PRESETS.summit, VIEW).visible, true);
  assert.equal(projectLandmark(landmarkById('utah-lake'), CAMERA_PRESETS.valley, VIEW).visible, true);
});

test('snowline and color ramps follow the four seasons', () => {
  assert.equal(snowlineProfile('winter').snowlineFt, 4650);
  assert.equal(snowlineProfile('spring').snowlineFt, 7200);
  assert.equal(snowlineProfile('fall').aspenLowFt, 5200);
  assert.equal(snowlineProfile('fall').aspenHighFt, 8500);
  assert.ok(snowlineProfile('summer').snowlineFt >= 10000);

  assert.ok(snowCover(4400, 'winter') < 0.05);
  assert.ok(snowCover(5200, 'winter') > 0.95);
  assert.ok(snowCover(5600, 'spring') < 0.05);
  assert.ok(snowCover(8000, 'spring') > 0.95);
  assert.ok(snowCover(10000, 'summer') < 0.05);
  assert.ok(snowCover(6800, 'fall') < 0.05);

  const winterHigh = elevationColor(5200, 'winter', 'noir');
  assert.ok(winterHigh.b >= winterHigh.g && winterHigh.g >= winterHigh.r);
  assert.ok(winterHigh.b > 220);

  const springCanyon = elevationColor(5600, 'spring', 'noir');
  assert.ok(springCanyon.g > springCanyon.r && springCanyon.g > springCanyon.b);

  const summerGranite = elevationColor(10000, 'summer', 'noir');
  const spread =
    Math.max(summerGranite.r, summerGranite.g, summerGranite.b) -
    Math.min(summerGranite.r, summerGranite.g, summerGranite.b);
  assert.ok(spread < 40);

  const fallAspen = elevationColor(6800, 'fall', 'noir');
  assert.ok(fallAspen.r > 140);
  assert.ok(fallAspen.r > fallAspen.b);

  const summerRiver = seasonRiverTint('summer', 'noir');
  assert.ok(summerRiver.g > 120 && summerRiver.b > 120 && summerRiver.r < 90);

  for (const season of TERRAIN_SEASONS) {
    const noir = elevationColor(4500, season, 'noir');
    const snow = elevationColor(4500, season, 'snow');
    const lum = (color: { r: number; g: number; b: number }) => color.r + color.g + color.b;
    assert.ok(lum(snow) > lum(noir), season);
  }
});

test('an unread river stays calm and a high reading flows harder', () => {
  const calm = riverRibbonMotion(null);
  assert.equal(calm.live, false);
  assert.equal(calm.cfs, null);
  assert.equal(/live|usgs|\bcfs\b/i.test(calm.caption), false);

  const wade = riverRibbonMotion(120);
  const runoff = riverRibbonMotion(1400);
  assert.equal(wade.live, true);
  assert.equal(runoff.live, true);
  assert.ok(runoff.speed > wade.speed);
  assert.ok(runoff.width > wade.width);
  assert.match(runoff.caption, /1400 cfs/);
  assert.match(wade.caption, /120 cfs/);
});

test('planning rings use canyon-pin minutes and do not pretend the summit is a driveway', () => {
  const sundance = landmarkById('sundance');
  const ranch = landmarkById('ranch');
  const summit = landmarkById('timpanogos');
  assert.equal(landmarkWithinIsochrone(sundance, 'river', 10), true);
  assert.equal(landmarkWithinIsochrone(ranch, 'river', 10), false);
  assert.equal(landmarkWithinIsochrone(ranch, 'river', 30), true);
  assert.equal(landmarkWithinIsochrone(summit, 'river', 30), false);
  assert.ok(isochroneRadius('river', 30) > isochroneRadius('river', 10));
  assert.match(landmarkDriveLine(sundance, 'river'), /10 minutes/);
  assert.match(landmarkDriveLine(sundance, 'river'), /not live traffic/i);
  assert.match(landmarkDriveLine(summit, 'ranch'), /hike/i);
  assert.match(landmarkDriveLine(summit, 'ranch'), /not live traffic/i);
  assert.match(landmarkDriveLine(landmarkById('sundance-peak'), 'river'), /not a road up to the summit/i);
  assert.match(landmarkDriveLine(landmarkById('sundance-peak'), 'river'), /10 minutes/);

  const links = landmarkDirections('river', sundance);
  assert.match(links.google, /google\.com\/maps/);
  assert.match(links.apple, /maps\.apple\.com/);
  assert.match(links.google, /Sundance/);

  const houses = landmarksFor('house').map((mark) => mark.id);
  assert.ok(houses.includes('vivian'));
  assert.ok(houses.includes('ranch'));
  assert.ok(houses.includes('lindon'));
  assert.equal(houses.includes('timpanogos'), false);
  assert.ok(landmarksFor('ski').some((mark) => mark.id === 'sundance'));
  assert.equal(landmarksFor('ski').some((mark) => mark.id === 'timpanogos'), false);
  assert.ok(landmarksFor('trails').some((mark) => mark.id === 'timpanogos'));
  assert.ok(landmarksFor('food').some((mark) => mark.id === 'riverwoods'));
});

test('live today follows the date, with snow only when the hint actually says snow', () => {
  assert.equal(detectDatasetSeason('2026-01-10'), 'ski');
  assert.equal(detectDatasetSeason('2026-05-02'), 'spring');
  assert.equal(detectDatasetSeason('2026-08-01'), 'river');
  assert.equal(detectDatasetSeason('2026-10-08'), 'fall');
  assert.equal(detectDatasetSeason('2026-11-20'), 'fall');
  assert.equal(detectDatasetSeason('2026-11-20', { snow48: 4 }), 'ski');
  assert.equal(detectDatasetSeason('2026-04-12', { forecast: 'Snow showers' }), 'ski');
  assert.equal(detectDatasetSeason('2026-04-12', { forecast: 'Sunny' }), 'spring');
  assert.equal(detectDatasetSeason('2026-07-04', { snow48: 12 }), 'river');
  assert.equal(detectDatasetSeason('not-a-day'), 'spring');

  const liveSummer = seasonalExperienceFor('live', 'ranch', undefined, { today: '2026-07-18' });
  assert.equal(liveSummer.season, 'river');
  assert.equal(liveSummer.source, 'live');
  assert.equal(liveSummer.lightDate, '2026-07-18');

  const liveWinterWhilePlanningAugust = seasonalExperienceFor('live', 'river', '2026-08-15', { today: '2026-12-12' });
  assert.equal(liveWinterWhilePlanningAugust.season, 'ski');
  assert.equal(liveWinterWhilePlanningAugust.lightDate, '2026-12-12');
  assert.equal(liveWinterWhilePlanningAugust.usesStayDate, false);
});

test('a guest date is used when it sits in the season, otherwise the nearest reference day', () => {
  const skiStay = seasonalExperienceFor('ski', 'ranch', '2026-01-20');
  assert.equal(skiStay.lightDate, '2026-01-20');
  assert.equal(skiStay.usesStayDate, true);

  const winterFromAugust = seasonalExperienceFor('ski', 'river', '2026-08-15');
  assert.equal(winterFromAugust.lightDate, '2027-01-15');
  assert.equal(winterFromAugust.usesStayDate, false);
  assert.match(winterFromAugust.previewNote, /2026-08-15/);
  assert.match(winterFromAugust.previewNote, /Winter Powder/);

  const summerStay = seasonalExperienceFor('river', 'lindon', '2026-08-15');
  assert.equal(summerStay.lightDate, '2026-08-15');

  const winterLight = seasonalExperienceFor('ski', 'river', '2026-01-15').daylight;
  const summerLight = seasonalExperienceFor('river', 'river', '2026-08-15').daylight;
  assert.ok(winterLight && summerLight);
  assert.ok(winterLight.daylightHours < 11);
  assert.ok(summerLight.daylightHours > 13);
  assert.ok(summerLight.daylightHours > winterLight.daylightHours);
});

test('season intelligence covers every house and season without prices, pressure, or secrets', () => {
  const pages: string[] = [];
  for (const season of SEASONS) {
    for (const house of HOUSES) {
      const experience = seasonalExperienceFor(season, house, '2026-08-15');
      assert.equal(experience.season, season);
      assert.equal(experience.house, house);
      assert.ok(experience.highlight.length > 80);
      assert.ok(experience.pack.length >= 4);
      assert.ok(experience.daylight);
      assert.match(experience.roadNote, /UDOT/);
      assert.match(experience.climate, /not a weather forecast/);
      const guest = seasonGuestCopy(experience);
      pages.push(guest);
      assert.equal(guest.includes('$'), false, `${season} ${house}`);
      assert.equal(/book now|instantly book|pay now/i.test(guest), false);
      assert.equal(/door\s*code|wi-?fi|password/i.test(guest), false);
      assert.equal(/\b\d{3}[-.)]\s*\d{3}[-.)]\s*\d{4}\b/.test(guest), false);
      assert.equal(/\broad is open\b|\broads are open\b|guaranteed open/i.test(guest), false);
    }
  }

  const lindon = SEASONS.map((season) => seasonGuestCopy(seasonalExperienceFor(season, 'lindon' satisfies SeasonHouse, '2026-06-01'))).join('\n');
  assert.match(lindon, /Aquatics/);
  assert.equal(/hot tub|hot-tub|sauna/i.test(lindon), false);

  const riverWinter = seasonGuestCopy(seasonalExperienceFor('ski', 'river', '2026-01-10'));
  assert.match(riverWinter, /Sundance/);
  assert.match(riverWinter, /sauna/i);
  assert.match(riverWinter, /10-minute/);

  const spring = seasonGuestCopy(seasonalExperienceFor('spring', 'all', '2026-05-10'));
  assert.match(spring, /Bridal Veil/);

  const summerRiver = seasonGuestCopy(seasonalExperienceFor('river', 'river', '2026-07-20'));
  assert.match(summerRiver, /fly fishing|Vivian Park|Deer Creek/);
  assert.match(summerRiver, /River sandals/);

  const summerLindon = seasonGuestCopy(seasonalExperienceFor('river', 'lindon', '2026-07-20'));
  assert.match(summerLindon, /Aquatics/);
  assert.match(summerLindon, /FlowRider/);

  const fallRanch = seasonGuestCopy(seasonalExperienceFor('fall', 'ranch', '2026-10-05'));
  assert.match(fallRanch, /aspen|Alpine Loop/i);

  assert.equal(pages.join('\n').includes('$'), false);
});

test('the new modules do not ship rates, checkout language, or credentials', () => {
  const files = [
    'src/lib/mountain-terrain.ts',
    'src/lib/seasonal-experience.ts',
    'src/components/MountainTerrainExplorer.tsx',
    'src/components/SeasonAtmosphereSwitcher.tsx',
  ];
  for (const file of files) {
    const source = read(file);
    assert.equal(/\$\s?\d/.test(source), false, file);
    assert.equal(/book now|instantly book|pay now/i.test(source), false, file);
    assert.equal(/door\s*code|password|wi-?fi/i.test(source), false, file);
    assert.equal(/\b\d{3}[-.)]\s*\d{3}[-.)]\s*\d{4}\b/.test(source), false, file);
    assert.equal(/api[_-]?key|bearer\s+[a-z0-9]/i.test(source), false, file);
  }
});
