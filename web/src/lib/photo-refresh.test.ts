import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import {
  FRESH_WINDOW_DAYS,
  NOTES_LIMIT,
  PHOTO_HOUSES,
  PHOTO_REFRESH_STORAGE_KEY,
  PHOTO_SEASONS,
  PHOTOGRAPHER_BRIEF_TITLE,
  SHOT_FRESHNESS,
  SHOT_STATUSES,
  SHOT_TYPES,
  STAGING_CHECKLIST,
  TITLE_LIMIT,
  applyHousePack,
  captureAgeDays,
  emptyPhotoRefresh,
  escapePhotoCsvCell,
  exportPhotoCsv,
  exportPhotoJson,
  listShots,
  loadPhotoRefresh,
  markCapturedToday,
  markPublished,
  photoAmenityFlags,
  photoDeskLead,
  photoRefusalMessage,
  photographerBrief,
  removeShot,
  resolvePhotoToday,
  savePhotoRefresh,
  saveShot,
  scrubStagingNotes,
  shotFreshness,
  shotPacks,
  summarizePhotos,
  visiblePhotoHouses,
  type PhotoHouseId,
  type PhotoRefreshState,
  type PhotoStore,
  type PhotoWriteResult,
  type ShotInput,
} from './photo-refresh.ts';

const TODAY = '2026-12-12';

function memory(initial?: string): PhotoStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(PHOTO_REFRESH_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(PHOTO_REFRESH_STORAGE_KEY) ?? null;
    },
  };
}

function publishedBlob(house: PhotoHouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ]
    .join('\n')
    .toLowerCase();
}

function must(result: PhotoWriteResult): PhotoRefreshState {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved shotlist');
  return result.state;
}

function shotInput(overrides: Partial<ShotInput> = {}): ShotInput {
  return {
    house: 'river',
    title: 'Bank light',
    season: 'autumn',
    shotType: 'twilight_exterior',
    status: 'planned',
    stagingNotes: 'Leave the bank clear.',
    ...overrides,
  };
}

function withPacks(hideLindon = false): PhotoRefreshState {
  let state = emptyPhotoRefresh();
  for (const house of visiblePhotoHouses(hideLindon)) {
    state = must(applyHousePack(state, house, { hideLindon }));
  }
  return state;
}

test('visible houses, storage key, and the empty start', () => {
  assert.deepEqual(PHOTO_HOUSES, ['river', 'ranch', 'lindon']);
  assert.equal(PHOTO_REFRESH_STORAGE_KEY, 'uml-photo-refresh-v1');
  assert.deepEqual(visiblePhotoHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visiblePhotoHouses(true), ['river', 'ranch']);
  const copy = visiblePhotoHouses(true);
  copy.push('lindon');
  assert.deepEqual(visiblePhotoHouses(true), ['river', 'ranch']);
  const first = emptyPhotoRefresh();
  assert.deepEqual(first, { version: 1, shots: [] });
  first.shots.push({} as never);
  assert.equal(emptyPhotoRefresh().shots.length, 0);
  assert.equal(loadPhotoRefresh(memory()).shots.length, 0);
});

test('amenity flags come from the published house profile', () => {
  assert.deepEqual(photoAmenityFlags('river'), { hotTub: true, sauna: true, evChargers: true, riverFrontage: true });
  assert.deepEqual(photoAmenityFlags('ranch'), { hotTub: true, sauna: false, evChargers: false, riverFrontage: false });
  assert.deepEqual(photoAmenityFlags('lindon'), { hotTub: false, sauna: false, evChargers: false, riverFrontage: false });
  for (const house of PHOTO_HOUSES) {
    const blob = publishedBlob(house);
    assert.equal(photoAmenityFlags(house).hotTub, /\bhot tub\b/.test(blob));
    assert.equal(photoAmenityFlags(house).sauna, /\bsauna\b/.test(blob));
    assert.equal(photoAmenityFlags(house).evChargers, /\bev chargers?\b/.test(blob));
    assert.equal(photoAmenityFlags(house).riverFrontage, /\bprovo river\b/.test(blob) || /\briver frontage\b/.test(blob));
  }
});

