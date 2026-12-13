import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseGallery } from './house-photos.ts';
import { SLEEPS } from './house-stay.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  DAYLIGHT_GRADE,
  EVENT_MODES,
  HONEST_NOTE,
  HOUSES,
  SEASONAL_MOODS,
  SHOWCASE_SPACES,
  SPLIT_PRESETS,
  TWILIGHT_GRADE,
  capacityLine,
  clampSplit,
  defaultEventMode,
  defaultSeason,
  eventSetup,
  nudgeSplit,
  renderingLabel,
  showcasePhoto,
  spaceNote,
  type EventModeId,
} from './virtual-staging.ts';

const HONEST =
  'Visual lighting preview & setup guide over real house photographs (River architectural renderings labeled as such). Nothing here changes a reservation.';

const SECRET = /\$\s?\d|Book now|Instantly book|pay now|door\s*code|password|wi-?fi|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/i;
const SLEEP_DIGIT = /\b(12|20|22|24|25|42)\b/g;

function implementation(): { lib: string; ui: string; both: string } {
  const lib = readFileSync(new URL('./virtual-staging.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/VirtualStagingStudio.tsx', import.meta.url), 'utf8');
  return { lib, ui, both: `${lib}\n${ui}` };
}

function bannedDigits(source: string): string[] {
  const hits: string[] = [];
  for (const match of source.matchAll(SLEEP_DIGIT)) {
    const index = match.index ?? 0;
    hits.push(source.slice(Math.max(0, index - 36), index + 36).replace(/\s+/g, ' '));
  }
  return hits;
}

test('day and twilight grades, presets, and the honest note stay fixed', () => {
  assert.equal(HONEST_NOTE, HONEST);
  assert.equal(DAYLIGHT_GRADE.label, 'Morning Alpine Daylight');
  assert.equal(TWILIGHT_GRADE.label, 'Alpenglow & Fireside Twilight');
  assert.deepEqual(
    SPLIT_PRESETS.map((preset) => preset.split),
    [100, 70, 50, 30, 0],
  );
  assert.deepEqual(
    SHOWCASE_SPACES.map((space) => space.label),
    ['Exterior / Grounds', 'Great Room / Living', 'Kitchen & Dining', 'Game / Rec Space', 'Outdoor Hot Tub / Fire Pit'],
  );
  assert.deepEqual(
    EVENT_MODES.map((mode) => [mode.id, mode.title]),
    [
      ['reunion', 'Multi-Gen Family Reunion'],
      ['ski-apres', 'Sundance Ski Crew Après'],
      ['executive', 'Executive Offsite Retreat'],
      ['summer-water', 'River & Lake Summer Escape'],
    ],
  );
  assert.match(EVENT_MODES[0]!.intent, /dining/i);
  assert.match(EVENT_MODES[0]!.intent, /bunk/i);
  assert.match(EVENT_MODES[1]!.intent, /boot/i);
  assert.match(EVENT_MODES[1]!.intent, /sauna/i);
  assert.match(EVENT_MODES[1]!.intent, /fire pit/i);
  assert.match(EVENT_MODES[1]!.intent, /EV/i);
  assert.match(EVENT_MODES[2]!.intent, /workspace/i);
  assert.match(EVENT_MODES[2]!.intent, /breakout/i);
  assert.match(EVENT_MODES[2]!.intent, /cater/i);
  assert.match(EVENT_MODES[3]!.intent, /aquatics/i);
  assert.match(EVENT_MODES[3]!.intent, /lawn/i);
  assert.deepEqual(
    SEASONAL_MOODS.map((mood) => mood.id),
    ['winter', 'spring', 'summer', 'autumn'],
  );
});

