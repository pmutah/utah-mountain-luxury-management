import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseGallery } from './house-photos.ts';
import { denverToday } from './market/dates.ts';
import { computeMountainLight } from './mountain-alpenglow.ts';
import { createSoundscapeEngine, SOUNDSCAPE_PRESETS } from './soundscape-engine.ts';
import {
  DAY_CHAPTERS,
  SKY,
  SKY_LEAD,
  TIMELINE_HOUSES,
  buildDayTimeline,
  chapterAtMinute,
  clockToMinutes,
  colorAlong,
  formatDayClock,
  formatTimelineDate,
  mixHex,
  skyGradientCss,
} from './day-timeline.ts';

const DATES = ['2026-01-15', '2026-03-20', '2026-06-21', '2026-09-22', '2026-12-21'] as const;

const FILES = [
  'src/lib/day-timeline.ts',
  'src/lib/soundscape-engine.ts',
  'src/components/DayInTheLifeTimeline.tsx',
  'src/components/MountainSoundscape.tsx',
  'src/components/CinematicHeroStrip.tsx',
];

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

/** Template slots are code, not a rate. A leftover `$` after they are removed is a price. */
function guestSurface(source: string): string {
  return source.replace(/\$\{[^}]*\}/g, '');
}

function luma(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function channel(hex: string, index: number): number {
  return Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
}

test('clocks round-trip and a calendar date does not rewind in Denver', () => {
  for (const minute of [0, 60, 12 * 60, 13 * 60 + 5, 23 * 60 + 59]) {
    assert.equal(clockToMinutes(formatDayClock(minute)), minute);
  }
  assert.equal(formatDayClock(0), '12:00 AM');
  assert.equal(formatDayClock(12 * 60), '12:00 PM');
  assert.equal(formatTimelineDate('2026-08-15'), 'Saturday, August 15, 2026');
  assert.equal(mixHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(mixHex('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mixHex('ffffff', '#000000', 0), '#ffffff');
});

test('the sky palette runs indigo, gold, rose, and velvet', () => {
  assert.ok(luma(SKY.velvet) < 30);
  assert.ok(luma(SKY.night) < 40);
  assert.ok(luma(SKY.dawnGold) > 140);
  assert.ok(channel(SKY.indigo, 2) > channel(SKY.indigo, 0));
  assert.ok(channel(SKY.dawnGold, 0) > channel(SKY.dawnGold, 2));
  assert.ok(channel(SKY.noon, 2) > channel(SKY.noon, 0));
  assert.ok(channel(SKY.rose, 0) > channel(SKY.rose, 2));
  assert.ok(channel(SKY.alpenglow, 0) > channel(SKY.alpenglow, 2));
});

test('every house, every chapter, stays locked to the mountain light', () => {
  assert.equal(DAY_CHAPTERS.length, 6);
  assert.deepEqual(
    DAY_CHAPTERS.map((chapter) => chapter.title),
    [
      'Dawn & First Light',
      'Morning Mountain Adventure',
      'Midday Culinary & Gathering',
      'Afternoon Wellness',
      'Alpenglow Fire Pit',
      'Dark-Sky Stargazing',
    ],
  );

  for (const house of TIMELINE_HOUSES) {
    const profile = houseProfile(house);
    const gallery = new Set(houseGallery(house).map((photo) => photo.src));
    assert.ok(gallery.size >= 6, house);

    for (const date of DATES) {
      const light = computeMountainLight(date, house);
      const timeline = buildDayTimeline(house, date);
      assert.ok(light);
      assert.ok(timeline);
      if (!light || !timeline) continue;

      assert.equal(timeline.date, date);
      assert.equal(timeline.house, house);
      assert.equal(timeline.tagline, profile.tagline);
      assert.equal(timeline.setting, profile.setting);
      assert.equal(timeline.scale, profile.scale);
      assert.equal(timeline.light.sunrise, light.sunrise);
      assert.equal(timeline.light.goldenHourStart, light.goldenHourStart);
      assert.equal(timeline.light.sunset, light.sunset);
      assert.equal(timeline.light.stargazingStart, light.stargazingStart);
      assert.equal(timeline.light.daylightHours, light.daylightHours);
      assert.equal(timeline.light.moon.name, light.moon.name);
      assert.equal(timeline.light.moon.illuminationPct, light.moon.illuminationPct);
      assert.equal(timeline.light.moon.stargazingNote, light.moon.stargazingNote);
      assert.equal(timeline.chapters.length, 6);

      const byId = Object.fromEntries(timeline.chapters.map((chapter) => [chapter.id, chapter]));
      assert.equal(byId.dawn?.clock, light.sunrise);
      assert.equal(byId.alpenglow?.clock, light.goldenHourStart);
      assert.equal(byId.stargazing?.clock, light.stargazingStart);
      assert.equal(byId.dawn?.minuteOfDay, clockToMinutes(light.sunrise));
      assert.equal(byId.alpenglow?.minuteOfDay, clockToMinutes(light.goldenHourStart));
      assert.equal(byId.stargazing?.minuteOfDay, clockToMinutes(light.stargazingStart));

      const seen = new Set<string>();
      for (let index = 0; index < timeline.chapters.length; index += 1) {
        const chapter = timeline.chapters[index]!;
        assert.equal(chapter.id, DAY_CHAPTERS[index]?.id);
        assert.equal(chapter.title, DAY_CHAPTERS[index]?.title);
        assert.equal(clockToMinutes(chapter.clock), chapter.minuteOfDay);
        assert.ok(Math.abs(chapter.position - chapter.minuteOfDay / 1440) < 1e-9);
        assert.ok(gallery.has(chapter.photo.src), `${house} ${chapter.id} ${chapter.photo.src}`);
        assert.equal(seen.has(chapter.photo.src), false, `${house} reused ${chapter.photo.src}`);
        seen.add(chapter.photo.src);
        assert.ok(chapter.narrative.length > 40);
        if (index > 0) {
          assert.ok(chapter.minuteOfDay > timeline.chapters[index - 1]!.minuteOfDay);
        }
      }

      assert.match(byId.stargazing?.narrative ?? '', new RegExp(light.moon.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(byId.stargazing?.narrative ?? '', new RegExp(`${light.moon.illuminationPct}%`));
      assert.equal(chapterAtMinute(timeline.chapters, byId.midday!.minuteOfDay).id, 'midday');
      assert.equal(chapterAtMinute(timeline.chapters, 0).id, 'dawn');

      const blob = timeline.chapters.map((chapter) => chapter.narrative).join(' ');
      if (house === 'river') assert.match(blob, /Provo River/);
      if (house === 'ranch') assert.match(blob, /pergola/);
      if (house === 'lindon') assert.match(blob, /Aquatics/);

      const dumped = JSON.stringify(timeline);
      assert.equal(dumped.includes('$'), false, house);
      assert.doesNotMatch(dumped, /book now|instantly book|pay now/i);
      assert.doesNotMatch(dumped, /sleeps?\s*\d+/i);
      assert.doesNotMatch(dumped, /door\s*codes?|wi-?fi|password/i);
      assert.doesNotMatch(dumped, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);

      assert.deepEqual(buildDayTimeline(house, date), timeline);
    }
  }
});

test('sky stops sample the solar skyline and blend between keyframes', () => {
  assert.notEqual(
    buildDayTimeline('river', '2026-06-21')?.light.sunrise,
    buildDayTimeline('river', '2026-12-21')?.light.sunrise,
  );
  assert.notEqual(
    buildDayTimeline('river', '2026-06-21')?.light.sunset,
    buildDayTimeline('ranch', '2026-06-21')?.light.sunset,
  );

  for (const house of TIMELINE_HOUSES) {
    for (const date of ['2026-06-21', '2026-12-21'] as const) {
      const timeline = buildDayTimeline(house, date);
      assert.ok(timeline);
      if (!timeline) continue;

      assert.equal(timeline.sky.length, 24);
      assert.deepEqual(
        timeline.sky.map((stop) => stop.hour),
        Array.from({ length: 24 }, (_, hour) => hour),
      );
      assert.equal(timeline.skyline[0]?.minute, 0);
      assert.equal(timeline.skyline[0]?.color, SKY.velvet);
      assert.equal(timeline.skyline.at(-1)?.minute, 1440);
      assert.equal(timeline.skyline.at(-1)?.color, SKY.velvet);
      for (let index = 1; index < timeline.skyline.length; index += 1) {
        assert.ok(timeline.skyline[index]!.minute > timeline.skyline[index - 1]!.minute);
      }

      const sunrise = clockToMinutes(timeline.light.sunrise)!;
      const sunset = clockToMinutes(timeline.light.sunset)!;
      const golden = clockToMinutes(timeline.light.goldenHourStart)!;
      const stars = clockToMinutes(timeline.light.stargazingStart)!;
      const indigoMinute = sunrise - SKY_LEAD.indigoBeforeDawn;
      assert.equal(colorAlong(timeline.skyline, 0), SKY.velvet);
      assert.equal(colorAlong(timeline.skyline, indigoMinute), SKY.indigo);
      assert.equal(colorAlong(timeline.skyline, sunrise), SKY.dawnGold);
      assert.equal(
        colorAlong(timeline.skyline, indigoMinute + SKY_LEAD.indigoBeforeDawn / 2),
        mixHex(SKY.indigo, SKY.dawnGold, 0.5),
      );
      assert.equal(colorAlong(timeline.skyline, golden), SKY.alpenglow);
      assert.equal(colorAlong(timeline.skyline, sunset), SKY.rose);
      assert.equal(colorAlong(timeline.skyline, sunset + SKY_LEAD.duskAfterSunset), SKY.dusk);
      assert.equal(colorAlong(timeline.skyline, stars), SKY.night);

      const midday = timeline.chapters.find((chapter) => chapter.id === 'midday')!;
      const morning = timeline.chapters.find((chapter) => chapter.id === 'morning')!;
      const afternoon = timeline.chapters.find((chapter) => chapter.id === 'afternoon')!;
      assert.equal(colorAlong(timeline.skyline, morning.minuteOfDay), SKY.alpine);
      assert.equal(colorAlong(timeline.skyline, midday.minuteOfDay), SKY.noon);
      assert.equal(colorAlong(timeline.skyline, afternoon.minuteOfDay), SKY.afternoon);

      for (const stop of timeline.sky) {
        assert.match(stop.color, /^#[0-9a-f]{6}$/);
        assert.equal(stop.color, colorAlong(timeline.skyline, stop.hour * 60));
      }
      assert.ok(new Set(timeline.sky.map((stop) => stop.color)).size >= 8);

      const css = skyGradientCss(timeline.sky);
      assert.match(css, /^linear-gradient\(90deg, #0c101c 0\.00%, /);
      assert.ok(css.endsWith(`${timeline.sky[23]!.color} 100.00%)`));
      assert.ok(luma(colorAlong(timeline.skyline, sunrise)) > luma(colorAlong(timeline.skyline, 0)));
    }
  }
});

test('an omitted date is Denver today, and a false date is refused', () => {
  const today = buildDayTimeline('lindon');
  assert.equal(today?.date, denverToday());
  assert.equal(today?.light.sunrise, computeMountainLight(denverToday(), 'lindon')?.sunrise);
  assert.equal(buildDayTimeline('river', '2026-02-31'), null);
  assert.equal(buildDayTimeline('river', ''), null);
  assert.equal(buildDayTimeline('river', 'August 15'), null);
  assert.equal(buildDayTimeline('ranch', '2026-13-01'), null);
});

test('the editorial components read the day engine, the gallery, and the three ambiances', () => {
  const timeline = read('src/components/DayInTheLifeTimeline.tsx');
  const hero = read('src/components/CinematicHeroStrip.tsx');
  const sound = read('src/components/MountainSoundscape.tsx');

  for (const source of [timeline, hero]) {
    assert.match(source, /buildDayTimeline/);
    assert.match(source, /photoSrcSet/);
    assert.match(source, /font-display/);
    assert.match(source, /--uml-gold/);
    assert.match(source, /--uml-card/);
    assert.match(source, /--uml-ink/);
    assert.match(source, /IntersectionObserver/);
    assert.match(source, /prefers-reduced-motion/);
    assert.match(source, /data-theme="snow"/);
    assert.match(source, /not on the calendar/);
    assert.doesNotMatch(source, /#07110f|bg-slate-950|bg-black/);
  }

  assert.match(timeline, /skyGradientCss/);
  assert.match(timeline, /colorAlong/);
  assert.match(timeline, /formatDayClock/);
  assert.match(timeline, /alpenglowLine/);
  assert.match(hero, /colorAlong/);
  assert.match(hero, /progressbar/);
  assert.match(hero, /Chapter progress/);
  assert.match(sound, /createSoundscapeEngine/);
  assert.match(sound, /SOUNDSCAPE_PRESETS/);
  assert.match(sound, /Play ambiance/);
  assert.match(sound, /Pause ambiance/);
  assert.match(sound, /aria-label="Volume"/);
  assert.match(sound, /prefers-reduced-motion/);
  assert.match(sound, /uml-sound-bar/);
  assert.equal(SOUNDSCAPE_PRESETS.map((item) => item.label).join(' · '), 'Provo River · Fireside · Pine Wind');
  assert.deepEqual(
    SOUNDSCAPE_PRESETS.map((item) => item.id),
    ['provo-river', 'fireside', 'alpine-breeze'],
  );
});

test('source stays free of rates, credentials, and sleep counts', () => {
  for (const file of FILES) {
    const surface = guestSurface(read(file));
    assert.equal(surface.includes('$'), false, file);
    assert.doesNotMatch(surface, /book now|instantly book|pay now/i, file);
    assert.doesNotMatch(surface, /sleeps?\s*\d+/i, file);
    assert.doesNotMatch(surface, /door\s*codes?|wi-?fi|password/i, file);
    assert.doesNotMatch(surface, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/, file);
  }

  const timeline = read('src/components/DayInTheLifeTimeline.tsx');
  const hero = read('src/components/CinematicHeroStrip.tsx');
  const sound = read('src/components/MountainSoundscape.tsx');
  assert.match(timeline, /photoSrcSet/);
  assert.match(timeline, /IntersectionObserver/);
  assert.match(timeline, /font-display/);
  assert.match(timeline, /--uml-gold/);
  assert.match(timeline, /--uml-card/);
  assert.match(timeline, /prefers-reduced-motion/);
  assert.match(hero, /IntersectionObserver/);
  assert.match(hero, /font-display/);
  assert.match(hero, /--uml-gold/);
  assert.match(hero, /--uml-card/);
  assert.match(hero, /prefers-reduced-motion/);
  assert.doesNotMatch(hero, /#07110f|bg-slate-950|bg-black/);
  assert.doesNotMatch(timeline, /#07110f|bg-slate-950|bg-black/);
  assert.match(sound, /prefers-reduced-motion/);
  assert.match(sound, /createSoundscapeEngine/);
});

test('the soundscape stays off and does not throw without a usable context', () => {
  const engine = createSoundscapeEngine();
  assert.equal(engine.playing, false);
  assert.equal(engine.preset, null);
  const supported = typeof AudioContext !== 'undefined';
  assert.doesNotThrow(() => {
    engine.setVolume(0.2);
    engine.start('provo-river', 0.3);
    engine.start('fireside', 0);
    engine.start('alpine-breeze');
    engine.setVolume(1.4);
  });
  if (!supported) {
    assert.equal(engine.playing, false);
    assert.equal(engine.preset, null);
  }
  assert.doesNotThrow(() => {
    engine.stop();
    engine.dispose();
    engine.start('fireside', 0.5);
    engine.dispose();
  });
  assert.equal(engine.playing, false);
});