test('starter packs are house-accurate and carry no fees or secrets', () => {
  assert.deepEqual(
    shotPacks({ house: 'river' }).map((pack) => pack.id),
    ['river-riverbank-twilight', 'river-sauna-steam', 'river-main-lodge', 'river-recreation-ev', 'river-game-garage'],
  );
  assert.deepEqual(
    shotPacks({ house: 'ranch' }).map((pack) => pack.id),
    ['ranch-lawn-pergola', 'ranch-living-room', 'ranch-game-room', 'ranch-casita'],
  );
  assert.deepEqual(
    shotPacks({ house: 'lindon' }).map((pack) => pack.id),
    ['lindon-fireplace', 'lindon-porch-view', 'lindon-backyard'],
  );
  assert.equal(shotPacks().length, 12);
  assert.equal(shotPacks({ hideLindon: true }).length, 9);
  assert.equal(shotPacks({ hideLindon: true, house: 'lindon' }).length, 0);
  assert.equal(new Set(shotPacks().map((pack) => pack.id)).size, 12);

  const packs = shotPacks();
  for (const season of PHOTO_SEASONS) assert.equal(packs.some((pack) => pack.season === season), true);
  for (const shotType of SHOT_TYPES) assert.equal(packs.some((pack) => pack.shotType === shotType), true);

  for (const pack of packs) {
    const blob = JSON.stringify(pack);
    assert.equal(blob.includes('$'), false, pack.id);
    assert.equal(/partner contribution|\bTodd\b|door code|password/i.test(blob), false, pack.id);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(blob), false, pack.id);
    assert.equal(scrubStagingNotes(pack.title), pack.title, pack.id);
    assert.equal(scrubStagingNotes(pack.stagingNotes), pack.stagingNotes, pack.id);
    const published = publishedBlob(pack.house);
    for (const phrase of pack.grounds.split(' \u00b7 ')) {
      assert.equal(published.includes(phrase.toLowerCase()), true, `${pack.id} missing ${phrase}`);
    }
    const spoken = `${pack.title} ${pack.stagingNotes} ${pack.grounds}`;
    if (pack.house !== 'river') assert.equal(/sauna|ev charger|riverbank|riverfront|provo river/i.test(spoken), false, pack.id);
    if (pack.house === 'lindon') assert.equal(/hot[\s-]?tub/i.test(spoken), false, pack.id);
  }

  const river = shotPacks({ house: 'river' }).map((pack) => `${pack.title} ${pack.grounds}`).join('\n');
  assert.match(river, /riverbank/i);
  assert.match(river, /golden-hour/i);
  assert.match(river, /twilight/i);
  assert.match(river, /sauna/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /snow/i);
  assert.match(river, /steam/i);
  assert.match(river, /Main Lodge/);
  assert.match(river, /great room/i);
  assert.match(river, /kitchen/i);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /EV chargers/);
  assert.match(river, /game garage/i);

  const ranch = shotPacks({ house: 'ranch' }).map((pack) => `${pack.title} ${pack.stagingNotes}`).join('\n');
  assert.match(ranch, /canyon lawn/i);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /dusk/i);
  assert.match(ranch, /living room/i);
  assert.match(ranch, /Game Room/);
  assert.match(ranch, /casita/i);
  assert.equal(/sauna|ev charger|riverfront|riverbank|provo river/i.test(ranch), false);

  const lindon = shotPacks({ house: 'lindon' }).map((pack) => `${pack.title} ${pack.stagingNotes}`).join('\n');
  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /front porch/i);
  assert.match(lindon, /balcony/i);
  assert.match(lindon, /Timpanogos/);
  assert.match(lindon, /fenced/i);
  assert.match(lindon, /barbecue/i);
  assert.equal(/hot[\s-]?tub|sauna|ev charger/i.test(lindon), false);
});

