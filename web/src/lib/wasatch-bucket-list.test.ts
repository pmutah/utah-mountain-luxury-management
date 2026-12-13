import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WasatchBucketListGuide, type WasatchBucketListGuideProps } from '../components/WasatchBucketListGuide.tsx';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  BUCKET_HOUSES,
  BUCKET_SAFETY_NOTICE,
  BUCKET_SEASONS,
  MAX_BUCKET_NOTE,
  MAX_BUCKET_STORAGE_CHARS,
  WASATCH_BUCKET_EXPERIENCES,
  bucketHouseLabel,
  bucketPublicViolations,
  bucketSleepCap,
  bucketStorageKey,
  emptyBucketState,
  experiencesForEffort,
  formatBucketListSheet,
  houseLaunchCue,
  houseRecoveryCue,
  loadBucketState,
  monthToBucketSeason,
  resetBucketState,
  saveBucketState,
  scrubBucketNote,
  summarizeBucketPlan,
  type BucketHouseScope,
  type BucketListState,
  type BucketSeason,
  type BucketStorage,
} from './wasatch-bucket-list.ts';

const SAFETY_CLAUSES = [
  'High-elevation Utah canyon roads',
  'Alpine Loop',
  'Diamond Fork upper gate',
  'Kyhv Peak',
  'UDOT',
  'USFS',
  'never submerge your head',
  'slick rock',
  'map link',
];

const HONESTY = [
  /\$/,
  /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/,
  /\b(?:801|435)[-.)\s]/,
  /\b\d{1,2}:\d{2}\b/,
  /\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i,
  /\b(?:open|closed)\s+(?:daily|at|from|until)\b/i,
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}\b/i,
  /\b\d(?:\.\d)?\s*stars?\b/i,
  /\brated\s+\d/i,
  /\bbook\s+now\b/i,
  /\binstantly\s+book\b/i,
  /\binstant\s+book\b/i,
  /\bpay\s+now\b/i,
  /\bwe\s+will\s+charge\b/i,
];

function renderGuide(props: WasatchBucketListGuideProps = {}): string {
  return renderToStaticMarkup(createElement(WasatchBucketListGuide, props));
}

