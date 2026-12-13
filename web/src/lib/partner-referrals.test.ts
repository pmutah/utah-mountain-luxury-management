import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PartnerReferralsDesk } from '../components/PartnerReferralsDesk.tsx';
import {
  CATEGORY_LABEL,
  HOUSE_LABEL,
  PARTNER_CATEGORIES,
  PARTNER_HOUSES,
  PARTNER_SEASONS,
  PARTNER_STATUSES,
  PARTNER_STORAGE_KEY,
  SEASON_LABEL,
  STATUS_LABEL,
  buildGuestConciergeSnippet,
  categoryStarterSlots,
  deletePartner,
  emptyPartnerDirectory,
  escapeCsvCell,
  exportPartnersCsv,
  exportPartnersJson,
  houseFact,
  listPartners,
  loadPartnerDirectory,
  logPartnerReferral,
  partnerDraftRefusal,
  partnerRefusalMessage,
  savePartner,
  savePartnerDirectory,
  scrubPartnerText,
  summarizePartners,
  togglePartnerStatus,
  visiblePartnerHouses,
  type PartnerDirectory,
  type PartnerDraft,
  type PartnerRecord,
  type PartnerRefusal,
  type PartnerStore,
  type PartnerWriteResult,
} from './partner-referrals.ts';

const TODAY = '2026-08-01';