test('applying a pack starts from empty, stays idempotent, and hides Lindon', () => {
  const river = applyHousePack(emptyPhotoRefresh(), 'river');
  assert.equal(river.ok, true);
  if (!river.ok) return;
  assert.equal(river.added, 5);
    assert.deepEqual(
      river.state.shots.map((shot) => shot.id),
      [
        'shot-river-main-lodge',
        'shot-river-sauna-steam',
        'shot-river-game-garage',
        'shot-river-recreation-ev',
        'shot-river-riverbank-twilight',
      ],
    );
  assert.equal(river.state.shots.every((shot) => shot.status === 'planned' && shot.lastCapturedIso === null), true);
  const again = applyHousePack(river.state, 'river');
  assert.equal(again.ok, true);
  if (!again.ok) return;
  assert.equal(again.added, 0);
  assert.equal(again.state.shots.length, 5);

  const hidden = applyHousePack(emptyPhotoRefresh(), 'lindon', { hideLindon: true });
  assert.deepEqual(hidden, { ok: false, reason: 'hidden', state: emptyPhotoRefresh() });
  const bad = applyHousePack(emptyPhotoRefresh(), 'cabin');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'invalid');

  const all = withPacks();
  assert.equal(all.shots.length, 12);
  assert.equal(withPacks(true).shots.length, 9);
  assert.equal(withPacks(true).shots.some((shot) => shot.house === 'lindon'), false);
});

test('freshness is needs a shoot, fresh through day 365, and refresh due after that', () => {
  assert.equal(FRESH_WINDOW_DAYS, 365);
  assert.equal(captureAgeDays(null, TODAY), null);
  assert.equal(captureAgeDays('2025-02-29', TODAY), null);
  assert.equal(captureAgeDays('2026-12-12', TODAY), 0);
  assert.equal(captureAgeDays('2026-12-13', TODAY), -1);
  assert.equal(captureAgeDays('2025-12-12', TODAY), 365);
  assert.equal(captureAgeDays('2025-12-11', TODAY), 366);
  assert.equal(captureAgeDays('2024-02-29', '2025-02-28'), 365);
  assert.equal(captureAgeDays('2024-02-29', '2025-03-01'), 366);
  assert.equal(shotFreshness(null, TODAY), 'needs_shoot');
  assert.equal(shotFreshness('2025-02-29', TODAY), 'needs_shoot');
  assert.equal(shotFreshness('2026-12-13', TODAY), 'fresh');
  assert.equal(shotFreshness('2025-12-12', TODAY), 'fresh');
  assert.equal(shotFreshness('2024-02-29', '2025-02-28'), 'fresh');
  assert.equal(shotFreshness('2025-12-11', TODAY), 'refresh_due');
  assert.equal(shotFreshness('2024-02-29', '2025-03-01'), 'refresh_due');
  assert.deepEqual(SHOT_FRESHNESS, ['needs_shoot', 'fresh', 'refresh_due']);
});

