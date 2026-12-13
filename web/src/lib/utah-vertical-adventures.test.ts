import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { UtahVerticalAdventuresGuide } from '../components/UtahVerticalAdventuresGuide.tsx';
import {
  BEGINNER_GUIDANCE,
  CHALK_BELAY_NOTE,
  DEFAULT_PARTICIPANTS,
  DISCIPLINE_DETAIL,
  DISCIPLINE_LABEL,
  SEASON_COPY,
  UTAH_VERTICAL_SPOTS,
  VERTICAL_COPY_LABEL,
  VERTICAL_DECK,
  VERTICAL_DISCIPLINES,
  VERTICAL_DISCIPLINE_MODES,
  VERTICAL_GUIDE_HEADING,
  VERTICAL_HOUSE_LABEL,
  VERTICAL_HOUSE_TITLE,
  VERTICAL_PACK_NOTE,
  VERTICAL_RESET_LABEL,
  VERTICAL_SAFETY_NOTICE,
  VERTICAL_SEASONS,
  VERTICAL_STORAGE_PREFIX,
  BEGINNER_TOGGLE_HINT,
  buildVerticalReadinessPlan,
  defaultVerticalState,
  formatVerticalAdventureSheet,
  houseVerticalIntro,
  houseVerticalStaging,
  loadVerticalPlan,
  maxParticipants,
  monthToVerticalSeason,
  orderedVerticalSpots,
  resetVerticalPlan,
  saveVerticalPlan,
  scrubVerticalNote,
  verticalMapsSearchUrl,
  verticalStorageKey,
  type VerticalHouseScope,
  type VerticalStorage,
} from './utah-vertical-adventures.ts';

const LIB_SOURCE = readFileSync(fileURLToPath(new URL('./utah-vertical-adventures.ts', import.meta.url)), 'utf8');
const UI_SOURCE = readFileSync(fileURLToPath(new URL('../components/UtahVerticalAdventuresGuide.tsx', import.meta.url)), 'utf8');

const CLOCK = /\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b\d{1,2}\s*(?:am|pm)\b|\bopen\s+(?:daily|from|until|at)\b|\bcloses?\s+at\b/i;
const CALENDAR =
  /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|(?<!\/)\b20\d{2}\b(?!\/)/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b(?:801|435)[-.\s]\d{3}\b|\+\d{10,15}\b/;
const PRICE = /\$|\b(?:dollars|usd)\b/i;
const RATING = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
const BOOKING = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
const SECRET = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
const ADDRESS = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;

const ABSENT: Record<VerticalHouseScope, RegExp> = {
  river: /fenced yard|pool table|arcade|casita|pergola|covered porch|barbecue grill|stone fireplace|game room/i,
  ranch: /barrel sauna|\bsauna\b|septic|ev charger|riverfront|heated game garage|main lodge|covered porch|barbecue grill/i,
  lindon: /hot tub|\bsauna\b|septic|ev charger|game room|pergola|casita|game garage|main lodge/i,
  together: /covered porch|barbecue grill|stone fireplace/i,
};

const PRESENT: Record<VerticalHouseScope, RegExp> = {
  river: /heated game garage/i,
  ranch: /fenced yard/i,
  lindon: /barbecue grill/i,
  together: /heated game garage/i,
};

function memoryStore(): VerticalStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function corpusFor(house: VerticalHouseScope): string {
  return [
    VERTICAL_HOUSE_LABEL[house],
    VERTICAL_HOUSE_TITLE[house],
    houseVerticalIntro(house),
    houseVerticalStaging(house),
    VERTICAL_SAFETY_NOTICE,
    VERTICAL_DECK,
    VERTICAL_PACK_NOTE,
    CHALK_BELAY_NOTE,
    BEGINNER_GUIDANCE,
    BEGINNER_TOGGLE_HINT,
    VERTICAL_GUIDE_HEADING,
    VERTICAL_COPY_LABEL,
    VERTICAL_RESET_LABEL,
    ...VERTICAL_SEASONS.flatMap((id) => [SEASON_COPY[id].label, SEASON_COPY[id].detail]),
    ...VERTICAL_DISCIPLINES.flatMap((id) => [DISCIPLINE_LABEL[id], DISCIPLINE_DETAIL[id]]),
    ...UTAH_VERTICAL_SPOTS.flatMap((spot) => [spot.name, spot.area, spot.tag, spot.cue, spot.mapsQuery, spot.mapsUrl]),
    formatVerticalAdventureSheet(defaultVerticalState(house, 8)),
    formatVerticalAdventureSheet(defaultVerticalState(house, 4)),
    formatVerticalAdventureSheet(defaultVerticalState(house, 1)),
    formatVerticalAdventureSheet({
      house,
      participants: 6,
      includeBeginners: true,
      season: 'summer',
      discipline: 'zipline_ropes',
      spotIds: ['sundance-ziptour', 'valley-gyms'],
      note: 'Chalk in the pack.',
    }),
  ].join('\n');
}

