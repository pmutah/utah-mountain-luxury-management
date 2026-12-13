import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseRules } from './house-rules.ts';
import { houseStay } from './house-stay.ts';
import {
  addChecklistItem,
  alreadyAtHouse,
  buildChecklist,
  checklistShareUrl,
  claimItem,
  decodeChecklistHash,
  encodeChecklistHash,
  filterChecklist,
  formatGroupSummary,
  removeChecklistItem,
  sanitizeChecklistText,
  setChecklistCategory,
  toggleClaimed,
  togglePacked,
  type ChecklistHouse,
  type ChecklistItem,
  type ChecklistSeason,
  type ChecklistState,
} from './group-checklist.ts';
import type { HouseId } from './market/types.ts';

const FORBIDDEN =
  /door\s*codes?|wi-?fi|passwords?|\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b|book\s+now|instantly\s+book|pay\s+now|\$\s?\d/i;

const HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;

function amenityLines(house: HouseId): string[] {
  return houseProfile(house).amenityGroups.flatMap((group) => group.items);
}

function guideBlob(house: HouseId): string {
  const stay = houseStay(house);
  const profile = houseProfile(house);
  return [
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.story,
    stay.arrival,
    stay.parking,
    ...stay.notes.map((note) => note.body),
    ...stay.nearby.flatMap((place) => [place.name, place.note]),
    ...houseRules(house).map((rule) => rule.text),
  ].join('\n');
}

function scopeOf(house: ChecklistHouse): HouseId[] {
  if (house === 'together') return ['ranch', 'river'];
  return [house];
}

function waiting(house: ChecklistHouse): ChecklistItem[] {
  return alreadyAtHouse(house).filter((item) => item.category === 'already-at-house');
}

function assertQuotes(item: ChecklistItem, houses: readonly HouseId[]) {
  assert.equal(FORBIDDEN.test(`${item.label}\n${item.note}\n${item.source ?? ''}`), false, item.id);
  if (item.category === 'already-at-house') {
    assert.ok(item.atHouse, item.id);
    assert.equal(item.label, item.source, item.id);
    assert.equal(amenityLines(item.atHouse).includes(item.source ?? ''), true, `${item.id} ${item.source}`);
  }
  const marker = 'guide: ';
  const at = item.note.indexOf(marker);
  if (at >= 0) {
    const quote = item.note.slice(at + marker.length).trim();
    assert.equal(
      houses.some((house) => guideBlob(house).includes(quote)),
      true,
      quote,
    );
  }
  for (const house of houses) {
    for (const line of amenityLines(house)) {
      if (!item.note.includes(line)) continue;
      assert.equal(amenityLines(house).includes(line), true);
    }
  }
}

test('already at the house quotes published amenities and stays house-specific', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const rows = waiting(house);
    assert.ok(rows.length > 0, house);
    for (const item of rows) {
      assertQuotes(item, [house]);
      assert.equal(item.atHouse, house);
      assert.equal(item.custom, false);
      assert.equal(item.claimed, false);
    }
  }

  const ranch = waiting('ranch');
  const river = waiting('river');
  const lindon = waiting('lindon');
  const together = waiting('together');

  const ranchPlay = amenityLines('ranch').find((line) => /pack/i.test(line) && /play/i.test(line));
  assert.equal(ranch.find((item) => item.id === 'wait-ranch-pack-n-play')?.label, ranchPlay);
  assert.equal(ranch.some((item) => item.label === 'High chair'), true);
  assert.equal(ranch.some((item) => /sauna|ev charger/i.test(item.label)), false);
  assert.equal(ranch.some((item) => /wi-?fi/i.test(item.label)), false);

  assert.equal(river.find((item) => item.id === 'wait-river-sauna')?.label, 'Barrel sauna');
  assert.equal(river.find((item) => item.id === 'wait-river-ev')?.label, 'Three EV chargers');
  assert.equal(river.find((item) => item.id === 'wait-river-hot-tub')?.source, 'Hot tub');
  assert.equal(river.some((item) => /high chair|pack/i.test(item.label)), false);

  assert.equal(lindon.some((item) => /sauna|ev charger|high chair|hot tub|pack/i.test(item.label)), false);
  assert.equal(lindon.some((item) => item.label === 'Barbecue grill'), true);
  assert.equal(lindon.some((item) => item.label === 'Coffee and tea station'), true);
  assert.equal(lindon.some((item) => /linens and towels/i.test(item.label)), false);

  assert.equal(together.some((item) => item.atHouse === 'ranch' && item.label === 'High chair'), true);
  assert.equal(together.some((item) => item.atHouse === 'river' && item.label === 'Barrel sauna'), true);
  assert.equal(together.some((item) => item.atHouse === 'river' && item.label === 'Three EV chargers'), true);
  assert.equal(together.some((item) => item.atHouse === 'ranch' && /sauna/i.test(item.label)), false);
  assert.equal(together.some((item) => item.atHouse === 'lindon'), false);

  const ranchTub = ranch.find((item) => item.id === 'wait-ranch-hot-tub');
  assert.match(ranchTub?.note ?? '', /Keep the hot tub cover on when it is not in use/);
  assert.equal(river.find((item) => item.id === 'wait-river-hot-tub')?.note ?? '', '');
});