function memoryStore(): BucketStorage {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function cueText(house: BucketHouseScope): string {
  return `${houseLaunchCue(house)}\n${houseRecoveryCue(house)}`;
}

function publishedCorpus(): string {
  const chunks: string[] = [BUCKET_SAFETY_NOTICE];
  for (const experience of WASATCH_BUCKET_EXPERIENCES) {
    chunks.push(
      experience.title,
      experience.area,
      experience.summary,
      experience.planningNote,
      experience.gateNote,
      experience.mapsQuery,
      experience.mapsUrl,
    );
  }
  for (const house of BUCKET_HOUSES) {
    chunks.push(bucketHouseLabel(house), houseLaunchCue(house), houseRecoveryCue(house));
    for (const season of BUCKET_SEASONS) {
      chunks.push(
        formatBucketListSheet({
          house,
          season,
          guests: 4,
          savedIds: WASATCH_BUCKET_EXPERIENCES.map((item) => item.id),
          completedIds: ['bridal-veil-parkway'],
          note: 'Aspen color and a canyon train',
        }),
      );
    }
  }
  return chunks.join('\n');
}

test('monthToBucketSeason maps winter, spring, summer, autumn, and falls back', () => {
  for (const month of [11, 12, 1, 2, 3]) assert.equal(monthToBucketSeason(month), 'winter', String(month));
  for (const month of [4, 5]) assert.equal(monthToBucketSeason(month), 'spring', String(month));
  for (const month of [6, 7, 8]) assert.equal(monthToBucketSeason(month), 'summer', String(month));
  for (const month of [9, 10]) assert.equal(monthToBucketSeason(month), 'autumn', String(month));
  assert.equal(monthToBucketSeason(undefined), 'summer');
  assert.equal(monthToBucketSeason(0), 'summer');
  assert.equal(monthToBucketSeason(13), 'summer');
  assert.equal(monthToBucketSeason(-1), 'summer');
  assert.equal(monthToBucketSeason(1.5), 'summer');
  assert.equal(monthToBucketSeason(Number.NaN), 'summer');
  assert.equal(monthToBucketSeason(Number.POSITIVE_INFINITY), 'summer');
});

test('summary clamps guests to published sleep caps and flags winter road gates', () => {
  assert.equal(bucketSleepCap('river'), SLEEPS.river);
  assert.equal(bucketSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(bucketSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(bucketSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.notEqual(bucketSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);

  assert.equal(summarizeBucketPlan('river', [], 100, 'winter').guests, SLEEPS.river);
  assert.equal(summarizeBucketPlan('ranch', [], 100, 'winter').guests, SLEEPS.ranch);
  assert.equal(summarizeBucketPlan('lindon', [], 100, 'winter').guests, SLEEPS.lindon);
  assert.equal(summarizeBucketPlan('together', [], SLEEPS_TOGETHER + SLEEPS.lindon, 'winter').guests, SLEEPS_TOGETHER);
  assert.equal(summarizeBucketPlan('river', [], 0, 'spring').guests, 1);
  assert.equal(summarizeBucketPlan('ranch', [], -8, 'spring').guests, 1);
  assert.equal(summarizeBucketPlan('lindon', [], Number.NaN, 'summer').guests, 1);

  const allIds = WASATCH_BUCKET_EXPERIENCES.map((item) => item.id);
  const winter = summarizeBucketPlan('together', allIds, 100, 'winter');
  assert.equal(winter.guests, SLEEPS_TOGETHER);
  assert.equal(winter.sleepCap, SLEEPS.river + SLEEPS.ranch);
  assert.equal(winter.selectedCount, 8);
  assert.deepEqual(
    winter.gateCautions.map((item) => item.id),
    ['alpine-loop-cascade', 'timpanogos-cave', 'fifth-water', 'kyhv-peak'],
  );
  assert.equal(
    winter.gateCautions.some((item) => item.title.includes('Alpine Loop')),
    true,
  );
  assert.equal(
    winter.gateCautions.some((item) => item.title.includes('Timpanogos Cave')),
    true,
  );
  assert.equal(
    winter.gateCautions.some((item) => item.id === 'heber-valley-railroad'),
    false,
  );
  assert.equal(summarizeBucketPlan('river', ['alpine-loop-cascade', 'timpanogos-cave'], 4, 'summer').gateCautions.length, 0);
  assert.equal(summarizeBucketPlan('river', ['alpine-loop-cascade'], 2, 'autumn').gateCautions.length, 0);
  assert.equal(summarizeBucketPlan('river', ['alpine-loop-cascade'], 2, 'spring').gateCautions.length, 1);
  assert.match(winter.dayPace, /8 anchor days/);
  assert.match(winter.dayPace, /one anchor excursion per day/i);
  assert.match(winter.dayPace, /enjoys the house/i);
  assert.match(winter.safetyNotice, /never submerge your head/i);
  assert.doesNotMatch(winter.launch, /Lindon/);
});

test('launch and recovery copy stays on the true house', () => {
  const river = cueText('river');
  assert.match(river, /Provo Canyon River House/);
  assert.match(river, /Bridal Veil Falls/);
  assert.match(river, /Heber Valley Railroad/);
  assert.match(river, /Homestead Crater/);
  assert.match(river, /Alpine Loop/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.doesNotMatch(river, /fenced\s+yard/i);
  assert.doesNotMatch(river, /pool\s+table/i);
  assert.doesNotMatch(river, /\barcade\b/i);
  assert.doesNotMatch(river, /\bcasita\b/i);
  assert.doesNotMatch(river, /\bpergola\b/i);
  assert.doesNotMatch(river, /stone fireplace/i);
  assert.doesNotMatch(river, /covered porch/i);
  assert.doesNotMatch(river, /\bseptic\b/i);
  assert.doesNotMatch(river, /EV charger/i);
  assert.doesNotMatch(river, /game room/i);

  const ranch = cueText('ranch');
  assert.match(ranch, /Utah Mountain Ranch/);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /American Fork Canyon/);
  assert.match(ranch, /Timpanogos Cave/);
  assert.match(ranch, /Alpine Loop/);
  assert.match(ranch, /Diamond Fork/);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.match(ranch, /casita/i);
  assert.doesNotMatch(ranch, /sauna/i);
  assert.doesNotMatch(ranch, /\bseptic\b/i);
  assert.doesNotMatch(ranch, /EV charger/i);
  assert.doesNotMatch(ranch, /riverfront/i);
  assert.doesNotMatch(ranch, /game garage/i);
  assert.doesNotMatch(ranch, /stone fireplace/i);
  assert.doesNotMatch(ranch, /covered porch/i);

  const lindon = cueText('lindon');
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /American Fork Canyon/);
  assert.match(lindon, /Provo Canyon/);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /grill/i);
  assert.doesNotMatch(lindon, /hot tub/i);
  assert.doesNotMatch(lindon, /sauna/i);
  assert.doesNotMatch(lindon, /\bseptic\b/i);
  assert.doesNotMatch(lindon, /EV charger/i);
  assert.doesNotMatch(lindon, /game room/i);
  assert.doesNotMatch(lindon, /pool table/i);
  assert.doesNotMatch(lindon, /\barcade\b/i);
  assert.doesNotMatch(lindon, /\bcasita\b/i);
  assert.doesNotMatch(lindon, /\bpergola\b/i);
  assert.doesNotMatch(lindon, /game garage/i);
  assert.doesNotMatch(lindon, /riverfront/i);

  const together = cueText('together');
  assert.match(together, /Provo Canyon River House/);
  assert.match(together, /Utah Mountain Ranch/);
  assert.match(together, /Heber/);
  assert.match(together, /American Fork/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /pergola hot tub/i);
  assert.match(together, /pool table/i);
  assert.match(together, /arcade/i);
  assert.match(together, /casita/i);
  assert.match(together, /fenced yard/i);
  assert.doesNotMatch(together, /Lindon/i);
  assert.doesNotMatch(together, /stone fireplace/i);
  assert.doesNotMatch(together, /covered porch/i);
  assert.doesNotMatch(together, /\bseptic\b/i);
  assert.doesNotMatch(together, /EV charger/i);

  const riverHtml = renderGuide({ house: 'river', month: 7 });
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.doesNotMatch(riverHtml, /fenced yard/i);
  assert.doesNotMatch(riverHtml, /pool table/i);
  assert.doesNotMatch(riverHtml, /\barcade\b/i);
  assert.doesNotMatch(riverHtml, /\bcasita\b/i);
  assert.doesNotMatch(riverHtml, /stone fireplace/i);
  assert.doesNotMatch(riverHtml, /covered porch/i);
  assert.doesNotMatch(riverHtml, /game room/i);

  const ranchHtml = renderGuide({ house: 'ranch', month: 7 });
  assert.match(ranchHtml, /Lindon foothills/);
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /pool table/i);
  assert.doesNotMatch(ranchHtml, /sauna/i);
  assert.doesNotMatch(ranchHtml, /game garage/i);
  assert.doesNotMatch(ranchHtml, /stone fireplace/i);
  assert.doesNotMatch(ranchHtml, /covered porch/i);
  assert.doesNotMatch(ranchHtml, /riverfront/i);

  const lindonHtml = renderGuide({ house: 'lindon', month: 7 });
  assert.match(lindonHtml, /covered porch/i);
  assert.match(lindonHtml, /stone fireplace/i);
  assert.match(lindonHtml, /grill/i);
  assert.doesNotMatch(lindonHtml, /hot tub/i);
  assert.doesNotMatch(lindonHtml, /sauna/i);
  assert.doesNotMatch(lindonHtml, /pool table/i);
  assert.doesNotMatch(lindonHtml, /\barcade\b/i);
  assert.doesNotMatch(lindonHtml, /\bcasita\b/i);
  assert.doesNotMatch(lindonHtml, /\bpergola\b/i);
  assert.doesNotMatch(lindonHtml, /game room/i);
  assert.doesNotMatch(lindonHtml, /game garage/i);
  assert.doesNotMatch(lindonHtml, /riverfront/i);

  const togetherHtml = renderGuide({ house: 'together', month: 7 });
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /heated game garage/i);
  assert.match(togetherHtml, /pool table/i);
  assert.match(togetherHtml, /fenced yard/i);
  assert.doesNotMatch(togetherHtml, /Lindon/i);
  assert.doesNotMatch(togetherHtml, /stone fireplace/i);
  assert.doesNotMatch(togetherHtml, /covered porch/i);
  assert.match(togetherHtml, /sleep cap 42/);
  assert.match(riverHtml, /sleep cap 22/);
  assert.match(ranchHtml, /sleep cap 20/);
  assert.match(lindonHtml, /sleep cap 12/);
});

