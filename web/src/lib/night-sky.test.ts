import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  CONSTELLATIONS,
  NIGHT_SLIDER_MINUTES,
  WASATCH_STARS,
  formatNightClock,
  localSiderealTime,
  nightSliderHour,
  projectNightSky,
  shortestAzimuthDelta,
} from './night-sky.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

function figure(iso: string, hour: number, id: string, house: 'river' | 'lindon' | 'ranch' = 'river') {
  const sky = projectNightSky(iso, hour, house);
  assert.ok(sky, iso);
  const found = sky.constellations.find((item) => item.id === id);
  assert.ok(found, id);
  return { sky, found };
}

test('the night slider runs 8:30 PM through 2:30 AM', () => {
  assert.equal(nightSliderHour(0), 20.5);
  assert.equal(nightSliderHour(90), 22);
  assert.equal(nightSliderHour(NIGHT_SLIDER_MINUTES), 2.5);
  assert.equal(formatNightClock(20.5), '8:30 PM');
  assert.equal(formatNightClock(22), '10:00 PM');
  assert.equal(formatNightClock(0), '12:00 AM');
  assert.equal(formatNightClock(2.5), '2:30 AM');
});

test('hours after midnight stay on the same guest night', () => {
  const evening = localSiderealTime('2026-12-15', 23, 'river');
  const morning = localSiderealTime('2026-12-15', 0.5, 'river');
  assert.ok(evening && morning);
  const span = morning.julianDay - evening.julianDay;
  assert.ok(span > 0.04 && span < 0.12, String(span));

  const ten = localSiderealTime('2026-12-15', 22, 'river');
  const twoThirty = localSiderealTime('2026-12-15', 2.5, 'river');
  assert.ok(ten && twoThirty);
  const nightSpan = twoThirty.julianDay - ten.julianDay;
  assert.ok(nightSpan > 0.15 && nightSpan < 0.25, String(nightSpan));
});

test('a December 10 PM sky puts Orion above Vivian Park and keeps Scorpius set', () => {
  const { sky, found: orion } = figure('2026-12-15', 22, 'orion');
  assert.equal(orion.aboveHorizon, true);
  assert.ok(orion.centroidAltitude > 20, 'Orion altitude ' + String(orion.centroidAltitude));
  const betelgeuse = sky.stars.find((star) => star.id === 'betelgeuse');
  const rigel = sky.stars.find((star) => star.id === 'rigel');
  assert.ok(betelgeuse && betelgeuse.altitudeDeg > 25, 'Betelgeuse ' + String(betelgeuse?.altitudeDeg));
  assert.ok(rigel && rigel.altitudeDeg > 15, 'Rigel ' + String(rigel?.altitudeDeg));
  assert.ok(betelgeuse.azimuthDeg < 180, 'Betelgeuse azimuth ' + String(betelgeuse.azimuthDeg));

  const { found: scorpius } = figure('2026-12-15', 22, 'scorpius');
  assert.equal(scorpius.aboveHorizon, false);
  assert.ok(scorpius.brightestAltitude < 0, 'Antares still up at ' + String(scorpius.brightestAltitude));

  const polaris = sky.stars.find((star) => star.id === 'polaris');
  assert.ok(polaris);
  assert.ok(Math.abs(polaris.altitudeDeg - sky.latitude) < 1.2, String(polaris.altitudeDeg));

  const later = projectNightSky('2026-12-15', 2.5, 'river');
  assert.ok(later);
  const betelgeuseLater = later.stars.find((star) => star.id === 'betelgeuse');
  assert.ok(betelgeuseLater && betelgeuseLater.altitudeDeg > 15);
  assert.ok(betelgeuseLater.azimuthDeg > 180, 'morning azimuth ' + String(betelgeuseLater.azimuthDeg));
});

test('a July 10 PM sky lifts Cygnus, Lyra, and Scorpius and sets Orion', () => {
  const { sky, found: cygnus } = figure('2026-07-15', 22, 'cygnus');
  const { found: lyra } = figure('2026-07-15', 22, 'lyra');
  const { found: scorpius } = figure('2026-07-15', 22, 'scorpius');
  assert.equal(cygnus.aboveHorizon, true);
  assert.equal(lyra.aboveHorizon, true);
  assert.equal(scorpius.aboveHorizon, true);
  assert.ok(cygnus.brightestAltitude > 30, 'Deneb ' + String(cygnus.brightestAltitude));
  assert.ok(lyra.centroidAltitude > 40, 'Lyra ' + String(lyra.centroidAltitude));
  assert.ok(scorpius.brightestAltitude > 15, 'Antares ' + String(scorpius.brightestAltitude));
  assert.ok(Math.abs(shortestAzimuthDelta(scorpius.brightestAzimuth, 180)) < 45);

  const vega = sky.stars.find((star) => star.id === 'vega');
  assert.ok(vega && vega.altitudeDeg > 45, 'Vega ' + String(vega?.altitudeDeg));

  const { found: orion } = figure('2026-07-15', 22, 'orion');
  assert.equal(orion.aboveHorizon, false);

  const winter = projectNightSky('2026-12-15', 22, 'river');
  assert.ok(winter);
  assert.equal(sky.milkyWay.coreAbove, true);
  assert.equal(winter.milkyWay.coreAbove, false);
  assert.ok(sky.milkyWay.score > winter.milkyWay.score);
});

