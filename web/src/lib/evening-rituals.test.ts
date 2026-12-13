import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EveningRitualGuide } from '../components/EveningRitualGuide.tsx';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import { houseStay } from './house-stay.ts';
import {
  EVENING_MOODS,
  EVENING_SEASONS,
  RIVER_EVENING_WINGS,
  buildEveningPlan,
  defaultEveningSeason,
  eveningPlanViolations,
  formatEveningClock,
  formatEveningPlanCard,
  publishedEveningFlags,
  quietHoursWindow,
  type EveningPlan,
  type EveningSeason,
  type RiverEveningWing,
} from './evening-rituals.ts';
import type { HouseId } from './market/types.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const SEASONS = EVENING_SEASONS.map((item) => item.id);
const MOODS = EVENING_MOODS.map((item) => item.id);
const WINGS = RIVER_EVENING_WINGS.map((item) => item.id);
const SECRET =
  /\$|door\s*code|wi-?fi|\bwifi\b|password|\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b|book now|instant book|instantly book|reserve now|pay now/i;

function duration(plan: EveningPlan, id: string): number {
  const block = plan.blocks.find((item) => item.id === id);
  assert.ok(block, id);
  return block.endMinutes - block.startMinutes;
}

function amenityItems(house: HouseId): string[] {
  return houseProfile(house).amenityGroups.flatMap((group) => group.items);
}

test('default season follows the calendar month', () => {
  assert.equal(defaultEveningSeason(11), 'winter');
  assert.equal(defaultEveningSeason(0), 'winter');
  assert.equal(defaultEveningSeason(1), 'winter');
  assert.equal(defaultEveningSeason(2), 'spring');
  assert.equal(defaultEveningSeason(4), 'spring');
  assert.equal(defaultEveningSeason(5), 'summer');
  assert.equal(defaultEveningSeason(7), 'summer');
  assert.equal(defaultEveningSeason(8), 'fall');
  assert.equal(defaultEveningSeason(10), 'fall');
  assert.deepEqual(SEASONS, ['winter', 'spring', 'summer', 'fall']);
  assert.deepEqual(MOODS, ['cozy-hearth', 'spa-recovery', 'family-game-night', 'apres-ski']);
});

test('quiet hours are the published 10 PM to 6 AM clock', () => {
  for (const house of HOUSES) {
    const window = quietHoursWindow(house);
    assert.equal(window.sentence, quietHoursSentence(house));
    assert.equal(window.sentence, 'Quiet hours 10 PM to 6 AM.');
    assert.equal(window.startMinutes, 22 * 60);
    assert.equal(window.endMinutes, 6 * 60);
    assert.equal(formatEveningClock(window.startMinutes), '10:00 PM');
    assert.equal(formatEveningClock(window.endMinutes), '6:00 AM');
  }
});

test('published flags stay honest to each listing', () => {
  const river = publishedEveningFlags('river');
  const ranch = publishedEveningFlags('ranch');
  const lindon = publishedEveningFlags('lindon');

  assert.equal(river.sauna, true);
  assert.equal(river.hotTub, true);
  assert.equal(river.firePit, true);
  assert.equal(river.gameGarage, true);
  assert.equal(river.riverFrontage, true);

  assert.equal(ranch.sauna, false);
  assert.equal(ranch.hotTub, true);
  assert.equal(ranch.firePit, true);
  assert.equal(ranch.pergola, true);
  assert.equal(ranch.gameRoom, true);
  assert.equal(ranch.gameGarage, false);

  assert.equal(lindon.sauna, false);
  assert.equal(lindon.hotTub, false);
  assert.equal(lindon.firePit, false);
  assert.equal(lindon.fireplace, true);
  assert.equal(lindon.grill, true);
  assert.equal(lindon.balcony, true);
  assert.equal(lindon.smartTv, true);
});