function guardProblems(text: string): string[] {
  const problems: string[] = [];
  if (PRICE.test(text)) problems.push('price');
  if (PHONE.test(text)) problems.push('phone');
  if (CLOCK.test(text)) problems.push('clock');
  if (CALENDAR.test(text)) problems.push('calendar');
  if (RATING.test(text)) problems.push('rating');
  if (BOOKING.test(text)) problems.push('booking');
  if (SECRET.test(text)) problems.push('secret');
  if (ADDRESS.test(text)) problems.push('address');
  return problems;
}

function renderHouse(house: VerticalHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahVerticalAdventuresGuide, { house, month }));
}

test('monthToVerticalSeason maps summer, shoulder, winter, and falls back', () => {
  for (const month of [6, 7, 8]) assert.equal(monthToVerticalSeason(month), 'summer', `month ${month}`);
  for (const month of [4, 5, 9, 10]) assert.equal(monthToVerticalSeason(month), 'shoulder', `month ${month}`);
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToVerticalSeason(month), 'winter', `month ${month}`);
  assert.equal(monthToVerticalSeason(4), 'shoulder');
  assert.equal(monthToVerticalSeason(3), 'winter');
  assert.equal(monthToVerticalSeason(11), 'winter');
  assert.equal(monthToVerticalSeason(), 'summer');
  assert.equal(monthToVerticalSeason(undefined), 'summer');
  assert.equal(monthToVerticalSeason(0), 'summer');
  assert.equal(monthToVerticalSeason(13), 'summer');
  assert.equal(monthToVerticalSeason(6.5), 'summer');
  assert.equal(monthToVerticalSeason(Number.NaN), 'summer');
  assert.equal(monthToVerticalSeason(Number.POSITIVE_INFINITY), 'summer');
});

