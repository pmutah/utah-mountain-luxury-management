import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { diningSpotById } from './canyon-dining.ts';
import { SUNDAY_HOURS_REMINDER } from './canyon-provisions.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';
import {
  ACTIVITY_BLOCKS,
  AT_THE_HOUSE,
  FLY_SEASON_NOTE,
  HOUSE_LINES,
  ITINERARY_DAY_COUNTS,
  ITINERARY_HOUSES,
  ITINERARY_HONESTY,
  ITINERARY_SEASONS,
  ITINERARY_VIBES,
  PACING_TAGS,
  SCHEDULE_BRAND,
  SCHEDULE_CLOSING,
  SCHEDULE_TITLE,
  SKI_OFF_SEASON_NOTE,
  SLOT_KINDS,
  alternativesFor,
  blockById,
  blockMapsUrl,
  buildItinerary,
  driveBadgeFor,
  formatGroupSchedule,
  itineraryStorageKey,
  loadItinerary,
  placeItineraryBlock,
  publishedMinutes,
  resetItinerary,
  retargetItinerary,
  saveItinerary,
  setItineraryNote,
  suggestedItinerarySeason,
  swapItinerarySlot,
  toggleItineraryLock,
  toggleItineraryStar,
  type ActivityBlock,
  type ItineraryHouse,
  type ItinerarySeason,
  type ItineraryVibe,
  type SlotKind,
} from './trip-itinerary.ts';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');
const lib = read('src/lib/trip-itinerary.ts');
const ui = read('src/components/TripItineraryStudio.tsx');
const houses: HouseId[] = ['river', 'ranch', 'lindon'];
const scopes: ItineraryHouse[] = ['river', 'ranch', 'lindon', 'together'];

const BANNED =
  /\$|book now|instantly book|pay now|door\s*code|wi-?fi|password|\b801\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/i;

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function origin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function block(id: string): ActivityBlock {
  const row = blockById(id);
  assert.ok(row, id);
  return row;
}

function memoryStorage(seed?: Record<string, string>) {
  const map = new Map(Object.entries(seed ?? {}));
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    dump: () => map,
  };
}

function slotIds(draft: ReturnType<typeof buildItinerary>): string[] {
  return draft.daysPlan.flatMap((day) => SLOT_KINDS.map((slot) => day.slots[slot].block.id));
}

