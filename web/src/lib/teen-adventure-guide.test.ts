import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TeenAdventureGuide } from '../components/TeenAdventureGuide.tsx';
import { SUNDAY_HOURS_REMINDER } from './canyon-provisions.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  COPY_CREW_PLAN_LABEL,
  CREW_PLAN_TITLE,
  MAX_CREW_VOTES,
  MAX_TEEN_STORAGE_CHARS,
  RESET_CREW_VOTES_LABEL,
  TEEN_HOUSES,
  TEEN_QUIET_CLOCK,
  TEEN_SEASONS,
  TEEN_SUNDAY_NOTICE,
  TEEN_VIBE_FILTERS,
  applyCrewVote,
  buildTeenGuide,
  clampVote,
  emptyCrewLog,
  formatCrewPlan,
  loadCrewLog,
  picksFor,
  picksForHouse,
  resetCrewLog,
  saveCrewLog,
  scrubCrewNote,
  seasonFromMonth,
  setCrewNote,
  teenAmenityLeaks,
  teenCopyViolations,
  teenGuideViolations,
  teenHangoutZone,
  teenHoursLeaks,
  teenRequiredGaps,
  teenSleepLine,
  teenSleeps,
  teenStorageKey,
  toggleMustDo,
  upvotePick,
  type CrewVoteLog,
  type TeenHouse,
  type TeenSeason,
  type TeenStorage,
} from './teen-adventure-guide.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const libSource = readFileSync(join(dir, 'teen-adventure-guide.ts'), 'utf8');
const uiSource = readFileSync(join(dir, '../components/TeenAdventureGuide.tsx'), 'utf8');

const WINTER: readonly number[] = [12, 1, 2, 3];
const SUMMER: readonly number[] = [6, 7, 8];
const SHOULDER: readonly number[] = [4, 5, 9, 10, 11];

function ids(house: TeenHouse, season: TeenSeason, vibe: (typeof TEEN_VIBE_FILTERS)[number] = 'all'): string[] {
  return picksFor({ house, season, vibe }).map((pick) => pick.id);
}

function memoryStorage(): TeenStorage & { getItem(key: string): string | null } {
  const bag = new Map<string, string>();
  return {
    getItem(key) {
      return bag.has(key) ? (bag.get(key) ?? null) : null;
    },
    setItem(key, value) {
      bag.set(key, value);
    },
    removeItem(key) {
      bag.delete(key);
    },
  };
}

function htmlFor(house: TeenHouse, month: number): string {
  return renderToStaticMarkup(createElement(TeenAdventureGuide, { house, month }));
}

test('month maps to winter snow, summer canyon, or shoulder', () => {
  for (const month of WINTER) assert.equal(seasonFromMonth(month), 'winter_snow', String(month));
  for (const month of SUMMER) assert.equal(seasonFromMonth(month), 'summer_canyon', String(month));
  for (const month of SHOULDER) assert.equal(seasonFromMonth(month), 'shoulder', String(month));
  assert.equal(seasonFromMonth(undefined), 'shoulder');
  assert.equal(seasonFromMonth(0), 'shoulder');
  assert.equal(seasonFromMonth(13), 'shoulder');
  assert.equal(seasonFromMonth(1.5), 'shoulder');
  assert.equal(seasonFromMonth(Number.NaN), 'shoulder');
  assert.equal(buildTeenGuide().season, 'shoulder');
  assert.equal(buildTeenGuide().house, 'together');
});

test('river names the rec wing, game garage, hot tub, and barrel sauna', () => {
  const text = [teenHangoutZone('river'), formatCrewPlan({ house: 'river', month: 1 }).text].join('\n');
  assert.match(text, /Recreation Wing/);
  assert.match(text, /Rec Wing/);
  assert.match(text, /heated game garage/i);
  assert.match(text, /hot tub/i);
  assert.match(text, /barrel sauna/i);
  assert.match(text, /Vivian Park/);
  assert.doesNotMatch(text, /fenced\s+yard/i);
  assert.doesNotMatch(text, /pool\s+table/i);
  assert.doesNotMatch(text, /\barcade\b/i);
  assert.equal(picksForHouse('river').some((pick) => pick.id === 'ranch-game-room'), false);
  assert.equal(picksForHouse('river').some((pick) => pick.id === 'lindon-hearth'), false);
  assert.deepEqual(teenGuideViolations('river'), []);
});