test('readiness clamps to published sleeps, scales shoes one to one, and guides beginners', () => {
  assert.match(LIB_SOURCE, /import \{ SLEEPS, SLEEPS_TOGETHER \} from '\.\/house-stay'/);
  assert.equal(maxParticipants('river'), SLEEPS.river);
  assert.equal(maxParticipants('ranch'), SLEEPS.ranch);
  assert.equal(maxParticipants('lindon'), SLEEPS.lindon);
  assert.equal(maxParticipants('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.ok(SLEEPS_TOGETHER < SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const cap = maxParticipants(house);
    const low = buildVerticalReadinessPlan(house, 0, 'summer', false);
    assert.equal(low.participants, 1);
    assert.equal(low.shoes, 1);
    assert.equal(low.waterBottles, 2);
    assert.equal(buildVerticalReadinessPlan(house, -4, 'summer', false).participants, 1);
    assert.equal(buildVerticalReadinessPlan(house, Number.NaN, 'summer', false).participants, 1);
    const topped = buildVerticalReadinessPlan(house, cap + SLEEPS.lindon, 'winter', false);
    assert.equal(topped.participants, cap);
    assert.equal(topped.shoes, cap);
    assert.equal(topped.waterBottles, cap * 2);
    assert.equal(topped.layers, cap);
    assert.equal(topped.maxParticipants, cap);
    assert.equal(topped.beginnerGuidance, '');
  }

  for (let participants = 1; participants <= SLEEPS.lindon; participants += 1) {
    const plan = buildVerticalReadinessPlan('lindon', participants, 'shoulder', false);
    assert.equal(plan.shoes, participants);
    assert.equal(plan.layers, participants);
    assert.equal(plan.waterBottles, participants * 2);
    assert.equal(plan.vehicles, Math.max(1, Math.ceil(participants / 4)));
  }

  const together = buildVerticalReadinessPlan('together', SLEEPS_TOGETHER + SLEEPS.lindon, 'summer', true);
  assert.equal(together.participants, SLEEPS_TOGETHER);
  assert.equal(together.shoes, SLEEPS_TOGETHER);
  assert.equal(together.waterBottles, SLEEPS_TOGETHER * 2);
  assert.equal(together.maxParticipants, SLEEPS_TOGETHER);
  assert.equal(together.includeBeginners, true);
  assert.match(together.beginnerGuidance, /guided ziplines/i);
  assert.match(together.beginnerGuidance, /auto-belay/i);
  assert.match(together.beginnerGuidance, /certified local guides/i);
  assert.match(together.beginnerGuidance, /unguided canyon crags/i);
  assert.equal(together.beginnerGuidance, BEGINNER_GUIDANCE);

  const quiet = buildVerticalReadinessPlan('ranch', 6, 'shoulder', false);
  assert.equal(quiet.includeBeginners, false);
  assert.equal(quiet.beginnerGuidance, '');
  assert.equal(quiet.shoes, 6);
  assert.equal(quiet.waterBottles, 12);
  assert.equal(quiet.vehicles, 2);
  assert.equal(buildVerticalReadinessPlan('river', 4, 'monsoon', false).season, 'summer');
  assert.equal(buildVerticalReadinessPlan('river', 4, 'winter', 'yes').includeBeginners, false);
});

test('house staging and recovery cues do not leak another house amenity', () => {
  assert.match(houseVerticalStaging('river'), /heated game garage/);
  assert.match(houseVerticalStaging('river'), /barrel sauna/);
  assert.match(houseVerticalStaging('river'), /hot tub/);
  assert.match(houseVerticalStaging('river'), /Main Lodge/);
  assert.match(houseVerticalStaging('river'), /Rec Wing/);
  assert.match(houseVerticalStaging('river'), /Sundance/);
  assert.match(houseVerticalStaging('river'), /Deer Creek/);
  assert.match(houseVerticalStaging('ranch'), /fenced yard/);
  assert.match(houseVerticalStaging('ranch'), /casita/);
  assert.match(houseVerticalStaging('ranch'), /pergola hot tub/);
  assert.match(houseVerticalStaging('ranch'), /pool table/);
  assert.match(houseVerticalStaging('ranch'), /arcade/);
  assert.match(houseVerticalStaging('ranch'), /American Fork Canyon/);
  assert.match(houseVerticalStaging('ranch'), /Lindon foothills/);
  assert.doesNotMatch(houseVerticalStaging('ranch'), /Lindon House/);
  assert.match(houseVerticalStaging('lindon'), /fenced yard/);
  assert.match(houseVerticalStaging('lindon'), /covered porch/);
  assert.match(houseVerticalStaging('lindon'), /stone fireplace/);
  assert.match(houseVerticalStaging('lindon'), /barbecue grill/);
  assert.match(houseVerticalStaging('lindon'), /American Fork Canyon/);
  assert.match(houseVerticalStaging('lindon'), /Rock Canyon/);
  assert.match(houseVerticalStaging('together'), /Lindon House is not part of this stay/);
  assert.match(houseVerticalStaging('together'), /Sundance/);
  assert.match(houseVerticalStaging('together'), /Deer Creek/);
  assert.match(houseVerticalStaging('together'), /American Fork Canyon/);
  assert.match(houseVerticalStaging('together'), /heated game garage/);
  assert.match(houseVerticalStaging('together'), /barrel sauna/);
  assert.match(houseVerticalStaging('together'), /fenced yard/);
  assert.match(houseVerticalStaging('together'), /pergola hot tub/);
  assert.match(houseVerticalStaging('together'), /casita/);
  assert.match(houseVerticalStaging('together'), /pool table/);
  assert.doesNotMatch(houseVerticalIntro('together'), /Lindon House/);

  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    assert.doesNotMatch(houseVerticalStaging(house), ABSENT[house], house);
    assert.match(houseVerticalStaging(house), PRESENT[house], house);
    const html = renderHouse(house, 7);
    assert.doesNotMatch(html, ABSENT[house], `${house} render`);
    assert.match(html, PRESENT[house], `${house} render`);
  }
});