function memory(initial?: string): PartnerStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(PARTNER_STORAGE_KEY, initial);
  return {
    getItem(key: string) {
      return mem.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(PARTNER_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: PartnerWriteResult): PartnerDirectory {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected the partner directory to save');
  return result.directory;
}

function draft(overrides: Partial<PartnerDraft> = {}): PartnerDraft {
  return {
    id: 'pr-chef',
    name: 'North Fork Chef',
    category: 'private_chef',
    houses: ['river'],
    season: 'year_round',
    status: 'active',
    guestPerk: 'A plated dinner at the house',
    hostNote: 'Weekday mornings only',
    ...overrides,
  };
}

function bullets(text: string): string {
  return text
    .split('\n')
    .filter((line) => line.startsWith('- '))
    .join('\n');
}

function partnerById(directory: PartnerDirectory, id: string): PartnerRecord {
  const partner = directory.partners.find((item) => item.id === id);
  assert.ok(partner);
  return partner;
}

test('the directory starts empty with published house facts and no invented partners', () => {
  const empty = emptyPartnerDirectory();
  assert.deepEqual(empty.partners, []);
  assert.equal(empty.version, 1);
  const summary = summarizePartners(empty);
  assert.equal(summary.active, 0);
  assert.equal(summary.categoriesCovered, 0);
  assert.equal(summary.categoryTotal, 9);
  assert.equal(summary.loggedReferrals, 0);
  assert.equal(summary.vettingOrPaused, 0);
  assert.equal(summary.seasonalCovered, 0);
  assert.equal(summary.seasonTotal, 3);
  for (const category of PARTNER_CATEGORIES) {
    assert.equal(summary.byCategory[category], 0);
    assert.equal(CATEGORY_LABEL[category].length > 0, true);
  }
  for (const season of PARTNER_SEASONS) assert.equal(SEASON_LABEL[season].length > 0, true);
  for (const status of PARTNER_STATUSES) assert.equal(STATUS_LABEL[status].length > 0, true);
  for (const house of PARTNER_HOUSES) assert.equal(HOUSE_LABEL[house].length > 0, true);

  const river = houseFact('river');
  assert.match(river.place, /Riverfront canyon lodge near Sundance/);
  assert.match(river.offers, /Hot tub, barrel sauna, and three EV chargers/);
  assert.match(river.omits, /No fenced yard/);
  assert.doesNotMatch(river.offers, /fenced yard/i);
  assert.doesNotMatch(`${river.place} ${river.offers}`, /septic/i);

  const ranch = houseFact('ranch');
  assert.match(ranch.place, /Lindon foothills/);
  assert.match(ranch.offers, /Pergola hot tub/);
  assert.match(ranch.offers, /detached casita/i);
  assert.match(ranch.offers, /game room/i);
  assert.match(ranch.offers, /fenced yard and lawn/i);
  assert.match(ranch.omits, /No sauna, septic, EV chargers, or riverfront/);
  assert.doesNotMatch(ranch.offers, /sauna|septic|riverfront|EV charger/i);

  const lindon = houseFact('lindon');
  assert.match(lindon.offers, /Stone fireplace/);
  assert.match(lindon.offers, /fenced yard/i);
  assert.match(lindon.offers, /porch and balcony/i);
  assert.match(lindon.offers, /grill/i);
  assert.match(lindon.omits, /No hot tub, sauna, septic, or EV chargers/);
  assert.doesNotMatch(lindon.offers, /hot tub|sauna|septic|EV charger/i);

  assert.deepEqual(visiblePartnerHouses(true), ['river', 'ranch']);
  assert.deepEqual(visiblePartnerHouses(false), ['river', 'ranch', 'lindon']);
  const slots = categoryStarterSlots(empty);
  assert.equal(slots.length, 9);
  assert.equal(slots.every((slot) => slot.prompt === 'Name the real business before saving.'), true);
  assert.equal(slots.some((slot) => slot.label.length === 0), false);

  const reasons: PartnerRefusal[] = [
    'name',
    'category',
    'house',
    'season',
    'status',
    'secret',
    'booking',
    'amenity',
    'hidden',
    'not_found',
    'full',
    'id',
  ];
  for (const reason of reasons) {
    const message = partnerRefusalMessage(reason);
    assert.equal(message.length > 10, true);
    assert.doesNotMatch(message, /\d{3}-\d{3}-\d{4}|\$\d|Book now|partner contribution/i);
  }
  assert.match(partnerRefusalMessage('name'), /real business name/i);

  const blank = savePartner(empty, draft({ name: '   ' }));
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.reason, 'name');
  assert.equal(partnerDraftRefusal(draft({ name: '' })), 'name');
  const noHouse = savePartner(empty, draft({ houses: [] }));
  assert.equal(noHouse.ok, false);
  if (!noHouse.ok) assert.equal(noHouse.reason, 'house');
  const badCategory = savePartner(empty, draft({ category: 'spa' }));
  assert.equal(badCategory.ok, false);
  if (!badCategory.ok) assert.equal(badCategory.reason, 'category');
  const badId = savePartner(empty, draft({ id: '!!' }));
  assert.equal(badId.ok, false);
  if (!badId.ok) assert.equal(badId.reason, 'id');
  assert.match(buildGuestConciergeSnippet([], { house: 'moon', season: 'winter' }), /Choose a house/);
  const emptyNote = buildGuestConciergeSnippet([], { house: 'river', season: 'winter' });
  assert.match(emptyNote, /Provo Canyon River House/);
  assert.match(emptyNote, /No fenced yard/);
  assert.match(emptyNote, /No active partners/);
  assert.doesNotMatch(emptyNote, /Book now|801-|\$\d|stars?/i);
});

test('add, edit, log, toggle, and delete keep referral totals honest', () => {
  const implicit = must(savePartner(emptyPartnerDirectory(), { ...draft({ id: 'pr-new' }), status: undefined }, { todayIso: TODAY }));
  assert.equal(implicit.partners[0]?.status, 'vetting');
  assert.equal(implicit.partners[0]?.referralCount, 0);
  assert.equal(implicit.partners[0]?.lastReferredIso, null);
  assert.equal(categoryStarterSlots(implicit).some((slot) => slot.category === 'private_chef'), false);
  assert.equal(categoryStarterSlots(implicit).length, 8);
  const quiet = buildGuestConciergeSnippet(implicit.partners, { house: 'river', season: 'year_round' });
  assert.doesNotMatch(quiet, /North Fork Chef/);

  const ordered = must(savePartner(emptyPartnerDirectory(), draft({ houses: ['lindon', 'ranch', 'river'] }), { todayIso: TODAY }));
  assert.deepEqual(ordered.partners[0]?.houses, ['river', 'ranch', 'lindon']);

  let directory = must(savePartner(emptyPartnerDirectory(), draft(), { todayIso: TODAY }));
  const created = directory.partners[0]?.createdIso;
  assert.equal(directory.partners[0]?.referralCount, 0);
  assert.equal(directory.partners[0]?.lastReferredIso, null);
  assert.equal(created, TODAY);
  const beforeLog = JSON.stringify(directory);
  const logged = logPartnerReferral(directory, 'pr-chef', { todayIso: '2026-08-02' });
  assert.equal(JSON.stringify(directory), beforeLog);
  directory = must(logged);
  assert.equal(partnerById(directory, 'pr-chef').referralCount, 1);
  assert.equal(partnerById(directory, 'pr-chef').lastReferredIso, '2026-08-02');

  directory = must(
    savePartner(directory, draft({ name: 'North Fork Chef Co', guestPerk: 'Updated menu' }), { todayIso: '2026-08-04' }),
  );
  assert.equal(partnerById(directory, 'pr-chef').name, 'North Fork Chef Co');
  assert.equal(partnerById(directory, 'pr-chef').guestPerk, 'Updated menu');
  assert.equal(partnerById(directory, 'pr-chef').referralCount, 1);
  assert.equal(partnerById(directory, 'pr-chef').lastReferredIso, '2026-08-02');
  assert.equal(partnerById(directory, 'pr-chef').createdIso, created);
  assert.equal(partnerById(directory, 'pr-chef').updatedIso, '2026-08-04');
  assert.equal(partnerById(directory, 'pr-chef').hostNote, 'Weekday mornings only');

  const activeSummary = summarizePartners(directory);
  assert.equal(activeSummary.active, 1);
  assert.equal(activeSummary.categoriesCovered, 1);
  assert.equal(activeSummary.loggedReferrals, 1);
  assert.equal(activeSummary.seasonalCovered, 3);
  assert.equal(activeSummary.byCategory.private_chef, 1);

  assert.equal(listPartners(directory, { search: 'north fork', status: 'active' }).length, 1);
  assert.equal(listPartners(directory, { search: 'no-such-business' }).length, 0);
  assert.equal(listPartners(directory, { house: 'ranch' }).length, 0);
  assert.equal(listPartners(directory, { house: 'river', search: 'weekday' }).length, 1);

  let status = partnerById(directory, 'pr-chef').status;
  assert.equal(status, 'active');
  for (const next of ['vetting', 'seasonal_pause', 'retired', 'active'] as const) {
    directory = must(togglePartnerStatus(directory, 'pr-chef', { todayIso: TODAY }));
    status = partnerById(directory, 'pr-chef').status;
    assert.equal(status, next);
  }
  assert.equal(partnerById(directory, 'pr-chef').referralCount, 1);
  directory = must(togglePartnerStatus(directory, 'pr-chef', { todayIso: TODAY }));
  assert.equal(partnerById(directory, 'pr-chef').status, 'vetting');
  const pausedSummary = summarizePartners(directory);
  assert.equal(pausedSummary.active, 0);
  assert.equal(pausedSummary.vettingOrPaused, 1);
  assert.equal(pausedSummary.loggedReferrals, 1);
  assert.equal(pausedSummary.seasonalCovered, 0);
  assert.equal(pausedSummary.categoriesCovered, 0);

  const invalidDay = logPartnerReferral(directory, 'pr-chef', { todayIso: '2026-02-31' });
  assert.equal(invalidDay.ok, true);
  if (invalidDay.ok) {
    assert.notEqual(invalidDay.partner.lastReferredIso, '2026-02-31');
    assert.match(invalidDay.partner.lastReferredIso ?? '', /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(invalidDay.partner.referralCount, 2);
  }

  directory = must(deletePartner(directory, 'pr-chef'));
  assert.equal(directory.partners.length, 0);
  const missing = deletePartner(directory, 'pr-chef');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
  const missingLog = logPartnerReferral(directory, 'pr-missing', { todayIso: TODAY });
  assert.equal(missingLog.ok, false);
  if (!missingLog.ok) assert.equal(missingLog.reason, 'not_found');

  const store = memory();
  const round = must(savePartner(emptyPartnerDirectory(), draft(), { todayIso: TODAY }));
  savePartnerDirectory(store, round);
  assert.deepEqual(loadPartnerDirectory(store).partners, round.partners);
  savePartnerDirectory(store, emptyPartnerDirectory());
  assert.equal(loadPartnerDirectory(store).partners.length, 0);
});

test('secrets, phones, and booking language are scrubbed and refused on save', () => {
  const leaked =
    'Email a@b.co, call 801-555-0100, SSN 123-45-6789, card 4111 1111 1111 1111, account 123456789, door code 4455, wifi password Alps, Book now, pay now, Instantly book, we will charge, 5 stars, $40, reach us at 801-';
  const cleaned = scrubPartnerText(leaked);
  assert.doesNotMatch(cleaned, /a@b\.co|801-|123-45-6789|4111|123456789|4455|Alps|book now|pay now|instantly book|we will charge|5 stars|\$40/i);
  assert.equal(scrubPartnerText('=cmd'), '=cmd');
  assert.equal(scrubPartnerText(42), '');

  const phone = savePartner(emptyPartnerDirectory(), draft({ guestPerk: 'Call 801-555-0100' }));
  assert.equal(phone.ok, false);
  if (!phone.ok) {
    assert.equal(phone.reason, 'secret');
    assert.equal(phone.directory.partners.length, 0);
  }
  const booked = savePartner(emptyPartnerDirectory(), draft({ name: 'Book now Chef' }));
  assert.equal(booked.ok, false);
  if (!booked.ok) assert.equal(booked.reason, 'booking');
  const charged = savePartner(emptyPartnerDirectory(), draft({ hostNote: 'we will charge the guest later' }));
  assert.equal(charged.ok, false);
  if (!charged.ok) assert.equal(charged.reason, 'booking');
  const priced = savePartner(emptyPartnerDirectory(), draft({ guestPerk: 'Dinner is $40' }));
  assert.equal(priced.ok, false);
  if (!priced.ok) assert.equal(priced.reason, 'secret');
});

test('house notes cannot claim an amenity that house does not have', () => {
  const empty = emptyPartnerDirectory();
  const yard = savePartner(empty, draft({ houses: ['river'], guestPerk: 'We set up on the fenced yard' }));
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');
  const tub = savePartner(empty, draft({ houses: ['lindon'], guestPerk: 'Use the hot tub' }));
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');
  const sauna = savePartner(empty, draft({ houses: ['ranch'], guestPerk: 'Barrel sauna towels are ready' }));
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');
  const septic = savePartner(empty, draft({ houses: ['ranch'], guestPerk: 'The septic is behind the barn' }));
  assert.equal(septic.ok, false);
  if (!septic.ok) assert.equal(septic.reason, 'amenity');
  const ev = savePartner(empty, draft({ houses: ['lindon'], guestPerk: 'Park by the EV chargers' }));
  assert.equal(ev.ok, false);
  if (!ev.ok) assert.equal(ev.reason, 'amenity');
  const front = savePartner(empty, draft({ houses: ['ranch'], guestPerk: 'Meet at the riverfront' }));
  assert.equal(front.ok, false);
  if (!front.ok) assert.equal(front.reason, 'amenity');

  const riverTub = savePartner(empty, draft({ houses: ['river'], guestPerk: 'Dinner beside the hot tub' }));
  assert.equal(riverTub.ok, true);
  const guide = savePartner(empty, draft({
    id: 'pr-guide',
    name: 'Canyon Guide',
    category: 'fly_fishing',
    houses: ['ranch'],
    guestPerk: 'A morning on the Provo River',
  }));
  assert.equal(guide.ok, true);
  const grill = savePartner(empty, draft({
    id: 'pr-grill',
    name: 'Valley Grill Co',
    houses: ['lindon'],
    guestPerk: 'Grill night on the porch',
  }));
  assert.equal(grill.ok, true);

  const shared = must(savePartner(empty, draft({
    id: 'pr-shared',
    name: 'House Grocer',
    category: 'grocery_stocking',
    houses: ['river', 'ranch'],
    guestPerk: 'Meet by the fenced yard after the hot tub',
    hostNote: 'HOST-ONLY-NOTE',
  }), { todayIso: TODAY }));
  const riverNote = buildGuestConciergeSnippet(shared.partners, { house: 'river', season: 'year_round' });
  const ranchNote = buildGuestConciergeSnippet(shared.partners, { house: 'ranch', season: 'year_round' });
  assert.doesNotMatch(bullets(riverNote), /fenced yard/i);
  assert.match(bullets(riverNote), /hot tub/i);
  assert.match(bullets(ranchNote), /fenced yard/i);
  assert.doesNotMatch(riverNote, /HOST-ONLY-NOTE/);
  assert.doesNotMatch(ranchNote, /HOST-ONLY-NOTE/);
});

test('the guest snippet lists only active partners for that house and season', () => {
  let directory = must(savePartner(emptyPartnerDirectory(), draft({
    id: 'pr-winter',
    name: 'Winter Skis',
    category: 'ski_delivery',
    season: 'winter',
    houses: ['river'],
    guestPerk: 'Skis waiting at the lodge',
    hostNote: 'WINTER-HOST-NOTE',
  }), { todayIso: TODAY }));
  directory = must(savePartner(directory, draft({
    id: 'pr-year',
    name: 'Year Chef',
    category: 'private_chef',
    season: 'year_round',
    houses: ['river'],
    guestPerk: 'A plated dinner at the house',
    hostNote: 'YEAR-HOST-NOTE',
  }), { todayIso: TODAY }));
  directory = must(savePartner(directory, draft({
    id: 'pr-summer',
    name: 'Summer Paddle',
    category: 'lake_paddle',
    season: 'summer',
    houses: ['river'],
    guestPerk: 'Paddle handoff in the afternoon',
  }), { todayIso: TODAY }));
  directory = must(savePartner(directory, draft({
    id: 'pr-vet',
    name: 'Vetting Photo',
    category: 'photographer',
    season: 'year_round',
    status: 'vetting',
    houses: ['river'],
    guestPerk: 'Portraits after arrival',
  }), { todayIso: TODAY }));
  directory = must(savePartner(directory, draft({
    id: 'pr-ranch',
    name: 'Ranch Only',
    category: 'grocery_stocking',
    season: 'year_round',
    houses: ['ranch'],
    guestPerk: 'Fridge stocked before arrival',
  }), { todayIso: TODAY }));
  directory = must(logPartnerReferral(directory, 'pr-year', { todayIso: TODAY }));
  assert.equal(partnerById(directory, 'pr-year').referralCount, 1);

  const winter = buildGuestConciergeSnippet(directory.partners, { house: 'river', season: 'winter' });
  assert.match(bullets(winter), /Winter Skis/);
  assert.match(bullets(winter), /Year Chef/);
  assert.match(bullets(winter), /A plated dinner at the house/);
  assert.doesNotMatch(bullets(winter), /Summer Paddle|Vetting Photo|Ranch Only/);
  assert.doesNotMatch(winter, /WINTER-HOST-NOTE|YEAR-HOST-NOTE|referral/i);
  assert.doesNotMatch(winter, /\b1\b/);

  const summer = buildGuestConciergeSnippet(directory.partners, { house: 'river', season: 'summer' });
  assert.match(bullets(summer), /Summer Paddle/);
  assert.match(bullets(summer), /Year Chef/);
  assert.doesNotMatch(bullets(summer), /Winter Skis/);

  const year = buildGuestConciergeSnippet(directory.partners, { house: 'river', season: 'year_round' });
  assert.match(bullets(year), /Year Chef/);
  assert.doesNotMatch(bullets(year), /Winter Skis|Summer Paddle/);

  const dirty: PartnerRecord = {
    id: 'pr-dirty',
    name: 'Canyon Chef',
    category: 'private_chef',
    houses: ['river'],
    season: 'year_round',
    status: 'active',
    guestPerk: 'Book now and pay now',
    hostNote: 'door code 9999 HOST-ONLY-NOTE',
    referralCount: 6,
    lastReferredIso: TODAY,
    createdIso: TODAY,
    updatedIso: TODAY,
  };
  const safe = buildGuestConciergeSnippet([dirty], { house: 'river', season: 'year_round' });
  assert.match(safe, /Canyon Chef/);
  assert.doesNotMatch(safe, /book now|pay now|door code|HOST-ONLY-NOTE|9999|\b6\b/i);
});

test('hideLindon strips badges and keeps Lindon records on disk', () => {
  let directory = must(savePartner(emptyPartnerDirectory(), draft({
    id: 'pr-shuttle',
    name: 'Canyon Shuttle',
    category: 'airport_shuttle',
    houses: ['lindon', 'river'],
    season: 'year_round',
    status: 'active',
    guestPerk: 'Airport greeting',
    hostNote: 'Shuttle host note',
  }), { todayIso: TODAY }));
  directory = must(savePartner(directory, draft({
    id: 'pr-stock',
    name: 'Valley Stock',
    category: 'grocery_stocking',
    houses: ['lindon'],
    season: 'winter',
    status: 'active',
    guestPerk: 'Stock the fridge',
    hostNote: 'Stock host note',
  }), { todayIso: TODAY }));
  directory = must(logPartnerReferral(directory, 'pr-stock', { todayIso: TODAY }));
  assert.deepEqual(partnerById(directory, 'pr-shuttle').houses, ['river', 'lindon']);
  assert.equal(partnerById(directory, 'pr-stock').referralCount, 1);

  const store = memory();
  savePartnerDirectory(store, directory);
  const view = loadPartnerDirectory(store, { hideLindon: true });
  assert.equal(view.partners.length, 1);
  assert.equal(view.partners[0]?.name, 'Canyon Shuttle');
  assert.deepEqual(view.partners[0]?.houses, ['river']);
  assert.equal(view.partners[0]?.referralCount, 0);
  assert.equal(summarizePartners(view, { hideLindon: true }).loggedReferrals, 0);
  assert.equal(summarizePartners(view, { hideLindon: true }).active, 1);
  assert.equal(summarizePartners(view, { hideLindon: true }).byCategory.grocery_stocking, 0);
  assert.equal(summarizePartners(view, { hideLindon: true }).byCategory.airport_shuttle, 1);
  assert.equal(summarizePartners(directory).active, 2);
  assert.equal(summarizePartners(directory).loggedReferrals, 1);
  assert.equal(listPartners(directory, { hideLindon: true, house: 'lindon' }).length, 0);

  savePartnerDirectory(store, view, { hideLindon: true });
  let disk = loadPartnerDirectory(store);
  assert.equal(disk.partners.length, 2);
  assert.deepEqual(partnerById(disk, 'pr-shuttle').houses, ['river', 'lindon']);
  assert.deepEqual(partnerById(disk, 'pr-stock').houses, ['lindon']);
  assert.equal(partnerById(disk, 'pr-stock').referralCount, 1);

  const logged = logPartnerReferral(view, 'pr-shuttle', { hideLindon: true, todayIso: '2026-08-02' });
  assert.equal(logged.ok, true);
  if (logged.ok) {
    assert.equal(logged.partner.referralCount, 1);
    assert.equal(logged.partner.lastReferredIso, '2026-08-02');
    assert.deepEqual(logged.partner.houses, ['river']);
    savePartnerDirectory(store, logged.directory, { hideLindon: true });
  }
  disk = loadPartnerDirectory(store);
  assert.equal(partnerById(disk, 'pr-shuttle').referralCount, 1);
  assert.equal(partnerById(disk, 'pr-shuttle').lastReferredIso, '2026-08-02');
  assert.deepEqual(partnerById(disk, 'pr-shuttle').houses, ['river', 'lindon']);
  assert.equal(partnerById(disk, 'pr-stock').referralCount, 1);

  const hiddenLog = logPartnerReferral(disk, 'pr-stock', { hideLindon: true, todayIso: TODAY });
  assert.equal(hiddenLog.ok, false);
  if (!hiddenLog.ok) assert.equal(hiddenLog.reason, 'hidden');
  assert.equal(partnerById(disk, 'pr-stock').referralCount, 1);
  const hiddenSave = savePartner(emptyPartnerDirectory(), draft({ houses: ['lindon'] }), { hideLindon: true });
  assert.equal(hiddenSave.ok, false);
  if (!hiddenSave.ok) assert.equal(hiddenSave.reason, 'hidden');

  const viewEdited = loadPartnerDirectory(store, { hideLindon: true });
  const edited = savePartner(viewEdited, {
    id: 'pr-shuttle',
    name: 'Canyon Shuttle',
    category: 'airport_shuttle',
    houses: ['river'],
    season: 'year_round',
    status: 'active',
    guestPerk: 'Updated greeting',
    hostNote: 'Shuttle host note',
  }, { hideLindon: true, todayIso: '2026-08-03' });
  assert.equal(edited.ok, true);
  if (edited.ok) savePartnerDirectory(store, edited.directory, { hideLindon: true });
  disk = loadPartnerDirectory(store);
  assert.equal(partnerById(disk, 'pr-shuttle').guestPerk, 'Updated greeting');
  assert.equal(partnerById(disk, 'pr-shuttle').referralCount, 1);
  assert.deepEqual(partnerById(disk, 'pr-shuttle').houses, ['river', 'lindon']);
  assert.equal(partnerById(disk, 'pr-stock').guestPerk, 'Stock the fridge');

  const csv = exportPartnersCsv(disk, { hideLindon: true });
  assert.equal(csv.toLowerCase().includes('lindon'), false);
  assert.equal(csv.includes('Valley Stock'), false);
  assert.match(csv, /Canyon Shuttle/);
  assert.match(csv, /Updated greeting/);
  const exported = JSON.parse(exportPartnersJson(disk, { hideLindon: true })) as {
    houses: string[];
    partners: { name: string; houses: string[]; referralCount: number; rating?: number }[];
  };
  assert.deepEqual(exported.houses, ['river', 'ranch']);
  assert.equal(exported.partners.length, 1);
  assert.equal(exported.partners[0]?.name, 'Canyon Shuttle');
  assert.deepEqual(exported.partners[0]?.houses, ['river']);
  assert.equal(exported.partners[0]?.rating, undefined);
  assert.equal(Object.hasOwn(exported.partners[0] ?? {}, 'rating'), false);

  const snippet = buildGuestConciergeSnippet(disk.partners, { house: 'river', season: 'year_round', hideLindon: true });
  assert.match(snippet, /Canyon Shuttle/);
  assert.match(snippet, /Updated greeting/);
  assert.doesNotMatch(snippet, /Valley Stock|Shuttle host note|Stock host note|Lindon House/);
  assert.doesNotMatch(snippet, /\b1\b/);
  const blocked = buildGuestConciergeSnippet(disk.partners, { house: 'lindon', season: 'winter', hideLindon: true });
  assert.equal(blocked.includes('Valley Stock'), false);
  assert.equal(blocked.includes('Canyon Shuttle'), false);
  assert.match(blocked, /does not include that house/);

  const viewNew = loadPartnerDirectory(store, { hideLindon: true });
  const added = savePartner(viewNew, draft({
    id: 'pr-photo',
    name: 'Canyon Frames',
    category: 'photographer',
    houses: ['ranch'],
    guestPerk: 'Evening portraits',
    hostNote: 'Photo host note',
  }), { hideLindon: true, todayIso: TODAY });
  assert.equal(added.ok, true);
  if (added.ok) savePartnerDirectory(store, added.directory, { hideLindon: true });
  disk = loadPartnerDirectory(store);
  assert.equal(disk.partners.length, 3);
  assert.deepEqual(partnerById(disk, 'pr-photo').houses, ['ranch']);
  assert.deepEqual(partnerById(disk, 'pr-shuttle').houses, ['river', 'lindon']);
  assert.deepEqual(partnerById(disk, 'pr-stock').houses, ['lindon']);

  const viewDelete = loadPartnerDirectory(store, { hideLindon: true });
  assert.equal(viewDelete.partners.length, 2);
  const removed = deletePartner(viewDelete, 'pr-shuttle', { hideLindon: true });
  assert.equal(removed.ok, true);
  if (removed.ok) savePartnerDirectory(store, removed.directory, { hideLindon: true });
  disk = loadPartnerDirectory(store);
  assert.equal(disk.partners.some((partner) => partner.id === 'pr-shuttle'), false);
  assert.equal(partnerById(disk, 'pr-stock').name, 'Valley Stock');
  assert.equal(partnerById(disk, 'pr-photo').houses[0], 'ranch');

  savePartnerDirectory(store, emptyPartnerDirectory(), { hideLindon: true });
  disk = loadPartnerDirectory(store);
  assert.equal(disk.partners.length, 1);
  assert.equal(disk.partners[0]?.id, 'pr-stock');
  assert.equal(disk.partners[0]?.referralCount, 1);
  assert.equal(disk.partners[0]?.guestPerk, 'Stock the fridge');

  const ownerDelete = deletePartner(disk, 'pr-stock');
  assert.equal(ownerDelete.ok, true);
  if (ownerDelete.ok) savePartnerDirectory(store, ownerDelete.directory);
  assert.equal(loadPartnerDirectory(store).partners.length, 0);
});

test('CSV cells are formula-safe and JSON stays on the visible houses', () => {
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('+1'), "'+1");
  assert.equal(escapeCsvCell('-1'), "'-1");
  assert.equal(escapeCsvCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('\t=1'), "'\t=1");
  assert.equal(escapeCsvCell('Canyon, Chef'), '"Canyon, Chef"');
  assert.equal(escapeCsvCell('Say "hi"'), '"Say ""hi"""');
  assert.equal(escapeCsvCell('plain'), 'plain');

  const directory = must(savePartner(emptyPartnerDirectory(), draft({
    id: 'pr-formula',
    name: '=cmd|"hi"',
    guestPerk: 'Evening menu',
    hostNote: 'Canyon, Chef',
  }), { todayIso: TODAY }));
  const csv = exportPartnersCsv(directory);
  assert.match(csv, /referral_count/);
  assert.doesNotMatch(csv, /rating/);
  assert.match(csv, /'=cmd\|""hi""/);
  assert.equal(csv.includes(',=cmd'), false);
  assert.match(csv, /"Canyon, Chef"/);
  const parsed = JSON.parse(exportPartnersJson(directory)) as { partners: { referralCount: number; rating?: number }[] };
  assert.equal(parsed.partners[0]?.referralCount, 0);
  assert.equal(Object.hasOwn(parsed.partners[0] ?? {}, 'rating'), false);
});

test('corrupt storage is ignored and a blocked store does not throw', () => {
  assert.deepEqual(loadPartnerDirectory(memory('{')).partners, []);
  assert.deepEqual(loadPartnerDirectory(memory('null')).partners, []);
  assert.deepEqual(loadPartnerDirectory(memory('[]')).partners, []);
  assert.deepEqual(loadPartnerDirectory(memory(JSON.stringify({ version: 2, partners: [] }))).partners, []);

  const valid = must(savePartner(emptyPartnerDirectory(), draft(), { todayIso: TODAY }));
  const broken = memory('{not json');
  savePartnerDirectory(broken, valid, { hideLindon: true });
  assert.equal(broken.raw(), '{not json');
  savePartnerDirectory(broken, valid);
  assert.equal(loadPartnerDirectory(broken).partners.length, 1);

  const mixed = memory(JSON.stringify({
    version: 1,
    partners: [
      { id: 'nope' },
      {
        id: 'pr-kept',
        name: 'Kept Chef',
        category: 'private_chef',
        houses: ['ranch'],
        season: 'summer',
        status: 'active',
        guestPerk: 'Call 801-555-0199 about door code 4455',
        hostNote: 'wifi password Alps',
        referralCount: 4,
        lastReferredIso: null,
        createdIso: TODAY,
        updatedIso: TODAY,
      },
      {
        id: 'pr-phone',
        name: '801-555-0100',
        category: 'private_chef',
        houses: ['river'],
        season: 'winter',
        status: 'active',
        guestPerk: '',
        hostNote: '',
        referralCount: 0,
        lastReferredIso: null,
        createdIso: TODAY,
        updatedIso: TODAY,
      },
      {
        id: 'pr-text',
        name: 'Text Count',
        category: 'baby_gear',
        houses: ['river'],
        season: 'shoulder',
        status: 'vetting',
        guestPerk: '',
        hostNote: '',
        referralCount: '4',
        lastReferredIso: 'yesterday',
        createdIso: TODAY,
        updatedIso: TODAY,
      },
    ],
  }));
  const healed = loadPartnerDirectory(mixed);
  assert.equal(healed.partners.length, 2);
  assert.equal(partnerById(healed, 'pr-kept').referralCount, 4);
  assert.doesNotMatch(partnerById(healed, 'pr-kept').guestPerk, /801-|4455|door code/i);
  assert.doesNotMatch(partnerById(healed, 'pr-kept').hostNote, /Alps|wifi password/i);
  assert.equal(healed.partners.some((partner) => partner.id === 'pr-phone'), false);
  assert.equal(partnerById(healed, 'pr-text').referralCount, 0);
  assert.equal(partnerById(healed, 'pr-text').lastReferredIso, null);

  const exploding: PartnerStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadPartnerDirectory(exploding).partners, []);
  assert.doesNotThrow(() => savePartnerDirectory(exploding, emptyPartnerDirectory()));
  assert.doesNotThrow(() => savePartnerDirectory(exploding, valid, { hideLindon: true }));
});

test('the desk renders for owner and partner sessions', () => {
  const partnerHtml = renderToStaticMarkup(
    createElement(PartnerReferralsDesk, { hideLindon: true, todayIso: '2026-12-12' }),
  );
  assert.match(partnerHtml, /data-bot="partner-referrals-desk"/);
  assert.match(partnerHtml, /data-hide-lindon="true"/);
  assert.match(partnerHtml, /Active Partners/);
  assert.match(partnerHtml, /Categories Covered/);
  assert.match(partnerHtml, /Logged Referrals/);
  assert.match(partnerHtml, /Vetting \/ Paused/);
  assert.match(partnerHtml, /0 \/ 9/);
  assert.match(partnerHtml, /Seasonal coverage 0 \/ 3/);
  assert.match(partnerHtml, /role="img"/);
  assert.match(partnerHtml, /<title[^>]*>Category coverage for active concierge partners<\/title>/);
  assert.match(partnerHtml, /Provo Canyon River House/);
  assert.match(partnerHtml, /Utah Mountain Ranch/);
  assert.match(partnerHtml, /Lindon foothills/);
  assert.equal(partnerHtml.includes('Lindon House'), false);
  assert.equal(partnerHtml.includes('data-house="lindon"'), false);
  assert.equal(partnerHtml.includes('partner-referrals-filter-house-lindon'), false);
  assert.equal(partnerHtml.includes('partner-referrals-house-choice-lindon'), false);
  assert.match(partnerHtml, /data-bot="partner-referrals-copy"/);
  assert.match(partnerHtml, /data-bot="partner-referrals-download-csv"/);
  assert.match(partnerHtml, /data-bot="partner-referrals-snippet"/);
  assert.match(partnerHtml, /data-bot="partner-referrals-slot-private_chef"/);
  assert.match(partnerHtml, /data-bot="partner-referrals-empty"/);
  assert.match(partnerHtml, /Season: Winter/);
  assert.match(partnerHtml, /No active partners/);
  assert.match(partnerHtml, /prefers-reduced-motion:\s*reduce/);
  assert.match(partnerHtml, /:focus-visible/);
  assert.doesNotMatch(partnerHtml, /Book now|Instantly book|pay now|we will charge|801-\d/i);

  const ownerHtml = renderToStaticMarkup(createElement(PartnerReferralsDesk, { todayIso: '2026-12-12' }));
  assert.match(ownerHtml, /Lindon House/);
  assert.match(ownerHtml, /data-house="lindon"/);
  assert.match(ownerHtml, /partner-referrals-house-choice-lindon/);
  assert.match(ownerHtml, /partner-referrals-filter-house-lindon/);
  assert.match(ownerHtml, /data-hide-lindon="false"/);

  const engine = readFileSync(new URL('./partner-referrals.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/PartnerReferralsDesk.tsx', import.meta.url), 'utf8');
  for (const source of [engine, desk]) {
    assert.equal(/partner contribution|construction partner|\bTodd\b|50\/50|ownership split/i.test(source), false);
    assert.equal(/801-\d{3}-\d{4}/.test(source), false);
    assert.equal(/@gmail/i.test(source), false);
  }
  assert.equal(/\bwindow\b|\bdocument\b/.test(engine), false);
  assert.match(engine, /uml-partner-referrals-v1/);
  assert.match(desk, /data-bot="partner-referrals-desk"/);
  assert.match(desk, /export function PartnerReferralsDesk/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /window\.localStorage/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /--uml-gold/);
  assert.match(desk, /--uml-glacier/);
  assert.match(desk, /role="img"/);
  assert.match(desk, /<title[\s>]/);
  assert.match(desk, /Log referral/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /navigator\.clipboard/);
  assert.equal(desk.includes('AgentsHub'), false);
});
