import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FamilyAdventureDeck } from '../components/FamilyAdventureDeck.tsx';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import {
  AGE_GROUPS,
  buildFamilySchedule,
  defaultFamilySeason,
  FAMILY_PLAN_NOTE,
  FAMILY_SEASONS,
  formatFamilyGroupChat,
  listFamilyAdventures,
  publishedAmenityFlags,
  type AgeGroup,
  type FamilySeason,
} from './family-adventures.ts';
import type { HouseId } from './market/types.ts';
import { venueById } from './venue-matrix.ts';

const HOUSES = ['ranch', 'lindon', 'river'] as const satisfies readonly HouseId[];
const SECRET =
  /\$\s?\d|door\s*code|password|wi-?fi|\bwifi\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|book now|instantly book|instant book|pay now|sleeps\s+\d+/i;

function source(...parts: string[]): string {
  return readFileSync(join(process.cwd(), ...parts), 'utf8');
}

function pinMinutes(id: string, house: HouseId): number {
  const found = CANYON_PINS.find((row) => row.id === id);
  assert.ok(found, id);
  return found.minutes[house];
}

function catalogText(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function ids(house: HouseId, season: FamilySeason, ages: readonly AgeGroup[]): string[] {
  return listFamilyAdventures({ house, season, ages }).map((adventure) => adventure.id);
}

test('default season follows the calendar month', () => {
  assert.equal(defaultFamilySeason(11), 'winter');
  assert.equal(defaultFamilySeason(0), 'winter');
  assert.equal(defaultFamilySeason(1), 'winter');
  assert.equal(defaultFamilySeason(3), 'spring');
  assert.equal(defaultFamilySeason(6), 'summer');
  assert.equal(defaultFamilySeason(9), 'fall');
  assert.deepEqual([...FAMILY_SEASONS], ['winter', 'spring', 'summer', 'fall']);
  assert.deepEqual([...AGE_GROUPS], ['toddlers', 'kids', 'teens', 'adults', 'grandparents']);
});

test('age filter keeps adventures that include the selected ages', () => {
  const toddlers = listFamilyAdventures({ house: 'lindon', season: 'summer', ages: ['toddlers'] });
  assert.ok(toddlers.length > 0);
  assert.ok(toddlers.every((adventure) => adventure.ages.includes('toddlers')));
  const toddlerIds = toddlers.map((adventure) => adventure.id);
  for (const id of ['sundance-ziptour', 'provo-float', 'provo-fly', 'timpanogos-cave', 'sundance-ski-school']) {
    assert.equal(toddlerIds.includes(id), false, id);
  }
  assert.ok(toddlerIds.includes('lindon-aquatics'));
  assert.ok(toddlerIds.includes('bridal-veil'));

  const teens = ids('river', 'summer', ['teens']);
  assert.ok(teens.includes('sundance-ziptour'));
  assert.ok(teens.includes('provo-float'));
  assert.equal(teens.includes('sundance-summer-lift'), true);

  const grandparents = ids('ranch', 'summer', ['grandparents']);
  assert.ok(grandparents.includes('provo-fly'));
  assert.equal(grandparents.includes('sundance-ziptour'), false);
  assert.equal(grandparents.includes('timpanogos-cave'), false);

  for (const adventure of listFamilyAdventures({ house: 'river', season: 'summer', ages: [...AGE_GROUPS] })) {
    for (const age of adventure.favorites) assert.ok(adventure.ages.includes(age), adventure.id);
  }
});

test('season filter drops out-of-season outings', () => {
  const winter = ids('river', 'winter', [...AGE_GROUPS]);
  for (const id of [
    'sundance-ziptour',
    'sundance-summer-lift',
    'sundance-fall-color',
    'provo-float',
    'deer-creek-paddle',
    'timpanogos-cave',
    'lindon-aquatics',
    'bridal-veil',
  ]) {
    assert.equal(winter.includes(id), false, id);
  }
  assert.ok(winter.includes('sundance-ski-school'));
  assert.ok(winter.includes('bridal-veil-winter'));
  assert.ok(winter.includes('thanksgiving-point'));
  assert.ok(winter.includes('vivian-rail'));

  const summer = ids('ranch', 'summer', [...AGE_GROUPS]);
  assert.equal(summer.includes('sundance-ski-school'), false);
  assert.equal(summer.includes('bridal-veil-winter'), false);
  assert.ok(summer.includes('sundance-ziptour'));
  assert.ok(summer.includes('provo-float'));
  assert.ok(summer.includes('deer-creek-paddle'));
  assert.ok(summer.includes('timpanogos-cave'));
  assert.ok(summer.includes('lindon-aquatics'));

  const spring = ids('lindon', 'spring', [...AGE_GROUPS]);
  assert.equal(spring.includes('provo-float'), false);
  assert.equal(spring.includes('timpanogos-cave'), false);
  assert.equal(spring.includes('sundance-ziptour'), false);
  assert.ok(spring.includes('bridal-veil'));
  assert.ok(spring.includes('provo-fly'));

  const fall = ids('river', 'fall', [...AGE_GROUPS]);
  assert.ok(fall.includes('sundance-fall-color'));
  assert.equal(fall.includes('sundance-summer-lift'), false);
  assert.equal(fall.includes('lindon-aquatics'), false);
  assert.equal(fall.includes('deer-creek-paddle'), false);
});

test('amenity flags match the published house catalog', () => {
  for (const house of HOUSES) {
    const text = catalogText(house);
    const flags = publishedAmenityFlags(house);
    assert.equal(flags.gameRoom, /pool table|stand-up arcade|theater seating/i.test(text), house);
    assert.equal(flags.gameGarage, /game garage/i.test(text), house);
    assert.equal(flags.hotTub, /hot tub/i.test(text), house);
    assert.equal(flags.sauna, /\bsauna\b/i.test(text), house);
    assert.equal(flags.firePit, /fire pit/i.test(text), house);
    assert.equal(flags.fireplace, /fireplace/i.test(text), house);
    assert.equal(flags.fencedYard, /fenced yard/i.test(text), house);
    assert.equal(flags.grill, /barbecue grill/i.test(text), house);
    assert.equal(flags.balcony, /\bbalcony\b/i.test(text), house);
    assert.equal(flags.packNPlay, /pack .n play/i.test(text), house);
    assert.equal(flags.highChair, /high chair/i.test(text), house);
  }

  assert.equal(publishedAmenityFlags('ranch').gameRoom, true);
  assert.equal(publishedAmenityFlags('ranch').sauna, false);
  assert.equal(publishedAmenityFlags('ranch').gameGarage, false);
  assert.equal(publishedAmenityFlags('ranch').hotTub, true);
  assert.equal(publishedAmenityFlags('ranch').firePit, true);
  assert.equal(publishedAmenityFlags('ranch').packNPlay, true);
  assert.equal(publishedAmenityFlags('ranch').highChair, true);
  assert.equal(publishedAmenityFlags('ranch').grill, false);

  assert.equal(publishedAmenityFlags('river').gameRoom, false);
  assert.equal(publishedAmenityFlags('river').gameGarage, true);
  assert.equal(publishedAmenityFlags('river').sauna, true);
  assert.equal(publishedAmenityFlags('river').hotTub, true);
  assert.equal(publishedAmenityFlags('river').firePit, true);
  assert.equal(publishedAmenityFlags('river').packNPlay, false);
  assert.equal(publishedAmenityFlags('river').highChair, false);

  assert.equal(publishedAmenityFlags('lindon').gameRoom, false);
  assert.equal(publishedAmenityFlags('lindon').gameGarage, false);
  assert.equal(publishedAmenityFlags('lindon').sauna, false);
  assert.equal(publishedAmenityFlags('lindon').hotTub, false);
  assert.equal(publishedAmenityFlags('lindon').firePit, false);
  assert.equal(publishedAmenityFlags('lindon').fireplace, true);
  assert.equal(publishedAmenityFlags('lindon').grill, true);
  assert.equal(publishedAmenityFlags('lindon').balcony, true);
  assert.equal(publishedAmenityFlags('lindon').packNPlay, false);
  assert.equal(publishedAmenityFlags('lindon').highChair, false);
});

test('home nights stay on the house that publishes them', () => {
  const nightFlag = {
    'hot-tub': 'hotTub',
    'fire-pit': 'firePit',
    sauna: 'sauna',
    'game-room': 'gameRoom',
    'game-garage': 'gameGarage',
    grill: 'grill',
    fireplace: 'fireplace',
    balcony: 'balcony',
    'fenced-yard': 'fencedYard',
  } as const;

  for (const house of HOUSES) {
    for (const season of FAMILY_SEASONS) {
      const flags = publishedAmenityFlags(house);
      const adventures = listFamilyAdventures({ house, season, ages: [...AGE_GROUPS] });
      const homes = adventures.filter((adventure) => adventure.kind === 'at-home');
      assert.equal(homes.every((adventure) => adventure.driveMinutes === 0), true, house);
      assert.equal(
        homes.some((adventure) => adventure.id === 'sauna'),
        flags.sauna,
        `${house} ${season} sauna`,
      );
      assert.equal(
        homes.some((adventure) => adventure.id === 'game-room'),
        flags.gameRoom,
        `${house} ${season} game room`,
      );
      assert.equal(
        homes.some((adventure) => adventure.id === 'game-garage'),
        flags.gameGarage,
        `${house} ${season} game garage`,
      );
      if (season === 'winter') {
        assert.equal(
          homes.some((adventure) => adventure.id === 'grill' || adventure.id === 'fenced-yard'),
          false,
          house,
        );
      }
      for (const home of homes) {
        const key = nightFlag[home.id as keyof typeof nightFlag];
        assert.equal(flags[key], true, `${house} ${home.id}`);
        assert.doesNotMatch(home.summary, SECRET, home.id);
      }
    }
  }

  const ranch = listFamilyAdventures({ house: 'ranch', season: 'winter', ages: [...AGE_GROUPS] })
    .filter((adventure) => adventure.kind === 'at-home')
    .map((adventure) => `${adventure.title} ${adventure.summary}`)
    .join('\n');
  assert.match(ranch, /game room/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /fire pit/i);
  assert.match(ranch, /pergola/i);
  assert.doesNotMatch(ranch, /\bsauna\b|game garage|pool table is downstairs at the river/i);

  const river = listFamilyAdventures({ house: 'river', season: 'winter', ages: [...AGE_GROUPS] })
    .filter((adventure) => adventure.kind === 'at-home')
    .map((adventure) => `${adventure.title} ${adventure.summary}`)
    .join('\n');
  assert.match(river, /\bsauna\b/i);
  assert.match(river, /game garage/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /fire pit/i);
  assert.doesNotMatch(river, /game room|pool table|stand-up arcade|theater seating|pergola/i);

  const lindon = listFamilyAdventures({ house: 'lindon', season: 'summer', ages: [...AGE_GROUPS] })
    .filter((adventure) => adventure.kind === 'at-home')
    .map((adventure) => `${adventure.title} ${adventure.summary}`)
    .join('\n');
  assert.match(lindon, /fireplace/i);
  assert.match(lindon, /barbecue grill/i);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|fire pit|game room|game garage|pool table|pergola/i);
});