test('catalog, sheets, and renders stay free of phones, prices, hours, dates, ratings, and booking language', () => {
  assert.equal(UTAH_VERTICAL_SPOTS.length, 6);
  assert.equal(new Set(UTAH_VERTICAL_SPOTS.map((spot) => spot.id)).size, UTAH_VERTICAL_SPOTS.length);
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const problems = guardProblems(corpusFor(house));
    assert.deepEqual(problems, [], `${house} corpus: ${problems.join(',')}`);
    const html = renderHouse(house, 8);
    const htmlProblems = guardProblems(html);
    assert.deepEqual(htmlProblems, [], `${house} html: ${htmlProblems.join(',')}`);
  }
  assert.doesNotMatch(UI_SOURCE, BOOKING);
  assert.doesNotMatch(UI_SOURCE, PHONE);
  assert.doesNotMatch(UI_SOURCE, SECRET);
});

test('guided-safety, lightning, helmet, and Sunday notice is in every render and every sheet', () => {
  assert.match(VERTICAL_SAFETY_NOTICE, /height/i);
  assert.match(VERTICAL_SAFETY_NOTICE, /weight/i);
  assert.match(VERTICAL_SAFETY_NOTICE, /lightning/i);
  assert.match(VERTICAL_SAFETY_NOTICE, /helmet/i);
  assert.match(VERTICAL_SAFETY_NOTICE, /Sunday/);
  assert.match(VERTICAL_SAFETY_NOTICE, /closed-toe/i);
  assert.match(VERTICAL_SAFETY_NOTICE, /trained belayers/i);
  assert.match(VERTICAL_SAFETY_NOTICE, /local guides/i);
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    for (const month of [1, 4, 8, 10, 12]) {
      const html = renderHouse(house, month);
      assert.equal(html.includes(VERTICAL_SAFETY_NOTICE), true, `${house} ${month} render`);
      assert.match(html, /lightning/i);
      assert.match(html, /helmet/i);
      assert.match(html, /Sunday/);
      const sheet = formatVerticalAdventureSheet(defaultVerticalState(house, month));
      assert.equal(sheet.includes(VERTICAL_SAFETY_NOTICE), true, `${house} ${month} sheet`);
      assert.match(sheet, /lightning/i);
      assert.match(sheet, /helmet/i);
      assert.match(sheet, /Sunday/);
      assert.equal(sheet.includes(houseVerticalStaging(house)), true);
    }
  }
  assert.equal(formatVerticalAdventureSheet().includes(VERTICAL_SAFETY_NOTICE), true);
  assert.match(SEASON_COPY.summer.detail, /lightning/i);
  assert.match(SEASON_COPY.winter.detail, /closed for the season/i);
  assert.match(SEASON_COPY.shoulder.detail, /crisp friction/i);
});

test('Google Maps search links are valid and carry no phone, address, or price', () => {
  for (const spot of UTAH_VERTICAL_SPOTS) {
    const url = new URL(spot.mapsUrl);
    assert.equal(`${url.origin}${url.pathname}`, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), spot.mapsQuery);
    assert.equal(spot.mapsUrl, verticalMapsSearchUrl(spot.mapsQuery));
    assert.equal(spot.mapsUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.equal(guardProblems(`${spot.mapsQuery}\n${spot.mapsUrl}\n${spot.cue}`).join(','), '');
    assert.equal((VERTICAL_DISCIPLINE_MODES as readonly string[]).includes(spot.discipline), true);
  }
  assert.deepEqual(
    UTAH_VERTICAL_SPOTS.filter((spot) => spot.discipline === 'zipline_ropes').map((spot) => spot.id),
    ['sundance-ziptour', 'deer-creek-ropes'],
  );
  assert.deepEqual(
    UTAH_VERTICAL_SPOTS.filter((spot) => spot.discipline === 'indoor_gym').map((spot) => spot.id),
    ['valley-gyms'],
  );
  assert.equal(orderedVerticalSpots('river', 'all')[0]?.id, 'sundance-ziptour');
  assert.equal(orderedVerticalSpots('ranch', 'all')[0]?.id, 'af-canyon');
  assert.equal(orderedVerticalSpots('lindon', 'all')[0]?.id, 'af-canyon');
  assert.equal(orderedVerticalSpots('together', 'all')[0]?.id, 'sundance-ziptour');
  const html = renderHouse('together', 7);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\//);
});