test('every plan ends outdoor time when quiet hours begin and stays public', () => {
  for (const house of HOUSES) {
    const wings: readonly (RiverEveningWing | null)[] = house === 'river' ? WINGS : [null];
    for (const season of SEASONS) {
      for (const mood of MOODS) {
        for (const wing of wings) {
          const plan = buildEveningPlan({ house, season, mood, wing });
          const label = `${house} ${season} ${mood} ${wing ?? 'house'}`;
          const outdoor = plan.blocks.filter((block) => block.place === 'outdoor');
          const indoor = plan.blocks.filter((block) => block.place === 'indoor');
          const lastOutdoor = outdoor[outdoor.length - 1];
          const firstIndoor = indoor[0];
          assert.ok(lastOutdoor, label);
          assert.ok(firstIndoor, label);
          assert.equal(lastOutdoor.endMinutes, plan.quietStartMinutes, label);
          assert.equal(lastOutdoor.endLabel, '10:00 PM', label);
          assert.equal(firstIndoor.startMinutes, plan.quietStartMinutes, label);
          assert.equal(plan.blocks.filter((block) => block.lead).length, 1, label);
          assert.equal(plan.card.includes(quietHoursSentence(house)), true, label);
          assert.equal(plan.card, formatEveningPlanCard(plan), label);
          assert.doesNotMatch(JSON.stringify(plan), SECRET, label);
          assert.deepEqual(eveningPlanViolations(plan), [], label);

          for (const block of outdoor) {
            assert.equal(block.beforeQuietHours, true, `${label} ${block.id}`);
            assert.ok(block.endMinutes <= plan.quietStartMinutes, `${label} ${block.id}`);
            assert.ok(block.startMinutes < plan.quietStartMinutes, `${label} ${block.id}`);
          }
          for (const block of indoor) {
            assert.equal(block.beforeQuietHours, false, `${label} ${block.id}`);
            assert.ok(block.startMinutes >= plan.quietStartMinutes, `${label} ${block.id}`);
          }
          for (let index = 1; index < plan.blocks.length; index += 1) {
            const previous = plan.blocks[index - 1];
            const next = plan.blocks[index];
            assert.ok(previous && next);
            assert.ok(next.startMinutes >= previous.endMinutes, label);
          }
          const firstIndoorAt = plan.blocks.findIndex((block) => block.place === 'indoor');
          const lastOutdoorAt = plan.blocks.reduce((found, block, index) => (block.place === 'outdoor' ? index : found), -1);
          assert.ok(lastOutdoorAt < firstIndoorAt, label);
        }
      }
    }
  }
});

test('the river evening keeps the sauna cycle, hot tub, fire pit, riverside wind-down, and game garage', () => {
  const plan = buildEveningPlan({ house: 'river', season: 'winter', mood: 'spa-recovery', wing: 'whole' });
  const items = amenityItems('river');
  const note = houseStay('river').notes.find((item) => /\briver\b/i.test(item.title));
  assert.ok(note);
  for (const id of ['sauna-cycle', 'hot-tub', 'fire-pit', 'riverside', 'game-garage', 'fireplace'] as const) {
    const block = plan.blocks.find((item) => item.id === id);
    assert.ok(block, id);
    assert.ok(items.includes(block.source), `${id} ${block.source}`);
  }
  assert.match(plan.card, /Barrel sauna and canyon cool-down/);
  assert.match(plan.card, /Hot tub under canyon stars/);
  assert.match(plan.card, /Outdoor fire pit/);
  assert.match(plan.card, /Riverside evening wind-down/);
  assert.match(plan.card, /Heated game garage tournament/);
  assert.match(plan.card, /Great room fireplace/);
  assert.ok(plan.blocks.find((block) => block.id === 'riverside')?.detail.includes(note.body));
  assert.equal(plan.leadId, 'sauna-cycle');
  assert.equal(plan.wing, 'whole');
  assert.equal(plan.wingName, 'Whole house');
});

test('the ranch evening uses the pergola, gas fire pit, game room, kitchen, and sky, with no sauna', () => {
  const note = houseStay('ranch').notes.find((item) => /hot tub/i.test(item.title));
  assert.ok(note);
  const items = amenityItems('ranch');
  const details = houseProfile('ranch').highlights.map((item) => item.detail);
  for (const season of SEASONS) {
    for (const mood of MOODS) {
      const plan = buildEveningPlan({ house: 'ranch', season, mood });
      const blob = JSON.stringify(plan);
      assert.doesNotMatch(blob, /\bsauna\b/i, `${season} ${mood}`);
      assert.match(plan.card, /Pergola hot tub/);
      assert.match(plan.card, /Gas fire pit/);
      assert.match(plan.card, /Game room tournament/);
      assert.match(plan.card, /Family kitchen dessert/);
      assert.match(plan.card, /Stargazing by the pergola/);
      const tub = plan.blocks.find((block) => block.id === 'hot-tub');
      const fire = plan.blocks.find((block) => block.id === 'fire-pit');
      const games = plan.blocks.find((block) => block.id === 'game-room');
      const kitchen = plan.blocks.find((block) => block.id === 'kitchen-dessert');
      const sky = plan.blocks.find((block) => block.id === 'stargaze');
      assert.ok(tub && fire && games && kitchen && sky);
      assert.equal(fire.place, 'outdoor');
      assert.ok(fire.endMinutes <= plan.quietStartMinutes);
      assert.ok(items.includes(tub.source));
      assert.ok(items.includes(fire.source));
      assert.ok(items.includes(kitchen.source));
      assert.ok(details.includes(games.source));
      assert.ok(details.includes(sky.source));
      assert.ok(tub.detail.includes(note.body));
      assert.equal(plan.wing, null);
    }
  }
});