test('planning drives follow the canyon pins, Thanksgiving Point row, and cave catalog', () => {
  const bridal = listFamilyAdventures({ house: 'river', season: 'spring', ages: ['kids'] }).find(
    (adventure) => adventure.id === 'bridal-veil',
  );
  assert.equal(bridal?.driveMinutes, pinMinutes('bridal', 'river'));
  assert.equal(
    listFamilyAdventures({ house: 'ranch', season: 'spring', ages: ['kids'] }).find((adventure) => adventure.id === 'bridal-veil')
      ?.driveMinutes,
    pinMinutes('bridal', 'ranch'),
  );
  assert.equal(
    listFamilyAdventures({ house: 'lindon', season: 'fall', ages: ['kids'] }).find((adventure) => adventure.id === 'bridal-veil')
      ?.driveMinutes,
    pinMinutes('bridal', 'lindon'),
  );

  const deer = listFamilyAdventures({ house: 'river', season: 'summer', ages: ['teens'] }).find(
    (adventure) => adventure.id === 'deer-creek-paddle',
  );
  assert.equal(deer?.driveMinutes, pinMinutes('deercreek', 'river'));
  assert.equal(
    listFamilyAdventures({ house: 'ranch', season: 'winter', ages: ['kids'] }).find(
      (adventure) => adventure.id === 'sundance-ski-school',
    )?.driveMinutes,
    pinMinutes('sundance', 'ranch'),
  );
  assert.equal(
    listFamilyAdventures({ house: 'lindon', season: 'winter', ages: ['kids'] }).find(
      (adventure) => adventure.id === 'sundance-ski-school',
    )?.driveMinutes,
    pinMinutes('sundance', 'lindon'),
  );
  assert.equal(
    listFamilyAdventures({ house: 'river', season: 'winter', ages: ['kids'] }).find(
      (adventure) => adventure.id === 'sundance-ski-school',
    )?.driveMinutes,
    pinMinutes('sundance', 'river'),
  );

  const aquatics = listFamilyAdventures({ house: 'lindon', season: 'summer', ages: ['toddlers'] }).find(
    (adventure) => adventure.id === 'lindon-aquatics',
  );
  assert.equal(aquatics?.driveMinutes, 0);
  assert.match(aquatics?.driveLabel ?? '', /across the street/i);
  assert.match(aquatics?.summary ?? '', /FlowRider/);
  assert.equal(
    listFamilyAdventures({ house: 'ranch', season: 'summer', ages: ['toddlers'] }).find(
      (adventure) => adventure.id === 'lindon-aquatics',
    )?.driveMinutes,
    pinMinutes('lindon', 'ranch'),
  );

  const point = TRAVEL_ORIGINS.find((row) => row.id === 'siliconslopes');
  assert.ok(point);
  for (const house of HOUSES) {
    const museum = listFamilyAdventures({ house, season: 'fall', ages: ['grandparents'] }).find(
      (adventure) => adventure.id === 'thanksgiving-point',
    );
    assert.equal(museum?.driveMinutes, point.minutesTo[house], house);
  }

  const cave = venueById('timpanogos-cave');
  assert.ok(cave);
  for (const house of HOUSES) {
    const tour = listFamilyAdventures({ house, season: 'summer', ages: ['teens'] }).find(
      (adventure) => adventure.id === 'timpanogos-cave',
    );
    assert.equal(tour?.driveMinutes, cave.drives[house].minutes, house);
    assert.match(tour?.summary ?? '', /book ahead/i);
  }

  const rail = listFamilyAdventures({ house: 'river', season: 'summer', ages: ['kids'] }).find(
    (adventure) => adventure.id === 'vivian-rail',
  );
  assert.equal(rail?.driveMinutes, 0);
  assert.match(rail?.driveLabel ?? '', /Vivian Park/);
  assert.match(rail?.summary ?? '', /paused for track work/i);
  assert.match(rail?.summary ?? '', /Heber Creeper|Heber Valley Railroad|scenic train/i);
});

