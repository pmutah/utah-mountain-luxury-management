import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  ALMANAC_HOUSES,
  CARD_TITLE,
  DARK_SKY_PRIME_MAX_ILLUMINATION,
  DARK_SKY_RATINGS,
  LUNAR_PHASES,
  MOONLIT_CANYON_MIN_ILLUMINATION,
  NEW_MOON_EPOCH_ISO,
  NEW_MOON_EPOCH_MS,
  QUIET_STARGAZING_CLOCK,
  SKY_SEASONS,
  SYNODIC_MONTH_DAYS,
  WEATHER_CLARITY_NOTE,
  buildCanyonStargazingCard,
  darkSkyRating,
  lunarPhaseName,
  moonAgeDays,
  moonIlluminationPercent,
  moonIsWaxing,
  moonLitPath,
  moonPhaseFraction,
  normalizeMoonAge,
  parseAlmanacInstant,
  quietStargazingNote,
  seasonConstellations,
  skySeason,
  viewingSpotsFor,
  viewingTip,
} from './dark-sky-almanac.ts';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import type { HouseId } from './market/types.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const MS_PER_DAY = 86_400_000;
const SECRET = /\$|\bdoor\s*code\b|wi-?fi|password|instant\s*book|\bbook now\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/i;

test('the synodic month is anchored on the January 2000 new moon', () => {
  assert.equal(SYNODIC_MONTH_DAYS, 29.53058867);
  assert.equal(NEW_MOON_EPOCH_ISO, '2000-01-06T18:14:00Z');
  assert.equal(NEW_MOON_EPOCH_MS, Date.parse('2000-01-06T18:14:00Z'));
  assert.ok(Math.abs(SYNODIC_MONTH_DAYS / 2 - 14.76) < 0.01);
  assert.deepEqual(LUNAR_PHASES, [
    'New Moon',
    'Waxing Crescent',
    'First Quarter',
    'Waxing Gibbous',
    'Full Moon',
    'Waning Gibbous',
    'Last Quarter',
    'Waning Crescent',
  ]);
  assert.deepEqual(DARK_SKY_RATINGS, ['Dark-Sky Prime', 'Good Stargazing', 'Moonlit Canyon']);
  assert.deepEqual(SKY_SEASONS, ['winter', 'spring', 'summer', 'fall']);
});

test('the epoch new moon is dark and half a synodic month later is full', () => {
  const age = moonAgeDays(NEW_MOON_EPOCH_MS);
  assert.ok(age < 1e-6, `age ${age}`);
  assert.ok(moonIlluminationPercent(age) < 0.05);
  assert.equal(lunarPhaseName(age), 'New Moon');
  assert.equal(darkSkyRating(moonIlluminationPercent(age)), 'Dark-Sky Prime');
  assert.equal(moonIsWaxing(age), false);

  const fullMs = NEW_MOON_EPOCH_MS + (SYNODIC_MONTH_DAYS / 2) * MS_PER_DAY;
  const fullAge = moonAgeDays(fullMs);
  assert.ok(Math.abs(fullAge - SYNODIC_MONTH_DAYS / 2) < 1e-4, `full age ${fullAge}`);
  assert.ok(moonIlluminationPercent(fullAge) > 99.5);
  assert.equal(lunarPhaseName(fullAge), 'Full Moon');
  assert.equal(darkSkyRating(moonIlluminationPercent(fullAge)), 'Moonlit Canyon');
  assert.equal(moonIsWaxing(fullAge), false);
});

test('calendar date 2000-01-06 is a new moon and 14.76 days later is full', () => {
  const night = moonAgeDays('2000-01-06');
  const nightLight = moonIlluminationPercent(night);
  assert.ok(nightLight < 2, `calendar new moon illumination ${nightLight}`);
  assert.equal(lunarPhaseName(night), 'New Moon');
  assert.equal(darkSkyRating(nightLight), 'Dark-Sky Prime');

  const later = new Date(parseAlmanacInstant('2000-01-06').getTime() + (SYNODIC_MONTH_DAYS / 2) * MS_PER_DAY);
  const laterLight = moonIlluminationPercent(moonAgeDays(later));
  assert.ok(laterLight > 98, `half-month illumination ${laterLight}`);
  assert.equal(lunarPhaseName(moonAgeDays(later)), 'Full Moon');
  assert.equal(darkSkyRating(laterLight), 'Moonlit Canyon');
});