test('the lindon evening uses the fireplace, barbecue, balcony, and movie night, with no soak', () => {
  const items = amenityItems('lindon');
  for (const season of SEASONS) {
    for (const mood of MOODS) {
      const plan = buildEveningPlan({ house: 'lindon', season, mood });
      const blob = JSON.stringify(plan);
      assert.doesNotMatch(blob, /\bsauna\b|\bhot tub\b|\bfire pit\b/i, `${season} ${mood}`);
      assert.match(plan.card, /Stone fireplace lounge/);
      assert.match(plan.card, /Backyard barbecue/);
      assert.match(plan.card, /Sunset balcony/);
      assert.match(plan.card, /Cozy movie night/);
      assert.match(plan.card, /Smart TVs/);
      const grill = plan.blocks.find((block) => block.id === 'barbecue');
      const balcony = plan.blocks.find((block) => block.id === 'balcony');
      const hearth = plan.blocks.find((block) => block.id === 'fireplace');
      const movie = plan.blocks.find((block) => block.id === 'movie-night');
      assert.ok(grill && balcony && hearth && movie);
      assert.equal(grill.place, 'outdoor');
      assert.equal(balcony.place, 'outdoor');
      assert.ok(grill.endMinutes <= plan.quietStartMinutes);
      assert.ok(balcony.endMinutes <= plan.quietStartMinutes);
      assert.equal(hearth.place, 'indoor');
      assert.equal(movie.place, 'indoor');
      for (const block of [grill, balcony, hearth, movie]) {
        assert.ok(items.includes(block.source), block.source);
      }
    }
  }
  const family = buildEveningPlan({ house: 'lindon', season: 'winter', mood: 'family-game-night' });
  const cozy = buildEveningPlan({ house: 'lindon', season: 'winter', mood: 'cozy-hearth' });
  assert.match(family.card, /board game you brought/);
  assert.doesNotMatch(cozy.card, /board game/i);
  assert.equal(family.leadId, 'movie-night');
});

test('season shifts the start and the length of the outdoor hour', () => {
  const winter = buildEveningPlan({ house: 'river', season: 'winter', mood: 'spa-recovery', wing: 'whole' });
  const spring = buildEveningPlan({ house: 'river', season: 'spring', mood: 'spa-recovery', wing: 'whole' });
  const summer = buildEveningPlan({ house: 'river', season: 'summer', mood: 'spa-recovery', wing: 'whole' });
  const fall = buildEveningPlan({ house: 'ranch', season: 'fall', mood: 'cozy-hearth' });
  const ranchSummer = buildEveningPlan({ house: 'ranch', season: 'summer', mood: 'cozy-hearth' });
  const lindonWinter = buildEveningPlan({ house: 'lindon', season: 'winter', mood: 'cozy-hearth' });
  const lindonSummer = buildEveningPlan({ house: 'lindon', season: 'summer', mood: 'spa-recovery' });

  assert.equal(winter.blocks[0]?.startLabel, '5:00 PM');
  assert.equal(spring.blocks[0]?.startLabel, '5:30 PM');
  assert.equal(summer.blocks[0]?.startLabel, '6:00 PM');
  assert.equal(fall.blocks[0]?.startLabel, '5:15 PM');
  assert.ok((winter.blocks[0]?.startMinutes ?? 0) < (summer.blocks[0]?.startMinutes ?? 0));
  assert.match(winter.seasonNote, /Winter evening/);
  assert.match(summer.seasonNote, /Summer evening/);
  assert.doesNotMatch(summer.seasonNote, /especially in spring/);
  assert.ok(duration(winter, 'sauna-cycle') > duration(summer, 'sauna-cycle'));
  assert.ok(duration(spring, 'riverside') > duration(summer, 'riverside'));
  assert.ok(duration(fall, 'fire-pit') > duration(ranchSummer, 'fire-pit'));
  assert.ok(duration(lindonSummer, 'balcony') > duration(lindonWinter, 'balcony'));
  assert.match(lindonSummer.card, /Summer light lingers/);
  assert.match(lindonWinter.card, /Winter dusk is early/);
});

