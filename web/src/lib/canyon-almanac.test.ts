import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CanyonAlmanacCard } from '../components/CanyonAlmanacCard.tsx';
import {
  ALMANAC_AUDIENCES,
  ALMANAC_CHAPTERS,
  ALMANAC_HOUSES,
  ALMANAC_STORAGE_PREFIX,
  ALMANAC_STORAGE_VERSION,
  ALMANAC_TOPICS,
  AUDIENCE_LABEL,
  NOTE_LIMIT,
  RIVER_QUIET_HOURS,
  almanacStorageKey,
  audiencePrompt,
  chaptersFor,
  emptyAlmanacMemory,
  firesideSheet,
  loadAlmanacMemory,
  readingSpot,
  resetAlmanacBookmarks,
  saveAlmanacMemory,
  scrubAlmanacNote,
  toggleAlmanacBookmark,
  topicMix,
  type AlmanacHouse,
  type AlmanacStorage,
  type AlmanacTopicId,
} from './canyon-almanac.ts';

const COMMERCE =
  /\$|\b801[-.\s]|\b435[-.\s]|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\bdoor\s*codes?\b|\bwi-?fi\b|\bpasswords?\b|\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b|\b\d(?:\.\d{1,2})?\s*stars?\b|\bstar ratings?\b|\brated\s+\d|\bopen\s+(?:daily|from)\b/i;

const CLOCK = /\b\d{1,2}:\d{2}\s*(?:am|pm)\b/i;

function memoryStore(): AlmanacStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

function publicCopy(house: AlmanacHouse): string {
  const spot = readingSpot(house);
  const sheets = ALMANAC_AUDIENCES.map((audience) =>
    firesideSheet({
      house,
      topic: 'all',
      audience,
      chapterIds: ALMANAC_CHAPTERS.map((chapter) => chapter.id),
      note: 'A quiet evening with the canyon story.',
    }).text,
  );
  const chapters = ALMANAC_CHAPTERS.flatMap((chapter) => [
    chapter.title,
    chapter.summary,
    chapter.kidPrompt,
    chapter.driveCue,
    chapter.mapsQuery,
    chapter.mapsUrl,
  ]);
  return [spot.headline, spot.place, spot.detail, ...chapters, ...sheets].join('\n');
}