test('catalog, seasons, and copy stay on the published houses', () => {
  assert.deepEqual(ITINERARY_HOUSES, ['river', 'ranch', 'lindon', 'together']);
  assert.deepEqual(ITINERARY_SEASONS, ['winter', 'spring', 'summer', 'fall']);
  assert.deepEqual(ITINERARY_VIBES, [
    'ski_powder',
    'family_reunion',
    'fly_fishing',
    'wellness_hearth',
    'wedding_celebration',
  ]);
  assert.deepEqual(ITINERARY_DAY_COUNTS, [2, 3, 4, 5, 6, 7]);
  assert.deepEqual(PACING_TAGS, ['Easy', 'Active', 'Signature']);
  assert.equal(new Set(ACTIVITY_BLOCKS.map((row) => row.id)).size, ACTIVITY_BLOCKS.length);
  assert.ok(ACTIVITY_BLOCKS.length >= 40);

  assert.equal(suggestedItinerarySeason(11), 'winter');
  assert.equal(suggestedItinerarySeason(0), 'winter');
  assert.equal(suggestedItinerarySeason(1), 'winter');
  assert.equal(suggestedItinerarySeason(2), 'spring');
  assert.equal(suggestedItinerarySeason(4), 'spring');
  assert.equal(suggestedItinerarySeason(5), 'summer');
  assert.equal(suggestedItinerarySeason(7), 'summer');
  assert.equal(suggestedItinerarySeason(8), 'fall');
  assert.equal(suggestedItinerarySeason(10), 'fall');

  const defaults = buildItinerary();
  assert.equal(defaults.house, 'together');
  assert.equal(defaults.vibe, 'family_reunion');
  assert.equal(defaults.days, 3);
  assert.equal(defaults.season, suggestedItinerarySeason());
  assert.equal(defaults.honesty, ITINERARY_HONESTY);
  assert.match(defaults.text, new RegExp(SCHEDULE_BRAND));
  assert.match(defaults.text, new RegExp(SCHEDULE_TITLE));
  assert.match(defaults.text, new RegExp(SCHEDULE_CLOSING));

  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Barrel sauna/);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Three EV chargers/);
  assert.match(houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n'), /Provo River frontage/);
  assert.match(houseProfile('ranch').amenityGroups.flatMap((group) => group.items).join('\n'), /Hot tub under a pergola/);
  assert.equal(/sauna/i.test(houseProfile('ranch').amenityGroups.flatMap((group) => group.items).join('\n')), false);
  assert.match(houseProfile('lindon').amenityGroups.flatMap((group) => group.items).join('\n'), /Fenced yard/);
  assert.equal(/sauna|hot tub/i.test(houseProfile('lindon').amenityGroups.flatMap((group) => group.items).join('\n')), false);

  assert.match(HOUSE_LINES.river, /barrel sauna/i);
  assert.match(HOUSE_LINES.river, /three EV chargers/i);
  assert.match(HOUSE_LINES.river, /Provo River/);
  assert.match(HOUSE_LINES.river, /Vivian Park/);
  assert.equal(/hot tub/i.test(HOUSE_LINES.river), false);
  assert.match(HOUSE_LINES.ranch, /hot tub/i);
  assert.match(HOUSE_LINES.ranch, /seclusion/);
  assert.match(HOUSE_LINES.ranch, /Provo Canyon mouth/);
  assert.equal(/sauna|EV charger/i.test(HOUSE_LINES.ranch), false);
  assert.match(HOUSE_LINES.lindon, /fenced yard/i);
  assert.match(HOUSE_LINES.lindon, /central Utah Valley/i);
  assert.equal(/sauna|hot tub|EV charger/i.test(HOUSE_LINES.lindon), false);
});

