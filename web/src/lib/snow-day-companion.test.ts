import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SnowDayCompanionCard } from '../components/SnowDayCompanionCard.tsx';
import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  SNOW_DAY_GROUPS,
  SNOW_DAY_MODES,
  STORM_PLAN_HEADING,
  SUNDAY_HOURS_REMINDER,
  UDOT_SNOW_SAFETY_NOTE,
  buildSnowDayPlan,
  formatStormDayBackupPlan,
  googleMapsSearchUrl,
  normalizeSnowGroup,
  normalizeSnowMode,
  publishedSnowFlags,
  snowDayViolations,
  type SnowDayPlan,
} from './snow-day-companion.ts';
import type { HouseId } from './market/types.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const MODES = SNOW_DAY_MODES.map((item) => item.id);
const GROUPS = SNOW_DAY_GROUPS.map((item) => item.id);

const SECRET =
  /\$|door\s*code|wi-?fi|\bwifi\b|password|\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b|book now|instant book|instantly book|reserve now|pay now|\bfees?\b|\btickets?\b/i;

const ROAD_PROMISE =
  /passable|\bkept plowed\b|\bsafe to drive\b|\broad is open\b|\broads are open\b|\bcanyon is open\b|\bhighway is open\b|\bUS-189 is open\b|\bUS-189 is clear\b|\bcanyon is clear\b|\byou can get through\b/i;

function everyPlan(): SnowDayPlan[] {
  const plans: SnowDayPlan[] = [];
  for (const house of HOUSES) {
    for (const mode of MODES) {
      for (const group of GROUPS) plans.push(buildSnowDayPlan({ house, mode, group }));
    }
  }
  return plans;
}

function amenity(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).amenityGroups.flatMap((group) => group.items).find((item) => pattern.test(item));
  assert.ok(hit, `${house} amenity ${pattern}`);
  return hit;
}

