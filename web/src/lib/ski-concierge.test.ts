import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  DRIVE_HONESTY,
  SKIER_PROFILES,
  apresRoutine,
  clampSkiDays,
  closestResort,
  driveQuote,
  planSkiWeek,
  publishedApres,
  resortsByDrive,
  skiCopyViolations,
  type SkierProfile,
} from './ski-concierge.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

const ROAD_OPEN = [
  /road is open/i,
  /canyon is open/i,
  /roads? are open/i,
  /\bopen\b[^.\n]{0,40}\broad\b/i,
  /\broad\b[^.\n]{0,40}\bopen\b/i,
  /currently open/i,
  /open today/i,
];

function pin(id: string) {
  const found = CANYON_PINS.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

function origin(id: string) {
  const found = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

function profileText(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function noteText(house: HouseId): string {
  return houseStay(house).notes.map((note) => `${note.title}: ${note.body}`).join('\n');
}

function assertHonest(text: string, label: string) {
  assert.match(text, /typical planning/i, label);
  assert.match(text, /not live traffic/i, label);
  assert.equal(text.includes('$'), false, label);
  assert.doesNotMatch(text, /door\s*code|wi-?fi|password/i, label);
  assert.doesNotMatch(text, /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/, label);
  assert.doesNotMatch(text, /\bbook now\b|\binstantly book\b|\binstant book\b|\breserve now\b|\bpay now\b/i, label);
  assert.doesNotMatch(text, /discount|coupon|%\s*off|promo code|free lift/i, label);
  for (const pattern of ROAD_OPEN) assert.doesNotMatch(text, pattern, `${label} ${pattern}`);
  const stripped = text.replace(/not live traffic/gi, '');
  assert.doesNotMatch(stripped, /live traffic/i, label);
  assert.deepEqual(skiCopyViolations(text), [], label);
}

test('Sundance is the closest published drive from the River House', () => {
  const ranked = resortsByDrive('river');
  assert.deepEqual(
    ranked.map((row) => row.id),
    ['sundance', 'park-city-deer-valley', 'snowbird-alta', 'brighton-solitude'],
  );
  assert.equal(ranked[0]?.rank, 1);
  assert.equal(closestResort('river').id, 'sundance');
  assert.equal(closestResort('river').drive.minutes, 10);
  assert.equal(pin('sundance').minutes.river, 10);
  assert.equal(ranked[0]?.drive.minutes, pin('sundance').minutes.river);
  assert.ok((ranked[0]?.drive.minutes ?? 99) < (ranked[1]?.drive.minutes ?? 0));
  assert.equal(closestResort('ranch').id, 'sundance');
  assert.equal(closestResort('lindon').id, 'sundance');
  assert.equal(closestResort('ranch').drive.minutes, 26);
  assert.equal(closestResort('lindon').drive.minutes, 28);

  const powder = planSkiWeek({ house: 'river', profile: 'powder_experts', days: 2 });
  assert.equal(powder.daysOnSnow[0]?.resortId, 'snowbird-alta');
  assert.equal(powder.closestResortId, 'sundance');
  assert.equal(powder.resorts[0]?.id, 'sundance');
  assert.equal(powder.resorts.find((row) => row.id === 'snowbird-alta')?.selected, true);
  assert.equal(powder.resorts.find((row) => row.id === 'sundance')?.selected, false);
  assert.match(powder.briefing, /10 minutes/);
  assert.match(powder.briefing, /Sundance Mountain Resort/);
});

test('drive minutes and miles match the canyon-map anchors for every house', () => {
  assert.deepEqual(
    HOUSES.map((house) => pin('sundance').minutes[house]),
    [10, 26, 28],
  );
  assert.deepEqual(
    HOUSES.map((house) => driveQuote('sundance', house).minutes),
    [10, 26, 28],
  );
  assert.deepEqual(
    HOUSES.map((house) => driveQuote('park-city-deer-valley', house).minutes),
    [38, 58, 60],
  );
  const sundanceOrigin = origin('sundance-origin');
  const parkOrigin = origin('parkcity');
  assert.deepEqual(
    HOUSES.map((house) => sundanceOrigin.minutesTo[house]),
    [10, 26, 28],
  );
  assert.deepEqual(
    HOUSES.map((house) => parkOrigin.minutesTo[house]),
    [38, 58, 60],
  );

  for (const house of HOUSES) {
    const sundance = driveQuote('sundance', house);
    const park = driveQuote('park-city-deer-valley', house);
    assert.equal(sundance.precision, 'map');
    assert.equal(park.precision, 'map');
    assert.equal(sundance.miles, sundanceOrigin.milesTo[house]);
    assert.equal(park.miles, parkOrigin.milesTo[house]);
    assert.equal(sundance.route, sundanceOrigin.routeTo[house]);
    assert.equal(park.route, parkOrigin.routeTo[house]);
    assert.equal(sundance.routeNote, sundanceOrigin.winterNote);
    assert.match(sundance.label, /Typical planning time/);
    assert.match(sundance.label, /Not live traffic/);
    assert.match(park.label, /Not live traffic/);
    assert.equal(resortsByDrive(house)[0]?.id, 'sundance');
  }

  assert.deepEqual(
    HOUSES.map((house) => driveQuote('sundance', house).miles),
    [5, 16, 17],
  );
  assert.deepEqual(
    HOUSES.map((house) => driveQuote('park-city-deer-valley', house).miles),
    [31, 46, 47],
  );
  assert.match(driveQuote('sundance', 'river').route ?? '', /Vivian Park/);
  assert.equal(resortsByDrive('river').find((row) => row.id === 'sundance')?.corridor, pin('sundance').corridor);
});

test('Park City from the River House keeps the published planning spread', () => {
  const park = driveQuote('park-city-deer-valley', 'river');
  const blob = [park.label, ...park.alsoPublished].join('\n');
  const guide = houseStay('river').nearby.find((place) => /park city/i.test(place.name));
  assert.ok(guide?.area);
  assert.match(blob, /38 minutes/);
  assert.match(blob, /31 miles/);
  assert.ok(blob.includes(guide.area));
  assert.match(blob, /About 45 minutes via Heber/);
  assert.match(blob, /about an hour/i);
  assert.match(blob, /Not live traffic/);
  assert.doesNotMatch(blob, /1 hr 20|80 minutes|live eta/i);
  assert.match(park.label, /Heber Valley/);
  assert.match(planSkiWeek({ house: 'river', profile: 'mixed_group', days: 4 }).briefing, /About 45 minutes via Heber/);
});

test('Cottonwood drives stay a guest-guide phrase or unpublished', () => {
  const riverSnow = driveQuote('snowbird-alta', 'river');
  const riverBrighton = driveQuote('brighton-solitude', 'river');
  assert.equal(riverSnow.precision, 'guide-phrase');
  assert.equal(riverBrighton.precision, 'guide-phrase');
  assert.equal(riverSnow.minutes, null);
  assert.equal(riverBrighton.minutes, null);
  assert.equal(riverSnow.sortMinutes, 60);
  assert.match(riverSnow.label, /About an hour/);
  assert.match(riverSnow.label, /not a minute-by-minute/i);
  assert.doesNotMatch(riverSnow.label, /\b60 minutes\b|1 hr 10|1 hr 15|70 min|75 min|SR-210|SR-190/);
  assert.doesNotMatch(riverSnow.label, /Little Cottonwood/);

  const riverRow = resortsByDrive('river').find((row) => row.id === 'snowbird-alta');
  assert.match(riverRow?.guide ?? '', /Cottonwood Canyon powder days/);
  assert.match(riverRow?.corridor ?? '', /Cottonwood/);

  for (const house of ['ranch', 'lindon'] as const) {
    const snow = driveQuote('snowbird-alta', house);
    const brighton = driveQuote('brighton-solitude', house);
    assert.equal(snow.precision, 'unpublished');
    assert.equal(brighton.precision, 'unpublished');
    assert.equal(snow.minutes, null);
    assert.equal(brighton.minutes, null);
    assert.match(snow.label, /No published minute/);
    assert.match(snow.label, /Little Cottonwood Canyon/);
    assert.match(brighton.label, /Big Cottonwood Canyon/);
    assert.match(snow.label, /Not live traffic/);
    assert.ok(snow.sortMinutes > (driveQuote('park-city-deer-valley', house).minutes ?? 0));
  }

  const ranch = resortsByDrive('ranch').map((row) => row.id);
  assert.deepEqual(ranch.slice(0, 2), ['sundance', 'park-city-deer-valley']);
  assert.equal(resortsByDrive('ranch').find((row) => row.id === 'brighton-solitude')?.corridor, 'Big Cottonwood Canyon');
  assert.equal(resortsByDrive('lindon').find((row) => row.id === 'snowbird-alta')?.corridor, 'Little Cottonwood Canyon');
});

test('Lindon après-ski is a family cozy night with no sauna or hot tub', () => {
  const amenities = publishedApres('lindon');
  const routine = apresRoutine('lindon');
  const blob = JSON.stringify(routine);
  assert.deepEqual(
    amenities.map((item) => item.id),
    ['fireplace', 'coffee', 'mountain-view'],
  );
  assert.equal(amenities.find((item) => item.id === 'fireplace')?.source, 'Stone fireplace');
  assert.equal(amenities.find((item) => item.id === 'coffee')?.source, 'Coffee and tea station');
  assert.equal(amenities.find((item) => item.id === 'mountain-view')?.source, 'Mountain views');
  assert.equal(routine.title, 'Family cozy night');
  assert.doesNotMatch(blob, /sauna|hot tub/i);
  assert.equal(routine.steps.some((step) => step.startsWith('Guest guide:')), false);
  const published = profileText('lindon');
  assert.doesNotMatch(published, /sauna|hot tub/i);
  for (const amenity of amenities) assert.ok(published.includes(amenity.source), amenity.source);
  const plan = planSkiWeek({ house: 'lindon', profile: 'mixed_group', days: 4 });
  assert.doesNotMatch(plan.briefing, /sauna|hot tub/i);
  assert.match(plan.briefing, /Family cozy night/);
  assert.match(plan.briefing, /Stone fireplace/);
});

test('Ranch après-ski is the hot tub and game room, without a sauna', () => {
  const amenities = publishedApres('ranch');
  const routine = apresRoutine('ranch');
  assert.deepEqual(
    amenities.map((item) => item.id),
    ['hot-tub', 'game-room', 'fireplace', 'fire-pit'],
  );
  assert.equal(amenities.find((item) => item.id === 'hot-tub')?.source, 'Hot tub under a pergola');
  assert.equal(amenities.find((item) => item.id === 'game-room')?.source, 'A game room for the group');
  assert.equal(amenities.find((item) => item.id === 'fire-pit')?.source, 'Gas fire pit with seating');
  assert.match(amenities.find((item) => item.id === 'fireplace')?.source ?? '', /brick fireplace/);
  assert.equal(routine.title, 'Hot tub and game room');
  assert.doesNotMatch(JSON.stringify(routine), /sauna/i);
  const published = profileText('ranch');
  for (const amenity of amenities) assert.ok(published.includes(amenity.source), amenity.source);
  assert.ok(noteText('ranch').includes('Keep the cover on when not in use.'));
  assert.match(routine.steps.join('\n'), /Keep the cover on when not in use/);
  const plan = planSkiWeek({ house: 'ranch', profile: 'families_beginners', days: 2 });
  assert.doesNotMatch(plan.briefing, /sauna/i);
  assert.match(plan.briefing, /Hot tub and game room/);
  assert.match(plan.briefing, /A game room for the group/);
});

test('River après-ski is the barrel sauna, hot tub, and fireplace', () => {
  const amenities = publishedApres('river');
  const routine = apresRoutine('river');
  assert.deepEqual(
    amenities.map((item) => item.id),
    ['barrel-sauna', 'hot-tub', 'fireplace', 'fire-pit', 'game-garage'],
  );
  assert.equal(amenities.find((item) => item.id === 'barrel-sauna')?.source, 'Barrel sauna');
  assert.equal(amenities.find((item) => item.id === 'hot-tub')?.source, 'Hot tub');
  assert.equal(amenities.find((item) => item.id === 'fireplace')?.source, 'Great room with a fireplace');
  assert.equal(amenities.find((item) => item.id === 'fire-pit')?.source, 'Fire pit');
  assert.equal(amenities.find((item) => item.id === 'game-garage')?.source, 'Heated game garage');
  assert.equal(routine.title, 'Barrel sauna, hot tub, and fireplace');
  const published = profileText('river');
  for (const amenity of amenities) assert.ok(published.includes(amenity.source), amenity.source);
  assert.equal(routine.steps.some((step) => /keep the cover on/i.test(step)), false);
  const plan = planSkiWeek({ house: 'river', profile: 'families_beginners', days: 1 });
  assert.match(plan.briefing, /Barrel sauna, hot tub, and fireplace/);
  assert.match(plan.briefing, /Great room with a fireplace/);
  assert.match(plan.daysOnSnow[0]?.afternoon ?? '', /Barrel sauna, hot tub, and fireplace/);
});

test('skier profiles assign resort days from the published notes', () => {
  const families = planSkiWeek({ house: 'river', profile: 'families_beginners', days: 3 });
  assert.deepEqual(
    families.daysOnSnow.map((day) => day.resortId),
    ['sundance', 'sundance', 'park-city-deer-valley'],
  );
  assert.match(families.daysOnSnow[0]?.morning ?? '', /Lessons and rentals at the base/);
  assert.match(families.daysOnSnow[0]?.why ?? '', /family and beginner/i);

  const valley = planSkiWeek({ house: 'ranch', profile: 'families_beginners', days: 4 });
  assert.deepEqual(
    valley.daysOnSnow.map((day) => day.resortId),
    ['sundance', 'brighton-solitude', 'sundance', 'park-city-deer-valley'],
  );
  assert.match(valley.daysOnSnow[0]?.morning ?? '', /families and first-timers/i);
  assert.match(valley.daysOnSnow[1]?.why ?? '', /relaxed resort day/i);

  const mixed = planSkiWeek({ house: 'lindon', profile: 'mixed_group', days: 4 });
  assert.deepEqual(
    mixed.daysOnSnow.map((day) => day.resortId),
    ['sundance', 'park-city-deer-valley', 'snowbird-alta', 'brighton-solitude'],
  );

  for (const house of HOUSES) {
    const powder = planSkiWeek({ house, profile: 'powder_experts', days: 1 });
    assert.equal(powder.daysOnSnow[0]?.resortId, 'snowbird-alta');
    assert.match(powder.daysOnSnow[0]?.why ?? '', /Not live traffic/);
  }

  const note = pin('sundance').note;
  assert.match(note, /Nordic trails/);
  const nordic = planSkiWeek({ house: 'ranch', profile: 'nordic_snowshoe', days: 5 });
  assert.ok(nordic.daysOnSnow.every((day) => day.resortId === 'sundance'));
  assert.ok(nordic.briefing.includes(note));
  assert.match(nordic.briefing, /does not add a snowshoe center/i);
  assert.match(nordic.daysOnSnow[1]?.why ?? '', /Another day on the published Sundance Nordic trails/);
  const alpine = planSkiWeek({ house: 'river', profile: 'families_beginners', days: 2 });
  assert.equal(alpine.briefing.includes('summer lift rides'), false);
  assert.match(resortsByDrive('lindon', 'nordic_snowshoe').find((row) => row.id === 'brighton-solitude')?.fit ?? '', /No nordic center/);
  assert.notEqual(
    resortsByDrive('river', 'families_beginners').find((row) => row.id === 'sundance')?.fit,
    resortsByDrive('river', 'powder_experts').find((row) => row.id === 'sundance')?.fit,
  );
});

test('every crew briefing stays free of prices, secrets, booking copy, and road-open promises', () => {
  const udot = CANYON_LIVE_PORTALS.find((item) => item.id === 'udot-canyon');
  assert.ok(udot);
  for (const house of HOUSES) {
    for (const profile of SKIER_PROFILES) {
      for (const days of [1, 4, 7]) {
        const plan = planSkiWeek({ house, profile: profile.id, days });
        assert.equal(plan.days, days);
        assert.equal(plan.honesty, DRIVE_HONESTY);
        assert.equal(plan.briefing.includes(plan.apres.title), true, `${house} ${profile.id}`);
        for (const day of plan.daysOnSnow) assert.match(day.afternoon, /Après-ski:/);
        assert.match(plan.briefing, /udottraffic\.utah\.gov/);
        assert.ok(plan.briefing.includes(udot.href));
        assert.match(plan.briefing, /snow tires strongly recommended in winter/);
        assert.match(plan.briefing, /no mountain pass required/i);
        assert.doesNotMatch(plan.briefing, /Live Traffic/);
        assertHonest(plan.briefing, `${house} ${profile.id} ${days}`);
        if (house === 'lindon') assert.doesNotMatch(plan.briefing, /sauna|hot tub/i);
        if (house === 'ranch') assert.doesNotMatch(plan.briefing, /sauna/i);
      }
    }
  }

  const river = planSkiWeek({ house: 'river', profile: 'nordic_snowshoe', days: 1 });
  const ranch = planSkiWeek({ house: 'ranch', profile: 'nordic_snowshoe', days: 1 });
  const lindon = planSkiWeek({ house: 'lindon', profile: 'nordic_snowshoe', days: 1 });
  assert.match(river.briefing, /can ice up at night/);
  assert.doesNotMatch(ranch.briefing, /can ice up at night/);
  assert.doesNotMatch(lindon.briefing, /can ice up at night/);
  assert.match(lindon.briefing, /28 minutes/);
  assert.doesNotMatch(lindon.briefing, /\b10 minutes\b/);
  assert.match(ranch.briefing, /26 minutes/);
  assert.doesNotMatch(ranch.briefing, /\b10 minutes\b/);
});

test('days clamp and an unknown profile falls back to the mixed crew', () => {
  assert.equal(clampSkiDays(0), 1);
  assert.equal(clampSkiDays(8), 7);
  assert.equal(clampSkiDays(3.8), 3);
  assert.equal(clampSkiDays(Number.NaN), 4);
  assert.equal(clampSkiDays(Number.POSITIVE_INFINITY), 4);
  assert.equal(planSkiWeek({ house: 'river', profile: 'mixed_group', days: 0 }).days, 1);
  assert.equal(planSkiWeek({ house: 'ranch', profile: 'families_beginners', days: 99 }).days, 7);
  const fallback = planSkiWeek({ house: 'lindon', profile: 'not-a-profile' as SkierProfile, days: 2 });
  assert.equal(fallback.profile, 'mixed_group');
  assert.equal(fallback.daysOnSnow.length, 2);
  assert.equal(fallback.daysOnSnow[0]?.resortId, 'sundance');
});

test('the copy check catches a poisoned schedule and passes a real one', () => {
  const poison = [
    'Book now.',
    'Instantly book.',
    '$40 off and 20% off with a promo code.',
    'Door code 1234.',
    'wifi password is secret.',
    'Call 801-555-0199.',
    'The road is open.',
    'Live traffic update: clear.',
  ].join(' ');
  const hits = skiCopyViolations(poison);
  for (const id of ['price', 'discount', 'secret', 'phone', 'booking', 'road-open', 'live-traffic']) {
    assert.ok(hits.includes(id), id);
  }
  const real = planSkiWeek({ house: 'river', profile: 'families_beginners', days: 2 });
  assert.deepEqual(skiCopyViolations(real.briefing), []);
  assert.deepEqual(real.violations, []);
});

test('the studio uses Alpine Pine, Fresh Snow, and a crew-schedule copy control', () => {
  const ui = readFileSync(new URL('../components/SkiTripConcierge.tsx', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('./ski-concierge.ts', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="ski-trip-concierge"/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /data-theme="snow"/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /data-bot="ski-profile"/);
  assert.match(ui, /data-bot="ski-days"/);
  assert.match(ui, /data-bot="ski-resort-row"/);
  assert.match(ui, /data-bot="ski-apres"/);
  assert.match(ui, /data-bot="ski-copy-briefing"/);
  assert.match(ui, /Copy crew schedule/);
  assert.match(ui, /Après-ski/);
  assert.doesNotMatch(ui, /\$\d|book now|instant book|door code|wi-?fi|password|sauna|hot tub/i);
  assert.doesNotMatch(ui, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(lib, /\$\d/);
  assert.doesNotMatch(lib, /\bbook now\b/i);
  assert.doesNotMatch(lib, /\bdoor code\b/i);
  assert.doesNotMatch(lib, /\bpassword\b/i);
  assert.doesNotMatch(lib, /\bwi-?fi\b/i);
});