test('illumination stays inside 0 to 100 and matches the quarter phases', () => {
  assert.equal(moonIlluminationPercent(0), 0);
  assert.ok(Math.abs(moonIlluminationPercent(SYNODIC_MONTH_DAYS / 2) - 100) < 0.05);
  assert.ok(Math.abs(moonIlluminationPercent(SYNODIC_MONTH_DAYS / 4) - 50) < 0.05);
  assert.ok(Math.abs(moonIlluminationPercent((3 * SYNODIC_MONTH_DAYS) / 4) - 50) < 0.05);
  assert.equal(lunarPhaseName(SYNODIC_MONTH_DAYS / 4), 'First Quarter');
  assert.equal(lunarPhaseName((3 * SYNODIC_MONTH_DAYS) / 4), 'Last Quarter');
  assert.equal(lunarPhaseName(SYNODIC_MONTH_DAYS / 8), 'Waxing Crescent');
  assert.equal(lunarPhaseName((3 * SYNODIC_MONTH_DAYS) / 8), 'Waxing Gibbous');
  assert.equal(lunarPhaseName((5 * SYNODIC_MONTH_DAYS) / 8), 'Waning Gibbous');
  assert.equal(lunarPhaseName((7 * SYNODIC_MONTH_DAYS) / 8), 'Waning Crescent');

  for (let step = 0; step < 400; step += 1) {
    const instant = NEW_MOON_EPOCH_MS + step * MS_PER_DAY;
    const age = moonAgeDays(instant);
    const light = moonIlluminationPercent(age);
    assert.ok(age >= 0 && age < SYNODIC_MONTH_DAYS);
    assert.ok(light >= 0 && light <= 100, `illumination ${light} on step ${step}`);
    assert.ok(LUNAR_PHASES.includes(lunarPhaseName(age)));
    assert.ok(Math.abs(moonIlluminationPercent(SYNODIC_MONTH_DAYS - age) - light) < 0.15);
  }
});

test('phase names walk forward one sector at a time across a synodic month', () => {
  let previous = LUNAR_PHASES.indexOf(lunarPhaseName(0));
  for (let step = 0; step <= 60; step += 1) {
    const age = (step * 0.5) % SYNODIC_MONTH_DAYS;
    const index = LUNAR_PHASES.indexOf(lunarPhaseName(age));
    const forward = (index - previous + 8) % 8;
    assert.ok(forward === 0 || forward === 1, `jumped at age ${age} from ${previous} to ${index}`);
    previous = index;
  }
  assert.equal(lunarPhaseName(SYNODIC_MONTH_DAYS), 'New Moon');
  assert.equal(normalizeMoonAge(-1), SYNODIC_MONTH_DAYS - 1);
  const before = moonAgeDays(NEW_MOON_EPOCH_MS - MS_PER_DAY);
  assert.ok(before > SYNODIC_MONTH_DAYS - 1.01);
  assert.equal(lunarPhaseName(before), 'New Moon');
});

test('dark-sky ratings split near new moon, the middle, and near full moon', () => {
  assert.equal(darkSkyRating(0), 'Dark-Sky Prime');
  assert.equal(darkSkyRating(DARK_SKY_PRIME_MAX_ILLUMINATION), 'Dark-Sky Prime');
  assert.equal(darkSkyRating(DARK_SKY_PRIME_MAX_ILLUMINATION + 0.01), 'Good Stargazing');
  assert.equal(darkSkyRating(50), 'Good Stargazing');
  assert.equal(darkSkyRating(MOONLIT_CANYON_MIN_ILLUMINATION - 0.01), 'Good Stargazing');
  assert.equal(darkSkyRating(MOONLIT_CANYON_MIN_ILLUMINATION), 'Moonlit Canyon');
  assert.equal(darkSkyRating(100), 'Moonlit Canyon');
  assert.equal(darkSkyRating(-4), 'Dark-Sky Prime');
  assert.equal(darkSkyRating(140), 'Moonlit Canyon');
  assert.match(WEATHER_CLARITY_NOTE, /weather/i);
  assert.match(WEATHER_CLARITY_NOTE, /cloud cover/i);
});