test('mark captured today and mark published keep the capture date honest', () => {
  const planned = must(saveShot(emptyPhotoRefresh(), shotInput(), { todayIso: TODAY }));
  const id = planned.shots[0]?.id ?? '';
  assert.equal(listShots(planned, { todayIso: TODAY })[0]?.freshness, 'needs_shoot');
  const publishedFirst = must(markPublished(planned, id, { todayIso: TODAY }));
  assert.equal(publishedFirst.shots[0]?.status, 'published');
  assert.equal(publishedFirst.shots[0]?.lastCapturedIso, null);
  assert.equal(listShots(publishedFirst, { todayIso: TODAY })[0]?.freshness, 'needs_shoot');

  const stale = must(
    saveShot(emptyPhotoRefresh(), shotInput({ status: 'published', lastCapturedIso: '2020-01-01' }), { todayIso: TODAY }),
  );
  const staleId = stale.shots[0]?.id ?? '';
  assert.equal(summarizePhotos(stale, { todayIso: TODAY }).published, 1);
  assert.equal(summarizePhotos(stale, { todayIso: TODAY }).refreshDue, 1);
  const reshot = must(markCapturedToday(stale, staleId, { todayIso: TODAY }));
  assert.equal(reshot.shots[0]?.status, 'captured');
  assert.equal(reshot.shots[0]?.lastCapturedIso, TODAY);
  assert.equal(shotFreshness(reshot.shots[0]?.lastCapturedIso ?? null, TODAY), 'fresh');
  const republished = must(markPublished(reshot, staleId, { todayIso: TODAY }));
  assert.equal(republished.shots[0]?.status, 'published');
  assert.equal(republished.shots[0]?.lastCapturedIso, TODAY);

  const missing = markCapturedToday(planned, 'missing-shot', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const owner = must(applyHousePack(emptyPhotoRefresh(), 'lindon'));
  const lindonId = owner.shots[0]?.id ?? '';
  const hidden = markPublished(owner, lindonId, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.state.shots.find((shot) => shot.id === lindonId)?.status, 'planned');
});

test('staging notes drop codes, passwords, phones, and prices, and keep ordinary words', () => {
  assert.equal(scrubStagingNotes('Fast Wi-Fi in the lodge'), 'Fast Wi-Fi in the lodge');
  assert.equal(scrubStagingNotes('The heated game garage is ready.'), 'The heated game garage is ready.');
  assert.equal(scrubStagingNotes('Door code is 4821'), '');
  assert.equal(scrubStagingNotes('Wi-Fi password is alpine'), '');
  assert.equal(
    scrubStagingNotes('Call 801-555-0199 tonight. Wi-Fi password is alpine. Budget $450.'),
    'Call [removed] tonight. [removed]. Budget [removed].',
  );
  assert.equal(scrubStagingNotes('Prints are USD 40 and 40 dollars.'), 'Prints are [removed] and [removed].');
  assert.equal(scrubStagingNotes('See https://example.test/camera later.'), 'See [removed] later.');
  const saved = must(
    saveShot(
      emptyPhotoRefresh(),
      shotInput({
        title: 'Dusk frame',
        stagingNotes: 'Call 801-555-0199 tonight. Wi-Fi password is alpine. Budget $450.',
      }),
    ),
  );
  const notes = saved.shots[0]?.stagingNotes ?? '';
  assert.equal(notes.includes('801'), false);
  assert.equal(notes.includes('alpine'), false);
  assert.equal(notes.includes('$'), false);
  assert.equal(notes.includes('450'), false);
  assert.match(notes, /Call/);
  const blocked = saveShot(emptyPhotoRefresh(), shotInput({ title: 'Door code is 4821' }));
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'invalid');
});

test('a frame that the house does not publish is refused', () => {
  const cases: Array<{ house: PhotoHouseId; title: string }> = [
    { house: 'ranch', title: 'Barrel sauna detail' },
    { house: 'ranch', title: 'Three EV chargers at dusk' },
    { house: 'ranch', title: 'Provo River frontage' },
    { house: 'ranch', title: 'Riverbank at dusk' },
    { house: 'lindon', title: 'Hot tub glow' },
    { house: 'lindon', title: 'Barrel sauna glow' },
    { house: 'lindon', title: 'EV charger by the porch' },
    { house: 'lindon', title: 'Provo Riverbank twilight' },
  ];
  for (const item of cases) {
    const result = saveShot(emptyPhotoRefresh(), shotInput({ house: item.house, title: item.title }));
    assert.equal(result.ok, false, item.title);
    if (!result.ok) assert.equal(result.reason, 'amenity', item.title);
  }
  const river = saveShot(
    emptyPhotoRefresh(),
    shotInput({ title: 'Barrel sauna, hot tub, and EV chargers on the Provo River' }),
  );
  assert.equal(river.ok, true);
  const hidden = saveShot(emptyPhotoRefresh(), shotInput({ house: 'lindon', title: 'Stone fireplace' }), { hideLindon: true });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
});

