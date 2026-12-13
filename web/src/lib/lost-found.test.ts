import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LostFoundDesk } from '../components/LostFoundDesk.tsx';
import { houseProfile } from './house-catalog.ts';
import {
  HOLD_DAYS,
  HOLD_ENDING_SOON_DAY,
  LABEL_MAX,
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_HOUSES,
  LOST_FOUND_STATUSES,
  LOST_FOUND_STORAGE_KEY,
  LOST_FOUND_ZONES,
  addLostFoundItem,
  composeLostFoundOutreach,
  daysSinceFound,
  emptyLostFoundLog,
  escapeLostFoundCsvCell,
  exportLostFoundCsv,
  exportLostFoundJson,
  isLostFoundIsoDate,
  listLostFoundItems,
  loadLostFound,
  lostFoundBrief,
  lostFoundDeskLead,
  lostFoundHoldState,
  removeLostFoundItem,
  resolveLostFoundToday,
  saveLostFound,
  scrubLostFoundText,
  shiftUtcIso,
  summarizeLostFound,
  updateLostFoundNote,
  updateLostFoundStatus,
  visibleLostFoundHouses,
  zonesForHouse,
  type FoundItem,
  type FoundItemDraft,
  type LostFoundHouseId,
  type LostFoundLog,
  type LostFoundStatus,
  type LostFoundWriteOptions,
} from './lost-found.ts';

const TODAY = '2026-12-12';
const SECRET_OUTPUT =
  /\$|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|801-|book now|instantly book|pay now|we will charge|password|door code|@|ssn\b|\b\d{3}-\d{2}-\d{4}\b/i;