test('all five topics have non-empty factual chapters', () => {
  assert.ok(ALMANAC_CHAPTERS.length >= 10 && ALMANAC_CHAPTERS.length <= 12);
  assert.equal(new Set(ALMANAC_CHAPTERS.map((chapter) => chapter.id)).size, ALMANAC_CHAPTERS.length);
  const mix = topicMix();
  assert.equal(mix.length, ALMANAC_TOPICS.length);
  assert.equal(
    mix.reduce((sum, bar) => sum + bar.count, 0),
    ALMANAC_CHAPTERS.length,
  );
  for (const topic of ALMANAC_TOPICS) {
    const rows = chaptersFor(topic);
    assert.ok(rows.length >= 1, topic);
    assert.ok(rows.every((row) => row.topic === topic));
    const bar = mix.find((item) => item.topic === topic);
    assert.ok(bar);
    assert.equal(bar.count, rows.length);
    assert.ok(bar.share > 0 && bar.share <= 1);
    assert.equal(bar.shortLabel.trim().length > 0, true);
  }
  assert.equal(chaptersFor('all').length, ALMANAC_CHAPTERS.length);

  const corpus = ALMANAC_CHAPTERS.map((chapter) => `${chapter.title} ${chapter.summary}`).join('\n');
  assert.match(corpus, /limestone/i);
  assert.match(corpus, /Wasatch fault/i);
  assert.match(corpus, /helictites/i);
  assert.match(corpus, /American Fork Canyon/i);
  assert.match(corpus, /SR-92/);
  assert.match(corpus, /double cataract/i);
  assert.match(corpus, /Vivian Park/);
  assert.match(corpus, /rail/i);
  assert.match(corpus, /Robert Redford/);
  assert.match(corpus, /North Fork/);
  assert.match(corpus, /land preservation/i);
  assert.match(corpus, /Heber Valley/);
  assert.match(corpus, /steam/i);
  assert.match(corpus, /Swiss/i);
  assert.match(corpus, /Homestead Crater/);
  assert.match(corpus, /Great Salt Lake/);
  assert.match(corpus, /high-desert/i);

  for (const chapter of ALMANAC_CHAPTERS) {
    assert.ok(chapter.title.trim().length > 0);
    assert.ok(chapter.summary.trim().length > 40);
    assert.ok(chapter.kidPrompt.includes('?'));
    assert.ok(chapter.driveCue.trim().length > 20);
    assert.equal(chapter.mapsUrl, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(chapter.mapsQuery)}`);
    assert.doesNotMatch(chapter.mapsUrl, /\s/);
  }
});

test('audience modes return distinct prompts', () => {
  assert.deepEqual(ALMANAC_AUDIENCES, ['fireside_all_ages', 'kids_story_prompts', 'scenic_drive_notes']);
  assert.equal(AUDIENCE_LABEL.fireside_all_ages, 'Fireside Reading');
  assert.equal(AUDIENCE_LABEL.kids_story_prompts, "Kids' Story Prompts");
  assert.equal(AUDIENCE_LABEL.scenic_drive_notes, 'Scenic-Drive Notes');

  for (const chapter of ALMANAC_CHAPTERS) {
    const fireside = audiencePrompt(chapter, 'fireside_all_ages');
    const kids = audiencePrompt(chapter, 'kids_story_prompts');
    const drive = audiencePrompt(chapter, 'scenic_drive_notes');
    assert.equal(fireside, chapter.summary);
    assert.equal(kids, chapter.kidPrompt);
    assert.equal(drive, chapter.driveCue);
    assert.notEqual(fireside, kids);
    assert.notEqual(fireside, drive);
    assert.notEqual(kids, drive);
  }

  const kidsSheet = firesideSheet({
    house: 'river',
    topic: 'timpanogos_geology',
    audience: 'kids_story_prompts',
    chapterIds: ['timp-limestone'],
    note: '',
  });
  const driveSheet = firesideSheet({
    house: 'river',
    topic: 'timpanogos_geology',
    audience: 'scenic_drive_notes',
    chapterIds: ['timp-limestone'],
    note: '',
  });
  assert.notEqual(kidsSheet.text, driveSheet.text);
  assert.match(kidsSheet.text, /Kids' Story Prompts/);
  assert.match(driveSheet.text, /Scenic-Drive Notes/);
  assert.match(kidsSheet.text, /Fireside:/);
  assert.match(driveSheet.text, /Drive:/);
});

test('reading spots stay house-true', () => {
  const river = readingSpot('river');
  assert.match(river.place, /Main Lodge/);
  assert.match(river.place, /Vivian Park/);
  assert.match(river.detail, /Main Lodge/);
  assert.match(river.detail, /Vivian Park/);
  assert.match(river.detail, /Recreation Wing/);
  assert.match(river.detail, /hot tub/i);
  assert.match(river.detail, /barrel sauna/i);
  assert.match(river.detail, new RegExp(RIVER_QUIET_HOURS.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(`${river.headline} ${river.place} ${river.detail}`, /fenced\s+(?:yard|lawn)/i);
  assert.doesNotMatch(`${river.headline} ${river.place} ${river.detail}`, /lindon/i);

  const ranch = readingSpot('ranch');
  assert.match(`${ranch.place} ${ranch.detail}`, /brick fireplace/i);
  assert.match(`${ranch.place} ${ranch.detail}`, /pergola/i);
  assert.match(ranch.detail, /fenced lawn/i);
  assert.match(ranch.detail, /Lindon foothills/);
  assert.match(ranch.detail, /casita/i);
  assert.match(ranch.detail, /Utah Valley/);
  assert.match(ranch.detail, /Timpanogos/);
  assert.doesNotMatch(`${ranch.headline} ${ranch.place} ${ranch.detail}`, /sauna|riverfront|river frontage|ev charger/i);

  const lindon = readingSpot('lindon');
  assert.match(`${lindon.place} ${lindon.detail}`, /stone fireplace/i);
  assert.match(`${lindon.place} ${lindon.detail}`, /covered front porch/i);
  assert.match(lindon.detail, /fenced yard/i);
  assert.match(lindon.detail, /Lindon House/);
  assert.doesNotMatch(`${lindon.headline} ${lindon.place} ${lindon.detail}`, /hot tub|sauna|pergola|riverfront|ev charger/i);

  const together = readingSpot('together');
  const togetherText = `${together.headline} ${together.place} ${together.detail}`;
  assert.match(togetherText, /Main Lodge/);
  assert.match(togetherText, /Vivian Park/);
  assert.match(togetherText, /brick fireplace/i);
  assert.match(togetherText, /pergola/i);
  assert.match(togetherText, /River House/);
  assert.match(togetherText, /Utah Mountain Ranch/);
  assert.doesNotMatch(togetherText, /lindon|stone fireplace|covered front porch/i);

  const togetherSheet = firesideSheet({
    house: 'together',
    topic: 'all',
    audience: 'fireside_all_ages',
    chapterIds: ALMANAC_CHAPTERS.map((chapter) => chapter.id),
    note: 'We loved the Lindon stone fireplace and the covered front porch.',
  });
  assert.equal(togetherSheet.houseLabel, 'River House + Utah Mountain Ranch');
  assert.doesNotMatch(togetherSheet.text, /lindon/i);
  assert.doesNotMatch(togetherSheet.note, /lindon|stone fireplace|covered front porch/i);
});

test('chapters and sheets carry no prices, phones, hours, ratings, or booking push', () => {
  for (const house of ALMANAC_HOUSES) {
    const copy = publicCopy(house);
    assert.doesNotMatch(copy, COMMERCE, house);
    const withoutQuiet = copy.split(RIVER_QUIET_HOURS).join(' ');
    if (house === 'river') {
      assert.match(copy, new RegExp(RIVER_QUIET_HOURS.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    } else {
      assert.doesNotMatch(copy, /10:00 PM/);
    }
    assert.doesNotMatch(withoutQuiet, CLOCK, house);
  }
  for (const chapter of ALMANAC_CHAPTERS) {
    assert.doesNotMatch(`${chapter.summary} ${chapter.kidPrompt} ${chapter.driveCue}`, CLOCK);
    assert.doesNotMatch(chapter.mapsUrl, /\$|book/i);
  }
});

test('bookmarks toggle and notes scrub cross-house amenities', () => {
  let memory = emptyAlmanacMemory('river');
  memory = toggleAlmanacBookmark(memory, 'bridal-veil');
  assert.deepEqual(memory.chapterIds, ['bridal-veil']);
  memory = toggleAlmanacBookmark(memory, 'timp-cave');
  assert.deepEqual(memory.chapterIds, ['bridal-veil', 'timp-cave']);
  memory = toggleAlmanacBookmark(memory, 'bridal-veil');
  assert.deepEqual(memory.chapterIds, ['timp-cave']);
  memory = toggleAlmanacBookmark(memory, 'not-a-chapter');
  assert.deepEqual(memory.chapterIds, ['timp-cave']);
  memory = toggleAlmanacBookmark({ ...memory, chapterIds: ['timp-cave', 'timp-cave', 'nope'] }, 'vivian-park');
  assert.deepEqual(memory.chapterIds, ['timp-cave', 'vivian-park']);

  const dirty =
    'Loved the great room. Call 801-555-0199 or ada@example.com. Door code 4455. Wi-Fi password alpine. Book now. Instantly book. Pay now. We will charge $48 and a 5 star rating. Also the fenced yard and the pergola.';
  const clean = scrubAlmanacNote('river', dirty);
  assert.match(clean, /Loved the great room/i);
  assert.doesNotMatch(clean, /801|@|door code|wi-?fi|password|book now|instantly book|pay now|we will charge|\$|5 star|fenced|pergola/i);
  assert.ok(clean.length <= NOTE_LIMIT);

  assert.doesNotMatch(scrubAlmanacNote('ranch', 'The sauna and riverfront EV charger were lovely.'), /sauna|riverfront|ev charger/i);
  assert.doesNotMatch(scrubAlmanacNote('lindon', 'Hot tub and barrel sauna after dark.'), /hot tub|sauna/i);
  assert.match(scrubAlmanacNote('lindon', 'Stone fireplace on the covered front porch.'), /stone fireplace/i);
  assert.equal(scrubAlmanacNote('river', 12), '');
  assert.equal(scrubAlmanacNote('river', '   '), '');
});

test('memory persists per house and ignores corrupt JSON', () => {
  const store = memoryStore();
  assert.equal(almanacStorageKey('river'), `${ALMANAC_STORAGE_PREFIX}:river`);
  assert.equal(almanacStorageKey('ranch'), `${ALMANAC_STORAGE_PREFIX}:ranch`);
  assert.equal(almanacStorageKey('lindon'), `${ALMANAC_STORAGE_PREFIX}:lindon`);
  assert.equal(almanacStorageKey('together'), `${ALMANAC_STORAGE_PREFIX}:together`);

  saveAlmanacMemory(store, {
    v: ALMANAC_STORAGE_VERSION,
    house: 'river',
    chapterIds: ['timp-cave', 'timp-cave', 'missing'],
    note: 'River note with a fenced yard and $12. Book now.',
  });
  saveAlmanacMemory(store, {
    v: ALMANAC_STORAGE_VERSION,
    house: 'ranch',
    chapterIds: ['heber-rail'],
    note: 'Ranch brick fireplace. No sauna talk should remain: sauna.',
  });

  const river = loadAlmanacMemory(store, 'river');
  assert.deepEqual(river.chapterIds, ['timp-cave']);
  assert.match(river.note, /River note/i);
  assert.doesNotMatch(river.note, /fenced|\$|book now/i);
  const ranch = loadAlmanacMemory(store, 'ranch');
  assert.deepEqual(ranch.chapterIds, ['heber-rail']);
  assert.match(ranch.note, /brick fireplace/i);
  assert.doesNotMatch(ranch.note, /sauna/i);
  assert.equal(store.data.has('uml-canyon-almanac-v1:lindon'), false);
  assert.equal(store.data.get('uml-canyon-almanac-v1:river')?.includes('timp-cave'), true);
  assert.equal(store.data.get('uml-canyon-almanac-v1:river')?.includes(String.fromCharCode(36)), false);

  store.setItem('uml-canyon-almanac-v1:lindon', '{');
  assert.deepEqual(loadAlmanacMemory(store, 'lindon'), emptyAlmanacMemory('lindon'));
  store.setItem('uml-canyon-almanac-v1:lindon', 'null');
  assert.deepEqual(loadAlmanacMemory(store, 'lindon'), emptyAlmanacMemory('lindon'));
  store.setItem('uml-canyon-almanac-v1:lindon', '[]');
  assert.deepEqual(loadAlmanacMemory(store, 'lindon'), emptyAlmanacMemory('lindon'));
  store.setItem(
    'uml-canyon-almanac-v1:lindon',
    JSON.stringify({ v: 2, house: 'lindon', chapterIds: ['timp-cave'], note: 'stale' }),
  );
  assert.equal(loadAlmanacMemory(store, 'lindon').note, '');
  store.setItem(
    'uml-canyon-almanac-v1:together',
    JSON.stringify({ v: 1, house: 'river', chapterIds: ['timp-cave'], note: 'wrong house' }),
  );
  assert.deepEqual(loadAlmanacMemory(store, 'together').chapterIds, []);
  store.setItem('uml-canyon-almanac-v1:ranch', 'x'.repeat(8001));
  assert.deepEqual(loadAlmanacMemory(store, 'ranch').chapterIds, []);

  const broken: AlmanacStorage = {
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
  assert.deepEqual(loadAlmanacMemory(broken, 'river'), emptyAlmanacMemory('river'));
  assert.doesNotThrow(() => saveAlmanacMemory(broken, emptyAlmanacMemory('river')));
  assert.doesNotThrow(() => resetAlmanacBookmarks(broken, 'river'));

  store.setItem(
    'uml-canyon-almanac-v1:lindon',
    JSON.stringify({
      v: 1,
      house: 'lindon',
      chapterIds: ['canyon-stars', 'canyon-stars'],
      note: 'Porch story.',
    }),
  );
  const reset = resetAlmanacBookmarks(store, 'lindon');
  assert.deepEqual(reset.chapterIds, []);
  assert.match(reset.note, /Porch story/);
  assert.deepEqual(loadAlmanacMemory(store, 'lindon').chapterIds, []);
  assert.equal(loadAlmanacMemory(null, 'ranch').house, 'ranch');
});

test('CanyonAlmanacCard renders a house-true fireside card', () => {
  const lindon = renderToStaticMarkup(createElement(CanyonAlmanacCard, { house: 'lindon' }));
  assert.match(lindon, /data-bot="canyon-almanac-card"/);
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /covered front porch/i);
  assert.match(lindon, /role="img"/);
  assert.match(lindon, /<title>/);
  assert.match(lindon, /var\(--uml-gold\)/);
  assert.match(lindon, /var\(--uml-glacier\)/);
  assert.match(lindon, /prefers-reduced-motion:\s*reduce/);
  assert.match(lindon, /:focus-visible/);
  assert.match(lindon, /Save for Tonight/);
  assert.match(lindon, /Copy Fireside Almanac Sheet/);
  assert.match(lindon, /Reset Bookmarks/);
  assert.match(lindon, /target="_blank"/);
  assert.match(lindon, /rel="noopener noreferrer"/);
  assert.match(lindon, /data-bot="canyon-topic-mix"/);
  assert.match(lindon, /data-bot="canyon-note"/);
  assert.match(lindon, /data-bot="canyon-sheet"/);
  assert.match(lindon, /Fireside Almanac &amp; Drive-Notes Sheet/);
  assert.doesNotMatch(lindon, /hot tub|sauna/i);
  assert.equal((lindon.match(/data-bot="canyon-chapter"/g) ?? []).length, ALMANAC_CHAPTERS.length);

  const ranch = renderToStaticMarkup(createElement(CanyonAlmanacCard, { house: 'ranch' }));
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /data-house="ranch"/);
  assert.doesNotMatch(ranch, /sauna|riverfront|ev charger/i);

  const river = renderToStaticMarkup(createElement(CanyonAlmanacCard, { house: 'river' }));
  assert.match(river, /Main Lodge/);
  assert.match(river, /Vivian Park/);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /10:00 PM/);
  assert.doesNotMatch(river, /fenced yard|fenced lawn/i);

  const together = renderToStaticMarkup(createElement(CanyonAlmanacCard, { house: 'together' }));
  assert.match(together, /Main Lodge/);
  assert.match(together, /brick fireplace/i);
  assert.match(together, /River House \+ Utah Mountain Ranch/);
  assert.doesNotMatch(together, /lindon/i);
  assert.doesNotMatch(together, /stone fireplace|covered front porch/i);

  const topics = ['timpanogos_geology', 'provo_canyon_vivian_park', 'sundance_conservation', 'heber_midway_heritage', 'wasatch_snow_sky'] as const;
  for (const topic of topics) {
    assert.match(together, new RegExp(`data-topic="${topic}"`));
  }
  assert.match(together, /Fireside Reading/);
  assert.match(together, /Kids(?:&#x27;|') Story Prompts/);
  assert.match(together, /Scenic-Drive Notes/);
  assert.match(together, /html\[data-theme="snow"\]/);
});

test('topic filter type stays inside the published set', () => {
  const seen = new Set<AlmanacTopicId>();
  for (const chapter of chaptersFor('all')) seen.add(chapter.topic);
  assert.deepEqual([...seen].sort(), [...ALMANAC_TOPICS].sort());
  assert.equal(readingSpot('somewhere-else').house, 'together');
  assert.equal(emptyAlmanacMemory(undefined).house, 'together');
});
