import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseGallery } from './house-photos.ts';
import { SLEEPS } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  ALPINE_PALETTE,
  CAMERA_LIMITS,
  HONEST_NOTE,
  SNOW_PALETTE,
  amenityCount,
  cameraEye,
  clampCamera,
  defaultCamera,
  integrateOrbit,
  levelCapacity,
  paintableFaces,
  paletteFromCss,
  photosForHotspot,
  presentedCenter,
  projectPoint3D,
  riverCourse,
  roomsForHotspot,
  shortestAngle,
  spatialModel,
  springCamera,
  volumeAlpha,
  volumesForLevel,
  zeroVelocity,
  type SpatialModel,
  type SpatialVolume,
} from './spatial-tour.ts';

const VIEW = { width: 800, height: 600 };
const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

test('projectPoint3D centers the look target and lifts points that sit above it', () => {
  const camera = defaultCamera();
  const center = projectPoint3D(camera.target, camera, VIEW);
  assert.equal(center.visible, true);
  assert.ok(Math.abs(center.x - VIEW.width / 2) < 1.5, 'look target x ' + String(center.x));
  assert.ok(Math.abs(center.y - VIEW.height / 2) < 1.5, 'look target y ' + String(center.y));
  assert.ok(center.depth > 1);

  const above = projectPoint3D({ x: camera.target.x, y: camera.target.y + 2, z: camera.target.z }, camera, VIEW);
  assert.equal(above.visible, true);
  assert.ok(above.y < center.y, 'a higher point should draw higher on the screen');
});

test('projectPoint3D hides points behind the camera and rejects a tiny viewport', () => {
  const camera = defaultCamera();
  const eye = cameraEye(camera);
  const behind = projectPoint3D(
    {
      x: eye.x + (eye.x - camera.target.x),
      y: eye.y + (eye.y - camera.target.y),
      z: eye.z + (eye.z - camera.target.z),
    },
    camera,
    VIEW,
  );
  assert.equal(behind.visible, false);
  assert.equal(projectPoint3D(camera.target, camera, { width: 1, height: 1 }).visible, false);
  assert.equal(projectPoint3D({ x: Number.NaN, y: 0, z: 0 }, camera, VIEW).visible, false);
});

test('clampCamera keeps pitch, distance, and the look target inside bounds', () => {
  const wild = clampCamera({
    yaw: 99,
    pitch: -4,
    distance: 0,
    fov: 3,
    target: { x: 80, y: -6, z: -90 },
  });
  assert.ok(wild.pitch >= CAMERA_LIMITS.pitchMin && wild.pitch <= CAMERA_LIMITS.pitchMax);
  assert.ok(wild.distance >= CAMERA_LIMITS.distanceMin && wild.distance <= CAMERA_LIMITS.distanceMax);
  assert.ok(wild.fov >= CAMERA_LIMITS.fovMin && wild.fov <= CAMERA_LIMITS.fovMax);
  assert.ok(Math.abs(wild.target.x) <= CAMERA_LIMITS.targetSpan);
  assert.ok(Math.abs(wild.target.z) <= CAMERA_LIMITS.targetSpan);
  assert.ok(wild.target.y >= CAMERA_LIMITS.targetYMin && wild.target.y <= CAMERA_LIMITS.targetYMax);
  assert.equal(wild.pitch, CAMERA_LIMITS.pitchMin);
  assert.equal(wild.distance, CAMERA_LIMITS.distanceMin);
  assert.deepEqual(clampCamera(wild), wild);

  const far = clampCamera({ ...defaultCamera(), distance: 500, pitch: 4 });
  assert.equal(far.distance, CAMERA_LIMITS.distanceMax);
  assert.equal(far.pitch, CAMERA_LIMITS.pitchMax);
});

test('orbit inertia decays and a spring moves toward the goal without leaving the bounds', () => {
  let pose = { ...defaultCamera(), pitch: CAMERA_LIMITS.pitchMax };
  let velocity = { ...zeroVelocity(), yaw: 3, pitch: 2 };
  for (let step = 0; step < 40; step += 1) {
    const next = integrateOrbit(pose, velocity, 0.016);
    pose = next.pose;
    velocity = next.velocity;
  }
  assert.ok(Math.abs(velocity.yaw) < Math.abs(3));
  assert.ok(pose.pitch <= CAMERA_LIMITS.pitchMax);
  assert.ok(pose.pitch >= CAMERA_LIMITS.pitchMin);

  const start = defaultCamera();
  const goal = { ...start, yaw: start.yaw + 0.45, distance: start.distance - 2 };
  let sprung = start;
  let springVelocity = zeroVelocity();
  for (let step = 0; step < 50; step += 1) {
    const next = springCamera(sprung, goal, springVelocity, 0.016);
    sprung = next.pose;
    springVelocity = next.velocity;
  }
  assert.ok(Math.abs(shortestAngle(sprung.yaw, goal.yaw)) < Math.abs(shortestAngle(start.yaw, goal.yaw)));
  assert.ok(shortestAngle(0.1, Math.PI * 2 - 0.05) < 0);
  assert.ok(Math.abs(shortestAngle(0.1, Math.PI * 2 - 0.05)) < 0.3);
});