test('scrubVerticalNote strips phones, prices, codes, booking words, and wrong-house amenities', () => {
  const dirty =
    'Meet Ada at ada@example.com or 801-555-0199 or (801) 555-0100 or 801.555.0110 or +18015550120. Fee is $48 and 25 dollars and USD 15. Door code 4455. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge. A 5 star rating and rated 4.8.';
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const clean = scrubVerticalNote(house, dirty);
    assert.equal(guardProblems(clean).join(','), '', house);
    assert.doesNotMatch(clean, /ada@example|alpine|4455|star|rated/i);
    assert.equal(scrubVerticalNote(house, clean), clean);
  }

  assert.equal(scrubVerticalNote('river', 'Lay the ropes in the pack after breakfast.'), 'Lay the ropes in the pack after breakfast.');
  assert.match(scrubVerticalNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /barrel sauna/i);
  assert.match(scrubVerticalNote('river', 'Warm up in the barrel sauna and the heated game garage.'), /heated game garage/i);
  assert.doesNotMatch(scrubVerticalNote('river', 'Dry gear on the fenced yard by the pool table and arcade.'), /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(scrubVerticalNote('river', 'The game room is downstairs.'), /game room/i);
  assert.match(scrubVerticalNote('ranch', 'Dry gear on the fenced yard, then the pergola hot tub.'), /fenced yard/i);
  assert.match(scrubVerticalNote('ranch', 'The arcade stays dry.'), /arcade/i);
  assert.doesNotMatch(
    scrubVerticalNote('ranch', 'Warm up in the barrel sauna on the riverfront. The EV charger and the septic are not here.'),
    /sauna|riverfront|ev charger|septic/i,
  );
  assert.doesNotMatch(scrubVerticalNote('ranch', 'Sleep at the Lindon House.'), /Lindon House/i);
  assert.doesNotMatch(scrubVerticalNote('lindon', 'Then the hot tub and the barrel sauna and the game room.'), /hot tub|sauna|game room/i);
  assert.match(scrubVerticalNote('lindon', 'Dry shoes on the covered porch.'), /covered porch/i);
  assert.match(scrubVerticalNote('lindon', 'Recover by the stone fireplace and the barbecue grill.'), /stone fireplace/i);
  assert.match(scrubVerticalNote('lindon', 'Recover by the stone fireplace and the barbecue grill.'), /barbecue grill/i);
  assert.match(scrubVerticalNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /heated game garage/i);
  assert.match(scrubVerticalNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /barrel sauna/i);
  assert.match(scrubVerticalNote('together', 'Use the heated game garage, the barrel sauna, and the fenced yard.'), /fenced yard/i);
  assert.match(scrubVerticalNote('together', 'The pool table stays inside.'), /pool table/i);
  assert.doesNotMatch(
    scrubVerticalNote('together', 'Wait on the covered porch at the Lindon House, then the barbecue grill by the stone fireplace.'),
    /covered porch|lindon house|barbecue|stone fireplace/i,
  );
  assert.equal(scrubVerticalNote('river', 12), '');
  assert.equal(scrubVerticalNote('river', 'Book now.', 0), '');
});