test('the split curtain clamps and answers arrow keys', () => {
  assert.equal(clampSplit(50), 50);
  assert.equal(clampSplit(50.4), 50);
  assert.equal(clampSplit(50.6), 51);
  assert.equal(clampSplit(-5), 0);
  assert.equal(clampSplit(140), 100);
  assert.equal(clampSplit(Number.NaN), 50);
  assert.equal(clampSplit(Number.POSITIVE_INFINITY), 50);
  assert.equal(nudgeSplit(50, 'ArrowRight'), 55);
  assert.equal(nudgeSplit(50, 'ArrowUp'), 55);
  assert.equal(nudgeSplit(50, 'ArrowLeft'), 45);
  assert.equal(nudgeSplit(50, 'ArrowDown'), 45);
  assert.equal(nudgeSplit(0, 'ArrowLeft'), 0);
  assert.equal(nudgeSplit(100, 'ArrowRight'), 100);
  assert.equal(nudgeSplit(40, 'Home'), 0);
  assert.equal(nudgeSplit(40, 'End'), 100);
  assert.equal(nudgeSplit(40, 'Enter'), null);
});

test('every house and showcase space uses a real gallery photo and keeps its caption', () => {
  for (const house of HOUSES) {
    const gallery = houseGallery(house);
    assert.ok(gallery.length > 0, house);
    for (const space of SHOWCASE_SPACES) {
      const shot = showcasePhoto(house, space.id);
      const original = gallery.find((photo) => photo.src === shot.src);
      assert.ok(original, `${house} ${space.id} left the gallery`);
      assert.equal(shot.caption, original?.caption);
      assert.equal(shot.label, space.label);
      assert.equal(shot.rendering, renderingLabel(shot.caption) != null);
      assert.equal(shot.renderingLabel, renderingLabel(shot.caption));
      if (shot.src) assert.match(shot.srcSet ?? '', /\.webp/);
      assert.doesNotMatch(`${shot.caption} ${spaceNote(house, space.id, shot.match) ?? ''}`, SECRET);
    }
  }
});

test('River renderings stay labeled and are not rewritten as finished photographs', () => {
  const game = showcasePhoto('river', 'game');
  assert.equal(game.rendering, true);
  assert.match(game.caption, /Architectural rendering/);
  assert.equal(game.renderingLabel, 'Architectural rendering');
  assert.equal(renderingLabel('Floor plan, main level'), 'Floor plan');
  assert.equal(renderingLabel('Site plan'), 'Site plan');
  assert.equal(renderingLabel('Listing photo'), null);

  const exterior = showcasePhoto('river', 'exterior');
  assert.equal(exterior.caption, houseGallery('river').find((photo) => photo.src === exterior.src)?.caption);
  if (/rendering|floor plan|site plan/i.test(exterior.caption)) {
    assert.equal(exterior.rendering, true);
  }
});

test('known rooms pick the photograph that actually shows them', () => {
  assert.match(showcasePhoto('ranch', 'kitchen').caption, /kitchen|dining/i);
  assert.equal(showcasePhoto('ranch', 'kitchen').match, 'caption');
  assert.match(showcasePhoto('ranch', 'outdoor').caption, /hot tub|fire pit|pergola/i);
  assert.match(showcasePhoto('ranch', 'great-room').caption, /living|fireplace/i);
  assert.match(showcasePhoto('ranch', 'game').caption, /pool table|game|arcade|theater/i);
  assert.match(showcasePhoto('lindon', 'outdoor').caption, /balcony|porch|patio/i);
  assert.match(spaceNote('lindon', 'outdoor', showcasePhoto('lindon', 'outdoor').match) ?? '', /do not list a hot tub/i);
  assert.match(spaceNote('lindon', 'game', showcasePhoto('lindon', 'game').match) ?? '', /do not list a game room/i);
  const riverOutdoor = showcasePhoto('river', 'outdoor');
  if (riverOutdoor.match === 'cover') {
    assert.match(spaceNote('river', 'outdoor', riverOutdoor.match) ?? '', /closest published photograph/i);
  }
});