test('catalog and render stay free of phones, prices, hours, ratings, and booking words', () => {
  const corpus = publishedCorpus();
  assert.deepEqual(bucketPublicViolations(corpus), []);
  for (const pattern of HONESTY) assert.equal(pattern.test(corpus), false, String(pattern));
  for (const house of BUCKET_HOUSES) {
    const html = renderGuide({ house, month: 7 });
    assert.deepEqual(bucketPublicViolations(html), [], house);
    for (const pattern of HONESTY) assert.equal(pattern.test(html), false, `${house} ${pattern}`);
  }
});

test('road-gate and natural-water safety notice is in the render and the sheet', () => {
  for (const clause of SAFETY_CLAUSES) assert.equal(BUCKET_SAFETY_NOTICE.includes(clause), true, clause);
  for (const house of BUCKET_HOUSES) {
    const html = renderGuide({ house, month: 1 });
    assert.equal(html.includes(BUCKET_SAFETY_NOTICE), true, house);
    const sheet = formatBucketListSheet({ house, season: 'winter', guests: 2, savedIds: [], note: '' });
    assert.equal(sheet.includes(BUCKET_SAFETY_NOTICE), true, house);
  }
});

test('map links are Google search links without phones, prices, or addresses', () => {
  assert.equal(WASATCH_BUCKET_EXPERIENCES.length, 8);
  for (const experience of WASATCH_BUCKET_EXPERIENCES) {
    const url = new URL(experience.mapsUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query'), experience.mapsQuery);
    assert.equal(experience.mapsUrl.includes('$'), false);
    assert.doesNotMatch(experience.mapsQuery, /\d{3}[-.\s]\d{3}/);
    assert.doesNotMatch(experience.mapsQuery, /\$/);
    assert.doesNotMatch(experience.mapsQuery, /\b(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd)\b/);
    assert.equal(experience.mapsUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
  }
  const html = renderGuide({ house: 'together', month: 7 });
  assert.equal((html.match(/https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/g) ?? []).length, 8);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('note scrubber strips phones, prices, codes, passwords, booking words, and wrong-house amenities', () => {
  const river = scrubBucketNote(
    'Call 801-555-1212 or (435) 555-0199 about a $40 soak. Door code is 4491. Wi-Fi password is canyonfun. Book now. Instantly book. pay now. we will charge. Use the pool table and arcade in the fenced yard.',
    'river',
  );
  assert.doesNotMatch(river, /801|435|\$|door code|wi-?fi|password|book now|instantly book|pay now|we will charge|pool table|arcade|fenced yard/i);
  assert.equal(scrubBucketNote('instant book the crater', 'river').toLowerCase().includes('instant book'), false);

  const ranch = scrubBucketNote('Use the barrel sauna and EV charger by the riverfront. The septic is fine.', 'ranch');
  assert.doesNotMatch(ranch, /sauna|EV charger|riverfront|septic/i);
  assert.match(scrubBucketNote('Soak in the pergola hot tub.', 'ranch'), /pergola hot tub/i);

  const lindon = scrubBucketNote('The hot tub, game room, pool table, and heated game garage are next door.', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|game room|pool table|game garage/i);

  const together = scrubBucketNote(
    'Meet at Lindon House by the stone fireplace on the covered porch. Then the barrel sauna.',
    'together',
  );
  assert.doesNotMatch(together, /Lindon House|stone fireplace|covered porch/i);
  assert.match(together, /barrel sauna/i);

  const long = scrubBucketNote(`${'a'.repeat(500)} $9`, 'river');
  assert.ok(long.length <= MAX_BUCKET_NOTE);
  assert.equal(long.includes('$'), false);
  assert.equal(scrubBucketNote(42, 'ranch'), '');
});

test('storage is isolated per house, recovers from corrupt JSON, and resets one house', () => {
  const store = memoryStore();
  for (const house of BUCKET_HOUSES) {
    assert.equal(bucketStorageKey(house), `uml-wasatch-bucket-v1:${house}`);
  }

  const saved = saveBucketState(store, {
    ...emptyBucketState('river'),
    savedIds: ['heber-valley-railroad', 'not-real', 'heber-valley-railroad'],
    completedIds: ['bridal-veil-parkway'],
    guests: 80,
    effort: 'geothermal_rail',
    season: 'winter',
    note: 'Train day $25 and 801-555-1212. Book now. pool table.',
  });
  assert.deepEqual(saved.savedIds, ['heber-valley-railroad']);
  assert.equal(saved.guests, SLEEPS.river);
  assert.equal(store.getItem(bucketStorageKey('ranch')), null);
  assert.equal(store.getItem(bucketStorageKey('lindon')), null);
  assert.equal(store.getItem(bucketStorageKey('together')), null);
  const raw = store.getItem(bucketStorageKey('river')) ?? '';
  assert.equal(raw.includes('$'), false);
  assert.equal(raw.includes('801'), false);
  assert.equal(/book now/i.test(raw), false);
  assert.equal(/pool table/i.test(raw), false);
  assert.equal(raw.includes('not-real'), false);

  const loaded = loadBucketState(store, 'river');
  assert.deepEqual(loaded.savedIds, ['heber-valley-railroad']);
  assert.deepEqual(loaded.completedIds, ['bridal-veil-parkway']);
  assert.equal(loaded.season, 'winter');
  assert.equal(loaded.effort, 'geothermal_rail');
  assert.equal(loadBucketState(store, 'ranch').savedIds.length, 0);

  saveBucketState(store, { ...emptyBucketState('ranch'), savedIds: ['fifth-water'], guests: 6, season: 'autumn' });
  resetBucketState(store, 'river');
  assert.equal(store.getItem(bucketStorageKey('river')), null);
  assert.deepEqual(loadBucketState(store, 'river').savedIds, []);
  assert.deepEqual(loadBucketState(store, 'ranch').savedIds, ['fifth-water']);
  assert.equal(loadBucketState(store, 'ranch').season, 'autumn');

  store.setItem(bucketStorageKey('lindon'), '{');
  assert.deepEqual(loadBucketState(store, 'lindon').savedIds, []);
  assert.equal(loadBucketState(store, 'lindon').house, 'lindon');
  assert.equal(loadBucketState(store, 'lindon').guests, 4);
  store.setItem(bucketStorageKey('lindon'), 'null');
  assert.equal(loadBucketState(store, 'lindon').season, 'summer');
  store.setItem(bucketStorageKey('lindon'), '[]');
  assert.equal(loadBucketState(store, 'lindon').effort, 'all');
  store.setItem(
    bucketStorageKey('lindon'),
    JSON.stringify({ v: 2, house: 'lindon', savedIds: ['fifth-water'] }),
  );
  assert.deepEqual(loadBucketState(store, 'lindon').savedIds, []);
  store.setItem(
    bucketStorageKey('lindon'),
    JSON.stringify({ v: 1, house: 'river', savedIds: ['fifth-water'] }),
  );
  assert.deepEqual(loadBucketState(store, 'lindon').savedIds, []);
  store.setItem(bucketStorageKey('lindon'), 'x'.repeat(MAX_BUCKET_STORAGE_CHARS + 1));
  assert.equal(loadBucketState(store, 'lindon').note, '');
  assert.equal(loadBucketState(store, 'ranch').savedIds[0], 'fifth-water');

  store.setItem(
    bucketStorageKey('river'),
    JSON.stringify({ v: 1, house: 'river', effort: 'nope', season: 'nope', guests: 9, savedIds: ['bridal-veil-parkway'] }),
  );
  const healed = loadBucketState(store, 'river');
  assert.equal(healed.effort, 'all');
  assert.equal(healed.season, 'summer');
  assert.equal(healed.guests, 9);
  assert.deepEqual(healed.savedIds, ['bridal-veil-parkway']);

  const throwing: BucketStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('quota');
    },
    removeItem() {
      throw new Error('nope');
    },
  };
  assert.equal(loadBucketState(throwing, 'ranch').house, 'ranch');
  assert.equal(saveBucketState(throwing, emptyBucketState('ranch')).house, 'ranch');
  assert.equal(resetBucketState(throwing, 'ranch').savedIds.length, 0);
  assert.equal(loadBucketState(null, 'together').house, 'together');
});

test('plain-text sheet lists saved and completed items, guests, and seasonal warnings', () => {
  const sheet = formatBucketListSheet({
    house: 'ranch',
    season: 'winter',
    guests: 50,
    savedIds: ['alpine-loop-cascade', 'timpanogos-cave', 'bridal-veil-parkway'],
    completedIds: ['bridal-veil-parkway'],
    note: 'Book now at $25. Call 801-555-1212. barrel sauna.',
  });
  assert.match(sheet, /Utah Mountain Ranch/);
  assert.match(sheet, /Season: Winter/);
  assert.match(sheet, /Guests: 20/);
  assert.match(sheet, /Sleep cap: 20/);
  assert.match(sheet, /★ Alpine Loop Scenic Byway & Cascade Springs/);
  assert.match(sheet, /★ Timpanogos Cave National Monument/);
  assert.match(sheet, /★ ✓ Bridal Veil Falls & Provo River Parkway/);
  assert.match(sheet, /Winter snow-gate/);
  assert.match(sheet, /never submerge your head/i);
  assert.match(sheet, /fenced yard/i);
  assert.match(sheet, /pergola hot tub/i);
  assert.doesNotMatch(sheet, /\$/);
  assert.doesNotMatch(sheet, /book now/i);
  assert.doesNotMatch(sheet, /801/);
  assert.doesNotMatch(sheet, /sauna/i);
  assert.match(sheet, /3 anchor days/);
  assert.match(sheet, /one anchor excursion per day/i);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
});

test('static render exposes the guide root for every house scope', () => {
  const seasons: { house: BucketHouseScope; month: number; season: BucketSeason }[] = [
    { house: 'river', month: 1, season: 'winter' },
    { house: 'ranch', month: 4, season: 'spring' },
    { house: 'lindon', month: 7, season: 'summer' },
    { house: 'together', month: 10, season: 'autumn' },
  ];
  for (const item of seasons) {
    const html = renderGuide({ house: item.house, month: item.month });
    assert.match(html, /data-bot="wasatch-bucket-list-guide"/);
    assert.match(html, new RegExp(`data-house="${item.house}"`));
    assert.match(html, new RegExp(`data-season="${item.season}"`));
    assert.match(html, /Copy Bucket-List Sheet/);
    assert.match(html, />Reset</);
    assert.match(html, /Must-Do/);
    assert.match(html, /Google Maps search/);
  }
  const winter = renderGuide({ house: 'river', month: 1 });
  assert.match(winter, /Winter snow-gate/);
  assert.match(winter, /data-gate="caution"/);
  const summer = renderGuide({ house: 'lindon', month: 7 });
  assert.doesNotMatch(summer, /Winter snow-gate/);
  assert.doesNotMatch(summer, /data-gate="caution"/);
  assert.match(renderGuide({ house: 'ranch', month: 4 }), /Awaiting plow-out/);
  const fallback = renderGuide({});
  assert.match(fallback, /data-house="together"/);
  assert.match(fallback, /data-season="summer"/);
  assert.match(fallback, /data-bot="wasatch-bucket-list-guide"/);
  assert.match(fallback, /sleep cap 42/);
  assert.doesNotMatch(fallback, /Lindon/i);
});

test('effort filters keep geothermal rail, moderate hikes, and easy scenic days apart', () => {
  assert.deepEqual(
    experiencesForEffort('geothermal_rail').map((item) => item.id),
    ['heber-valley-railroad', 'homestead-crater'],
  );
  assert.deepEqual(
    experiencesForEffort('moderate_hike').map((item) => item.id),
    ['timpanogos-cave', 'fifth-water'],
  );
  assert.deepEqual(
    experiencesForEffort('easy_scenic').map((item) => item.id),
    ['bridal-veil-parkway', 'alpine-loop-cascade', 'midway-village', 'kyhv-peak'],
  );
  assert.equal(experiencesForEffort('all').length, 8);
  assert.equal(experiencesForEffort('nope').length, 8);
  assert.equal(new Set(WASATCH_BUCKET_EXPERIENCES.map((item) => item.id)).size, 8);
});

test('day pace recommends one anchor excursion per day and ignores unknown ids', () => {
  const one = summarizeBucketPlan('lindon', ['fifth-water', 'missing'], 3, 'summer');
  assert.equal(one.selectedCount, 1);
  assert.match(one.dayPace, /1 anchor day\./);
  assert.match(one.dayPace, /enjoys the house/i);
  const none = summarizeBucketPlan('river', ['missing'], 2, 'winter');
  assert.equal(none.selectedCount, 0);
  assert.match(none.dayPace, /one anchor excursion per day/i);
  assert.doesNotMatch(none.dayPace, /0 anchor/);
  const state: BucketListState = emptyBucketState('together', 8);
  assert.equal(state.season, 'summer');
  assert.equal(state.guests, 4);
  assert.equal(state.house, 'together');
});