test('ranch names the pool table, arcade cabinet, and pergola hot tub', () => {
  const text = [teenHangoutZone('ranch'), formatCrewPlan({ house: 'ranch', month: 7 }).text].join('\n');
  assert.match(text, /pool table/i);
  assert.match(text, /arcade cabinet/i);
  assert.match(text, /pergola hot tub/i);
  assert.match(text, /fenced yard/i);
  assert.match(text, /lawn games/i);
  assert.doesNotMatch(text, /\bsauna\b/i);
  assert.doesNotMatch(text, /river\s*frontage|riverfront/i);
  assert.doesNotMatch(text, /\bEV\s+chargers?\b/i);
  assert.doesNotMatch(text, /Vivian Park/);
  assert.equal(picksForHouse('ranch').some((pick) => pick.id === 'river-soak'), false);
  assert.deepEqual(teenGuideViolations('ranch'), []);
});

test('lindon never mentions hot tub, sauna, pool table, arcade, or riverfront', () => {
  for (const season of TEEN_SEASONS) {
    for (const vibe of TEEN_VIBE_FILTERS) {
      const text = formatCrewPlan({ house: 'lindon', season, vibe, log: emptyCrewLog('lindon') }).text;
      assert.equal(teenAmenityLeaks('lindon', text).join(','), '', `${season} ${vibe}`);
      assert.match(text, /stone-fireplace|stone fireplace/i);
      assert.match(text, /coffee station/i);
      assert.match(text, /fenced yard/i);
      assert.doesNotMatch(text, /hot tub|sauna|pool table|arcade|riverfront|river frontage/i);
    }
  }
  assert.equal(picksForHouse('lindon').some((pick) => /soak|pergola|game-room|rec-wing|game-garage/.test(pick.id)), false);
  assert.deepEqual(teenGuideViolations('lindon'), []);
});

test('together is the river and ranch reunion and excludes Lindon', () => {
  const text = teenHangoutZone('together');
  assert.match(text, /Dual-house reunion teen basecamp/);
  assert.match(text, /Recreation Wing/);
  assert.match(text, /heated game garage/i);
  assert.match(text, /barrel sauna/i);
  assert.match(text, /pool table/i);
  assert.match(text, /arcade cabinet/i);
  assert.match(text, /pergola hot tub/i);
  assert.doesNotMatch(text, /\blindon\b/i);
  assert.equal(picksForHouse('together').some((pick) => pick.id.startsWith('lindon-')), false);
  assert.equal(picksForHouse('together').some((pick) => pick.id === 'river-soak'), true);
  assert.equal(picksForHouse('together').some((pick) => pick.id === 'ranch-game-room'), true);
  assert.deepEqual(teenGuideViolations('together'), []);
});

test('season filters keep skiing, canyon water, and indoor picks apart', () => {
  assert.ok(ids('river', 'winter_snow').includes('sundance-skiing'));
  assert.ok(ids('river', 'winter_snow').includes('sundance-night-skiing'));
  assert.equal(ids('river', 'winter_snow').includes('sundance-ziptour'), false);
  assert.equal(ids('river', 'winter_snow').includes('deer-creek-paddle'), false);
  assert.equal(ids('river', 'winter_snow', 'water_and_trails').length, 0);
  assert.ok(ids('ranch', 'summer_canyon').includes('sundance-ziptour'));
  assert.ok(ids('ranch', 'summer_canyon').includes('sundance-lift-mtb'));
  assert.ok(ids('ranch', 'summer_canyon').includes('provo-river-tubing'));
  assert.ok(ids('ranch', 'summer_canyon').includes('deer-creek-paddle'));
  assert.equal(ids('ranch', 'summer_canyon').includes('sundance-skiing'), false);
  assert.ok(ids('lindon', 'shoulder').includes('alpine-loop'));
  assert.ok(ids('lindon', 'shoulder').includes('stewart-falls'));
  assert.ok(ids('lindon', 'shoulder').includes('provo-river-parkway'));
  assert.equal(ids('lindon', 'shoulder').includes('sundance-lift-mtb'), false);
  assert.equal(ids('lindon', 'shoulder').includes('provo-river-tubing'), false);
  assert.ok(ids('together', 'winter_snow').includes('utah-valley-climbing'));
  assert.ok(ids('lindon', 'winter_snow', 'house_hangout').includes('lindon-hearth'));
});