test('mood changes which block leads', () => {
  const spa = buildEveningPlan({ house: 'river', season: 'winter', mood: 'spa-recovery' });
  const games = buildEveningPlan({ house: 'river', season: 'winter', mood: 'family-game-night' });
  const cozy = buildEveningPlan({ house: 'river', season: 'winter', mood: 'cozy-hearth' });
  const apresWinter = buildEveningPlan({ house: 'river', season: 'winter', mood: 'apres-ski' });
  const apresSummer = buildEveningPlan({ house: 'river', season: 'summer', mood: 'apres-ski' });
  assert.equal(spa.leadId, 'sauna-cycle');
  assert.equal(games.leadId, 'game-garage');
  assert.equal(cozy.leadId, 'fireplace');
  assert.equal(apresWinter.leadId, 'sauna-cycle');
  assert.equal(apresSummer.leadId, 'hot-tub');
  assert.notEqual(spa.blocks.map((block) => block.id).join('|'), cozy.blocks.map((block) => block.id).join('|'));
  assert.match(apresSummer.card, /Sundance is a short drive up the canyon/);
  assert.match(apresSummer.moodNote, /Sundance is a short drive up the canyon/);

  const ranchGames = buildEveningPlan({ house: 'ranch', season: 'fall', mood: 'family-game-night' });
  const ranchSpa = buildEveningPlan({ house: 'ranch', season: 'fall', mood: 'spa-recovery' });
  const ranchCozy = buildEveningPlan({ house: 'ranch', season: 'fall', mood: 'cozy-hearth' });
  assert.equal(ranchGames.leadId, 'game-room');
  assert.equal(ranchSpa.leadId, 'hot-tub');
  assert.equal(ranchCozy.leadId, 'fireplace');
  assert.doesNotMatch(ranchSpa.card, /Sundance is a short drive/);
  assert.doesNotMatch(JSON.stringify(ranchSpa), /\bsauna\b/i);

  const lindonSpa = buildEveningPlan({ house: 'lindon', season: 'summer', mood: 'spa-recovery' });
  const lindonCozy = buildEveningPlan({ house: 'lindon', season: 'winter', mood: 'cozy-hearth' });
  assert.equal(lindonSpa.leadId, 'balcony');
  assert.equal(lindonCozy.leadId, 'fireplace');
  assert.doesNotMatch(JSON.stringify(lindonSpa), /\bsauna\b|\bhot tub\b/i);
});

test('a river wing keeps shared grounds and only its own indoor room', () => {
  for (const wing of WINGS) {
    const plan = buildEveningPlan({ house: 'river', season: 'fall', mood: 'family-game-night', wing });
    assert.equal(plan.wing, wing);
    for (const id of ['sauna-cycle', 'hot-tub', 'fire-pit', 'riverside'] as const) {
      assert.ok(plan.blocks.some((block) => block.id === id), `${wing} ${id}`);
    }
  }

  const main = buildEveningPlan({ house: 'river', season: 'fall', mood: 'cozy-hearth', wing: 'main-lodge' });
  assert.match(main.card, /River Main Lodge/);
  assert.match(main.card, /The main house/);
  assert.match(main.card, /great room/i);
  assert.equal(main.leadId, 'fireplace');
  assert.doesNotMatch(main.card, /game garage/i);
  assert.doesNotMatch(main.card, /recreation room/i);
  assert.doesNotMatch(main.card, /second kitchen/i);

  const recreation = buildEveningPlan({ house: 'river', season: 'summer', mood: 'family-game-night', wing: 'recreation-wing' });
  assert.match(recreation.card, /River Recreation Wing/);
  assert.match(recreation.card, /The recreation wing/);
  assert.match(recreation.card, /Recreation room tournament/);
  assert.match(recreation.card, /second kitchen/i);
  assert.equal(recreation.leadId, 'recreation-room');
  assert.doesNotMatch(recreation.card, /game garage/i);
  assert.doesNotMatch(recreation.card, /great room/i);

  const garage = buildEveningPlan({ house: 'river', season: 'winter', mood: 'family-game-night', wing: 'garage-suite' });
  assert.match(garage.card, /River Garage Suite/);
  assert.match(garage.card, /Over the garage/);
  assert.match(garage.card, /Heated game garage tournament/);
  assert.equal(garage.leadId, 'game-garage');
  assert.doesNotMatch(garage.card, /great room/i);
  assert.doesNotMatch(garage.card, /recreation room/i);
  assert.doesNotMatch(garage.card, /second kitchen/i);

  const omitted = buildEveningPlan({ house: 'river', season: 'spring', mood: 'cozy-hearth' });
  const unknown = buildEveningPlan({ house: 'river', season: 'spring', mood: 'cozy-hearth', wing: 'casita' });
  assert.equal(omitted.wing, 'whole');
  assert.equal(unknown.wing, 'whole');
});