test('season and house change what to bring without inventing house gear', () => {
  const winterRiver = buildChecklist({ house: 'river', season: 'winter' });
  const summerRiver = buildChecklist({ house: 'river', season: 'summer' });
  const winterRanch = buildChecklist({ house: 'ranch', season: 'winter' });
  const summerLindon = buildChecklist({ house: 'lindon', season: 'summer' });
  const winterLindon = buildChecklist({ house: 'lindon', season: 'winter' });
  const springRanch = buildChecklist({ house: 'ranch', season: 'spring' });

  assert.equal(winterRiver.items.some((item) => item.id === 'bring-cocoa'), true);
  assert.equal(winterRiver.items.some((item) => item.id === 'bring-base'), true);
  assert.equal(winterRiver.items.some((item) => item.id === 'bring-awd'), true);
  assert.match(winterRiver.items.find((item) => item.id === 'bring-awd')?.note ?? '', /AWD or 4WD with good tires from November to April/);
  assert.match(winterRiver.items.find((item) => item.id === 'bring-canyon-stock')?.note ?? '', /Stock up on groceries in Orem first/);
  assert.match(winterRiver.items.find((item) => item.id === 'bring-jackets')?.note ?? '', /wear life jackets on the water/);
  assert.equal(winterRiver.items.find((item) => item.id === 'bring-jackets')?.category, 'mountain-gear');
  assert.equal(winterRiver.items.some((item) => item.category === 'already-at-house' && /life jacket/i.test(item.label)), false);
  assert.equal(summerRiver.items.some((item) => item.id === 'bring-cocoa' || item.id === 'bring-base' || item.id === 'bring-awd'), false);
  assert.equal(summerRiver.items.some((item) => item.id === 'bring-sun'), true);
  assert.equal(summerRiver.items.some((item) => /barbecue/i.test(item.label)), false);

  assert.equal(winterRanch.items.some((item) => item.id === 'bring-awd'), false);
  assert.equal(winterRanch.items.some((item) => item.id === 'bring-canyon-stock'), false);
  assert.equal(winterRanch.items.some((item) => item.id === 'bring-jackets'), false);
  assert.equal(springRanch.items.some((item) => /sauna|ev charger|life jacket/i.test(item.label)), false);

  assert.equal(summerLindon.items.some((item) => item.id === 'bring-grill'), true);
  assert.match(summerLindon.items.find((item) => item.id === 'bring-grill')?.note ?? '', /Barbecue grill/);
  assert.equal(winterLindon.items.some((item) => item.id === 'bring-grill'), false);
  assert.equal(winterLindon.items.some((item) => /life jacket|sauna|AWD/i.test(`${item.label} ${item.note}`)), false);
  assert.match(summerLindon.items.find((item) => item.id === 'bring-swim')?.note ?? '', /Lindon Aquatics Center next door/);
  assert.equal(/hot tub|sauna/i.test(summerLindon.items.find((item) => item.id === 'bring-swim')?.note ?? ''), false);

  const together = buildChecklist({ house: 'together', season: 'winter' });
  assert.equal(together.items.some((item) => item.id === 'bring-park-river'), true);
  assert.equal(together.items.some((item) => item.id === 'bring-park-ranch'), true);
  assert.equal(together.items.some((item) => item.id === 'bring-park-lindon'), false);
  assert.equal(together.items.find((item) => item.id === 'bring-park-river')?.note, 'Parking for a crowd');
  assert.equal(together.items.find((item) => item.id === 'bring-jackets')?.atHouse, 'river');

  for (const house of HOUSES) {
    for (const season of SEASONS) {
      const state = buildChecklist({ house, season });
      for (const item of state.items) assertQuotes(item, scopeOf(house));
    }
  }
});