test('votes clamp at 0..20 and Must-Do toggles only real picks', () => {
  assert.equal(clampVote(0), 0);
  assert.equal(clampVote(20), 20);
  assert.equal(clampVote(21), 20);
  assert.equal(clampVote(20.9), 20);
  assert.equal(clampVote(-4), 0);
  assert.equal(clampVote(Number.NaN), 0);
  assert.equal(clampVote('15'), 15);
  assert.equal(clampVote('nope'), 0);
  let log = emptyCrewLog('river');
  for (let i = 0; i < 25; i += 1) log = upvotePick(log, 'sundance-skiing');
  assert.equal(log.votes['sundance-skiing'], MAX_CREW_VOTES);
  assert.equal(applyCrewVote(log, 'sundance-skiing', 100).votes['sundance-skiing'], 20);
  assert.equal(applyCrewVote(log, 'sundance-skiing', -5).votes['sundance-skiing'], undefined);
  assert.deepEqual(upvotePick(emptyCrewLog('lindon'), 'river-soak').votes, {});
  assert.deepEqual(upvotePick(emptyCrewLog('river'), 'ranch-game-room').votes, {});
  const on = toggleMustDo(emptyCrewLog('ranch'), 'ranch-game-room');
  assert.deepEqual(on.mustDo, ['ranch-game-room']);
  assert.deepEqual(toggleMustDo(on, 'ranch-game-room').mustDo, []);
  assert.deepEqual(toggleMustDo(emptyCrewLog('ranch'), 'lindon-hearth').mustDo, []);
  const plan = formatCrewPlan({
    house: 'ranch',
    season: 'summer_canyon',
    vibe: 'all',
    log: toggleMustDo(upvotePick(emptyCrewLog('ranch'), 'ranch-game-room'), 'ranch-game-room'),
  });
  assert.match(plan.text, /Must-do/);
  assert.match(plan.text, /Game room/);
  assert.equal(plan.picks[0]?.id, 'ranch-game-room');
});

test('crew notes lose phones, emails, prices, codes, wifi passwords, and booking pushes', () => {
  const dirty =
    'Meet at 801-555-0199 or (801) 555-0198 me@example.com pay $40 book now door code 4455 wifi password secret we will charge instantly book pay now';
  const clean = scrubCrewNote(dirty);
  assert.equal(scrubCrewNote(scrubCrewNote(dirty)), clean);
  assert.doesNotMatch(clean, /801|@|\$|book now|instantly book|pay now|we will charge|door code|wifi|password|secret/i);
  assert.match(clean, /Meet at/);
  const noted = setCrewNote(emptyCrewLog('river'), dirty);
  const sheet = formatCrewPlan({ house: 'river', month: 1, log: noted }).text;
  assert.match(sheet, /Meet at/);
  assert.doesNotMatch(sheet, /801-|@example|\$40|book now|door code|wifi password|we will charge/i);
  assert.equal(scrubCrewNote(12), '');
  assert.equal(scrubCrewNote('   Canyon day   '), 'Canyon day');
});