test('filters and the KPI strip follow the visible shotlist', () => {
  const state = withPacks();
  const summary = summarizePhotos(state, { todayIso: TODAY });
  assert.equal(summary.total, 12);
  assert.equal(summary.published, 0);
  assert.equal(summary.refreshDue, 0);
  assert.equal(summary.needsShoot, 12);
  assert.equal(summary.fresh, 0);
  assert.equal(summary.seasonalCoverage, 4);
  assert.equal(summary.seasonCount, 4);
  assert.deepEqual(summary.seasonsPresent, [...PHOTO_SEASONS]);

  const lindon = summarizePhotos(state, { house: 'lindon', todayIso: TODAY });
  assert.equal(lindon.total, 3);
  assert.equal(lindon.seasonalCoverage, 3);
  assert.deepEqual(lindon.seasonsPresent, ['winter', 'summer', 'autumn']);

  const partner = summarizePhotos(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.partnerView, true);
  assert.equal(partner.total, 9);
  assert.equal(partner.byHouse.lindon, undefined);
  assert.equal(partner.seasonalCoverage, 4);

  const winter = listShots(state, { season: 'winter', todayIso: TODAY });
  assert.equal(winter.length > 0, true);
  assert.equal(winter.every((shot) => shot.season === 'winter'), true);
  assert.equal(listShots(state, { house: 'river', todayIso: TODAY }).every((shot) => shot.house === 'river'), true);
  assert.equal(listShots(state, { status: 'captured', todayIso: TODAY }).length, 0);
  assert.equal(listShots(state, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
  assert.equal(listShots(state, { freshness: 'needs_shoot', todayIso: TODAY }).length, 12);
  assert.equal(listShots(state, { freshness: 'fresh', todayIso: TODAY }).length, 0);
});

test('the photographer brief names frames and omits Lindon in a partner session', () => {
  const state = withPacks();
  const brief = photographerBrief(state, { todayIso: TODAY });
  assert.match(brief, new RegExp(PHOTOGRAPHER_BRIEF_TITLE));
  assert.match(brief, /As of 2026-12-12/);
  assert.match(brief, /Seasonal coverage: 4 of 4/);
  assert.match(brief, /Main Lodge great room and kitchen/);
  assert.match(brief, /Wide canyon lawn and pergola hot tub at dusk/);
  assert.match(brief, /Stone fireplace dusk glow/);
  assert.match(brief, /Staging checklist/);
  assert.match(brief, /Frames and staging only/);
  assert.equal(brief.includes('$'), false);
  assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(brief), false);

  const partner = photographerBrief(state, { hideLindon: true, todayIso: TODAY });
  assert.match(partner, /River House and Ranch House/);
  assert.equal(/Lindon House/.test(partner), false);
  assert.equal(/Timpanogos/.test(partner), false);
  assert.equal(partner.toLowerCase().includes('lindon'), false);
  assert.match(photographerBrief(emptyPhotoRefresh(), { todayIso: TODAY }), /No shots planned/);
});

test('csv cells escape formulas and partner exports omit Lindon', () => {
  assert.equal(escapePhotoCsvCell('plain'), 'plain');
  assert.equal(escapePhotoCsvCell('a,b'), '"a,b"');
  assert.equal(escapePhotoCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapePhotoCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapePhotoCsvCell('=cmd'), "'=cmd");
  assert.equal(escapePhotoCsvCell('+1'), "'+1");
  assert.equal(escapePhotoCsvCell('-1'), "'-1");
  assert.equal(escapePhotoCsvCell('@sum'), "'@sum");
  assert.equal(escapePhotoCsvCell('=a,b'), `"'=a,b"`);

  const state = must(
    saveShot(emptyPhotoRefresh(), shotInput({ title: '=SUM(1,2)', stagingNotes: 'See a, "b"\nnext' })),
  );
  const csv = exportPhotoCsv(state, { todayIso: TODAY });
  assert.match(csv, /"'=SUM\(1,2\)"/);
  assert.match(csv, /"See a, ""b""\nnext"/);
  assert.match(exportPhotoCsv(withPacks(), { todayIso: TODAY }), /Casita \u00b7 Its own bath and kitchenette, apart from the main house/);

  const partner = exportPhotoCsv(withPacks(), { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.toLowerCase().includes('lindon'), false);
  assert.equal(partner.includes('$'), false);
  const owner = exportPhotoCsv(withPacks(), { todayIso: TODAY });
  assert.match(owner, /,lindon,/);
});

test('json export carries freshness and the partner flag', () => {
  const json = exportPhotoJson(withPacks(), { hideLindon: true, todayIso: TODAY });
  const parsed = JSON.parse(json) as { partnerView: boolean; summary: { total: number }; shots: { house: string }[] };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.summary.total, 9);
  assert.equal(parsed.shots.some((shot) => shot.house === 'lindon'), false);
  assert.equal(json.includes('$'), false);
  const owner = JSON.parse(exportPhotoJson(withPacks(), { todayIso: TODAY })) as { shots: { freshness: string }[] };
  assert.equal(owner.shots.length, 12);
  assert.equal(owner.shots.every((shot) => shot.freshness === 'needs_shoot'), true);
});

test('a partner save merges and preserves Lindon rows already in storage', () => {
  const lindonRow = {
    id: 'shot-lindon-fireplace',
    house: 'lindon',
    title: 'Stone fireplace dusk glow',
    season: 'winter',
    shotType: 'hero_interior',
    status: 'planned',
    lastCapturedIso: null,
    stagingNotes: 'Owner note stays',
    packId: 'lindon-fireplace',
    keepMe: 'yes',
  };
  const store = memory(JSON.stringify({ version: 1, shots: [lindonRow] }));
  const loaded = loadPhotoRefresh(store, { hideLindon: true });
  assert.equal(loaded.shots.some((shot) => shot.house === 'lindon'), false);
  const next = must(applyHousePack(loaded, 'ranch', { hideLindon: true }));
  const wiped = {
    version: 1 as const,
    shots: [...next.shots, { ...lindonRow, stagingNotes: 'wiped', keepMe: 'no' }],
  };
  savePhotoRefresh(store, wiped, { hideLindon: true });
  const raw = JSON.parse(store.raw() ?? '{}') as { shots: Array<Record<string, unknown>> };
  const kept = raw.shots.find((shot) => shot.house === 'lindon');
  assert.equal(kept?.stagingNotes, 'Owner note stays');
  assert.equal(kept?.keepMe, 'yes');
  assert.equal(raw.shots.some((shot) => shot.house === 'ranch'), true);
  assert.equal(raw.shots.some((shot) => shot.stagingNotes === 'wiped'), false);

  const ownerView = loadPhotoRefresh(store);
  assert.equal(ownerView.shots.some((shot) => shot.house === 'lindon' && shot.stagingNotes === 'Owner note stays'), true);
});

test('an owner save rewrites the stored shotlist, including Lindon', () => {
  const store = memory(
    JSON.stringify({
      version: 1,
      shots: [
        {
          id: 'shot-lindon-custom-1',
          house: 'lindon',
          title: 'Stone fireplace dusk glow',
          season: 'winter',
          shotType: 'hero_interior',
          status: 'planned',
          lastCapturedIso: null,
          stagingNotes: 'Old note',
          packId: null,
          keepMe: 'yes',
        },
      ],
    }),
  );
  const loaded = loadPhotoRefresh(store);
  const updated = must(
    saveShot(loaded, {
      id: 'shot-lindon-custom-1',
      house: 'lindon',
      title: 'Stone fireplace dusk glow',
      season: 'winter',
      shotType: 'hero_interior',
      status: 'scheduled',
      stagingNotes: 'Updated owner note',
    }),
  );
  savePhotoRefresh(store, updated);
  const raw = JSON.parse(store.raw() ?? '{}') as { shots: Array<Record<string, unknown>> };
  const row = raw.shots.find((shot) => shot.id === 'shot-lindon-custom-1');
  assert.equal(row?.stagingNotes, 'Updated owner note');
  assert.equal(row?.status, 'scheduled');
  assert.equal(row?.keepMe, undefined);
});

test('storage drops corrupt rows and does not throw when it is blocked', () => {
  const loaded = loadPhotoRefresh(
    memory(
      JSON.stringify({
        version: 1,
        shots: [
          {
            id: 'bad-sauna',
            house: 'ranch',
            title: 'Barrel sauna refresh',
            season: 'winter',
            shotType: 'amenity_detail',
            status: 'planned',
            lastCapturedIso: null,
            stagingNotes: '',
            packId: null,
          },
          {
            id: 'bad-tub',
            house: 'lindon',
            title: 'Hot tub glow',
            season: 'summer',
            shotType: 'amenity_detail',
            status: 'planned',
            lastCapturedIso: null,
            stagingNotes: '',
            packId: null,
          },
          {
            id: 'bad-status',
            house: 'river',
            title: 'Bank light',
            season: 'autumn',
            shotType: 'twilight_exterior',
            status: 'done',
            lastCapturedIso: null,
            stagingNotes: '',
            packId: null,
          },
          {
            id: 'leap-day',
            house: 'river',
            title: 'Bank light',
            season: 'autumn',
            shotType: 'twilight_exterior',
            status: 'captured',
            lastCapturedIso: '2025-02-29',
            stagingNotes: 'Fast Wi-Fi in the lodge',
            packId: null,
          },
          {
            id: 'kept-leap',
            house: 'river',
            title: 'Snow light',
            season: 'winter',
            shotType: 'twilight_exterior',
            status: 'captured',
            lastCapturedIso: '2024-02-29',
            stagingNotes: '',
            packId: null,
          },
        ],
      }),
    ),
  );
  assert.deepEqual(
    loaded.shots.map((shot) => shot.id),
    ['kept-leap', 'leap-day'],
  );
  assert.equal(loaded.shots.find((shot) => shot.id === 'leap-day')?.lastCapturedIso, null);
  assert.equal(loaded.shots.find((shot) => shot.id === 'leap-day')?.stagingNotes, 'Fast Wi-Fi in the lodge');
  assert.equal(loaded.shots.find((shot) => shot.id === 'kept-leap')?.lastCapturedIso, '2024-02-29');
  assert.deepEqual(loadPhotoRefresh(memory('not json')).shots, []);
  assert.deepEqual(loadPhotoRefresh(memory('{"version":1,"shots":[]}')).shots, []);

  const junk = memory('{');
  savePhotoRefresh(junk, emptyPhotoRefresh(), { hideLindon: true });
  assert.equal(junk.raw(), '{');
  const newer = memory(JSON.stringify({ version: 2, shots: [{ house: 'lindon', title: 'Keep' }] }));
  savePhotoRefresh(newer, withPacks(true), { hideLindon: true });
  assert.equal(JSON.parse(newer.raw() ?? '{}').version, 2);

  const blocked: PhotoStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadPhotoRefresh(blocked).shots, []);
  assert.doesNotThrow(() => savePhotoRefresh(blocked, emptyPhotoRefresh(), { hideLindon: true }));
  assert.doesNotThrow(() => savePhotoRefresh(blocked, emptyPhotoRefresh()));
});