test('ranch and lindon ignore a river wing', () => {
  const ranch = buildEveningPlan({ house: 'ranch', season: 'summer', mood: 'spa-recovery', wing: 'garage-suite' });
  assert.equal(ranch.wing, null);
  assert.equal(ranch.wingName, null);
  assert.doesNotMatch(ranch.card, /\bsauna\b|game garage|garage suite/i);

  const lindon = buildEveningPlan({ house: 'lindon', season: 'summer', mood: 'cozy-hearth', wing: 'main-lodge' });
  assert.equal(lindon.wing, null);
  assert.equal(lindon.wingName, null);
  assert.doesNotMatch(lindon.card, /\bsauna\b|\bhot tub\b|main lodge|game garage/i);
});

test('spring at the river repeats the published cold-water caution', () => {
  const note = houseStay('river').notes.find((item) => /\briver\b/i.test(item.title));
  assert.ok(note);
  const spring = buildEveningPlan({ house: 'river', season: 'spring', mood: 'cozy-hearth', wing: 'whole' });
  const ranch = buildEveningPlan({ house: 'ranch', season: 'spring', mood: 'cozy-hearth' });
  const lindon = buildEveningPlan({ house: 'lindon', season: 'spring', mood: 'cozy-hearth' });
  assert.match(spring.seasonNote, /especially in spring/);
  assert.ok(spring.card.includes(note.body));
  assert.match(spring.blocks.find((block) => block.id === 'riverside')?.detail ?? '', /cold and fast/);
  assert.doesNotMatch(ranch.card, /cold and fast|especially in spring/);
  assert.doesNotMatch(lindon.card, /cold and fast|especially in spring/);
});

test('the guide renders selectors, the quiet-hours badge, and the copy control', () => {
  const lindon = renderToStaticMarkup(
    createElement(EveningRitualGuide, { house: 'lindon', initialSeason: 'summer' satisfies EveningSeason }),
  );
  assert.match(lindon, /data-bot="evening-ritual-guide"/);
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-season="summer"/);
  assert.match(lindon, /data-bot="evening-ritual-quiet"/);
  assert.match(lindon, /data-bot="evening-ritual-copy"/);
  assert.match(lindon, /data-bot="evening-plan-card"/);
  assert.match(lindon, /data-bot="evening-season-winter"/);
  assert.match(lindon, /data-bot="evening-mood-family-game-night"/);
  assert.match(lindon, /Quiet hours 10 PM to 6 AM/);
  assert.match(lindon, /Stone fireplace lounge/);
  assert.match(lindon, /Sunset balcony/);
  assert.doesNotMatch(lindon, /data-bot="evening-wing-/);
  assert.doesNotMatch(lindon, /\bsauna\b|\bhot tub\b|\$|door code|wi-?fi/i);

  const river = renderToStaticMarkup(
    createElement(EveningRitualGuide, { house: 'river', initialSeason: 'winter' satisfies EveningSeason }),
  );
  assert.match(river, /data-wing="whole"/);
  assert.match(river, /data-bot="evening-wing-garage-suite"/);
  assert.match(river, /data-bot="evening-wing-main-lodge"/);
  assert.match(river, /data-bot="evening-wing-recreation-wing"/);
  assert.match(river, /Barrel sauna and canyon cool-down/);
  assert.match(river, /Heated game garage/);
  assert.match(river, /data-bot="evening-block-sauna-cycle"/);
  assert.doesNotMatch(river, SECRET);
});