test('crew votes persist per house and survive corrupt JSON', () => {
  const storage = memoryStorage();
  let river = setCrewNote(upvotePick(emptyCrewLog('river'), 'sundance-skiing'), 'Helmets');
  river = toggleMustDo(river, 'sundance-night-skiing');
  saveCrewLog(storage, river);
  saveCrewLog(storage, upvotePick(emptyCrewLog('together'), 'ranch-game-room'));
  assert.equal(teenStorageKey('river'), 'uml-teen-adventure-v1:river');
  assert.equal(teenStorageKey('together'), 'uml-teen-adventure-v1:together');
  assert.equal(loadCrewLog(storage, 'river').votes['sundance-skiing'], 1);
  assert.deepEqual(loadCrewLog(storage, 'river').mustDo, ['sundance-night-skiing']);
  assert.equal(loadCrewLog(storage, 'river').note, 'Helmets');
  assert.equal(loadCrewLog(storage, 'ranch').votes['sundance-skiing'], undefined);
  assert.equal(storage.getItem('uml-teen-adventure-v1:ranch'), null);
  assert.equal(loadCrewLog(storage, 'together').votes['ranch-game-room'], 1);
  assert.equal(loadCrewLog(storage, 'lindon').mustDo.length, 0);

  storage.setItem(teenStorageKey('ranch'), '{');
  assert.deepEqual(loadCrewLog(storage, 'ranch'), emptyCrewLog('ranch'));
  storage.setItem(teenStorageKey('ranch'), 'null');
  assert.deepEqual(loadCrewLog(storage, 'ranch'), emptyCrewLog('ranch'));
  storage.setItem(teenStorageKey('ranch'), '[]');
  assert.deepEqual(loadCrewLog(storage, 'ranch'), emptyCrewLog('ranch'));
  storage.setItem(teenStorageKey('ranch'), 'x'.repeat(MAX_TEEN_STORAGE_CHARS + 1));
  assert.deepEqual(loadCrewLog(storage, 'ranch'), emptyCrewLog('ranch'));
  storage.setItem(
    teenStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'ranch',
      votes: { 'sundance-skiing': 9 },
      mustDo: [],
      note: '',
    }),
  );
  assert.deepEqual(loadCrewLog(storage, 'river'), emptyCrewLog('river'));
  storage.setItem(
    teenStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'river',
      votes: { 'sundance-skiing': 50, missing: 4, 'sundance-night-skiing': -2 },
      mustDo: ['sundance-skiing', 'lindon-hearth', 'sundance-skiing'],
      note: 'Call 801-555-0199 now',
    } satisfies CrewVoteLog),
  );
  const loaded = loadCrewLog(storage, 'river');
  assert.equal(loaded.votes['sundance-skiing'], 20);
  assert.equal(loaded.votes.missing, undefined);
  assert.equal(loaded.votes['sundance-night-skiing'], undefined);
  assert.deepEqual(loaded.mustDo, ['sundance-skiing']);
  assert.doesNotMatch(loaded.note, /801/);
  const boom: TeenStorage = {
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
  assert.deepEqual(loadCrewLog(boom, 'river'), emptyCrewLog('river'));
  saveCrewLog(boom, emptyCrewLog('river'));
  assert.deepEqual(resetCrewLog(boom, 'river').votes, {});
  resetCrewLog(storage, 'together');
  assert.equal(storage.getItem(teenStorageKey('together')), null);
});

test('cards and crew plans do not invent prices, phones, hours, ratings, or booking pushes', () => {
  assert.equal(TEEN_SUNDAY_NOTICE, SUNDAY_HOURS_REMINDER);
  assert.equal(TEEN_QUIET_CLOCK, '10:00 PM \u2013 6:00 AM');
  for (const house of TEEN_HOUSES) {
    assert.deepEqual(teenGuideViolations(house), [], house);
    for (const season of TEEN_SEASONS) {
      const sheet = formatCrewPlan({ house, season, vibe: 'all', log: emptyCrewLog(house) }).text;
      assert.deepEqual(teenCopyViolations(sheet), [], `${house} ${season}`);
      assert.deepEqual(teenHoursLeaks(sheet), [], `${house} ${season}`);
      assert.equal(sheet.includes(TEEN_SUNDAY_NOTICE), true);
      assert.equal(sheet.includes(TEEN_QUIET_CLOCK), true);
      assert.match(sheet, new RegExp(`^${CREW_PLAN_TITLE.replace('&', '\\&')}`));
    }
  }
});

test('sleep counts come from SLEEPS and SLEEPS_TOGETHER', () => {
  assert.equal(teenSleeps('river'), SLEEPS.river);
  assert.equal(teenSleeps('ranch'), SLEEPS.ranch);
  assert.equal(teenSleeps('lindon'), SLEEPS.lindon);
  assert.equal(teenSleeps('together'), SLEEPS_TOGETHER);
  assert.match(teenSleepLine('together'), new RegExp(String(SLEEPS_TOGETHER)));
  assert.match(teenSleepLine('lindon'), new RegExp(String(SLEEPS.lindon)));
  assert.match(libSource, /SLEEPS_TOGETHER/);
  assert.match(libSource, /from '\.\/house-stay'/);
  assert.doesNotMatch(libSource, /sleeps\s+\d+/i);
  assert.doesNotMatch(uiSource, /sleeps\s+\d+/i);
});