test('a single mass in front of the camera paints a few outward faces, far ones first', () => {
  const volume: SpatialVolume = {
    id: 'probe',
    levelId: 'probe',
    role: 'shell',
    kind: 'mass',
    stack: 1,
    center: { x: 0, y: 1.2, z: 0 },
    size: { x: 2, y: 1.2, z: 2 },
  };
  const faces = paintableFaces([volume], defaultCamera(), VIEW, { id: 'all', stack: 0 });
  assert.ok(faces.length >= 1 && faces.length <= 3, 'visible faces ' + String(faces.length));
  for (let index = 1; index < faces.length; index += 1) {
    assert.ok(faces[index]!.depth <= faces[index - 1]!.depth + 0.001);
  }
  for (const face of faces) {
    assert.ok(face.polygon.length >= 3);
    for (const point of face.polygon) {
      assert.equal(Number.isFinite(point.x), true);
      assert.equal(Number.isFinite(point.y), true);
    }
  }
});

test('the river ribbon holds still when motion is reduced and still paints as water', () => {
  const still = riverCourse(0, false);
  assert.deepEqual(riverCourse(4, false), still);
  const moving = riverCourse(2, true);
  assert.notDeepEqual(moving[3], still[3]);
  assert.ok(still.length > 8);
  for (const point of still) {
    assert.equal(Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z), true);
  }
  const model = spatialModel('river');
  const home = model.levels[0]!;
  const faces = paintableFaces(model.volumes, home.camera, VIEW, { id: 'all', stack: 0 }, still);
  assert.ok(faces.some((face) => face.kind === 'water'));
  assert.ok(faces.some((face) => face.kind === 'fire'));
});

test('palette tokens follow the snow theme and fall back when a token is blank', () => {
  const snow = paletteFromCss(
    {
      getPropertyValue(name: string) {
        if (name === '--uml-bg') return '  #f6f3ec  ';
        if (name === '--uml-gold') return '#8c6b2f';
        if (name === '--uml-glacier') return '#2e7a76';
        if (name === '--uml-ink') return '#1c2b27';
        return '';
      },
    },
    'snow',
  );
  assert.equal(snow.snow, true);
  assert.equal(snow.bg, '#f6f3ec');
  assert.equal(snow.gold, '#8c6b2f');
  assert.equal(snow.muted, SNOW_PALETTE.muted);
  const alpine = paletteFromCss({ getPropertyValue: () => '' }, null);
  assert.equal(alpine.snow, false);
  assert.equal(alpine.bg, ALPINE_PALETTE.bg);
  assert.equal(alpine.glacier, ALPINE_PALETTE.glacier);
});

test('every house model has geometry, gallery photos, and capacities from the published sources', () => {
  for (const house of HOUSES) {
    const model = spatialModel(house);
    assert.equal(model.house, house);
    assert.equal(model.houseSleeps, SLEEPS[house]);
    assert.equal(model.honestNote, HONEST_NOTE);
    assert.ok(model.levels.length >= 4);
    assert.ok(model.hotspots.length >= 6);
    const levelIds = new Set(model.levels.map((level) => level.id));
    const hotspotIds = model.hotspots.map((pin) => pin.id);
    const volumeIds = model.volumes.map((volume) => volume.id);
    assert.equal(new Set(hotspotIds).size, hotspotIds.length);
    assert.equal(new Set(volumeIds).size, volumeIds.length);
    const gallery = houseGallery(house);
    const srcs = new Set(gallery.map((photo) => photo.src));
    assert.ok(gallery.length > 0, house);

    for (const level of model.levels) {
      const geometry = volumesForLevel(model, level.id);
      assert.ok(geometry.length > 0, house + ' ' + level.id);
      assertGeometry(geometry);
      assert.deepEqual(clampCamera(level.camera), level.camera);
      if (level.id === 'all') assert.equal(level.sleeps, SLEEPS[house]);
    }
    for (const volume of model.volumes) {
      assert.ok(levelIds.has(volume.levelId), volume.id);
      assert.ok(volume.size.x > 0 && volume.size.y > 0 && volume.size.z > 0);
    }
    for (const pin of model.hotspots) {
      assert.ok(levelIds.has(pin.levelId), pin.id);
      assert.match(pin.id, /^[a-z0-9-]+$/);
      assert.equal(Number.isFinite(pin.position.x), true);
      const photos = photosForHotspot(house, pin);
      assert.ok(photos.length > 0, pin.id);
      for (const photo of photos) assert.ok(srcs.has(photo.src), photo.src);
      for (const room of roomsForHotspot(house, pin)) {
        assert.ok(houseProfile(house).rooms.some((item) => item.name === room.name));
      }
      assert.deepEqual(clampCamera(pin.camera), pin.camera);
    }
    assertGuards(copyBlob(model), house);
  }
});