test('the moon disc path changes from new to full to a waning crescent', () => {
  const fresh = moonLitPath(0);
  const full = moonLitPath(0.5);
  const waxing = moonLitPath(0.15);
  const waning = moonLitPath(0.85);
  assert.notEqual(fresh, full);
  assert.notEqual(waxing, waning);
  assert.match(fresh, /A 46 46 0 0 1/);
  assert.match(waning, /A 46 46 0 0 0/);
  assert.equal(moonPhaseFraction(0), 0);
  assert.ok(Math.abs(moonPhaseFraction(SYNODIC_MONTH_DAYS / 2) - 0.5) < 1e-9);
  assert.equal(moonIsWaxing(SYNODIC_MONTH_DAYS / 8), true);
  assert.equal(moonIsWaxing((5 * SYNODIC_MONTH_DAYS) / 8), false);
});

test('seasons pair the Wasatch constellations, with Perseids called out in August', () => {
  assert.equal(skySeason('2026-01-15'), 'winter');
  assert.equal(skySeason('2026-02-02'), 'winter');
  assert.equal(skySeason('2026-12-21'), 'winter');
  assert.equal(skySeason('2026-03-01'), 'spring');
  assert.equal(skySeason('2026-04-10'), 'spring');
  assert.equal(skySeason('2026-05-20'), 'spring');
  assert.equal(skySeason('2026-06-15'), 'summer');
  assert.equal(skySeason('2026-07-04'), 'summer');
  assert.equal(skySeason('2026-08-12'), 'summer');
  assert.equal(skySeason('2026-09-01'), 'fall');
  assert.equal(skySeason('2026-10-20'), 'fall');
  assert.equal(skySeason('2026-11-30'), 'fall');

  assert.deepEqual(
    seasonConstellations('winter', '2026-01-15').map((star) => star.name),
    ['Orion', 'Pleiades', 'Taurus'],
  );
  assert.deepEqual(
    seasonConstellations('spring', '2026-04-10').map((star) => star.name),
    ['Big Dipper', 'Leo', 'Bootes'],
  );
  assert.deepEqual(
    seasonConstellations('summer', '2026-06-15').map((star) => star.name),
    ['Milky Way Core', 'Scorpius', 'Sagittarius', 'Perseids'],
  );
  assert.deepEqual(
    seasonConstellations('fall', '2026-10-20').map((star) => star.name),
    ['Cassiopeia', 'Pegasus', 'Andromeda'],
  );

  const june = seasonConstellations('summer', '2026-06-15').find((star) => star.id === 'perseids');
  const august = seasonConstellations('summer', '2026-08-12').find((star) => star.id === 'perseids');
  assert.ok(june);
  assert.ok(august);
  assert.equal(june.highlighted, false);
  assert.match(june.note, /peak in August/);
  assert.equal(august.highlighted, true);
  assert.match(august.note, /August is the Perseid window/);
  assert.equal(seasonConstellations('winter', '2026-01-15').some((star) => star.highlighted), false);
});