test('every drive minute is the published canyon-map or dining-guide figure', () => {
  const sundance = pin('sundance');
  const vivian = pin('vivian');
  const bridal = pin('bridal');
  const deer = pin('deercreek');
  const parkCity = origin('parkcity');
  const byu = origin('byu');
  const slopes = origin('siliconslopes');
  const slc = origin('slc');
  const pvu = origin('pvu');

  assert.deepEqual(sundance.minutes, { ranch: 26, lindon: 28, river: 10 });
  assert.deepEqual(vivian.minutes, { ranch: 22, lindon: 26, river: 0 });
  assert.deepEqual(bridal.minutes, { ranch: 15, lindon: 17, river: 6 });
  assert.deepEqual(deer.minutes, { ranch: 28, lindon: 30, river: 9 });
  assert.deepEqual(parkCity.minutesTo, { ranch: 58, lindon: 60, river: 38 });
  assert.deepEqual(byu.minutesTo, { ranch: 15, lindon: 15, river: 18 });
  assert.deepEqual(slopes.minutesTo, { ranch: 18, lindon: 19, river: 32 });
  assert.deepEqual(slc.minutesTo, { ranch: 44, lindon: 45, river: 56 });
  assert.deepEqual(pvu.minutesTo, { ranch: 18, lindon: 18, river: 28 });

  for (const row of ACTIVITY_BLOCKS) {
    const mins = publishedMinutes(row.minuteSource);
    if (row.minuteSource.kind === 'at-house') {
      assert.equal(mins, null, row.id);
      assert.equal(row.mapsQuery, null, row.id);
      assert.equal(blockMapsUrl(row), null, row.id);
      continue;
    }
    assert.ok(mins, row.id);
    if (row.minuteSource.kind === 'pin') {
      assert.deepEqual(mins, pin(row.minuteSource.pinId).minutes, row.id);
    } else if (row.minuteSource.kind === 'dining') {
      const spot = diningSpotById(row.minuteSource.spotId);
      assert.ok(spot, row.id);
      assert.deepEqual(mins, spot.minutes, row.id);
    } else {
      assert.deepEqual(mins, origin(row.minuteSource.originId).minutesTo, row.id);
    }
    for (const house of houses) {
      const badge = driveBadgeFor(row, house);
      assert.equal(badge.minutes, mins[house], `${row.id} ${house}`);
      assert.deepEqual(badge.byHouse, mins, row.id);
      if (mins[house] === 0) assert.equal(badge.label, AT_THE_HOUSE, `${row.id} ${house}`);
      else assert.equal(badge.label, `${mins[house]} min`, `${row.id} ${house}`);
      const shown = [...badge.label.matchAll(/(\d+) min/g)].map((match) => Number(match[1]));
      for (const value of shown) {
        assert.ok(value === mins.river || value === mins.ranch || value === mins.lindon, `${row.id} ${value}`);
      }
    }
    const together = driveBadgeFor(row, 'together');
    assert.equal(together.minutes, null, row.id);
    assert.match(together.label, new RegExp(mins.river === 0 ? 'River at the house' : `River ${mins.river} min`));
    assert.match(together.label, new RegExp(mins.ranch === 0 ? 'Ranch at the house' : `Ranch ${mins.ranch} min`));
    assert.match(together.label, new RegExp(mins.lindon === 0 ? 'Lindon at the house' : `Lindon ${mins.lindon} min`));
    assert.match(together.source, /canyon map|dining guide/);
  }

  const ski = block('sundance-ski');
  assert.equal(driveBadgeFor(ski, 'river').label, '10 min');
  assert.equal(driveBadgeFor(ski, 'ranch').label, '26 min');
  assert.equal(driveBadgeFor(ski, 'lindon').label, '28 min');
  assert.match(driveBadgeFor(ski, 'together').label, /River 10 min · Ranch 26 min · Lindon 28 min/);
  assert.match(driveBadgeFor(ski, 'river').source, /canyon map/);

  const shore = block('vivian-shoreline');
  assert.equal(driveBadgeFor(shore, 'river').label, AT_THE_HOUSE);
  assert.equal(driveBadgeFor(shore, 'ranch').label, '22 min');
  assert.equal(driveBadgeFor(shore, 'lindon').label, '26 min');

  const alpine = block('alpine-loop');
  assert.equal(alpine.minuteSource.kind === 'pin' && alpine.minuteSource.pinId, 'sundance');
  assert.notEqual(alpine.mapsQuery, sundance.mapsQuery);
  assert.deepEqual(publishedMinutes(alpine.minuteSource), sundance.minutes);
  assert.match(alpine.detail, /not scheduled in winter snow/);
  assert.match(alpine.detail, /Sundance pin/);
  assert.match(alpine.sourceNote ?? '', /canyon map/);
  const alpinePortal = CANYON_LIVE_PORTALS.find((item) => item.id === 'alpine-loop');
  assert.ok(alpinePortal);
  assert.match(alpine.detail, new RegExp(alpinePortal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const harmons = block('harmons-stock');
  assert.deepEqual(publishedMinutes(harmons.minuteSource), diningSpotById('harmons-orem')?.minutes);
  assert.equal(driveBadgeFor(harmons, 'lindon').label, '8 min');
  assert.equal(driveBadgeFor(harmons, 'ranch').label, '10 min');
  assert.equal(driveBadgeFor(harmons, 'river').label, '24 min');
  assert.match(driveBadgeFor(harmons, 'river').source, /dining guide/);

  const eliane = diningSpotById('eliane');
  assert.ok(eliane);
  assert.deepEqual(publishedMinutes(block('eliane-morning').minuteSource), eliane.minutes);
  assert.equal(eliane.minutes.ranch, pin('lindon').minutes.ranch + 2);
  assert.equal(eliane.minutes.lindon, pin('lindon').minutes.lindon + 5);
  assert.equal(eliane.minutes.river, pin('lindon').minutes.river);

  assert.equal(driveBadgeFor(block('park-city-ski'), 'river').label, '38 min');
  assert.equal(driveBadgeFor(block('park-city-ski'), 'ranch').label, '58 min');
  assert.equal(driveBadgeFor(block('park-city-ski'), 'lindon').label, '60 min');
  assert.equal(driveBadgeFor(block('byu-campus'), 'ranch').label, '15 min');
  assert.equal(driveBadgeFor(block('byu-campus'), 'river').label, '18 min');
  assert.equal(driveBadgeFor(block('bridal-veil-walk'), 'river').label, '6 min');
  assert.equal(driveBadgeFor(block('deer-creek'), 'river').label, '9 min');

  assert.equal(driveBadgeFor(block('river-sauna'), 'river').label, 'At the River House');
  assert.equal(driveBadgeFor(block('river-sauna'), 'together').label, 'At the River House');
  assert.equal(driveBadgeFor(block('ranch-hot-tub'), 'ranch').label, 'At the Ranch House');
  assert.equal(driveBadgeFor(block('lindon-fenced-yard'), 'lindon').label, 'At the Lindon House');
  assert.equal(driveBadgeFor(block('kitchen-morning'), 'ranch').label, AT_THE_HOUSE);
  assert.equal(driveBadgeFor(block('kitchen-morning'), 'together').label, AT_THE_HOUSE);
  assert.equal(block('river-ev-morning').minuteSource.kind, 'at-house');
});

test('maps links, Sunday errands, and blocked language stay out of the blocks', () => {
  const bridalUrl = blockMapsUrl(block('bridal-veil-walk'));
  assert.ok(bridalUrl);
  assert.ok(bridalUrl.startsWith('https://www.google.com/maps/search/?api=1&query='));
  assert.match(bridalUrl, /Bridal/);
  assert.equal(blockMapsUrl(block('river-sauna')), null);
  assert.equal(blockMapsUrl(block('ranch-hot-tub')), null);

  for (const row of ACTIVITY_BLOCKS) {
    const blob = [row.title, row.detail, row.sourceNote ?? '', ...Object.values(row.seasonalNotes)].join('\n');
    assert.equal(BANNED.test(blob), false, row.id);
    if (/hot tub/i.test(blob)) assert.deepEqual(row.amenityHouses, ['ranch']);
    if (/sauna/i.test(blob)) assert.deepEqual(row.amenityHouses, ['river']);
    if (/EV charger/i.test(blob)) assert.deepEqual(row.amenityHouses, ['river']);
    if (/fenced yard/i.test(blob)) assert.deepEqual(row.amenityHouses, ['lindon']);
  }

  assert.match(SUNDAY_HOURS_REMINDER, /Sundays/);
  assert.equal(block('harmons-stock').sundayErrand, true);
  assert.equal(block('eliane-morning').sundayErrand, true);
  assert.equal(block('costco-run').sundayErrand, true);
  assert.equal(block('smiths-heber').sundayErrand, true);
  assert.equal(block('foundry-dinner').sundayErrand, false);
});

test('Alpine Loop stays off winter and spring, and ski days stay in winter', () => {
  for (const house of scopes) {
    for (const slot of SLOT_KINDS) {
      const winter = alternativesFor({ house, season: 'winter', slot }).map((row) => row.id);
      const spring = alternativesFor({ house, season: 'spring', slot }).map((row) => row.id);
      const summer = alternativesFor({ house, season: 'summer', slot }).map((row) => row.id);
      const fall = alternativesFor({ house, season: 'fall', slot }).map((row) => row.id);
      assert.equal(winter.includes('alpine-loop'), false, house);
      assert.equal(spring.includes('alpine-loop'), false, house);
      if (slot === 'afternoon') {
        assert.equal(summer.includes('alpine-loop'), true, house);
        assert.equal(fall.includes('alpine-loop'), true, house);
      }
      assert.equal(summer.includes('sundance-ski'), false, house);
      assert.equal(spring.includes('park-city-ski'), false, house);
      assert.equal(fall.includes('sundance-nordic'), false, house);
      if (slot === 'morning') {
        assert.equal(winter.includes('sundance-ski'), true, house);
        assert.equal(winter.includes('park-city-ski'), true, house);
        assert.equal(summer.includes('sundance-summer-lift'), true, house);
        assert.equal(winter.includes('sundance-summer-lift'), false, house);
      }
    }
  }

  for (const season of ITINERARY_SEASONS) {
    const fishing = alternativesFor({ house: 'together', season, slot: 'morning' }).find((row) => row.id === 'provo-fly-fishing');
    assert.ok(fishing, season);
    assert.match(fishing.detail, /year-round|blue-ribbon|Provo River/i);
    const note = FLY_SEASON_NOTE[season];
    assert.match(note, /blue-ribbon/);
    assert.match(note, /year-round/);
    assert.match(note, /Utah fishing license/);
  }
  assert.match(FLY_SEASON_NOTE.winter, /bank day/);
  assert.match(FLY_SEASON_NOTE.spring, /runoff/);
  assert.match(FLY_SEASON_NOTE.summer, /careful wade/);
  assert.match(FLY_SEASON_NOTE.fall, /Vivian Park/);
});

test('house schedules keep their own amenities', () => {
  const skiIds = new Set(['sundance-ski', 'park-city-ski', 'sundance-nordic']);
  for (const house of scopes) {
    for (const season of ITINERARY_SEASONS) {
      for (const vibe of ITINERARY_VIBES) {
        for (const days of [2, 7] as const) {
          const draft = buildItinerary({ house, season, vibe, days });
          assert.equal(draft.daysPlan.length, days);
          assert.equal(draft.text.includes('$'), false, `${house} ${season} ${vibe}`);
          assert.equal(BANNED.test(draft.text), false, `${house} ${season} ${vibe} ${days}`);
          assert.equal(formatGroupSchedule(draft), draft.text);
          for (const day of draft.daysPlan) {
            for (const slot of SLOT_KINDS) {
              const row = day.slots[slot];
              assert.equal(row.block.slot, slot);
              assert.equal(row.block.seasons.includes(season), true, row.block.id);
              if (house !== 'together' && row.block.amenityHouses.length > 0) {
                assert.equal(row.block.amenityHouses.includes(house), true, row.block.id);
              }
              if (skiIds.has(row.block.id)) assert.equal(season, 'winter', row.block.id);
              if (row.block.id === 'alpine-loop') assert.equal(season === 'summer' || season === 'fall', true);
              if (row.mapsUrl) {
                assert.ok(row.mapsUrl.startsWith('https://www.google.com/maps/search/?api=1&query='));
              }
            }
          }
          if (house === 'river') {
            assert.match(draft.text, /barrel sauna/i);
            assert.match(draft.text, /EV charger/i);
            assert.match(draft.text, /Provo River/);
            assert.match(draft.text, /Vivian Park/);
            assert.equal(/hot tub/i.test(draft.text), false);
            assert.equal(slotIds(draft).includes('river-sauna'), true);
            assert.equal(slotIds(draft).includes('river-ev-morning'), true);
            assert.equal(
              slotIds(draft).includes('vivian-shoreline') || slotIds(draft).includes('provo-fly-fishing'),
              true,
            );
          }
          if (house === 'ranch') {
            assert.match(draft.text, /hot tub/i);
            assert.match(draft.text, /seclusion|Provo Canyon mouth/);
            assert.equal(/sauna/i.test(draft.text), false);
            assert.equal(/EV charger/i.test(draft.text), false);
            assert.equal(slotIds(draft).includes('ranch-hot-tub'), true);
          }
          if (house === 'lindon') {
            assert.match(draft.text, /fenced yard/i);
            assert.match(draft.text, /central Utah Valley/i);
            assert.equal(/sauna|hot tub|EV charger/i.test(draft.text), false);
            assert.equal(slotIds(draft).includes('lindon-fenced-yard'), true);
            assert.equal(slotIds(draft).includes('byu-campus'), true);
          }
        }
      }
    }
  }

  const winterSki = buildItinerary({ house: 'ranch', season: 'winter', vibe: 'ski_powder', days: 3 });
  assert.equal(winterSki.daysPlan[0]?.slots.morning.block.id, 'sundance-ski');
  assert.match(winterSki.text, /26 min/);
  assert.equal(winterSki.vibeNote, null);

  const summerSki = buildItinerary({ house: 'river', season: 'summer', vibe: 'ski_powder', days: 3 });
  assert.equal(summerSki.vibeNote, SKI_OFF_SEASON_NOTE);
  assert.equal(slotIds(summerSki).some((id) => skiIds.has(id)), false);
  assert.match(summerSki.text, /does not schedule a ski day/);

  const fallRiver = buildItinerary({ house: 'river', season: 'fall', vibe: 'family_reunion', days: 3 });
  assert.equal(slotIds(fallRiver).includes('alpine-loop'), true);
  const winterRiver = buildItinerary({ house: 'river', season: 'winter', vibe: 'family_reunion', days: 7 });
  assert.equal(slotIds(winterRiver).includes('alpine-loop'), false);
  const springRiver = buildItinerary({ house: 'river', season: 'spring', vibe: 'wedding_celebration', days: 4 });
  assert.equal(slotIds(springRiver).includes('alpine-loop'), false);

  const together = buildItinerary({ house: 'together', season: 'winter', vibe: 'wellness_hearth', days: 3 });
  assert.match(together.text, /barrel sauna/i);
  assert.match(together.text, /hot tub/i);
  assert.match(together.text, /fenced yard/i);
  for (const day of together.daysPlan) {
    for (const slot of SLOT_KINDS) {
      const row = day.slots[slot];
      const blob = `${row.block.title}\n${row.detail}`;
      if (/sauna/i.test(blob)) assert.deepEqual(row.block.amenityHouses, ['river']);
      if (/hot tub/i.test(blob)) assert.deepEqual(row.block.amenityHouses, ['ranch']);
      if (/EV charger/i.test(blob)) assert.deepEqual(row.block.amenityHouses, ['river']);
      if (/fenced yard/i.test(blob)) assert.deepEqual(row.block.amenityHouses, ['lindon']);
    }
  }
});

test('swap, lock, star, notes, and reset keep a shareable schedule', () => {
  let draft = buildItinerary({ house: 'river', season: 'winter', vibe: 'family_reunion', days: 2 });
  const start = draft.daysPlan[0]?.slots.morning.block.id;
  assert.ok(start);
  const options = alternativesFor({ house: 'river', season: 'winter', slot: 'morning' });
  assert.ok(options.length >= 2);
  draft = toggleItineraryLock(draft, 1, 'morning');
  assert.equal(swapItinerarySlot(draft, 1, 'morning').daysPlan[0]?.slots.morning.block.id, start);
  assert.match(draft.text, /Locked/);
  draft = toggleItineraryLock(draft, 1, 'morning');
  const moved = swapItinerarySlot(draft, 1, 'morning');
  assert.notEqual(moved.daysPlan[0]?.slots.morning.block.id, start);

  let cursor = buildItinerary({ house: 'lindon', season: 'summer', vibe: 'fly_fishing', days: 2 });
  const seen = [cursor.daysPlan[0]?.slots.morning.block.id];
  const count = alternativesFor({ house: 'lindon', season: 'summer', slot: 'morning' }).length;
  for (let index = 0; index < count; index += 1) {
    cursor = swapItinerarySlot(cursor, 1, 'morning');
    seen.push(cursor.daysPlan[0]?.slots.morning.block.id);
  }
  assert.equal(seen[seen.length - 1], seen[0]);
  assert.equal(new Set(seen.slice(0, -1)).size, count);

  draft = toggleItineraryStar(buildItinerary({ house: 'ranch', season: 'fall', vibe: 'wedding_celebration', days: 2 }), 1, 'evening');
  assert.equal(draft.daysPlan[0]?.slots.evening.starred, true);
  assert.match(draft.text, /Starred/);
  draft = toggleItineraryStar(draft, 1, 'evening');
  assert.equal(draft.daysPlan[0]?.slots.evening.starred, false);

  draft = setItineraryNote(
    buildItinerary({ house: 'ranch', season: 'summer', vibe: 'family_reunion', days: 3 }),
    1,
    'Grandma arrives 3pm',
  );
  assert.equal(draft.daysPlan[0]?.note, 'Grandma arrives 3pm');
  assert.match(draft.text, /Group note: Grandma arrives 3pm/);
  draft = setItineraryNote(draft, 2, 'Birthday cake pick-up');
  assert.equal(draft.daysPlan[1]?.note, 'Birthday cake pick-up');
  const dirty = 'Door code 4821. Wi-Fi password alpine. Call 801-787-4722. Book now for $40. Instantly book. Pay now.';
  draft = setItineraryNote(draft, 3, dirty);
  assert.equal(BANNED.test(draft.daysPlan[2]?.note ?? ''), false);
  assert.equal(draft.daysPlan[2]?.note.includes('801'), false);
  assert.equal(draft.daysPlan[2]?.note.includes('$'), false);

  const reset = resetItinerary({ house: 'ranch', season: 'summer', vibe: 'family_reunion', days: 3 });
  assert.equal(reset.daysPlan.every((day) => day.note === ''), true);
  assert.equal(reset.daysPlan.every((day) => SLOT_KINDS.every((slot) => !day.slots[slot].locked && !day.slots[slot].starred)), true);

  let kept = setItineraryNote(buildItinerary({ house: 'lindon', season: 'winter', vibe: 'family_reunion', days: 3 }), 1, 'Grandma arrives 3pm');
  const afternoonId = kept.daysPlan[0]?.slots.afternoon.block.id;
  kept = toggleItineraryLock(kept, 1, 'afternoon');
  kept = retargetItinerary(kept, { vibe: 'wedding_celebration' });
  assert.equal(kept.daysPlan[0]?.note, 'Grandma arrives 3pm');
  assert.equal(kept.daysPlan[0]?.slots.afternoon.block.id, afternoonId);
  assert.equal(kept.daysPlan[0]?.slots.afternoon.locked, true);

  let ski = buildItinerary({ house: 'ranch', season: 'winter', vibe: 'ski_powder', days: 2 });
  assert.equal(ski.daysPlan[0]?.slots.morning.block.id, 'sundance-ski');
  ski = toggleItineraryLock(ski, 1, 'morning');
  ski = retargetItinerary(ski, { season: 'summer' });
  assert.notEqual(ski.daysPlan[0]?.slots.morning.block.id, 'sundance-ski');
  assert.equal(ski.daysPlan[0]?.slots.morning.locked, false);
  assert.equal(ski.season, 'summer');

  let sized = setItineraryNote(buildItinerary({ house: 'river', season: 'fall', vibe: 'family_reunion', days: 3 }), 3, 'Birthday cake pick-up');
  sized = retargetItinerary(sized, { days: 2 });
  assert.equal(sized.days, 2);
  assert.equal(sized.daysPlan.length, 2);
  sized = retargetItinerary(sized, { days: 4 });
  assert.equal(sized.daysPlan[3]?.note, '');

  let quiet = buildItinerary({ house: 'lindon', season: 'winter', vibe: 'wellness_hearth', days: 2 });
  for (const day of [1, 2] as const) {
    quiet = placeItineraryBlock(quiet, day, 'morning', 'bridal-veil-walk');
    quiet = placeItineraryBlock(quiet, day, 'afternoon', 'deer-creek');
    quiet = placeItineraryBlock(quiet, day, 'evening', 'foundry-dinner');
  }
  assert.equal(quiet.sundayReminder, null);
  assert.equal(quiet.text.includes(SUNDAY_HOURS_REMINDER), false);
  quiet = placeItineraryBlock(quiet, 1, 'morning', 'harmons-stock');
  assert.equal(quiet.sundayReminder, SUNDAY_HOURS_REMINDER);
  assert.equal(quiet.text.split(SUNDAY_HOURS_REMINDER).length - 1, 1);
  assert.equal(quiet.daysPlan[0]?.slots.morning.mapsUrl?.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
});

test('storage is keyed by house and ignores a broken payload', () => {
  const storage = memoryStorage();
  let draft = setItineraryNote(buildItinerary({ house: 'river', season: 'winter', vibe: 'ski_powder', days: 2 }), 1, 'Grandma arrives 3pm');
  draft = toggleItineraryStar(draft, 1, 'evening');
  draft = swapItinerarySlot(draft, 1, 'afternoon');
  const afternoon = draft.daysPlan[0]?.slots.afternoon.block.id;
  assert.ok(afternoon);
  saveItinerary(draft, storage);
  assert.equal(itineraryStorageKey('river'), 'uml-trip-itinerary:river');
  assert.equal(loadItinerary('ranch', storage), null);

  const loaded = loadItinerary('river', storage);
  assert.ok(loaded);
  assert.equal(loaded.house, 'river');
  assert.equal(loaded.season, 'winter');
  assert.equal(loaded.vibe, 'ski_powder');
  assert.equal(loaded.days, 2);
  assert.equal(loaded.daysPlan[0]?.note, 'Grandma arrives 3pm');
  assert.equal(loaded.daysPlan[0]?.slots.evening.starred, true);
  assert.equal(loaded.daysPlan[0]?.slots.afternoon.block.id, afternoon);
  assert.equal(BANNED.test(loaded.text), false);

  const broken = memoryStorage({
    'uml-trip-itinerary:lindon': '{',
    'uml-trip-itinerary:ranch': JSON.stringify({ v: 1, house: 'river', season: 'winter', vibe: 'ski_powder', days: 2 }),
  });
  assert.equal(loadItinerary('lindon', broken), null);
  assert.equal(loadItinerary('ranch', broken), null);
  assert.equal(loadItinerary('river', null), null);
  assert.equal(loadItinerary('river', { getItem: () => { throw new Error('blocked'); } }), null);

  const throwing = {
    setItem: () => {
      throw new Error('full');
    },
  };
  assert.doesNotThrow(() => saveItinerary(draft, throwing));
  assert.doesNotThrow(() => saveItinerary(draft, null));
});

test('the studio source is print-ready and the engine stays free of the DOM', () => {
  assert.equal(/\blocalStorage\b|\bwindow\b|\bdocument\b/.test(lib), false);
  assert.match(ui, /data-bot="trip-itinerary-studio"/);
  assert.match(ui, /window\.print\(\)/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /localStorage/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /data-theme="snow"/);
  assert.match(ui, /trip-itinerary-print/);
  assert.match(ui, /trip-itinerary-copy/);
  assert.match(ui, /trip-itinerary-reset/);
  assert.match(ui, /trip-swap-/);
  assert.match(ui, /house\?: HouseId \| 'together'/);
  assert.equal(/book now|instantly book|pay now/i.test(ui), false);
  assert.equal(/\$\d/.test(ui), false);
  assert.equal(/\$\d/.test(lib), false);
  assert.equal(BANNED.test(SCHEDULE_TITLE + ITINERARY_HONESTY + SKI_OFF_SEASON_NOTE), false);

  const morning = alternativesFor({ house: 'ranch', season: 'winter', slot: 'morning' as SlotKind });
  assert.ok(morning.some((row) => row.pacing === 'Active' || row.pacing === 'Easy' || row.pacing === 'Signature'));
});