test('a full moon drops the canyon dark-sky rating versus a new moon', () => {
  let dim = { iso: '', illumination: 101, score: 0, penalty: 0 };
  let bright = { iso: '', illumination: -1, score: 0, penalty: 0 };
  for (let month = 1; month <= 12; month += 1) {
    for (let day = 1; day <= 31; day += 1) {
      const iso =
        '2026-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const sky = projectNightSky(iso, 22, 'river');
      if (!sky) continue;
      if (sky.darkSky.illuminationPct < dim.illumination) {
        dim = {
          iso,
          illumination: sky.darkSky.illuminationPct,
          score: sky.darkSky.score,
          penalty: sky.darkSky.moonPenalty,
        };
      }
      if (sky.darkSky.illuminationPct > bright.illumination) {
        bright = {
          iso,
          illumination: sky.darkSky.illuminationPct,
          score: sky.darkSky.score,
          penalty: sky.darkSky.moonPenalty,
        };
      }
    }
  }
  assert.ok(dim.illumination <= 8, dim.iso + ' lit ' + String(dim.illumination));
  assert.ok(bright.illumination >= 90, bright.iso + ' lit ' + String(bright.illumination));
  assert.ok(bright.penalty > dim.penalty);
  assert.ok(
    bright.score < dim.score,
    'full ' + bright.iso + ' ' + String(bright.score) + ' vs new ' + dim.iso + ' ' + String(dim.score),
  );

  const canyon = projectNightSky(dim.iso, 22, 'river');
  const valley = projectNightSky(dim.iso, 22, 'lindon');
  assert.ok(canyon && valley);
  assert.equal(canyon.darkSky.bortle, 4);
  assert.equal(valley.darkSky.bortle, 6);
  assert.ok(canyon.darkSky.score > valley.darkSky.score);
  assert.match(canyon.stargazingStart, /^\d{1,2}:\d{2} (AM|PM)$/);
});

test('the catalog joins real figures with spectral colors and no broken lines', () => {
  const ids = new Set(WASATCH_STARS.map((star) => star.id));
  const required = ['orion', 'ursa-major', 'cassiopeia', 'cygnus', 'scorpius', 'leo', 'lyra', 'pegasus', 'perseus'];
  for (const id of required) {
    assert.ok(CONSTELLATIONS.some((figure) => figure.id === id), id);
  }
  for (const constellation of CONSTELLATIONS) {
    assert.ok(constellation.story.length > 40, constellation.id);
    assert.ok(constellation.lines.length >= 3, constellation.id);
    for (const [fromId, toId] of constellation.lines) {
      assert.equal(ids.has(fromId), true, constellation.id + ' ' + fromId);
      assert.equal(ids.has(toId), true, constellation.id + ' ' + toId);
    }
  }
  for (const star of WASATCH_STARS) {
    assert.ok(star.raDeg >= 0 && star.raDeg < 360, star.id);
    assert.ok(star.decDeg >= -90 && star.decDeg <= 90, star.id);
    assert.equal(Number.isFinite(star.magnitude), true);
    assert.match(star.spectral, /^[OBAFGKM]/, star.id);
  }
});

test('night-sky copy has no prices, instant booking, or secrets', () => {
  const lib = read('src/lib/night-sky.ts');
  const ui = read('src/components/VivianParkStarfield.tsx');
  const bundled = lib + '\n' + ui;
  assert.equal(bundled.includes('$'), false);
  assert.equal(/instant[\s-]*book/i.test(bundled), false);
  assert.equal(/\b(password|secret|api[_-]?key|credential|door\s*code|wi-?fi)\b/i.test(bundled), false);
  assert.match(ui, /data-bot="vivian-park-starfield"/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /cancelAnimationFrame/);
  assert.match(ui, /Milky Way core glow/);
  assert.match(ui, /Hot-tub stargazing/);
  assert.match(ui, /Timpanogos/);
  assert.match(ui, /type="range"/);
  assert.equal(lib.includes('HouseListing'), false);
  assert.equal(ui.includes('HouseListing'), false);
  assert.equal(ui.includes('HouseSite'), false);
});