test('river wings use the unit table, and grounds features follow the published amenities', () => {
  const model = spatialModel('river');
  assert.equal(model.levels[0]?.id, 'all');
  assert.equal(model.levels[0]?.label, 'All Wings');
  assert.match(model.levels[0]?.note ?? '', /Whole compound/);
  const wings = RIVER_UNIT_DETAIL.map((unit) => model.levels.find((level) => level.id === unit.id));
  for (const unit of RIVER_UNIT_DETAIL) {
    const level = model.levels.find((item) => item.id === unit.id);
    assert.ok(level, unit.id);
    assert.equal(level?.label, unit.name);
    assert.equal(level?.sleeps, unit.sleeps);
    assert.match(level?.note ?? '', new RegExp(unit.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  const sum = wings.reduce((total, level) => total + (level?.sleeps ?? 0), 0);
  assert.equal(sum, SLEEPS.river);
  const grounds = model.levels.find((level) => level.id === 'grounds');
  assert.equal(grounds?.label, 'Grounds & Provo Riverfront');
  assert.equal(grounds?.sleeps, null);
  const chargers = model.volumes.filter((volume) => volume.id.startsWith('charger-'));
  assert.equal(chargers.length, amenityCount('river', /ev charger/i));
  assert.ok(model.volumes.some((volume) => volume.id === 'sauna'));
  assert.ok(model.volumes.some((volume) => volume.id === 'hot-tub'));
  assert.ok(model.volumes.some((volume) => volume.id === 'fire-pit'));

  const game = model.hotspots.find((pin) => pin.id === 'game-garage');
  assert.ok(game);
  assert.ok(photosForHotspot('river', game!).some((photo) => photo.caption === 'Architectural rendering of the game room'));
  const plans = model.hotspots.find((pin) => pin.id === 'plans');
  assert.ok(plans);
  const planPhotos = photosForHotspot('river', plans!);
  assert.ok(planPhotos.some((photo) => photo.caption === 'Floor plan, main level'));
  assert.ok(planPhotos.some((photo) => /rendering|floor plan|site plan/i.test(photo.caption)));
  const exterior = model.hotspots.find((pin) => pin.id === 'lodge-exterior');
  assert.ok(exterior);
  assert.equal(exterior?.label, RIVER_UNIT_DETAIL.find((unit) => unit.id === 'main-lodge')?.name);
  assert.ok(photosForHotspot('river', exterior!).some((photo) => /architectural rendering/i.test(photo.caption)));
});

test('ranch and lindon levels name the published rooms and do not invent a second sleep count', () => {
  const ranch = spatialModel('ranch');
  assert.equal(ranch.levels.map((level) => level.id).join(','), 'all,main,upper,lower,grounds');
  assert.equal(ranch.levels.find((level) => level.id === 'grounds')?.label, 'Detached Casita & Pergola Grounds');
  const upperNames = houseProfile('ranch').rooms.filter((room) => room.where === 'Upper level').map((room) => room.name);
  const upper = ranch.levels.find((level) => level.id === 'upper');
  for (const name of upperNames) assert.ok(upper?.note.includes(name), name);
  for (const level of ranch.levels) {
    if (level.id !== 'all') assert.equal(level.sleeps, null);
  }
  const tub = ranch.hotspots.find((pin) => pin.id === 'tub');
  assert.ok(tub);
  assert.ok(photosForHotspot('ranch', tub!).some((photo) => /hot tub/i.test(photo.caption)));
  assert.ok(ranch.hotspots.some((pin) => pin.id === 'fireplace' && /brick fireplace/i.test(pin.detail)));
  assert.ok(ranch.hotspots.some((pin) => pin.id === 'pool'));
  assert.ok(ranch.hotspots.some((pin) => pin.id === 'arcade'));

  const lindon = spatialModel('lindon');
  assert.equal(lindon.levels.map((level) => level.id).join(','), 'all,main,lower,grounds');
  assert.equal(lindon.levels.find((level) => level.id === 'grounds')?.label, 'Grounds & Balcony');
  const mainBeds = houseProfile('lindon').rooms.filter((room) => room.where === 'Main level' && /^bedroom/i.test(room.name));
  const main = lindon.levels.find((level) => level.id === 'main');
  for (const room of mainBeds) assert.ok(main?.note.includes(room.name), room.name);
  assert.match(main?.note ?? '', /timpanogos|mountain/i);
  const aquatics = lindon.hotspots.find((pin) => pin.id === 'aquatics');
  assert.ok(aquatics);
  assert.ok(photosForHotspot('lindon', aquatics!).some((photo) => /aquatics/i.test(photo.caption)));
  for (const level of lindon.levels) {
    if (level.id !== 'all') assert.equal(level.sleeps, null);
  }
});

test('opening a floor hides its shell and lifts the interior plate', () => {
  const hidden: SpatialVolume = {
    id: 'shell',
    levelId: 'main',
    role: 'shell',
    kind: 'mass',
    stack: 2,
    center: { x: 0, y: 2, z: 0 },
    size: { x: 2, y: 1, z: 2 },
  };
  const plate: SpatialVolume = {
    id: 'plate',
    levelId: 'main',
    role: 'interior',
    kind: 'slab',
    stack: 2,
    center: { x: 0, y: 1.5, z: 0 },
    size: { x: 2, y: 0.1, z: 2 },
  };
  assert.equal(volumeAlpha(hidden, { id: 'all', stack: 0 }), 1);
  assert.equal(volumeAlpha(plate, { id: 'all', stack: 0 }), 0);
  assert.equal(volumeAlpha(hidden, { id: 'main', stack: 2 }), 0);
  assert.equal(volumeAlpha(plate, { id: 'main', stack: 2 }), 1);
  assert.deepEqual(presentedCenter(plate, 'all'), plate.center);
  const lifted = presentedCenter(plate, 'main');
  assert.ok(lifted.y > plate.center.y);
  assert.equal(lifted.x, plate.center.x);

  const ranch = spatialModel('ranch');
  const open = paintableFaces(ranch.volumes, ranch.levels.find((level) => level.id === 'main')!.camera, VIEW, { id: 'main', stack: 2 });
  assert.ok(open.some((face) => face.kind === 'slab' || face.kind === 'wood' || face.kind === 'fire'));
});

test('the studio source has no prices, secrets, or instant-booking claims', () => {
  const files = ['src/lib/spatial-tour.ts', 'src/components/SpatialHouseTour.tsx'];
  for (const file of files) {
    const text = read(file);
    assert.equal(text.includes('$'), false, file);
    assertGuards(text, file);
    assert.match(text, /prefers-reduced-motion/);
  }
  const view = read('src/components/SpatialHouseTour.tsx');
  for (const hook of [
    'data-bot="spatial-house-tour"',
    'data-bot="spatial-reset-view"',
    'data-bot="spatial-walkthrough-toggle"',
    'spatial-level-',
    'spatial-hotspot-',
    'data-house={house}',
    'data-level={levelId}',
    'photoSrcSet',
  ]) {
    assert.ok(view.includes(hook), hook);
  }
  assert.ok(view.includes(HONEST_NOTE) || view.includes('model.honestNote'));
  assert.equal(levelCapacity({ id: 'all', label: 'All', note: '', sleeps: null, stack: 0, camera: defaultCamera() }), '');
});

function assertGeometry(volumes: readonly SpatialVolume[]) {
  for (const volume of volumes) {
    for (const axis of [volume.center.x, volume.center.y, volume.center.z, volume.size.x, volume.size.y, volume.size.z]) {
      assert.equal(Number.isFinite(axis), true, volume.id);
    }
    assert.ok(volume.size.x > 0 && volume.size.y > 0 && volume.size.z > 0, volume.id);
  }
}

function copyBlob(model: SpatialModel): string {
  return [
    model.title,
    model.intro,
    model.honestNote,
    levelCapacity(model.levels[0]!),
    ...model.levels.flatMap((level) => [level.label, level.note, levelCapacity(level)]),
    ...model.hotspots.flatMap((pin) => [pin.label, pin.detail]),
  ].join('\n');
}

function assertGuards(text: string, label: string) {
  assert.equal(text.includes('$'), false, label);
  assert.equal(/door\s*code/i.test(text), false, label);
  assert.equal(/\bwi-?fi\b/i.test(text), false, label);
  assert.equal(/\bpassword\b/i.test(text), false, label);
  assert.equal(/book now/i.test(text), false, label);
  assert.equal(/instantly book/i.test(text), false, label);
  assert.equal(/pay now/i.test(text), false, label);
}