test('each house keeps its own quiet viewing spots', () => {
  assert.deepEqual(
    viewingSpotsFor('river').map((spot) => spot.name),
    ['Riverside lawn', 'Canyon rim'],
  );
  assert.deepEqual(
    viewingSpotsFor('ranch').map((spot) => spot.name),
    ['Open meadow', 'Pergola deck'],
  );
  assert.deepEqual(
    viewingSpotsFor('lindon').map((spot) => spot.name),
    ['Sunset balcony', 'Fenced yard'],
  );

  for (const house of houses) {
    const spots = viewingSpotsFor(house);
    assert.equal(spots.length, 2);
    assert.ok(spots.every((spot) => spot.house === house));
    assert.match(viewingTip(house), new RegExp(spots[0].name, 'i'));
    assert.match(viewingTip(house), new RegExp(spots[1].name, 'i'));
  }

  const riverSpots = viewingSpotsFor('river').map((spot) => `${spot.name}\n${spot.detail}`).join('\n');
  assert.match(riverSpots, /River frontage at Vivian Park/);
  assert.match(riverSpots, /Provo River frontage/i);
  assert.match(riverSpots, /rim of Provo Canyon/);
  assert.doesNotMatch(riverSpots, /sauna|hot tub|pergola|balcony|meadow|fenced yard/i);

  const ranchSpots = viewingSpotsFor('ranch').map((spot) => `${spot.name}\n${spot.detail}`).join('\n');
  assert.match(ranchSpots, /half-acre lot/);
  assert.match(ranchSpots, /Fenced yard and lawn/);
  assert.match(ranchSpots, /timber pergola/);
  assert.doesNotMatch(ranchSpots, /sauna|hot tub|balcony|canyon rim|riverside/i);
  assert.match(houseProfile('ranch').amenityGroups.flatMap((group) => group.items).join('\n'), /Fenced yard and lawn/);
  assert.match(houseProfile('ranch').highlights.map((item) => item.detail).join('\n'), /timber pergola/);

  const lindonSpots = viewingSpotsFor('lindon').map((spot) => `${spot.name}\n${spot.detail}`).join('\n');
  assert.match(lindonSpots, /Private balcony with bistro seating/);
  assert.match(lindonSpots, /Fenced yard/);
  assert.match(lindonSpots, /Mount Timpanogos fills the kitchen window/);
  assert.doesNotMatch(lindonSpots, /sauna|hot tub|pergola|meadow|canyon rim|riverside/i);
  assert.equal(
    houseProfile('lindon').amenityGroups.flatMap((group) => group.items).some((item) => /hot tub|sauna/i.test(item)),
    false,
  );

  const ids = houses.flatMap((house) => viewingSpotsFor(house).map((spot) => spot.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('quiet hours demand silent red-light stargazing after 10:00 PM', () => {
  assert.match(QUIET_STARGAZING_CLOCK, /10:00 PM/);
  assert.match(QUIET_STARGAZING_CLOCK, /silent stargazing/);
  assert.match(QUIET_STARGAZING_CLOCK, /red light/);
  assert.match(QUIET_STARGAZING_CLOCK, /phones dimmed/);

  for (const house of houses) {
    const note = quietStargazingNote(house);
    assert.match(note, /Quiet hours 10 PM to 6 AM/);
    assert.equal(note.includes(quietHoursSentence(house)), true);
    assert.match(note, /10:00 PM/);
    assert.match(note, /red light/);
    assert.match(note, /phones dimmed/);
    assert.equal(note.includes('$'), false);
  }

  const river = quietStargazingNote('river');
  assert.match(river, /Zero sauna or hot-tub noise past quiet hours/);
  assert.match(river, /hot tub/);
  assert.match(river, /barrel sauna/);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Barrel sauna/);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Hot tub/);

  assert.doesNotMatch(quietStargazingNote('ranch'), /sauna|hot tub|hot-tub|balcony/i);
  assert.match(quietStargazingNote('ranch'), /open meadow/);
  assert.match(quietStargazingNote('ranch'), /pergola deck/);
  assert.doesNotMatch(quietStargazingNote('lindon'), /sauna|hot tub|hot-tub|pergola|meadow/i);
  assert.match(quietStargazingNote('lindon'), /sunset balcony/);
  assert.match(quietStargazingNote('lindon'), /fenced yard/);
});

test('the Canyon Stargazing Card stays free of prices, secrets, and booking language', () => {
  const dates = ['2000-01-06', '2026-01-15', '2026-04-10', '2026-06-15', '2026-08-12', '2026-10-20', '2026-12-21'];
  for (const house of houses) {
    for (const dateIso of dates) {
      const card = buildCanyonStargazingCard({ house, dateIso });
      assert.equal(card.title, CARD_TITLE);
      assert.equal(card.house, house);
      assert.equal(SECRET.test(card.text), false, `${house} ${dateIso} leaked: ${card.text}`);
      assert.match(card.text, /Canyon Stargazing Card/);
      assert.match(card.text, /10:00 PM/);
      assert.match(card.text, /cloud cover/);
      assert.match(card.text, /red light/);
      assert.match(card.text, /phones dimmed/);
      assert.ok(card.illumination >= 0 && card.illumination <= 100);
      assert.equal(card.constellations.length > 0, true);
      assert.equal(card.spots.every((spot) => spot.house === house), true);
      assert.equal(card.text, buildCanyonStargazingCard({ house, dateIso }).text);
    }
  }

  const river = buildCanyonStargazingCard({ house: 'river', dateIso: '2026-08-12' });
  assert.equal(river.season, 'summer');
  assert.equal(river.phase, lunarPhaseName(river.ageDays));
  assert.match(river.text, /Riverside lawn/);
  assert.match(river.text, /Canyon rim/);
  assert.match(river.text, /Zero sauna or hot-tub noise past quiet hours/);
  assert.match(river.text, /Perseid window/);
  assert.equal(river.constellations.find((star) => star.id === 'perseids')?.highlighted, true);
  assert.doesNotMatch(river.text, /open meadow|pergola deck|sunset balcony|fenced yard/i);
  assert.match(river.litPath, /^M /);

  const ranch = buildCanyonStargazingCard({ house: 'ranch', dateIso: '2026-01-15' });
  assert.equal(ranch.season, 'winter');
  assert.match(ranch.text, /Open meadow/);
  assert.match(ranch.text, /Pergola deck/);
  assert.match(ranch.text, /Orion/);
  assert.doesNotMatch(ranch.text, /Perseids|sauna|hot tub|balcony|canyon rim|riverside lawn/i);

  const lindon = buildCanyonStargazingCard({ house: 'lindon', dateIso: '2026-04-10' });
  assert.equal(lindon.season, 'spring');
  assert.match(lindon.text, /Sunset balcony/);
  assert.match(lindon.text, /Fenced yard/);
  assert.match(lindon.text, /Bootes/);
  assert.doesNotMatch(lindon.text, /sauna|hot tub|pergola|meadow|canyon rim|riverside/i);

  const june = buildCanyonStargazingCard({ house: 'river', dateIso: '2026-06-15' });
  assert.match(june.text, /peak in August/);
  assert.doesNotMatch(june.text, /Perseid window/);
  assert.equal(june.constellations.find((star) => star.id === 'perseids')?.highlighted, false);

  const picked = buildCanyonStargazingCard({ house: 'ranch', dateIso: '2026-01-15', checkedIds: ['orion'] });
  assert.match(picked.text, /Orion/);
  assert.doesNotMatch(picked.text, /Pleiades/);
  assert.doesNotMatch(picked.text, /Taurus/);
  assert.match(picked.text, /Open meadow/);

  const unknown = buildCanyonStargazingCard({ house: 'lindon', dateIso: '2026-10-20', checkedIds: ['orion'] });
  assert.match(unknown.text, /Cassiopeia/);
  assert.match(unknown.text, /Andromeda/);

  assert.equal(buildCanyonStargazingCard({ dateIso: '2026-01-15' }).house, 'river');
  assert.throws(() => parseAlmanacInstant('not-a-night'), /Not a date/);
});

test('the card component is a token-matched night sky with a live moon and a copy control', () => {
  const ui = read('src', 'components', 'DarkSkyAlmanacCard.tsx');
  const lib = read('src', 'lib', 'dark-sky-almanac.ts');
  assert.match(ui, /data-bot="dark-sky-almanac-card"/);
  assert.match(ui, /data-bot="dark-sky-moon"/);
  assert.match(ui, /data-bot="dark-sky-date"/);
  assert.match(ui, /data-bot="dark-sky-constellation"/);
  assert.match(ui, /data-bot="dark-sky-viewing-tip"/);
  assert.match(ui, /data-bot="dark-sky-quiet"/);
  assert.match(ui, /data-bot="dark-sky-copy"/);
  assert.match(ui, /data-bot="dark-sky-card-text"/);
  assert.match(ui, /type="date"/);
  assert.match(ui, /<svg/);
  assert.match(ui, /Copy Card/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /var\(--uml-ink\)/);
  assert.match(ui, /var\(--uml-card\)/);
  assert.match(ui, /data-theme="snow"/);
  assert.doesNotMatch(ui, /\$\d|\bdoor\s*code\b|wi-?fi|password|instant\s*book|\bbook now\b/i);
  assert.doesNotMatch(ui, /sauna|hot tub|door code|wi-?fi|instant book/i);
  assert.match(lib, /Zero sauna or hot-tub noise past quiet hours/);
  assert.match(lib, /29\.53058867/);
  assert.match(lib, /2000-01-06T18:14:00Z/);
  assert.equal(ALMANAC_HOUSES.length, 3);
});