test('every house and season builds a 3-day plan that covers the selected ages', () => {
  for (const house of HOUSES) {
    for (const season of FAMILY_SEASONS) {
      const ages = [...AGE_GROUPS];
      const allowed = new Set(ids(house, season, ages));
      const schedule = buildFamilySchedule({ house, season, ages });
      assert.equal(schedule.days.length, 3, `${house} ${season}`);
      assert.equal(schedule.houseName.length > 0, true);
      for (const day of schedule.days) {
        const morning = day.blocks.filter((block) => block.slot === 'morning');
        const evening = day.blocks.filter((block) => block.slot === 'evening');
        assert.equal(morning.length, 1, `${house} ${season} day ${day.day}`);
        assert.equal(morning[0]?.kind, 'outing');
        assert.equal(evening.length, 1, `${house} ${season} evening`);
        assert.equal(evening[0]?.kind, 'at-home');
        assert.match(day.heading, new RegExp(`Day ${day.day}`));
      }
      const blocks = schedule.days.flatMap((day) => day.blocks);
      const morningIds = blocks.filter((block) => block.slot === 'morning').map((block) => block.id);
      assert.equal(new Set(morningIds).size, 3, `${house} ${season} mornings`);
      for (const block of blocks) assert.equal(allowed.has(block.id), true, `${house} ${block.id}`);
      for (const age of ages) {
        const title = schedule.favoriteOuting[age];
        assert.ok(title, `${house} ${season} ${age}`);
        assert.ok(
          blocks.some((block) => block.kind === 'outing' && block.title === title && block.favorites.includes(age)),
          `${house} ${season} ${age} ${title}`,
        );
      }
      const chat = formatFamilyGroupChat(schedule);
      assert.match(chat, /Day 1/);
      assert.match(chat, /Day 2/);
      assert.match(chat, /Day 3/);
      assert.match(chat, /Favorite outing for each age/);
      assert.match(chat, new RegExp(FAMILY_PLAN_NOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.doesNotMatch(chat, SECRET, `${house} ${season}`);
    }
  }
});

test('a single age still gets three days and a favorite in every season', () => {
  for (const house of HOUSES) {
    for (const season of FAMILY_SEASONS) {
      for (const age of AGE_GROUPS) {
        const schedule = buildFamilySchedule({ house, season, ages: [age] });
        assert.equal(schedule.days.length, 3, `${house} ${season} ${age}`);
        assert.ok(schedule.favoriteOuting[age], `${house} ${season} ${age}`);
        assert.equal(schedule.ages.length, 1);
      }
    }
  }
  const empty = buildFamilySchedule({ house: 'ranch', season: 'summer', ages: [] });
  assert.equal(empty.days.length, 0);
  assert.match(formatFamilyGroupChat(empty), /age group/i);
  assert.deepEqual(listFamilyAdventures({ house: 'ranch', season: 'summer', ages: [] }), []);
});

test('summer weeks use the right house nights and canyon days', () => {
  const river = buildFamilySchedule({ house: 'river', season: 'summer', ages: [...AGE_GROUPS] });
  assert.deepEqual(
    river.days.map((day) => day.blocks.find((block) => block.slot === 'morning')?.id),
    ['sundance-summer-lift', 'provo-fly', 'provo-float'],
  );
  assert.deepEqual(
    river.days.map((day) => day.blocks.find((block) => block.slot === 'evening')?.id),
    ['hot-tub', 'fire-pit', 'sauna'],
  );
  assert.equal(river.days[0]?.blocks.find((block) => block.slot === 'afternoon')?.id, 'game-garage');
  const riverChat = formatFamilyGroupChat(river);
  assert.match(riverChat, /game garage/i);
  assert.match(riverChat, /\bsauna\b/i);
  assert.doesNotMatch(riverChat, /game room|pool table|pergola/i);

  const ranch = buildFamilySchedule({ house: 'ranch', season: 'summer', ages: [...AGE_GROUPS] });
  assert.deepEqual(
    ranch.days.map((day) => day.blocks.find((block) => block.slot === 'morning')?.id),
    ['lindon-aquatics', 'provo-fly', 'provo-float'],
  );
  assert.deepEqual(
    ranch.days.map((day) => day.blocks.find((block) => block.slot === 'evening')?.id),
    ['hot-tub', 'fire-pit', 'game-room'],
  );
  const ranchChat = formatFamilyGroupChat(ranch);
  assert.match(ranchChat, /game room/i);
  assert.match(ranchChat, /hot tub/i);
  assert.match(ranchChat, /fire pit/i);
  assert.doesNotMatch(ranchChat, /\bsauna\b|game garage/i);

  const lindon = buildFamilySchedule({ house: 'lindon', season: 'summer', ages: [...AGE_GROUPS] });
  assert.deepEqual(
    lindon.days.map((day) => day.blocks.find((block) => block.slot === 'morning')?.id),
    ['lindon-aquatics', 'provo-fly', 'timpanogos-cave'],
  );
  assert.deepEqual(
    lindon.days.map((day) => day.blocks.find((block) => block.slot === 'evening')?.id),
    ['grill', 'fireplace', 'balcony'],
  );
  const lindonChat = formatFamilyGroupChat(lindon);
  assert.match(lindonChat, /Lindon Aquatics Center/);
  assert.match(lindonChat, /fireplace/i);
  assert.doesNotMatch(lindonChat, /hot tub|\bsauna\b|fire pit|game room|game garage|pergola/i);

  const teenTrip = buildFamilySchedule({ house: 'river', season: 'summer', ages: ['teens', 'adults'] });
  assert.ok(teenTrip.days.some((day) => day.blocks.some((block) => block.id === 'sundance-ziptour')));
});

test('sources and schedules omit prices, secrets, and hardcoded sleep counts', () => {
  const lib = source('src/lib/family-adventures.ts');
  const ui = source('src/components/FamilyAdventureDeck.tsx');
  for (const file of [lib, ui]) {
    assert.doesNotMatch(file, SECRET);
    assert.doesNotMatch(file, /\b(12|20|22)\b/);
    assert.doesNotMatch(file, /\bSLEEPS\b/);
    assert.doesNotMatch(file, /book now|instantly book/i);
  }
  for (const house of HOUSES) {
    for (const season of FAMILY_SEASONS) {
      const chat = formatFamilyGroupChat(buildFamilySchedule({ house, season, ages: [...AGE_GROUPS] }));
      assert.doesNotMatch(chat, SECRET, `${house} ${season}`);
      assert.doesNotMatch(chat, /sleeps\s+\d+/i, `${house} ${season}`);
    }
  }
});

test('the deck renders age pills, season pills, drive times, and a 3-day plan', () => {
  const ranch = renderToStaticMarkup(
    createElement(FamilyAdventureDeck, { house: 'ranch', initialSeason: 'summer' }),
  );
  assert.match(ranch, /data-bot="family-adventure-deck"/);
  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /data-season="summer"/);
  for (const age of AGE_GROUPS) assert.match(ranch, new RegExp(`data-bot="family-age-${age}"`));
  for (const season of FAMILY_SEASONS) assert.match(ranch, new RegExp(`data-bot="family-season-${season}"`));
  assert.match(ranch, /data-bot="family-activity-list"/);
  assert.match(ranch, /data-bot="family-activity-bridal-veil"/);
  assert.match(ranch, /data-exertion="stroll"/);
  assert.match(ranch, /data-bot="family-build-plan"/);
  assert.match(ranch, /data-bot="family-copy-schedule"/);
  assert.match(ranch, /data-bot="family-plan"/);
  assert.match(ranch, /data-bot="family-day-1"/);
  assert.match(ranch, /data-bot="family-day-3"/);
  assert.match(ranch, /data-bot="family-group-chat"/);
  assert.match(ranch, /data-bot="family-favorites"/);
  assert.match(ranch, /Game room for the group/);
  assert.match(ranch, /min planning drive|Across the street/);
  assert.doesNotMatch(ranch, /\bsauna\b|game garage/i);
  assert.doesNotMatch(ranch, SECRET);

  const river = renderToStaticMarkup(
    createElement(FamilyAdventureDeck, { house: 'river', initialSeason: 'winter' }),
  );
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-season="winter"/);
  assert.match(river, /Sundance Ski School/);
  assert.match(river, /Barrel sauna/);
  assert.match(river, /Heated game garage/);
  assert.doesNotMatch(river, /ZipTour|paddleboarding/);
  assert.doesNotMatch(river, /game room|pool table|pergola/i);
  assert.doesNotMatch(river, SECRET);

  const lindon = renderToStaticMarkup(
    createElement(FamilyAdventureDeck, { house: 'lindon', initialSeason: 'summer' }),
  );
  assert.match(lindon, /Lindon Aquatics Center/);
  assert.match(lindon, /Across the street/);
  assert.match(lindon, /Stone fireplace/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|fire pit|game room|game garage|pergola/i);
  assert.doesNotMatch(lindon, SECRET);
});