test('plans persist per house, survive corrupt JSON, and reset one house only', () => {
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    assert.equal(verticalStorageKey(house), `${VERTICAL_STORAGE_PREFIX}:${house}`);
  }
  assert.equal(verticalStorageKey('nope'), `${VERTICAL_STORAGE_PREFIX}:together`);

  const store = memoryStore();
  const river = saveVerticalPlan(store, {
    house: 'river',
    spotIds: ['sundance-ziptour', 'not-a-spot', 'sundance-ziptour'],
    participants: SLEEPS.river + SLEEPS.lindon,
    includeBeginners: true,
    discipline: 'zipline_ropes',
    season: 'winter',
    note: 'Fee $48. Call 801-555-0199. Book now. Fenced yard.',
  });
  assert.equal(river.participants, SLEEPS.river);
  assert.equal(river.includeBeginners, true);
  assert.deepEqual(river.spotIds, ['sundance-ziptour']);
  assert.equal(river.discipline, 'zipline_ropes');
  assert.equal(river.season, 'winter');
  assert.doesNotMatch(river.note, /fenced yard|book now|801/i);
  assert.equal(river.note.includes('$'), false);

  saveVerticalPlan(store, {
    house: 'ranch',
    spotIds: ['af-canyon'],
    participants: 3,
    includeBeginners: false,
    season: 'shoulder',
    discipline: 'outdoor_crag',
    note: 'Canyon morning.',
  });
  const rawRiver = store.getItem(`${VERTICAL_STORAGE_PREFIX}:river`);
  assert.equal(typeof rawRiver, 'string');
  assert.equal(rawRiver?.includes('sundance-ziptour'), true);
  assert.equal(rawRiver?.includes('$'), false);
  assert.doesNotMatch(rawRiver ?? '', PHONE);
  assert.equal(store.getItem(`${VERTICAL_STORAGE_PREFIX}:lindon`), null);
  assert.equal(store.getItem(`${VERTICAL_STORAGE_PREFIX}:together`), null);

  const loadedRiver = loadVerticalPlan(store, 'river', 8);
  assert.equal(loadedRiver.saved, true);
  assert.equal(loadedRiver.state.season, 'winter');
  assert.equal(loadedRiver.state.includeBeginners, true);
  assert.equal(loadedRiver.state.discipline, 'zipline_ropes');
  const loadedRanch = loadVerticalPlan(store, 'ranch', 8);
  assert.equal(loadedRanch.saved, true);
  assert.deepEqual(loadedRanch.state.spotIds, ['af-canyon']);
  assert.equal(loadedRanch.state.note, 'Canyon morning.');
  assert.equal(loadedRanch.state.season, 'shoulder');
  assert.equal(loadedRanch.state.includeBeginners, false);
  assert.equal(loadedRanch.state.discipline, 'outdoor_crag');

  store.setItem(`${VERTICAL_STORAGE_PREFIX}:lindon`, '{');
  assert.equal(loadVerticalPlan(store, 'lindon', 4).saved, false);
  assert.deepEqual(loadVerticalPlan(store, 'lindon', 4).state.spotIds, []);
  assert.equal(loadVerticalPlan(store, 'lindon', 4).state.season, 'shoulder');
  store.setItem(`${VERTICAL_STORAGE_PREFIX}:lindon`, 'null');
  assert.equal(loadVerticalPlan(store, 'lindon', 9).saved, false);
  store.setItem(`${VERTICAL_STORAGE_PREFIX}:lindon`, '[]');
  assert.equal(loadVerticalPlan(store, 'lindon', 9).saved, false);
  store.setItem(
    `${VERTICAL_STORAGE_PREFIX}:lindon`,
    JSON.stringify({ v: 1, house: 'ranch', spotIds: ['af-canyon'], note: 'wrong house' }),
  );
  assert.equal(loadVerticalPlan(store, 'lindon', 3).saved, false);
  assert.equal(loadVerticalPlan(store, 'lindon', 3).state.house, 'lindon');
  assert.equal(loadVerticalPlan(store, 'lindon', 3).state.season, 'winter');
  store.setItem(`${VERTICAL_STORAGE_PREFIX}:lindon`, JSON.stringify({ v: 2, house: 'lindon', spotIds: ['af-canyon'] }));
  assert.equal(loadVerticalPlan(store, 'lindon', 11).saved, false);
  assert.equal(loadVerticalPlan(store, 'lindon', 11).state.season, 'winter');
  store.setItem(`${VERTICAL_STORAGE_PREFIX}:lindon`, 'x'.repeat(20001));
  assert.equal(loadVerticalPlan(store, 'lindon', 7).saved, false);
  assert.equal(loadVerticalPlan(store, 'river', 8).saved, true);

  const reset = resetVerticalPlan(store, 'river', 4);
  assert.equal(store.getItem(`${VERTICAL_STORAGE_PREFIX}:river`), null);
  assert.equal(reset.house, 'river');
  assert.equal(reset.season, 'shoulder');
  assert.equal(reset.includeBeginners, false);
  assert.deepEqual(reset.spotIds, []);
  assert.equal(store.getItem(`${VERTICAL_STORAGE_PREFIX}:ranch`)?.includes('af-canyon'), true);
  assert.equal(loadVerticalPlan(store, 'ranch', 1).state.season, 'shoulder');

  const blocked: VerticalStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadVerticalPlan(blocked, 'ranch', 8).saved, false);
  assert.equal(saveVerticalPlan(blocked, { house: 'ranch', participants: 2 }).participants, 2);
  assert.equal(resetVerticalPlan(blocked, 'ranch', 1).season, 'winter');
  assert.equal(saveVerticalPlan(null, { house: 'lindon', participants: 3 }).participants, 3);
});