test('custom shots can be edited and removed, and titles stay short', () => {
  const created = must(saveShot(emptyPhotoRefresh(), shotInput({ status: 'scheduled', stagingNotes: 'Set the lights.' })));
  const id = created.shots[0]?.id ?? '';
  assert.match(id, /^shot-river-custom-1$/);
  assert.equal(created.shots[0]?.status, 'scheduled');
  const edited = must(
    saveShot(created, {
      id,
      house: 'river',
      title: 'Bank light revised',
      season: 'winter',
      shotType: 'hero_interior',
      stagingNotes: 'Door code is 4821 and the lodge is ready.',
    }),
  );
  assert.equal(edited.shots[0]?.title, 'Bank light revised');
  assert.equal(edited.shots[0]?.season, 'winter');
  assert.equal(edited.shots[0]?.stagingNotes.includes('4821'), false);
  assert.match(edited.shots[0]?.stagingNotes ?? '', /lodge is ready/);
  const removed = must(removeShot(edited, id));
  assert.equal(removed.shots.length, 0);
  const missing = removeShot(removed, id);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');

  const longTitle = 'Lodge frame '.repeat(20);
  const clipped = must(saveShot(emptyPhotoRefresh(), shotInput({ title: longTitle })));
  assert.equal((clipped.shots[0]?.title.length ?? 0) <= TITLE_LIMIT, true);
  assert.equal(TITLE_LIMIT, 80);
  assert.equal(NOTES_LIMIT, 400);
  const stale = saveShot(removed, { ...shotInput(), id: 'shot-river-custom-9' });
  assert.equal(stale.ok, false);
  if (!stale.ok) assert.equal(stale.reason, 'not_found');
});