test('claim, toggle, and add leave the previous list untouched', () => {
  const base = buildChecklist({ house: 'ranch', season: 'fall' });
  const breakfast = 'bring-breakfast';
  const snapshot = JSON.stringify(base);

  assert.equal(claimItem(base, 'missing', 'Pierce'), base);
  assert.equal(claimItem(base, breakfast, '801-787-4722'), base);
  assert.equal(togglePacked(base, 'missing'), base);
  assert.equal(toggleClaimed(base, breakfast), base);
  assert.equal(addChecklistItem(base, { label: 'Barrel sauna', category: 'already-at-house' }), base);
  assert.equal(addChecklistItem(base, { label: 'Door code Wi-Fi password book now', category: 'groceries' }), base);
  assert.equal(removeChecklistItem(base, breakfast), base);
  assert.equal(JSON.stringify(base), snapshot);

  const claimed = claimItem(base, breakfast, '  Pierce  801-787-4722  ');
  assert.equal(JSON.stringify(base), snapshot);
  assert.equal(claimed.items.find((item) => item.id === breakfast)?.claimedBy, 'Pierce');
  assert.equal(claimed.items.find((item) => item.id === breakfast)?.claimed, true);
  assert.equal(base.items.find((item) => item.id === breakfast)?.claimed, false);

  const packed = togglePacked(claimed, breakfast);
  assert.equal(claimed.items.find((item) => item.id === breakfast)?.packed, false);
  assert.equal(packed.items.find((item) => item.id === breakfast)?.packed, true);
  const unpacked = togglePacked(packed, breakfast);
  assert.equal(unpacked.items.find((item) => item.id === breakfast)?.packed, false);

  const released = toggleClaimed(packed, breakfast);
  assert.equal(packed.items.find((item) => item.id === breakfast)?.claimed, true);
  assert.equal(released.items.find((item) => item.id === breakfast)?.claimed, false);
  assert.equal(released.items.find((item) => item.id === breakfast)?.claimedBy, 'Pierce');

  const added = addChecklistItem(base, { label: "S'mores kit", category: 'groceries', household: 'Louw' });
  assert.notEqual(added, base);
  const custom = added.items.find((item) => item.custom);
  assert.equal(custom?.label, "S'mores kit");
  assert.equal(custom?.claimedBy, 'Louw');
  assert.equal(custom?.category, 'groceries');
  const removed = removeChecklistItem(added, custom?.id ?? '');
  assert.equal(removed.items.some((item) => item.custom), false);
  assert.equal(added.items.some((item) => item.custom), true);

  assert.equal(sanitizeChecklistText('Pierce 801-787-4722'), 'Pierce');
  assert.equal(sanitizeChecklistText('Door code 1234'), '');
});