test('every pick links to a Google Maps search', () => {
  for (const house of TEEN_HOUSES) {
    for (const pick of picksForHouse(house)) {
      assert.match(pick.mapsUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
      assert.equal(pick.mapsUrl.includes('api=1'), true);
      assert.equal(pick.mapsUrl.includes('query='), true);
    }
  }
});

test('guest screen renders seasons, votes, maps, vibe mix, and house-true copy', () => {
  for (const house of TEEN_HOUSES) {
    for (const month of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const html = htmlFor(house, month);
      assert.match(html, /data-bot="teen-adventure-guide"/);
      assert.match(html, new RegExp(`data-house="${house}"`));
      assert.match(html, new RegExp(`data-sleeps="${teenSleeps(house)}"`));
      assert.match(html, /role="img"/);
      assert.match(html, /<title[\s>]/);
      assert.match(html, /var\(--uml-gold\)/);
      assert.match(html, /var\(--uml-glacier\)/);
      assert.match(html, /prefers-reduced-motion/);
      assert.match(html, /:focus-visible/);
      assert.match(html, /target="_blank"/);
      assert.match(html, /rel="noopener noreferrer"/);
      assert.match(html, /\+1 Vote/);
      assert.match(html, /Must-Do/);
      assert.match(html, new RegExp(RESET_CREW_VOTES_LABEL));
      assert.match(html, new RegExp(COPY_CREW_PLAN_LABEL));
      assert.equal(html.includes(TEEN_SUNDAY_NOTICE), true, `${house} ${month}`);
      assert.equal(html.includes(TEEN_QUIET_CLOCK), true, `${house} ${month}`);
      assert.deepEqual(teenCopyViolations(html), [], `${house} ${month}`);
      assert.deepEqual(teenHoursLeaks(html), [], `${house} ${month}`);
      assert.deepEqual(teenAmenityLeaks(house, html), [], `${house} ${month}`);
      assert.deepEqual(teenRequiredGaps(house, html), [], `${house} ${month}`);
    }
  }

  const winter = htmlFor('river', 1);
  assert.match(winter, /data-season="winter_snow" data-pressed="true"/);
  assert.match(winter, /Sundance skiing/);
  assert.match(winter, /Sundance night skiing/);
  assert.doesNotMatch(winter, /ZipTour/);
  assert.doesNotMatch(winter, /fenced yard|pool table|\barcade\b/i);

  const summer = htmlFor('ranch', 8);
  assert.match(summer, /data-season="summer_canyon" data-pressed="true"/);
  assert.match(summer, /Deer Creek/);
  assert.match(summer, /ZipTour/);
  assert.match(summer, /pergola hot tub/i);
  assert.doesNotMatch(summer, /Sundance night skiing/);
  assert.doesNotMatch(summer, /\bsauna\b|river frontage|Vivian Park/i);

  const shoulder = htmlFor('lindon', 10);
  assert.match(shoulder, /data-season="shoulder" data-pressed="true"/);
  assert.match(shoulder, /Stewart Falls/);
  assert.match(shoulder, /stone-fireplace/i);
  assert.doesNotMatch(shoulder, /hot tub|sauna|pool table|arcade|river frontage|Vivian Park/i);

  const together = renderToStaticMarkup(createElement(TeenAdventureGuide, {}));
  assert.match(together, /data-house="together"/);
  assert.match(together, /Dual-house reunion teen basecamp/);
  assert.match(together, /data-season="shoulder" data-pressed="true"/);
  assert.doesNotMatch(together, /lindon/i);
  assert.match(together, /House-true teen hangout basecamp/);
});

test('source keeps storage, motion, and focus hooks without mounting the guide', () => {
  assert.match(libSource, /uml-teen-adventure-v1/);
  assert.doesNotMatch(libSource, /\blocalStorage\b/);
  assert.doesNotMatch(libSource, /\bwindow\b/);
  assert.doesNotMatch(libSource, /\bdocument\b/);
  assert.match(uiSource, /window\.localStorage/);
  assert.match(uiSource, /navigator\.clipboard/);
  assert.match(uiSource, /\.select\(\)/);
  assert.match(uiSource, /data-bot="teen-adventure-guide"/);
  assert.match(uiSource, /prefers-reduced-motion/);
  assert.match(uiSource, /:focus-visible/);
  assert.match(uiSource, /--uml-gold/);
  assert.match(uiSource, /--uml-glacier/);
  assert.match(uiSource, /export function TeenAdventureGuide/);
  assert.match(uiSource, /export type TeenAdventureGuideProps/);
});