function highlight(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`));
  assert.ok(hit, `${house} highlight ${pattern}`);
  return hit.detail;
}

test('published flags follow the listing and refuse a Ranch or Lindon sauna', () => {
  const river = publishedSnowFlags('river');
  const ranch = publishedSnowFlags('ranch');
  const lindon = publishedSnowFlags('lindon');

  assert.equal(river.sauna, true);
  assert.equal(river.hotTub, true);
  assert.equal(river.gameGarage, true);
  assert.equal(river.fireplace, true);
  assert.equal(river.kitchen, true);

  assert.equal(ranch.sauna, false);
  assert.equal(ranch.hotTub, true);
  assert.equal(ranch.pergola, true);
  assert.equal(ranch.gameRoom, true);
  assert.equal(ranch.fireplace, true);
  assert.equal(ranch.gameGarage, false);

  assert.equal(lindon.sauna, false);
  assert.equal(lindon.hotTub, false);
  assert.equal(lindon.fireplace, true);
  assert.equal(lindon.smartTv, true);
  assert.equal(lindon.kitchen, true);
  assert.equal(lindon.gameGarage, false);
  assert.equal(lindon.pergola, false);
});

test('unknown mode and group fall back, and an unknown house throws', () => {
  assert.equal(normalizeSnowMode('valley-indoor'), 'valley-indoor');
  assert.equal(normalizeSnowMode('nope'), 'stay-in');
  assert.equal(normalizeSnowMode(null), 'stay-in');
  assert.equal(normalizeSnowGroup('ski-crew'), 'ski-crew');
  assert.equal(normalizeSnowGroup(undefined), 'families-with-kids');
  assert.equal(buildSnowDayPlan({ house: 'river', mode: 'sideways', group: 'crowd' }).mode, 'stay-in');
  assert.equal(buildSnowDayPlan({ house: 'river', mode: 'sideways', group: 'crowd' }).group, 'families-with-kids');
  assert.throws(() => buildSnowDayPlan({ house: 'cabin' as HouseId }), /not in the portfolio/);
});

test('Google Maps search URLs are real search links', () => {
  const query = 'Thanksgiving Point, Lehi, UT';
  const url = googleMapsSearchUrl(query);
  assert.equal(url, `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query }).toString()}`);
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://www.google.com');
  assert.equal(parsed.pathname, '/maps/search/');
  assert.equal(parsed.searchParams.get('api'), '1');
  assert.equal(parsed.searchParams.get('query'), query);
});

test('River stay-in keeps the barrel sauna, snow hot tub, heated game garage, and fireplace', () => {
  for (const group of GROUPS) {
    const plan = buildSnowDayPlan({ house: 'river', mode: 'stay-in', group });
    const text = JSON.stringify(plan);
    assert.match(text, /Barrel sauna/);
    assert.match(text, /Hot tub in the snow/);
    assert.match(text, /Heated game garage/);
    assert.match(text, /fireplace/i);
    assert.equal(plan.blocks.find((block) => block.id === 'barrel-sauna')?.source, amenity('river', /^Barrel sauna$/i));
    assert.equal(plan.blocks.find((block) => block.id === 'hot-tub-snow')?.source, amenity('river', /^Hot tub$/i));
    assert.equal(plan.blocks.find((block) => block.id === 'game-garage')?.source, amenity('river', /^Heated game garage$/i));
    assert.match(plan.blocks.find((block) => block.id === 'game-garage')?.detail ?? '', /850 sq ft/);
    assert.equal(highlight('river', /game garage/i).includes('850 sq ft'), true);
    assert.deepEqual(
      plan.blocks
        .filter((block) => block.place === 'property')
        .map((block) => block.id)
        .sort(),
      ['barrel-sauna', 'hot-tub-snow'],
    );
    assert.match(plan.drivingLine, /zero driving/i);
    assert.equal(plan.outings.length, 0);
  }
});

test('Ranch stay-in is the game room, pergola hot tub, and kitchen bake-off, with no sauna', () => {
  const tubNote = houseStay('ranch').notes.find((note) => /hot tub/i.test(note.title));
  assert.ok(tubNote);
  for (const group of GROUPS) {
    const plan = buildSnowDayPlan({ house: 'ranch', mode: 'stay-in', group });
    const text = JSON.stringify(plan);
    assert.match(text, /Game room/);
    assert.match(text, /Pergola hot tub/);
    assert.match(text, /Family kitchen bake-off/);
    assert.match(text, /brick fireplace/i);
    assert.doesNotMatch(text, /\bsauna\b/i);
    assert.equal(plan.blocks.find((block) => block.id === 'pergola-tub')?.source, amenity('ranch', /hot tub/i));
    assert.match(plan.blocks.find((block) => block.id === 'pergola-tub')?.detail ?? '', /pergola/i);
    assert.ok(plan.blocks.find((block) => block.id === 'pergola-tub')?.detail.includes(tubNote.body));
    assert.equal(plan.blocks.find((block) => block.id === 'bake-off')?.source, amenity('ranch', /full kitchen/i));
    assert.equal(plan.blocks.find((block) => block.id === 'game-room')?.source, highlight('ranch', /pool table|arcade/i));
    assert.equal(plan.blocks.some((block) => block.id === 'barrel-sauna'), false);
  }
});

test('Lindon stay-in is the stone fireplace, movie lounge, brought board game, and baking', () => {
  const publishedGames = houseProfile('lindon').amenityGroups.some((group) =>
    group.items.some((item) => /game room|board game|hot tub|sauna/i.test(item)),
  );
  assert.equal(publishedGames, false);
  for (const group of GROUPS) {
    const plan = buildSnowDayPlan({ house: 'lindon', mode: 'stay-in', group });
    const text = JSON.stringify(plan);
    assert.match(text, /Stone fireplace/);
    assert.match(text, /Movie lounge/);
    assert.match(text, /board game you brought/i);
    assert.match(text, /does not publish a game room/i);
    assert.match(text, /Kitchen baking|Baking stays/);
    assert.match(text, /Smart TVs/);
    assert.doesNotMatch(text, /\bsauna\b/i);
    assert.doesNotMatch(text, /\bhot tub\b/i);
    assert.equal(plan.blocks.find((block) => block.id === 'movie-lounge')?.source, amenity('lindon', /smart tvs/i));
    assert.equal(plan.blocks.find((block) => block.id === 'kitchen-baking')?.source, amenity('lindon', /^Full kitchen$/i));
    assert.equal(plan.blocks.find((block) => block.id === 'stone-fireplace')?.source, amenity('lindon', /stone fireplace/i));
    assert.equal(plan.blocks.every((block) => block.place === 'indoor'), true);
  }
});

test('UDOT snow safety never promises that US-189 is passable', () => {
  assert.match(UDOT_SNOW_SAFETY_NOTE, /UDOT/);
  assert.match(UDOT_SNOW_SAFETY_NOTE, /does not decide whether US-189 should be driven/);
  assert.doesNotMatch(UDOT_SNOW_SAFETY_NOTE, ROAD_PROMISE);
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === 'udot-canyon');
  assert.ok(portal);
  for (const plan of everyPlan()) {
    assert.equal(plan.safetyNote, UDOT_SNOW_SAFETY_NOTE);
    assert.equal(plan.udotHref, portal.href);
    assert.equal(plan.udotTitle, portal.title);
    assert.doesNotMatch(JSON.stringify(plan), ROAD_PROMISE);
    assert.doesNotMatch(plan.card, /kept plowed|passable|US-189 is open|canyon is clear/i);
    assert.equal(plan.card.startsWith(STORM_PLAN_HEADING), true);
  }
  const river = buildSnowDayPlan({ house: 'river', mode: 'valley-indoor', group: 'ski-crew' });
  const vivian = CANYON_PINS.find((item) => item.id === 'vivian');
  assert.ok(vivian);
  assert.ok(river.drivingLine.includes(vivian.corridor));
  assert.match(river.drivingLine, /does not decide that drive/);
  for (const house of ['ranch', 'lindon'] as const) {
    const valley = buildSnowDayPlan({ house, mode: 'valley-indoor', group: 'families-with-kids' });
    assert.match(valley.drivingLine, /valley floor/);
    assert.doesNotMatch(valley.drivingLine, /US-189/);
  }
});

test('valley indoor outings carry the Sunday reminder and valid map searches', () => {
  assert.match(SUNDAY_HOURS_REMINDER, /Sundays/);
  const point = TRAVEL_ORIGINS.find((item) => item.id === 'siliconslopes');
  const shops = CANYON_PINS.find((item) => item.id === 'riverwoods');
  const thanksgiving = houseStay('lindon').nearby.find((item) => item.name === 'Thanksgiving Point');
  const byu = houseStay('lindon').nearby.find((item) => item.name === 'BYU campus');
  assert.ok(point && shops && thanksgiving && byu);

  for (const house of HOUSES) {
    for (const group of GROUPS) {
      const plan = buildSnowDayPlan({ house, mode: 'valley-indoor', group });
      assert.equal(plan.blocks.length, 0);
      assert.ok(plan.outings.length > 0);
      assert.equal(plan.card.includes(SUNDAY_HOURS_REMINDER), true);
      assert.equal(plan.outings.every((outing) => outing.sundayNote === SUNDAY_HOURS_REMINDER), true);
      for (const outing of plan.outings) {
        const parsed = new URL(outing.mapsUrl);
        assert.equal(parsed.origin, 'https://www.google.com');
        assert.equal(parsed.pathname, '/maps/search/');
        assert.equal(parsed.searchParams.get('api'), '1');
        assert.equal(parsed.searchParams.get('query'), outing.mapsQuery);
        assert.equal(outing.mapsUrl, googleMapsSearchUrl(outing.mapsQuery));
        assert.equal(plan.card.includes(outing.mapsUrl), true);
      }
    }
    const stay = buildSnowDayPlan({ house, mode: 'stay-in', group: 'couples' });
    assert.equal(stay.card.includes(SUNDAY_HOURS_REMINDER), false);
    assert.equal(/google\.com\/maps\/search/.test(stay.card), false);
  }

  const sample = buildSnowDayPlan({ house: 'ranch', mode: 'valley-indoor', group: 'multi-gen' });
  const museums = sample.outings.find((outing) => outing.id === 'thanksgiving-museums');
  const gallery = sample.outings.find((outing) => outing.id === 'byu-museum-of-art');
  assert.ok(museums && gallery);
  assert.equal(museums.mapsQuery, point.originQuery);
  assert.ok(museums.source.includes(thanksgiving.note));
  assert.match(museums.detail, /Museum of Natural Curiosity/);
  assert.match(museums.detail, /dinosaur museum/);
  assert.equal(gallery.mapsQuery, 'BYU Museum of Art, Provo, UT');
  assert.ok(gallery.source.includes(byu.note));
  const shopsPlan = buildSnowDayPlan({ house: 'lindon', mode: 'valley-indoor', group: 'couples' });
  const riverwoods = shopsPlan.outings.find((outing) => outing.id === 'riverwoods-indoor');
  assert.ok(riverwoods);
  assert.equal(riverwoods.mapsQuery, shops.mapsQuery);
  assert.match(riverwoods.detail, /cinema/i);
  assert.ok(riverwoods.source.includes(shops.note));
});

test('group mix changes the stay-in lead and the valley outing order', () => {
  const riverLeads = GROUPS.map(
    (group) => buildSnowDayPlan({ house: 'river', mode: 'stay-in', group }).blocks.find((block) => block.lead)?.id,
  );
  assert.deepEqual(riverLeads, ['game-garage', 'barrel-sauna', 'fireplace', 'hot-tub-snow']);

  const ranchLeads = GROUPS.map(
    (group) => buildSnowDayPlan({ house: 'ranch', mode: 'stay-in', group }).blocks.find((block) => block.lead)?.id,
  );
  assert.deepEqual(ranchLeads, ['game-room', 'pergola-tub', 'bake-off', 'brick-fireplace']);

  const lindonLeads = GROUPS.map(
    (group) => buildSnowDayPlan({ house: 'lindon', mode: 'stay-in', group }).blocks.find((block) => block.lead)?.id,
  );
  assert.deepEqual(lindonLeads, ['board-game', 'movie-lounge', 'stone-fireplace', 'kitchen-baking']);

  const valleyOrders = GROUPS.map((group) =>
    buildSnowDayPlan({ house: 'river', mode: 'valley-indoor', group })
      .outings.map((outing) => outing.id)
      .join('|'),
  );
  assert.deepEqual(valleyOrders, [
    'thanksgiving-museums|riverwoods-indoor',
    'byu-museum-of-art|riverwoods-indoor',
    'thanksgiving-museums|byu-museum-of-art',
    'riverwoods-indoor|byu-museum-of-art',
  ]);
  assert.equal(new Set(valleyOrders).size, GROUPS.length);

  for (const house of HOUSES) {
    const notes = GROUPS.map((group) => buildSnowDayPlan({ house, mode: 'stay-in', group }).groupNote);
    assert.equal(new Set(notes).size, GROUPS.length, house);
  }
});

test('every backup plan is copyable without prices, secrets, phones, or a booking pitch', () => {
  assert.equal(everyPlan().length, HOUSES.length * MODES.length * GROUPS.length);
  for (const plan of everyPlan()) {
    assert.equal(plan.card, formatStormDayBackupPlan(plan));
    assert.deepEqual(snowDayViolations(plan), []);
    assert.doesNotMatch(JSON.stringify(plan), SECRET);
    assert.match(plan.card, /quotes no prices/);
    assert.doesNotMatch(plan.card, /book now|instant book|reserve now|door code|wi-fi|wifi/i);
  }
  for (const group of GROUPS) {
    assert.doesNotMatch(JSON.stringify(buildSnowDayPlan({ house: 'ranch', mode: 'stay-in', group })), /\bsauna\b/i);
    assert.doesNotMatch(JSON.stringify(buildSnowDayPlan({ house: 'ranch', mode: 'valley-indoor', group })), /\bsauna\b/i);
    assert.doesNotMatch(JSON.stringify(buildSnowDayPlan({ house: 'lindon', mode: 'stay-in', group })), /\bsauna\b|\bhot tub\b/i);
    assert.doesNotMatch(JSON.stringify(buildSnowDayPlan({ house: 'lindon', mode: 'valley-indoor', group })), /\bsauna\b|\bhot tub\b/i);
  }
});

test('the card renders stay-in blocks, the mode toggle, and copy for the passed house', () => {
  const river = renderToStaticMarkup(createElement(SnowDayCompanionCard, { house: 'river' }));
  assert.match(river, /data-bot="snow-day-companion-card"/);
  assert.match(river, /data-themes="alpine-pine fresh-snow"/);
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-mode="stay-in"/);
  assert.match(river, /data-bot="snow-day-mode-stay-in"/);
  assert.match(river, /data-bot="snow-day-mode-valley-indoor"/);
  assert.match(river, /data-bot="snow-day-group-families-with-kids"/);
  assert.match(river, /data-bot="snow-day-group-couples"/);
  assert.match(river, /data-bot="snow-day-group-multi-gen"/);
  assert.match(river, /data-bot="snow-day-group-ski-crew"/);
  assert.match(river, /data-bot="snow-day-udot"/);
  assert.match(river, /data-bot="snow-day-copy"/);
  assert.match(river, /Copy Backup Plan/);
  assert.match(river, /data-bot="snow-day-plan"/);
  assert.match(river, /Storm-Day Backup Plan/);
  assert.match(river, /Barrel sauna in the snow/);
  assert.match(river, /Hot tub in the snow/);
  assert.match(river, /Heated game garage/);
  assert.match(river, /data-bot="snow-day-block-game-garage"/);
  assert.doesNotMatch(river, /data-bot="snow-day-sunday"/);
  assert.doesNotMatch(river, /Sundays/);
  assert.match(river, /does not decide whether US-189 should be driven/);

  const ranch = renderToStaticMarkup(createElement(SnowDayCompanionCard, { house: 'ranch' }));
  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /Pergola hot tub/);
  assert.match(ranch, /Family kitchen bake-off/);
  assert.match(ranch, /Game room/);
  assert.doesNotMatch(ranch, /\bsauna\b/i);

  const lindon = renderToStaticMarkup(createElement(SnowDayCompanionCard, { house: 'lindon' }));
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /Stone fireplace/);
  assert.match(lindon, /Movie lounge/);
  assert.match(lindon, /board game you brought/i);
  assert.match(lindon, /Kitchen baking/);
  assert.doesNotMatch(lindon, /\bsauna\b/i);
  assert.doesNotMatch(lindon, /\bhot tub\b/i);
});

test('the card offers house chips when no house is passed', () => {
  const html = renderToStaticMarkup(createElement(SnowDayCompanionCard, {}));
  assert.match(html, /data-house="river"/);
  assert.match(html, /data-bot="snow-day-house-river"/);
  assert.match(html, /data-bot="snow-day-house-ranch"/);
  assert.match(html, /data-bot="snow-day-house-lindon"/);
  const locked = renderToStaticMarkup(createElement(SnowDayCompanionCard, { house: 'lindon' }));
  assert.doesNotMatch(locked, /data-bot="snow-day-house-river"/);
});