test('hash round-trips claims, custom rows, and a damaged extra segment', () => {
  const base = buildChecklist({ house: 'ranch', season: 'fall', category: 'groceries' });
  const claimed = claimItem(base, 'bring-breakfast', 'Pierce');
  const packed = togglePacked(claimed, 'bring-cider');
  const released = toggleClaimed(claimItem(packed, 'bring-coffee', 'Ada'), 'bring-coffee');
  const dirty = addChecklistItem(setChecklistCategory(released, 'carpool'), {
    label: 'Pie',
    category: 'carpool',
    household: 'Louw',
  });
  const hash = encodeChecklistHash(dirty);
  assert.equal(hash.startsWith('#'), false);
  assert.equal(hash.startsWith('gc1.'), true);
  assert.equal(hash.includes('h=a'), true);
  assert.equal(hash.includes('s=f'), true);
  assert.equal(hash.includes('f=o'), true);

  const back = decodeChecklistHash(`#${hash}`);
  assert.equal(encodeChecklistHash(back), hash);
  assert.equal(back.house, 'ranch');
  assert.equal(back.season, 'fall');
  assert.equal(back.category, 'carpool');
  assert.equal(back.items.find((item) => item.id === 'bring-breakfast')?.claimedBy, 'Pierce');
  assert.equal(back.items.find((item) => item.id === 'bring-breakfast')?.packed, false);
  assert.equal(back.items.find((item) => item.id === 'bring-cider')?.packed, true);
  assert.equal(back.items.find((item) => item.id === 'bring-coffee')?.claimed, false);
  assert.equal(back.items.find((item) => item.id === 'bring-coffee')?.claimedBy, 'Ada');
  assert.equal(back.items.some((item) => item.label === 'Pie' && item.claimedBy === 'Louw' && item.custom), true);
  assert.equal(back.items.some((item) => item.category === 'already-at-house' && item.label === 'High chair'), true);

  const url = checklistShareUrl(dirty, 'https://utahmountainluxury.com/houses/#/river');
  assert.equal(url, `https://utahmountainluxury.com/houses/#${hash}`);
  assert.equal(encodeChecklistHash(decodeChecklistHash(url.split('#')[1] ?? '')), hash);

  const rescued = decodeChecklistHash(`${hash}~not-valid`);
  assert.equal(rescued.items.some((item) => item.label === 'Pie' && item.claimedBy === 'Louw'), true);
  assert.equal(encodeChecklistHash(decodeChecklistHash(encodeChecklistHash(rescued))), encodeChecklistHash(rescued));
});

test('malformed hashes fall back to a usable list', () => {
  const samples = [
    '',
    '#',
    '%%%',
    '#/river/build',
    'gc1',
    'gc1.',
    'gc1.h',
    'gc1.h=',
    'gc1.h=r&',
    'gc1.h=r&=w',
    'gc1.h=r&h=a',
    'gc1.h=r&s=w&k=%E0%A4%A',
    'gc1.h=zzz&s=zzz&f=zzz&k=nope*9*x&x=bad',
    'gc1.h=t&s=u&f=h&k=missing*b*Pierce~wait-river-sauna*Z*Nope&x=%%%*g*%ZZ*b*',
  ];
  for (const sample of samples) {
    let decoded: ChecklistState | undefined;
    assert.doesNotThrow(() => {
      decoded = decodeChecklistHash(sample);
    });
    assert.equal(decoded?.version, 1, sample);
    assert.ok((decoded?.items.length ?? 0) > 0, sample);
    const text = formatGroupSummary(decoded as ChecklistState);
    assert.match(text, /Already waiting at the house/, sample);
    assert.equal(FORBIDDEN.test(text), false, sample);
  }

  const junk = decodeChecklistHash('gc1.h=nope&s=nope&k=missing.b.X');
  assert.equal(junk.house, 'river');
  assert.equal(junk.season, 'winter');
  assert.equal(junk.items.some((item) => item.label === 'Barrel sauna'), true);

  const kept = decodeChecklistHash('gc1.h=l&s=u&f=zzz&k=not-a-row');
  assert.equal(kept.house, 'lindon');
  assert.equal(kept.season, 'summer');
  assert.equal(kept.category, 'all');
  assert.equal(kept.items.some((item) => item.label === 'Barbecue grill'), true);
  assert.equal(kept.items.some((item) => /sauna/i.test(item.label)), false);
});