test('the lead, checklist, and refusal copy stay free of fees and secrets', () => {
  assert.match(photoDeskLead(false), /Lindon House/);
  assert.equal(/Lindon House/.test(photoDeskLead(true)), false);
  assert.match(photoDeskLead(true), /River House and Ranch House/);
  assert.equal(photoDeskLead(false).includes('$'), false);
  const checklist = STAGING_CHECKLIST.join('\n');
  assert.equal(checklist.includes('$'), false);
  assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(checklist), false);
  for (const reason of ['hidden', 'invalid', 'not_found', 'amenity', 'duplicate'] as const) {
    const message = photoRefusalMessage(reason);
    assert.equal(message.length > 0, true);
    assert.equal(message.includes('$'), false);
  }
  assert.equal(resolvePhotoToday(TODAY), TODAY);
  assert.equal(resolvePhotoToday(` ${TODAY} `), TODAY);
  assert.match(resolvePhotoToday('2026-02-31'), /^\d{4}-\d{2}-\d{2}$/);
  assert.notEqual(resolvePhotoToday('2026-02-31'), '2026-02-31');
  const now = new Date(2026, 11, 12);
  assert.equal(resolvePhotoToday('nope', now), TODAY);
});

test('the engine and the desk invent no prices, secrets, or contribution tracking', () => {
  const engine = readFileSync(new URL('./photo-refresh.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/PhotoRefreshDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution/i.test(source), false);
    assert.equal(/\bTodd\b/.test(source), false);
    assert.equal(/\$\d/.test(source), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(source), false);
    assert.equal(source.includes('801-'), false);
  }
  assert.equal(/\blocalStorage\b|\bdocument\b/.test(engine), false);
  assert.equal(/\bwindow\s*\./.test(engine), false);
  assert.match(desk, /localStorage/);
  assert.match(desk, /data-bot="photo-refresh-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /data-bot="photo-copy-brief"/);
  assert.match(desk, /data-bot="photo-export-csv"/);
  assert.match(desk, /data-bot="photo-export-json"/);
  assert.match(desk, /data-bot="photo-brief"/);
  assert.match(desk, /data-bot="photo-save"/);
  assert.match(desk, /data-bot=\{`photo-pack-\$\{id\}`\}/);
  assert.match(desk, /data-bot=\{`photo-house-\$\{id\}`\}/);
  assert.match(desk, /data-bot=\{`photo-season-\$\{item\}`\}/);
  assert.match(desk, /data-bot=\{`photo-status-\$\{item\}`\}/);
  assert.match(desk, /data-bot=\{`photo-capture-\$\{shot\.id\}`\}/);
  assert.match(desk, /data-bot=\{`photo-publish-\$\{shot\.id\}`\}/);
  assert.match(desk, /visiblePhotoHouses\(hideLindon\)/);
  assert.match(desk, /<textarea/);
  assert.match(desk, /readOnly/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /font-display/);
  assert.equal(desk.includes('AgentsHub'), false);
  assert.equal(/from ['"].*App['"]/.test(desk), false);
  for (const status of SHOT_STATUSES) assert.equal(engine.includes(`'${status}'`), true);
  assert.equal(engine.includes("'uml-photo-refresh-v1'"), true);
});