class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function catalogBlob(house: LostFoundHouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function zoneBlob(house: LostFoundHouseId): string {
  return LOST_FOUND_ZONES[house].map((zone) => zone.label).join('\n');
}

function draft(partial: Partial<FoundItemDraft> & Pick<FoundItemDraft, 'house' | 'label'>): FoundItemDraft {
  const zone = partial.zone ?? LOST_FOUND_ZONES[partial.house][0].id;
  return {
    zone,
    category: 'clothing_gear',
    foundIso: TODAY,
    ...partial,
  };
}

function mustAdd(log: LostFoundLog, input: FoundItemDraft, opts?: LostFoundWriteOptions): { log: LostFoundLog; item: FoundItem } {
  const result = addLostFoundItem(log, input, { todayIso: TODAY, ...opts });
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

test('the log starts empty', () => {
  assert.deepEqual(emptyLostFoundLog().items, []);
  assert.deepEqual(loadLostFound(new MemoryStorage()).items, []);
  assert.deepEqual(visibleLostFoundHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleLostFoundHouses(true), ['river', 'ranch']);
  assert.equal(lostFoundDeskLead(false).includes('$'), false);
  assert.match(lostFoundDeskLead(false), /Lindon House/);
  assert.match(lostFoundDeskLead(false), /Provo Canyon River House/);
  assert.match(lostFoundDeskLead(false), /Utah Mountain Ranch/);
  assert.doesNotMatch(lostFoundDeskLead(true), /Lindon/);
  assert.match(lostFoundDeskLead(true), /starts empty/);
});

test('room zones follow the published houses', () => {
  assert.equal(HOLD_DAYS, 30);
  assert.equal(HOLD_ENDING_SOON_DAY, 23);
  assert.equal(/\bsauna\b/i.test(catalogBlob('ranch')), false);
  assert.equal(/\bsauna\b/i.test(catalogBlob('lindon')), false);
  assert.equal(/\bhot tub\b/i.test(catalogBlob('lindon')), false);
  assert.equal(/\bfenced\b/i.test(catalogBlob('river')), false);
  assert.match(catalogBlob('river'), /barrel sauna/i);
  assert.match(catalogBlob('river'), /heated game garage/i);
  assert.match(catalogBlob('river'), /recreation wing/i);
  assert.match(catalogBlob('ranch'), /hot tub/i);
  assert.match(catalogBlob('ranch'), /fenced yard/i);
  assert.match(catalogBlob('ranch'), /casita/i);
  assert.match(catalogBlob('lindon'), /stone fireplace/i);
  assert.match(catalogBlob('lindon'), /coffee/i);
  assert.match(catalogBlob('lindon'), /covered front porch/i);

  assert.equal(LOST_FOUND_ZONES.river.length, 6);
  assert.equal(LOST_FOUND_ZONES.ranch.length, 6);
  assert.equal(LOST_FOUND_ZONES.lindon.length, 5);
  assert.match(zoneBlob('river'), /Main Lodge bedrooms\/living/);
  assert.match(zoneBlob('river'), /Main Lodge kitchen/);
  assert.match(zoneBlob('river'), /Recreation Wing/);
  assert.match(zoneBlob('river'), /Heated game garage/);
  assert.match(zoneBlob('river'), /Hot tub \/ barrel sauna area/);
  assert.match(zoneBlob('river'), /Riverside grounds/);
  assert.doesNotMatch(zoneBlob('river'), /fenced/i);
  assert.doesNotMatch(zoneBlob('ranch'), /\bsauna\b|\briverfront\b|\briverside\b|\bev charger/i);
  assert.match(zoneBlob('ranch'), /Pergola \/ hot tub area/);
  assert.match(zoneBlob('ranch'), /Fenced lawn\/yard/);
  assert.match(zoneBlob('ranch'), /Detached casita/);
  assert.match(zoneBlob('ranch'), /Game room/);
  assert.doesNotMatch(zoneBlob('lindon'), /\bhot tub\b|\bsauna\b|\bev charger/i);
  assert.match(zoneBlob('lindon'), /Living room \/ stone fireplace/);
  assert.match(zoneBlob('lindon'), /Kitchen & coffee station/);
  assert.match(zoneBlob('lindon'), /Covered front porch/);
  assert.match(zoneBlob('lindon'), /Fenced yard \/ grill patio/);
  assert.equal(zonesForHouse('lindon', { hideLindon: true }).length, 0);
  assert.equal(zonesForHouse('river', { hideLindon: true }).length, LOST_FOUND_ZONES.river.length);
  assert.deepEqual(zonesForHouse('cabin'), []);

  for (const house of LOST_FOUND_HOUSES) {
    const ids = LOST_FOUND_ZONES[house].map((zone) => zone.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('UTC courtesy-hold boundaries are exact', () => {
  assert.equal(shiftUtcIso(TODAY, -31), '2026-11-11');
  assert.equal(daysSinceFound('2026-11-11', TODAY), 31);
  assert.equal(daysSinceFound('2026-11-12', TODAY), 30);
  assert.equal(daysSinceFound('2026-11-19', TODAY), 23);
  assert.equal(daysSinceFound('2026-11-20', TODAY), 22);
  assert.equal(daysSinceFound(TODAY, TODAY), 0);

  for (const days of [0, 1, 22]) {
    const found = shiftUtcIso(TODAY, -days);
    assert.ok(found);
    assert.equal(daysSinceFound(found, TODAY), days);
    assert.equal(lostFoundHoldState({ status: 'logged', foundIso: found }, TODAY), 'active_hold');
  }
  for (const days of [23, 24, 30]) {
    const found = shiftUtcIso(TODAY, -days);
    assert.ok(found);
    assert.equal(lostFoundHoldState({ status: 'guest_notified', foundIso: found }, TODAY), 'hold_ending_soon');
  }
  for (const days of [31, 45]) {
    const found = shiftUtcIso(TODAY, -days);
    assert.ok(found);
    assert.equal(lostFoundHoldState({ status: 'awaiting_label', foundIso: found }, TODAY), 'past_30d_hold');
  }

  const ahead = shiftUtcIso(TODAY, 4);
  assert.ok(ahead);
  assert.equal(daysSinceFound(ahead, TODAY), -4);
  assert.equal(lostFoundHoldState({ status: 'logged', foundIso: ahead }, TODAY), 'active_hold');

  for (const status of ['shipped', 'picked_up', 'donated_after_hold'] as const) {
    for (const days of [0, 23, 45]) {
      const found = shiftUtcIso(TODAY, -days);
      assert.ok(found);
      assert.equal(lostFoundHoldState({ status, foundIso: found }, TODAY), 'closed');
    }
  }

  assert.equal(daysSinceFound('2024-02-29', '2024-03-30'), 30);
  assert.equal(lostFoundHoldState({ status: 'logged', foundIso: '2024-02-29' }, '2024-03-30'), 'hold_ending_soon');
  assert.equal(daysSinceFound('2024-02-29', '2024-03-31'), 31);
  assert.equal(lostFoundHoldState({ status: 'logged', foundIso: '2024-02-29' }, '2024-03-31'), 'past_30d_hold');
  assert.equal(isLostFoundIsoDate('2024-02-29'), true);
  assert.equal(isLostFoundIsoDate('2026-02-29'), false);
  assert.equal(isLostFoundIsoDate('2026-02-31'), false);
  assert.equal(isLostFoundIsoDate('2026-13-01'), false);
  assert.equal(isLostFoundIsoDate('2026-12-12T00:00:00Z'), false);
  assert.equal(daysSinceFound('2026-02-31', TODAY), null);
  assert.equal(lostFoundHoldState({ status: 'logged', foundIso: 'nope' }, TODAY), 'active_hold');

  const now = new Date(Date.UTC(2026, 11, 12, 18, 30, 0));
  assert.equal(resolveLostFoundToday('nope', now), TODAY);
  assert.equal(resolveLostFoundToday(' 2026-08-01 ', now), '2026-08-01');
  assert.equal(resolveLostFoundToday('2026-02-31', now), TODAY);
});

test('scrubbing removes secrets, prices, phones, and booking phrases', () => {
  const cleaned = scrubLostFoundText(
    'Navy cap door code 4821. Email pat@example.com or 801-555-0199. Book now. $40. SSN 123-45-6789. Card 4111 1111 1111 1111. wifi password SummitGuest. we will charge.',
  );
  assert.match(cleaned, /Navy cap/);
  assert.doesNotMatch(cleaned, /4821/);
  assert.doesNotMatch(cleaned, /pat@example\.com/i);
  assert.doesNotMatch(cleaned, /801/);
  assert.doesNotMatch(cleaned, /book now/i);
  assert.doesNotMatch(cleaned, /\$/);
  assert.doesNotMatch(cleaned, /123-45-6789/);
  assert.doesNotMatch(cleaned, /4111/);
  assert.doesNotMatch(cleaned, /SummitGuest/i);
  assert.doesNotMatch(cleaned, /we will charge/i);
  assert.doesNotMatch(cleaned, /password/i);

  assert.equal(scrubLostFoundText('Instantly book the red jacket'), 'the red jacket');
  assert.equal(scrubLostFoundText('Book now'), '');
  assert.equal(scrubLostFoundText('pay now'), '');
  assert.equal(scrubLostFoundText('we will charge'), '');
  assert.equal(scrubLostFoundText('45 dollars for a hat'), 'for a hat');
  assert.equal(scrubLostFoundText('$18.50 scarf'), 'scarf');
  assert.equal(scrubLostFoundText('Call (801) 555-0199 tomorrow'), 'Call tomorrow');
  assert.equal(scrubLostFoundText('Closet shelf wifi password SummitGuest'), 'Closet shelf');
  assert.equal(scrubLostFoundText(42), '');
  assert.equal(scrubLostFoundText('Kids size 4 coat').includes('Kids size 4 coat'), true);

  const added = mustAdd(emptyLostFoundLog(), draft({
    house: 'river',
    label: 'Red jacket Book now',
    guestLabel: 'Maya 801-555-0100',
    note: 'Closet shelf wifi password SummitGuest',
  }));
  assert.equal(added.item.label, 'Red jacket');
  assert.equal(added.item.guestLabel, 'Maya');
  assert.equal(added.item.note, 'Closet shelf');
  assert.equal(added.item.label.length <= LABEL_MAX, true);
  assert.doesNotMatch(`${added.item.label}\n${added.item.guestLabel}\n${added.item.note}`, SECRET_OUTPUT);
});

test('invalid writes refuse without mutating the log', () => {
  const log = emptyLostFoundLog();
  Object.freeze(log);
  Object.freeze(log.items);
  const zone = LOST_FOUND_ZONES.river[0].id;
  const hidden = addLostFoundItem(
    log,
    draft({ house: 'lindon', zone: LOST_FOUND_ZONES.lindon[0].id, label: 'Wool scarf' }),
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.log, log);

  const badZone = addLostFoundItem(log, draft({ house: 'river', zone: 'river-fenced-yard', label: 'Hat' }), { todayIso: TODAY });
  assert.equal(badZone.ok, false);
  if (!badZone.ok) assert.equal(badZone.reason, 'invalid');
  assert.equal(badZone.log, log);

  const badDate = addLostFoundItem(log, draft({ house: 'river', zone, label: 'Hat', foundIso: '2026-02-31' }), { todayIso: TODAY });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
  assert.equal(badDate.log, log);

  const badHouse = addLostFoundItem(log, draft({ house: 'cabin' as 'river', zone, label: 'Hat' }), { todayIso: TODAY });
  assert.equal(badHouse.ok, false);
  if (!badHouse.ok) assert.equal(badHouse.reason, 'invalid');

  const blank = addLostFoundItem(log, draft({ house: 'river', zone, label: 'Book now' }), { todayIso: TODAY });
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.reason, 'invalid');
  assert.equal(log.items.length, 0);

  const saved = mustAdd(emptyLostFoundLog(), draft({ house: 'ranch', label: 'Canvas tote', foundIso: '2026-12-01' }));
  assert.equal(saved.item.foundIso, '2026-12-01');
  assert.equal(saved.item.updatedIso, TODAY);
  assert.equal(saved.item.status, 'logged');
  assert.notEqual(saved.log, emptyLostFoundLog());
  const stamped = updateLostFoundStatus(saved.log, saved.item.id, 'shipped', { todayIso: '2026-12-20' });
  assert.equal(stamped.ok, true);
  if (!stamped.ok) throw new Error(stamped.reason);
  assert.equal(stamped.item.status, 'shipped');
  assert.equal(stamped.item.updatedIso, '2026-12-20');
  assert.equal(saved.item.status, 'logged');
  assert.equal(lostFoundHoldState(stamped.item, '2026-12-20'), 'closed');

  const noted = updateLostFoundNote(stamped.log, stamped.item.id, 'Picked up. Door code 4821. $15.', { todayIso: '2026-12-21' });
  assert.equal(noted.ok, true);
  if (!noted.ok) throw new Error(noted.reason);
  assert.equal(noted.item.updatedIso, '2026-12-21');
  assert.doesNotMatch(noted.item.note, /4821|\$/);
  assert.match(noted.item.note, /Picked up/);
  assert.equal(stamped.item.note, '');

  const missing = updateLostFoundStatus(noted.log, 'missing-id', 'logged', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.reason, 'missing');
    assert.equal(missing.log, noted.log);
  }
  const blocked = updateLostFoundNote(noted.log, noted.item.id, 'Later', { hideLindon: true, todayIso: TODAY });
  assert.equal(blocked.ok, true);

  const lindon = mustAdd(emptyLostFoundLog(), draft({ house: 'lindon', label: 'Scarf' }));
  const hiddenUpdate = updateLostFoundStatus(lindon.log, lindon.item.id, 'picked_up', { hideLindon: true, todayIso: TODAY });
  assert.equal(hiddenUpdate.ok, false);
  if (!hiddenUpdate.ok) {
    assert.equal(hiddenUpdate.reason, 'hidden');
    assert.equal(hiddenUpdate.log, lindon.log);
  }
  const hiddenRemove = removeLostFoundItem(lindon.log, lindon.item.id, { hideLindon: true });
  assert.equal(hiddenRemove.ok, false);
  if (!hiddenRemove.ok) assert.equal(hiddenRemove.reason, 'hidden');
  assert.equal(lindon.log.items.length, 1);
});

test('summary counts honor filters and the courtesy hold', () => {
  let log = emptyLostFoundLog();
  log = mustAdd(log, draft({
    house: 'river',
    label: 'Beanie',
    foundIso: shiftUtcIso(TODAY, -5) ?? TODAY,
    category: 'clothing_gear',
  })).log;
  log = mustAdd(log, draft({
    house: 'ranch',
    label: 'Charger',
    foundIso: shiftUtcIso(TODAY, -23) ?? TODAY,
    category: 'electronics',
    status: 'guest_notified',
  })).log;
  log = mustAdd(log, draft({
    house: 'river',
    label: 'Rattle',
    foundIso: shiftUtcIso(TODAY, -40) ?? TODAY,
    category: 'kids_baby',
    status: 'awaiting_label',
  })).log;
  log = mustAdd(log, draft({
    house: 'lindon',
    label: 'Scarf',
    category: 'clothing_gear',
    status: 'picked_up',
  })).log;

  const all = summarizeLostFound(log, { todayIso: TODAY });
  assert.equal(all.total, 4);
  assert.equal(all.openInHold, 2);
  assert.equal(all.pastHold, 1);
  assert.equal(all.awaitingLabel, 1);
  assert.equal(all.returnedClosed, 1);
  assert.equal(all.byStatus.logged, 1);
  assert.equal(all.byStatus.guest_notified, 1);
  assert.equal(all.byStatus.awaiting_label, 1);
  assert.equal(all.byStatus.picked_up, 1);

  const partner = summarizeLostFound(log, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.total, 3);
  assert.equal(partner.returnedClosed, 0);
  assert.equal(partner.byStatus.picked_up, 0);

  const ranchOnly = listLostFoundItems(log, { house: 'ranch', todayIso: TODAY });
  assert.equal(ranchOnly.length, 1);
  assert.equal(ranchOnly[0]?.label, 'Charger');
  assert.equal(ranchOnly[0]?.hold, 'hold_ending_soon');

  const electronics = listLostFoundItems(log, { category: 'electronics', hideLindon: true, todayIso: TODAY });
  assert.deepEqual(electronics.map((item) => item.label), ['Charger']);
  const ordered = listLostFoundItems(log, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(ordered.map((item) => item.hold), ['past_30d_hold', 'hold_ending_soon', 'active_hold']);
});

test('partner saves keep hidden Lindon rows and exports omit them', () => {
  const store = new MemoryStorage();
  const lindonRow = {
    id: 'lindon-wool-scarf',
    house: 'lindon',
    zone: LOST_FOUND_ZONES.lindon[0].id,
    category: 'clothing_gear',
    status: 'logged',
    label: 'Wool scarf',
    guestLabel: '',
    note: 'By the sofa',
    foundIso: '2026-12-01',
    updatedIso: '2026-12-01',
    marker: 'keep-lindon',
  };
  store.setItem(LOST_FOUND_STORAGE_KEY, JSON.stringify({ version: 1, items: [lindonRow] }));
  const partner = loadLostFound(store, { hideLindon: true });
  assert.deepEqual(partner.items, []);
  const added = mustAdd(partner, draft({ house: 'river', label: 'Black knit beanie' }), { hideLindon: true });
  assert.equal(added.log.items.some((item) => item.house === 'lindon'), false);
  saveLostFound(store, added.log, { hideLindon: true });
  saveLostFound(store, added.log, { hideLindon: true });
  const raw = JSON.parse(store.getItem(LOST_FOUND_STORAGE_KEY) ?? '{}') as { items: Array<Record<string, unknown>> };
  const hidden = raw.items.filter((row) => row.house === 'lindon');
  assert.equal(hidden.length, 1);
  assert.equal(hidden[0]?.marker, 'keep-lindon');
  assert.equal(hidden[0]?.label, 'Wool scarf');
  assert.equal(raw.items.some((row) => row.house === 'river'), true);

  const owner = loadLostFound(store);
  assert.equal(owner.items.some((item) => item.house === 'lindon' && item.label === 'Wool scarf'), true);
  const again = loadLostFound(store, { hideLindon: true });
  assert.equal(again.items.some((item) => item.house === 'lindon'), false);
  assert.equal(again.items.some((item) => item.label === 'Black knit beanie'), true);

  const refused = addLostFoundItem(
    again,
    draft({ house: 'lindon', label: 'Second scarf' }),
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  assert.equal(refused.log, again);

  const csv = exportLostFoundCsv(owner, { hideLindon: true, todayIso: TODAY });
  assert.equal(csv.toLowerCase().includes('lindon'), false);
  assert.match(csv, /Black knit beanie/);
  const json = JSON.parse(exportLostFoundJson(owner, { hideLindon: true, todayIso: TODAY })) as { items: Array<{ house: string }> };
  assert.equal(json.items.some((item) => item.house === 'lindon'), false);
  assert.equal(json.items.some((item) => item.house === 'river'), true);
  const ownerJson = JSON.parse(exportLostFoundJson(owner, { todayIso: TODAY })) as { items: Array<{ house: string }> };
  assert.equal(ownerJson.items.some((item) => item.house === 'lindon'), true);

  const brief = lostFoundBrief(owner, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(brief, /Lindon/);
  assert.match(brief, /Black knit beanie/);
  assert.equal(brief.includes('$'), false);
  assert.match(brief, /Open \/ In Hold/);
});

test('guest outreach names the house and item and stays free of payment language', () => {
  const river = mustAdd(emptyLostFoundLog(), draft({
    house: 'river',
    zone: LOST_FOUND_ZONES.river[0].id,
    label: 'Black knit beanie',
    guestLabel: 'Maya',
  }));
  const text = composeLostFoundOutreach(river.item);
  assert.match(text, /Hello Maya,/);
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Black knit beanie/);
  assert.match(text, /Main Lodge bedrooms\/living/);
  assert.match(text, /local pickup/);
  assert.match(text, /prepaid return shipping label/);
  assert.match(text, /30-day courtesy hold/);
  assert.doesNotMatch(text, SECRET_OUTPUT);

  const dirty = composeLostFoundOutreach({
    house: 'ranch',
    zone: LOST_FOUND_ZONES.ranch[4].id,
    label: 'Blue hat 801-555-0199 Book now $12',
    guestLabel: 'Sam pat@example.com',
  });
  assert.match(dirty, /Hello Sam,/);
  assert.match(dirty, /Utah Mountain Ranch/);
  assert.match(dirty, /Blue hat/);
  assert.match(dirty, /Pergola \/ hot tub area/);
  assert.doesNotMatch(dirty, /801-|Book now|\$|pat@example|pay now|we will charge|password|door code|sauna|riverfront|EV charger/i);

  const lindon = composeLostFoundOutreach({
    house: 'lindon',
    zone: LOST_FOUND_ZONES.lindon[0].id,
    label: 'Reading glasses',
    guestLabel: '',
  });
  assert.match(lindon, /^Hello,/);
  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /Living room \/ stone fireplace/);
  assert.doesNotMatch(lindon, /hot tub|sauna|EV charger/i);
  assert.doesNotMatch(lindon, SECRET_OUTPUT);

  const listed = listLostFoundItems(river.log, { hideLindon: true, todayIso: TODAY });
  assert.equal(listed.length, 1);
  assert.equal(listed[0]?.outreach, text);
  const withLindon = mustAdd(river.log, draft({ house: 'lindon', label: 'Scarf' })).log;
  const drafts = listLostFoundItems(withLindon, { hideLindon: true, todayIso: TODAY }).map((item) => item.outreach);
  assert.equal(drafts.some((line) => /Lindon/.test(line)), false);
});

test('CSV cells escape formula injection and corrupt storage recovers', () => {
  assert.equal(escapeLostFoundCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeLostFoundCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeLostFoundCsvCell('-2'), "'-2");
  assert.equal(escapeLostFoundCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeLostFoundCsvCell('\tcmd'), "'\tcmd");
  assert.equal(escapeLostFoundCsvCell('hat, blue'), '"hat, blue"');
  assert.equal(escapeLostFoundCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeLostFoundCsvCell('plain'), 'plain');

  const log = mustAdd(emptyLostFoundLog(), draft({
    house: 'river',
    label: '=1+1',
    guestLabel: '+1+1',
    note: 'hat, "blue"',
    category: 'other',
  })).log;
  const csv = exportLostFoundCsv(log, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+1\+1/);
  assert.match(csv, /"hat, ""blue"""/);
  assert.doesNotMatch(csv, /(^|,)=1\+1/m);
  assert.equal(csv.endsWith('\n'), true);
  assert.match(csv, /^id,house,house_name,/);
  const parsed = JSON.parse(exportLostFoundJson(log, { todayIso: TODAY })) as { items: Array<{ label: string }> };
  assert.equal(parsed.items[0]?.label, '=1+1');

  const store = new MemoryStorage();
  store.setItem(LOST_FOUND_STORAGE_KEY, '{');
  assert.deepEqual(loadLostFound(store).items, []);
  store.setItem(LOST_FOUND_STORAGE_KEY, JSON.stringify({ version: 1, items: { nope: true } }));
  assert.deepEqual(loadLostFound(store).items, []);
  store.setItem(LOST_FOUND_STORAGE_KEY, JSON.stringify({
    version: 1,
    items: [log.items[0], { house: 'river', label: 'nope' }, null, 'x'],
  }));
  const recovered = loadLostFound(store);
  assert.equal(recovered.items.length, 1);
  assert.equal(recovered.items[0]?.label, '=1+1');

  const throwing = {
    getItem(): string | null {
      throw new Error('blocked');
    },
    setItem(): void {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadLostFound(throwing).items, []);
  assert.doesNotThrow(() => saveLostFound(throwing, emptyLostFoundLog()));
  assert.doesNotThrow(() => saveLostFound(throwing, log, { hideLindon: true }));
});

test('the desk renders an empty partner view and a full owner view', () => {
  const partner = renderToStaticMarkup(createElement(LostFoundDesk, { hideLindon: true, todayIso: TODAY }));
  const owner = renderToStaticMarkup(createElement(LostFoundDesk, { hideLindon: false, todayIso: TODAY }));

  assert.match(partner, /data-bot="lost-found-desk"/);
  assert.match(partner, /data-hide-lindon="true"/);
  assert.match(partner, /Nothing is logged yet\. The desk starts empty\./);
  assert.match(partner, /Open \/ In Hold/);
  assert.match(partner, /Past 30-Day Hold/);
  assert.match(partner, /Awaiting Label/);
  assert.match(partner, /Returned \/ Closed/);
  assert.match(partner, /role="img"/);
  assert.match(partner, /<title>Lost-and-found status counts<\/title>/);
  assert.match(partner, /--uml-gold/);
  assert.match(partner, /--uml-glacier/);
  assert.match(partner, /prefers-reduced-motion:\s*reduce/);
  assert.match(partner, /:focus-visible/);
  assert.match(partner, /data-bot="lost-found-download-csv"/);
  assert.match(partner, /data-bot="lost-found-copy-brief"/);
  assert.match(partner, /data-bot="lost-found-zone"/);
  assert.match(partner, /Heated game garage/);
  assert.match(partner, /Hot tub \/ barrel sauna area/);
  assert.match(partner, /Recreation Wing/);
  assert.match(partner, /Riverside grounds/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.doesNotMatch(partner, /Lindon/);
  assert.doesNotMatch(partner, /stone fireplace/i);
  assert.doesNotMatch(partner, /fenced/i);
  assert.doesNotMatch(partner, /801-|Book now|Instantly book|pay now|we will charge|\$\d|password|door code/i);
  assert.doesNotMatch(partner, /value="lindon"/);

  assert.match(owner, /data-hide-lindon="false"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /value="lindon"/);
  assert.match(owner, /data-bot="lost-found-house-lindon"/);

  const engine = readFileSync(new URL('./lost-found.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/LostFoundDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution/i.test(source), false);
    assert.equal(/\bTodd\b/.test(source), false);
    assert.equal(/\$\d/.test(source), false);
    assert.equal(/\b\d{3}-\d{3}-\d{4}\b/.test(source), false);
    assert.equal(source.includes('801-'), false);
    assert.equal(/construction split/i.test(source), false);
  }
  assert.match(engine, /uml-lost-found-v1/);
  assert.equal(/\bwindow\b/.test(engine), false);
  assert.match(desk, /export type LostFoundDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(desk, /export function LostFoundDesk/);
  assert.match(desk, /data-bot="lost-found-desk"/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /localStorage/);
  assert.match(desk, /readOnly/);
  assert.match(desk, /visibleLostFoundHouses\(hideLindon\)/);
  assert.equal(desk.includes('AgentsHub'), false);
  for (const status of LOST_FOUND_STATUSES) assert.equal(engine.includes(`'${status}'`), true);
  for (const category of LOST_FOUND_CATEGORIES) assert.equal(engine.includes(`'${category}'`), true);
});