test('family text has no prices, secrets, phones, or booking language', () => {
  for (const house of HOUSES) {
    for (const season of SEASONS) {
      const state = buildChecklist({ house, season });
      const text = formatGroupSummary(state);
      assert.equal(FORBIDDEN.test(text), false, `${house} ${season}`);
      assert.equal(text.includes('$'), false, `${house} ${season}`);
      assert.match(text, /Pass this note in the family thread/);
      assert.doesNotMatch(text, /book now|instantly book|pay now/i);
    }
  }

  const riverWinter = formatGroupSummary(buildChecklist({ house: 'river', season: 'winter' }));
  const ranchWinter = formatGroupSummary(buildChecklist({ house: 'ranch', season: 'winter' }));
  const lindonSummer = formatGroupSummary(buildChecklist({ house: 'lindon', season: 'summer' }));
  assert.match(riverWinter, /Three EV chargers/);
  assert.match(riverWinter, /Barrel sauna/);
  assert.match(riverWinter, /AWD or 4WD with good tires from November to April/);
  assert.doesNotMatch(riverWinter, /High chair|Pack ’n play/);
  assert.match(ranchWinter, /High chair/);
  assert.match(ranchWinter, /Pack ’n play/);
  assert.doesNotMatch(ranchWinter, /Barrel sauna|Three EV chargers|AWD or 4WD|Stock up on groceries in Orem/);
  assert.match(lindonSummer, /Barbecue grill/);
  assert.doesNotMatch(lindonSummer, /Barrel sauna|Three EV chargers|High chair|life jackets/i);

  const base = buildChecklist({ house: 'river', season: 'spring' });
  const nasty = addChecklistItem(base, {
    label: 'Door code 1234 Wi-Fi password $400 call 801-787-4722 book now instantly book pay now',
    category: 'groceries',
  });
  assert.equal(nasty, base);
  const named = claimItem(base, 'bring-breakfast', 'Pierce 801-787-4722 door code $20');
  const text = formatGroupSummary(named);
  assert.equal(FORBIDDEN.test(text), false);
  assert.equal(text.includes('$'), false);
  assert.match(text, /Pierce/);
  assert.doesNotMatch(text, /801/);
});

test('filters do not mutate the list', () => {
  const winter = buildChecklist({ house: 'river', season: 'winter' });
  const claimed = claimItem(winter, 'bring-cocoa', 'Pierce');
  const snapshot = JSON.stringify(claimed);
  const summer = filterChecklist(claimed, { season: 'summer' });
  const cars = filterChecklist(claimed, { category: 'carpool' });
  const ranch = filterChecklist(claimed, { house: 'ranch' });
  assert.equal(JSON.stringify(claimed), snapshot);
  assert.equal(summer.some((item) => item.id === 'bring-cocoa'), false);
  assert.equal(claimed.items.some((item) => item.id === 'bring-cocoa' && item.claimedBy === 'Pierce'), true);
  assert.ok(cars.length > 0);
  assert.equal(cars.every((item) => item.category === 'carpool'), true);
  assert.equal(ranch.some((item) => item.label === 'High chair'), true);
  assert.equal(ranch.some((item) => item.label === 'Barrel sauna'), false);
  assert.equal(claimed.house, 'river');
});

test('studio source keeps the checklist root and theme tokens', () => {
  const studio = readFileSync(new URL('../components/GroupChecklistStudio.tsx', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('./group-checklist.ts', import.meta.url), 'utf8');
  assert.match(studio, /data-bot="group-checklist-studio"/);
  assert.match(studio, /data-bot="group-checklist-waiting"/);
  assert.match(studio, /data-bot="group-checklist-copy-link"/);
  assert.match(studio, /data-bot="group-checklist-copy-text"/);
  assert.match(studio, /--uml-ink/);
  assert.match(studio, /--uml-gold/);
  assert.match(studio, /--uml-card/);
  assert.match(studio, /data-theme="snow"/);
  assert.doesNotMatch(studio, /\$\s?\d/);
  assert.doesNotMatch(studio, /book now|instantly book|door code|wi-?fi|801-\d{3}/i);
  assert.match(lib, /encodeChecklistHash/);
  assert.match(lib, /decodeChecklistHash/);
  assert.doesNotMatch(lib, /801-\d{3}-\d{4}/);
});