test('all three houses and all four setups read capacity from the published sources', () => {
  const modes = EVENT_MODES.map((mode) => mode.id);
  assert.deepEqual(modes, ['reunion', 'ski-apres', 'executive', 'summer-water']);
  const unitSum = RIVER_UNIT_DETAIL.reduce((total, unit) => total + unit.sleeps, 0);
  assert.equal(unitSum, SLEEPS.river);

  for (const house of HOUSES) {
    for (const mode of modes) {
      const setup = eventSetup(house, mode);
      assert.equal(setup.house, house);
      assert.equal(setup.mode, mode);
      assert.equal(setup.wholeHouseSleeps, SLEEPS[house]);
      assert.equal(setup.title, EVENT_MODES.find((item) => item.id === mode)?.title);
      assert.ok(setup.summary.length > 40, `${house} ${mode} summary`);
      assert.ok(setup.pins.length >= 3 && setup.pins.length <= 5, `${house} ${mode} pins`);
      const pinIds = new Set(setup.pins.map((item) => item.id));
      assert.equal(pinIds.size, setup.pins.length);
      for (const item of setup.pins) {
        assert.ok(item.x >= 0 && item.x <= 100);
        assert.ok(item.y >= 0 && item.y <= 100);
        assert.ok(item.label.length > 0);
        assert.ok(item.detail.length > 0);
      }

      const whole = setup.wings.find((wing) => wing.id === 'whole-house');
      assert.ok(whole, `${house} whole house`);
      assert.equal(whole?.sleeps, SLEEPS[house]);
      assert.equal(whole?.capacitySource, 'house');
      assert.equal(whole?.recommended, true);
      assert.equal(capacityLine(whole!), `Whole house sleeps ${SLEEPS[house]}.`);

      if (house === 'river') {
        assert.equal(setup.wings.length, RIVER_UNIT_DETAIL.length + 1);
        for (const unit of RIVER_UNIT_DETAIL) {
          const wing = setup.wings.find((item) => item.id === unit.id);
          assert.equal(wing?.name, unit.name);
          assert.equal(wing?.sleeps, unit.sleeps);
          assert.equal(wing?.capacitySource, 'river-unit');
          assert.equal(capacityLine(wing!), `This wing sleeps ${unit.sleeps}.`);
        }
      } else {
        for (const wing of setup.wings) {
          if (wing.id === 'whole-house') continue;
          assert.equal(wing.sleeps, null, `${house} ${wing.id} invented a guest count`);
          assert.equal(wing.capacitySource, 'unspecified');
          assert.match(capacityLine(wing), /no separate guest count/i);
        }
      }

      const published = new Set(houseProfile(house).amenityGroups.flatMap((group) => group.items));
      assert.ok(setup.checklist.length >= 3, `${house} ${mode} checklist`);
      for (const item of setup.checklist) {
        assert.equal(published.has(item), true, `${house} ${mode} invented amenity: ${item}`);
        assert.equal(setup.checklist.filter((row) => row === item).length, 1);
      }

      const guest = JSON.stringify(setup);
      assert.doesNotMatch(guest, SECRET, `${house} ${mode}`);
    }
  }
});

function stagedCopy(house: (typeof HOUSES)[number], mode: EventModeId): string {
  const setup = eventSetup(house, mode);
  return [
    setup.summary,
    ...setup.pins.flatMap((item) => [item.label, item.detail]),
    ...setup.wings.map((wing) => wing.role),
    ...setup.checklist,
  ].join('\n');
}