test('plain-text adventure sheet reflects saved spots, participants, beginner flag, and season', () => {
  const sheet = formatVerticalAdventureSheet({
    house: 'river',
    spotIds: ['bridal-veil-ice', 'sundance-ziptour'],
    participants: 6,
    includeBeginners: true,
    discipline: 'zipline_ropes',
    season: 'summer',
    note: 'Call 801-555-0199. Book now. Door code 4455. Wi-Fi password alpine. Fenced yard after.',
  });
  assert.match(sheet, /Utah Mountain Vertical Adventures/);
  assert.match(sheet, /House: Provo Canyon River House/);
  assert.match(sheet, /Season: Summer/);
  assert.match(sheet, /Participants: 6/);
  assert.match(sheet, /Beginner safety: on/);
  assert.match(sheet, new RegExp(BEGINNER_GUIDANCE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(sheet, new RegExp(`Overnight cap: ${SLEEPS.river}`));
  assert.match(sheet, /Closed-toe athletic shoes: 6/);
  assert.match(sheet, /Water bottles: 12/);
  assert.match(sheet, /two per person in dry mountain air/);
  assert.match(sheet, /Sun and wind layers: 6/);
  assert.match(sheet, /Carpool vehicles: 2/);
  assert.match(sheet, /Sundance Mountain Resort ZipTour Corridor/);
  assert.match(sheet, /Bridal Veil Falls Winter Ice-Viewing Corridor/);
  assert.match(sheet, /North Fork, Provo Canyon/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(sheet, /heated game garage/);
  assert.match(sheet, /lightning clear high lines/i);
  assert.match(sheet, new RegExp(VERTICAL_SAFETY_NOTICE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(sheet, /Sunday/);
  assert.match(sheet, /helmet/i);
  assert.doesNotMatch(sheet, /801|book now|4455|wi-?fi|password|fenced yard|\$/i);

  const winter = formatVerticalAdventureSheet({
    house: 'ranch',
    spotIds: ['valley-gyms', 'af-canyon'],
    participants: 2,
    includeBeginners: false,
    discipline: 'indoor_gym',
    season: 'winter',
    note: 'Gym morning.',
  });
  assert.match(winter, /House: Utah Mountain Ranch/);
  assert.match(winter, /Season: Winter/);
  assert.match(winter, /Participants: 2/);
  assert.match(winter, /Beginner safety: off/);
  assert.doesNotMatch(winter, /Leave unguided canyon crags off this plan/);
  assert.match(winter, /Provo \/ Orem Indoor Climbing/);
  assert.match(winter, /American Fork Canyon Limestone Climbing Corridor/);
  assert.match(winter, /Gym morning/);
  assert.match(winter, /closed for the season/i);
  assert.match(winter, /fenced yard/);
  assert.match(winter, /Sunday/);
  assert.doesNotMatch(winter, /barrel sauna|heated game garage|covered porch|barbecue grill/);

  const shoulder = formatVerticalAdventureSheet(defaultVerticalState('lindon', 4));
  assert.match(shoulder, /Season: Shoulder/);
  assert.match(shoulder, /Beginner safety: off/);
  assert.match(shoulder, /None saved yet/);
  assert.match(shoulder, /None yet/);
  assert.match(shoulder, /covered porch/);
  assert.match(shoulder, /barbecue grill/);
  assert.match(formatVerticalAdventureSheet(defaultVerticalState('together', 11)), /Season: Winter/);
  assert.match(formatVerticalAdventureSheet(defaultVerticalState('together', 11)), /Lindon House is not part of this stay/);
});

test('SSR smoke render exposes the vertical guide root for every stay scope', () => {
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const html = renderHouse(house, 7);
    assert.match(html, /data-bot="utah-vertical-adventures-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, new RegExp(`data-storage-key="${VERTICAL_STORAGE_PREFIX}:${house}"`));
    assert.match(html, /data-bot="utah-vertical-safety-notice"/);
    assert.match(html, /data-bot="utah-vertical-copy"/);
    assert.match(html, /data-bot="utah-vertical-reset"/);
    assert.match(html, /data-bot="utah-vertical-beginners"/);
    assert.match(html, /data-bot="utah-vertical-readiness"/);
    assert.match(html, /data-bot="utah-vertical-staging"/);
    assert.match(html, /Copy Adventure Sheet/);
    assert.match(html, />Reset</);
    assert.match(html, /Beginners in the group/);
    assert.match(html, /Closed-toe shoes/);
    assert.match(html, /guided ziplines/i);
    const plan = buildVerticalReadinessPlan(house, DEFAULT_PARTICIPANTS, 'summer', false);
    assert.match(html, new RegExp(`data-shoes="${plan.shoes}"`));
    assert.match(html, new RegExp(`data-bottles="${plan.waterBottles}"`));
    assert.match(html, new RegExp(`data-layers="${plan.layers}"`));
    assert.match(html, new RegExp(`data-vehicles="${plan.vehicles}"`));
    assert.match(html, new RegExp(`data-max="${maxParticipants(house)}"`));
    assert.match(html, /data-beginners="no"/);
    for (const spot of UTAH_VERTICAL_SPOTS) assert.match(html, new RegExp(`data-bot="utah-vertical-spot-${spot.id}"`));
  }
  const fallback = renderToStaticMarkup(createElement(UtahVerticalAdventuresGuide, {}));
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-season="summer"/);
  assert.match(fallback, /data-bot="utah-vertical-adventures-guide"/);
  assert.match(UI_SOURCE, /export type UtahVerticalAdventuresGuideProps = \{ house\?: VerticalHouseScope; month\?: number \}/);
  assert.match(
    UI_SOURCE,
    /export function UtahVerticalAdventuresGuide\(\{ house = 'together', month \}: UtahVerticalAdventuresGuideProps\)/,
  );
});

test('first render follows the month, including April shoulder and November winter', () => {
  const april = renderHouse('river', 4);
  assert.match(april, /data-season="shoulder"/);
  assert.match(april, /data-month="4"/);
  assert.match(april, /crisp friction/i);

  const march = renderHouse('ranch', 3);
  assert.match(march, /data-season="winter"/);
  assert.match(march, /closed for the season/i);

  const november = renderHouse('together', 11);
  assert.match(november, /data-season="winter"/);
  assert.match(november, new RegExp(`data-max="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(november, new RegExp(`data-max="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));

  const summer = renderHouse('lindon', 8);
  assert.match(summer, /data-season="summer"/);
  assert.match(summer, /afternoon thunder and lightning/i);
  assert.match(summer, new RegExp(`data-max="${SLEEPS.lindon}"`));

  const may = renderHouse('ranch', 5);
  assert.match(may, /data-season="shoulder"/);
  const october = renderHouse('lindon', 10);
  assert.match(october, /data-season="shoulder"/);
  const january = renderHouse('river', 1);
  assert.match(january, /data-season="winter"/);
});

test('discipline filter separates lines, crags, and gyms, and beginners float guided options', () => {
  assert.deepEqual(
    orderedVerticalSpots('river', 'zipline_ropes').map((spot) => spot.id),
    ['sundance-ziptour', 'deer-creek-ropes'],
  );
  assert.deepEqual(orderedVerticalSpots('ranch', 'indoor_gym').map((spot) => spot.id), ['valley-gyms']);
  const outdoor = orderedVerticalSpots('lindon', 'outdoor_crag').map((spot) => spot.id);
  assert.deepEqual(outdoor, ['af-canyon', 'rock-canyon', 'bridal-veil-ice']);
  assert.equal(orderedVerticalSpots('together', 'all').length, UTAH_VERTICAL_SPOTS.length);

  const plain = orderedVerticalSpots('river', 'all', false).map((spot) => spot.id);
  const guided = orderedVerticalSpots('river', 'all', true).map((spot) => spot.id);
  assert.ok(plain.indexOf('valley-gyms') > plain.indexOf('rock-canyon'));
  assert.ok(guided.indexOf('valley-gyms') < guided.indexOf('rock-canyon'));
  assert.ok(guided.indexOf('sundance-ziptour') < guided.indexOf('rock-canyon'));
  assert.ok(guided.indexOf('deer-creek-ropes') < guided.indexOf('af-canyon'));
  assert.equal(guided[0], 'sundance-ziptour');

  const html = renderHouse('together', 6);
  assert.match(html, /Sundance Mountain Resort ZipTour Corridor/);
  assert.match(html, /Deer Creek Reservoir Zipline/);
  assert.match(html, /Rock Canyon Outdoor Crag Corridor/);
  assert.match(html, /American Fork Canyon Limestone Climbing Corridor/);
  assert.match(html, /Provo \/ Orem Indoor Climbing/);
  assert.match(html, /Bridal Veil Falls Winter Ice-Viewing Corridor/);
  assert.match(html, /Winter viewpoint|Close to this stay/);
  assert.match(html, /spectators stay on the pavement/i);
});