test('setups are tailored to what each house actually publishes', () => {
  assert.match(eventSetup('ranch', 'reunion').summary, /Bunks take/i);
  assert.match(eventSetup('river', 'reunion').summary, /Bunks take/i);
  assert.doesNotMatch(eventSetup('lindon', 'reunion').summary, /Bunks take/i);
  for (const house of HOUSES) {
    assert.ok(eventSetup(house, 'reunion').wings.some((wing) => /quiet wing/i.test(wing.role)));
    assert.match(eventSetup(house, 'executive').summary, /workspace|dining table/i);
    assert.match(eventSetup(house, 'executive').summary, /kitchen/i);
  }

  const riverSki = eventSetup('river', 'ski-apres');
  assert.match(riverSki.summary, /barrel sauna/i);
  assert.match(riverSki.summary, /EV charging/i);
  assert.ok(riverSki.pins.some((item) => item.id === 'ev'));
  assert.match(eventSetup('river', 'executive').summary, /dedicated workspace/i);

  for (const house of ['ranch', 'lindon'] as const) {
    const ski = stagedCopy(house, 'ski-apres');
    assert.doesNotMatch(ski, /sauna/i, house);
    assert.doesNotMatch(ski, /EV charging/i, house);
    assert.equal(eventSetup(house, 'ski-apres').pins.some((item) => item.id === 'ev'), false);
  }
  assert.doesNotMatch(stagedCopy('lindon', 'ski-apres'), /hot tub/i);

  assert.match(eventSetup('river', 'summer-water').summary, /Vivian Park/);
  assert.match(eventSetup('lindon', 'summer-water').summary, /Aquatics/);
  assert.match(eventSetup('ranch', 'summer-water').summary, /lawn/i);
  assert.notEqual(eventSetup('river', 'summer-water').summary, eventSetup('lindon', 'summer-water').summary);
  assert.notEqual(eventSetup('lindon', 'summer-water').summary, eventSetup('ranch', 'summer-water').summary);

  assert.equal(defaultEventMode('river'), 'ski-apres');
  assert.equal(defaultEventMode('ranch'), 'reunion');
  assert.equal(defaultEventMode('lindon'), 'summer-water');
  assert.equal(defaultSeason('river'), 'autumn');
  assert.equal(defaultSeason('lindon'), 'summer');
  assert.equal(defaultSeason('ranch'), 'summer');
});

test('the studio source has no prices, booking calls, secrets, or hardcoded sleep counts', () => {
  const { lib, ui, both } = implementation();
  assert.deepEqual(bannedDigits(lib), [], 'lib sleep digits');
  assert.deepEqual(bannedDigits(ui), [], 'ui sleep digits');
  assert.doesNotMatch(both, SECRET);
  assert.doesNotMatch(both, /Book now|Instantly book|pay now/i);
  assert.doesNotMatch(both, /sleeps:\s*\d+/);
  assert.doesNotMatch(both, /\bsleeps\s+\d+/i);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(lib, /houseGallery/);
  assert.match(lib, /houseProfile/);
  assert.match(lib, /photoSrcSet/);
  assert.doesNotMatch(lib, /sleeps:\s*\d+/);

  assert.match(ui, /data-bot="virtual-staging-studio"/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /Alpine Pine/);
  assert.match(ui, /Fresh Snow/);
  assert.match(ui, /html\[data-theme="snow"\]/);
  assert.match(ui, /var\(--uml-ink\)/);
  assert.match(ui, /var\(--uml-card\)/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /prefers-reduced-motion:\s*reduce/);
  assert.match(ui, /motion-reduce:transition-none/);
  assert.match(ui, /onPointerDown=\{beginDrag\}/);
  assert.match(ui, /onKeyDown=\{onSplitKey\}/);
  assert.match(ui, /nudgeSplit/);
  assert.match(ui, /virtual-staging-room-\$\{item\.id\}/);
  assert.match(ui, /virtual-staging-mode-\$\{item\.id\}/);
  assert.match(ui, /virtual-staging-preset-\$\{preset\.id\}/);
  assert.match(ui, /data-bot="virtual-staging-split"/);
  assert.match(ui, /data-bot="virtual-staging-caption"/);
  assert.match(ui, /data-bot="virtual-staging-checklist"/);
  assert.match(ui, /data-bot="virtual-staging-wings"/);
  assert.match(ui, /data-bot="virtual-staging-honest"/);
  assert.match(ui, /data-bot="virtual-staging-rendering"/);
  assert.match(ui, /HONEST_NOTE/);
  assert.match(ui, /DAYLIGHT_GRADE/);
  assert.match(ui, /TWILIGHT_GRADE/);
});

test('mode ids cover the four guest setups', () => {
  const modes: EventModeId[] = ['reunion', 'ski-apres', 'executive', 'summer-water'];
  assert.equal(modes.length * HOUSES.length, 12);
  for (const house of HOUSES) {
    for (const mode of modes) {
      const setup = eventSetup(house, mode);
      assert.equal(setup.pins.every((item) => item.detail.length > 0), true);
      assert.equal(setup.wings.some((wing) => wing.recommended), true);
    }
  }
});
