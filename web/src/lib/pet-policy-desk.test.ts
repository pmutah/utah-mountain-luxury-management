import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { Reservation } from './api.ts';
import { PetPolicyDesk } from '../components/PetPolicyDesk.tsx';
import {
  ADA_SERVICE_ANIMAL_NOTICE,
  PET_POLICY_STORAGE_KEY,
  advancePetStay,
  completePetReset,
  exportPetCsv,
  exportPetJson,
  formatPetTurnoverAlert,
  listPetReservationPicks,
  loadPetPolicyDesk,
  logPetStay,
  petHouseRule,
  requiredPetReset,
  resetVisiblePetStays,
  savePetPolicyDesk,
  scrubPetText,
  setPetChecklist,
  starterPetPolicyState,
  summarizePetStays,
  type PetPolicyState,
  type PetPolicyStore,
  type PetResetId,
  type PetWriteResult,
} from './pet-policy-desk.ts';

const LIB = readFileSync(new URL('./pet-policy-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/PetPolicyDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-12-12';

function memoryStore(): PetPolicyStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(PET_POLICY_STORAGE_KEY) ? (data.get(PET_POLICY_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: PetWriteResult): Extract<PetWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function reservation(partial: Pick<Reservation, 'id' | 'guestName' | 'propertyId' | 'checkIn' | 'checkOut'> & Partial<Reservation>): Reservation {
  return {
    payout: 0,
    source: 'direct',
    status: 'confirmed',
    ...partial,
  };
}

function block(html: string, bot: string, end: string): string {
  const start = html.indexOf(`data-bot="${bot}"`);
  assert.ok(start >= 0, bot);
  const slice = html.slice(start);
  const close = slice.indexOf(end);
  assert.ok(close >= 0, end);
  return slice.slice(0, close);
}

function inner(html: string, bot: string, end: string): string {
  const chunk = block(html, bot, end);
  const open = chunk.indexOf('>');
  return open >= 0 ? chunk.slice(open + 1) : chunk;
}

const FIXTURES: Reservation[] = [
  reservation({
    id: 'res-river',
    guestName: 'Avery Cole',
    propertyId: 'river',
    checkIn: '2026-12-20',
    checkOut: '2026-12-24',
    payout: 2400,
    guestEmail: 'avery@example.com',
    guestPhone: '801-555-0199',
    note: 'door code is 112233',
  }),
  reservation({
    id: 'res-inhouse',
    guestName: 'Quinn Hale',
    propertyId: 'ranch',
    checkIn: '2026-12-10',
    checkOut: '2026-12-18',
    status: 'confirmed',
  }),
  reservation({
    id: 'res-lindon',
    guestName: 'Casey Ng',
    propertyId: 'lindon',
    checkIn: '2026-12-21',
    checkOut: '2026-12-23',
  }),
  reservation({
    id: 'res-cancel',
    guestName: 'Blake Dunn',
    propertyId: 'ranch',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    status: 'cancelled',
  }),
  reservation({
    id: 'res-canceled',
    guestName: 'Erin Cole',
    propertyId: 'river',
    checkIn: '2026-12-19',
    checkOut: '2026-12-21',
    status: 'canceled',
  }),
  reservation({
    id: 'res-past',
    guestName: 'Drew Holt',
    propertyId: 'river',
    checkIn: '2026-01-02',
    checkOut: '2026-01-05',
  }),
];

test('starter ledger is empty and the source invents no fees, dates, or phones', () => {
  assert.equal(PET_POLICY_STORAGE_KEY, 'uml-pet-policy-desk-v1');
  assert.match(LIB, /import type \{ Reservation \} from '\.\/api';/);
  const fresh = starterPetPolicyState();
  assert.equal(fresh.version, 1);
  assert.deepEqual(fresh.stays, []);
  const summary = summarizePetStays(fresh, { todayIso: TODAY, hideLindon: true });
  assert.equal(summary.total, 0);
  assert.equal(summary.pendingScreening, 0);
  assert.equal(summary.approved, 0);
  assert.equal(summary.postCleanPending, 0);
  assert.equal(summary.cleared, 0);
  assert.equal(summary.serviceAnimals, 0);
  assert.equal(summary.partnerView, true);
  const stored = loadPetPolicyDesk(memoryStore(), { todayIso: TODAY });
  assert.deepEqual(stored.stays, []);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(DESK, /\$\d/);
  assert.doesNotMatch(LIB, /\d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(DESK, /\d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50|partner contribution/i);
  assert.doesNotMatch(DESK, /50\s*\/\s*50|partner contribution/i);
  assert.doesNotMatch(LIB, /\b(?:buddy|fido|max the dog)\b/i);
  assert.doesNotMatch(DESK, /\b(?:buddy|fido|max the dog)\b/i);
});

test('ADA service-animal notice is always present and publishes no fee schedule', () => {
  assert.match(ADA_SERVICE_ANIMAL_NOTICE, /ADA/);
  assert.match(ADA_SERVICE_ANIMAL_NOTICE, /Utah/);
  assert.match(ADA_SERVICE_ANIMAL_NOTICE, /qualifying service animal/);
  assert.match(ADA_SERVICE_ANIMAL_NOTICE, /counsel/);
  assert.match(ADA_SERVICE_ANIMAL_NOTICE, /fixed fee schedule/);
  assert.doesNotMatch(ADA_SERVICE_ANIMAL_NOTICE, /\$\d|801-\d{3}-\d{4}/);
  const brief = formatPetTurnoverAlert(starterPetPolicyState(), { todayIso: TODAY, hideLindon: true });
  assert.match(brief, /Housekeeper Pet-Turnover Alert/);
  assert.match(brief, /qualifying service animal/);
  assert.match(brief, /No pet stays logged/);
  assert.doesNotMatch(brief, /lindon/i);
  const json = JSON.parse(exportPetJson(starterPetPolicyState(), { todayIso: TODAY, hideLindon: false })) as { adaNotice: string; stays: unknown[] };
  assert.equal(json.adaNotice, ADA_SERVICE_ANIMAL_NOTICE);
  assert.deepEqual(json.stays, []);
});

test('containment and turnover checklists stay house-true', () => {
  const river = petHouseRule('river');
  const ranch = petHouseRule('ranch');
  const lindon = petHouseRule('lindon');
  assert.equal(river.hasFencedYard, false);
  assert.equal(river.hasHotTub, true);
  assert.equal(river.hasBarrelSauna, true);
  assert.match(river.containment, /No fenced yard/);
  assert.match(river.containment, /Leash on the grounds/);
  assert.match(river.containment, /Provo River current/);
  assert.match(river.pawStation, /heated game garage/);
  assert.match(river.waterRule, /hot tub/i);
  assert.match(river.waterRule, /barrel sauna/);
  assert.match(river.turnover, /Main Lodge/);
  assert.match(river.turnover, /Recreation Wing/);
  assert.equal(ranch.hasFencedYard, true);
  assert.equal(ranch.hasBarrelSauna, false);
  assert.match(ranch.containment, /Fenced yard/);
  assert.match(ranch.containment, /gate-latch check pre-arrival/);
  assert.match(ranch.containment, /lawn waste sweep/);
  assert.match(ranch.waterRule, /pergola hot tub/);
  assert.match(ranch.turnover, /game room/);
  assert.match(ranch.turnover, /detached casita/);
  assert.doesNotMatch(`${ranch.containment} ${ranch.pawStation} ${ranch.waterRule} ${ranch.turnover}`, /sauna|septic|ev charger|riverbank|\blindon\b/i);
  assert.equal(lindon.hasHotTub, false);
  assert.equal(lindon.hasBarrelSauna, false);
  assert.match(lindon.containment, /Fenced yard/);
  assert.match(lindon.pawStation, /Covered porch/);
  assert.match(lindon.turnover, /stone fireplace/);
  assert.doesNotMatch(`${lindon.containment} ${lindon.pawStation} ${lindon.waterRule} ${lindon.turnover}`, /hot tub|sauna|game room|septic|ev charger/i);
  const riverIds = requiredPetReset('river').map((item) => item.id);
  const ranchIds = requiredPetReset('ranch').map((item) => item.id);
  const lindonIds = requiredPetReset('lindon').map((item) => item.id);
  assert.deepEqual(riverIds, ['hepa_vacuum', 'upholstery_lint_roll', 'fresh_entry_rug', 'paw_wash_towel', 'hottub_cover_deck_hair']);
  assert.ok(ranchIds.includes('fenced_yard_waste_sweep'));
  assert.ok(ranchIds.includes('hottub_cover_deck_hair'));
  assert.equal(ranchIds.some((id) => id.includes('sauna')), false);
  assert.ok(lindonIds.includes('fenced_yard_waste_sweep'));
  assert.equal(lindonIds.includes('hottub_cover_deck_hair'), false);
  assert.equal(riverIds.includes('fenced_yard_waste_sweep'), false);
  assert.equal(requiredPetReset('lindon').some((item) => /sauna|hot tub/i.test(item.label)), false);
  assert.equal(requiredPetReset('ranch').some((item) => /sauna/i.test(`${item.id} ${item.label}`)), false);
});

test('status workflow completes only after the house-true post-checkout reset', () => {
  const logged = must(
    logPetStay(
      starterPetPolicyState(),
      {
        house: 'river',
        animalKind: 'pet',
        bookingRef: 'manual-river-1',
        guestRef: 'Host entered guest',
        petRef: 'One dog',
        checkIn: '2026-12-20',
        checkOut: '2026-12-23',
        feeUsd: null,
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(logged.stay.status, 'pending_screening');
  assert.equal(logged.stay.feeUsd, null);
  assert.equal(logged.state.stays.length, 1);
  const early = completePetReset(logged.state, logged.stay.id, { todayIso: TODAY });
  assert.equal(early.ok, false);
  if (!early.ok) assert.equal(early.reason, 'workflow');
  let state = must(advancePetStay(logged.state, logged.stay.id, { todayIso: TODAY })).state;
  assert.equal(state.stays[0]?.status, 'approved');
  assert.equal(logged.state.stays[0]?.status, 'pending_screening');
  state = must(advancePetStay(state, logged.stay.id, { todayIso: TODAY })).state;
  assert.equal(state.stays[0]?.status, 'post_clean_pending');
  const skipped = advancePetStay(state, logged.stay.id, { todayIso: TODAY });
  assert.equal(skipped.ok, false);
  if (!skipped.ok) assert.equal(skipped.reason, 'workflow');
  const yard = setPetChecklist(state, logged.stay.id, 'fenced_yard_waste_sweep', true, { todayIso: TODAY });
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');
  const unfinished = completePetReset(state, logged.stay.id, { todayIso: TODAY });
  assert.equal(unfinished.ok, false);
  for (const item of requiredPetReset('river')) {
    state = must(setPetChecklist(state, logged.stay.id, item.id, true, { todayIso: TODAY })).state;
  }
  state = must(completePetReset(state, logged.stay.id, { todayIso: TODAY })).state;
  assert.equal(state.stays[0]?.status, 'cleared');
  assert.equal(advancePetStay(state, logged.stay.id, { todayIso: TODAY }).ok, false);

  const lindon = must(
    logPetStay(
      starterPetPolicyState(),
      { house: 'lindon', animalKind: 'pet', bookingRef: 'lindon-manual', checkIn: '2026-12-18', checkOut: '2026-12-20' },
      { todayIso: TODAY, hideLindon: false },
    ),
  );
  let lindonState = must(advancePetStay(lindon.state, lindon.stay.id, { todayIso: TODAY })).state;
  lindonState = must(advancePetStay(lindonState, lindon.stay.id, { todayIso: TODAY })).state;
  const tub = setPetChecklist(lindonState, lindon.stay.id, 'hottub_cover_deck_hair', true, { todayIso: TODAY });
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');
  const sauna = setPetChecklist(lindonState, lindon.stay.id, 'barrel_sauna', true, { todayIso: TODAY });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'invalid');

  const ranch = must(
    logPetStay(starterPetPolicyState(), { house: 'ranch', animalKind: 'pet', bookingRef: 'ranch-manual' }, { todayIso: TODAY }),
  );
  let ranchState = must(advancePetStay(ranch.state, ranch.stay.id, { todayIso: TODAY })).state;
  ranchState = must(advancePetStay(ranchState, ranch.stay.id, { todayIso: TODAY })).state;
  ranchState = must(setPetChecklist(ranchState, ranch.stay.id, 'fenced_yard_waste_sweep' as PetResetId, true, { todayIso: TODAY })).state;
  assert.equal(ranchState.stays[0]?.checklist.fenced_yard_waste_sweep, true);
  const badDate = logPetStay(
    starterPetPolicyState(),
    { house: 'ranch', animalKind: 'pet', bookingRef: 'bad-date', checkIn: '2026-02-31', checkOut: '2026-03-02' },
    { todayIso: TODAY },
  );
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
});

test('service animals cannot carry a pet fee and a live payout is not a fee', () => {
  const refused = logPetStay(
    starterPetPolicyState(),
    { house: 'ranch', animalKind: 'service_animal', feeUsd: 40, bookingRef: 'svc-fee' },
    { todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'service_fee');
  assert.equal(refused.state.stays.length, 0);
  const allowed = must(
    logPetStay(
      starterPetPolicyState(),
      { house: 'ranch', animalKind: 'service_animal', feeUsd: null, bookingRef: 'svc-stay' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(allowed.stay.feeUsd, null);
  assert.equal(allowed.stay.animalKind, 'service_animal');
  const paid = must(
    logPetStay(starterPetPolicyState(), { house: 'river', animalKind: 'pet', feeUsd: 35, bookingRef: 'owner-fee' }, { todayIso: TODAY }),
  );
  assert.equal(paid.stay.feeUsd, 35);
  const store = memoryStore();
  const dumped = JSON.parse(JSON.stringify(allowed.state)) as { stays: Array<{ feeUsd: number | null }> };
  const row = dumped.stays[0];
  assert.ok(row);
  row.feeUsd = 40;
  store.setItem(PET_POLICY_STORAGE_KEY, JSON.stringify(dumped));
  const loaded = loadPetPolicyDesk(store, { todayIso: TODAY });
  assert.equal(loaded.stays[0]?.animalKind, 'service_animal');
  assert.equal(loaded.stays[0]?.feeUsd, null);
  const linked = must(
    logPetStay(
      starterPetPolicyState(),
      { house: 'river', animalKind: 'pet', reservationId: 'res-river' },
      { todayIso: TODAY, reservations: FIXTURES },
    ),
  );
  assert.equal(linked.stay.feeUsd, null);
  assert.equal(linked.stay.guestRef, 'Avery Cole');
  assert.equal(linked.stay.checkIn, '2026-12-20');
  const packed = JSON.stringify(linked.stay);
  assert.equal(packed.includes('2400'), false);
  assert.equal(packed.includes('example.com'), false);
  assert.equal(packed.includes('112233'), false);
  assert.equal(packed.includes('801'), false);
  const duplicate = logPetStay(
    linked.state,
    { house: 'river', animalKind: 'pet', reservationId: 'res-river' },
    { todayIso: TODAY, reservations: FIXTURES },
  );
  assert.equal(duplicate.ok, false);
});

test('reservation picker keeps upcoming confirmed stays and skips cancelled ones', () => {
  const owner = listPetReservationPicks(FIXTURES, { todayIso: TODAY, hideLindon: false });
  const partner = listPetReservationPicks(FIXTURES, { todayIso: TODAY, hideLindon: true });
  assert.deepEqual(
    owner.map((pick) => pick.reservationId),
    ['res-inhouse', 'res-river', 'res-lindon'],
  );
  assert.deepEqual(
    partner.map((pick) => pick.reservationId),
    ['res-inhouse', 'res-river'],
  );
  assert.equal(partner.some((pick) => pick.house === 'lindon'), false);
  assert.equal(partner.some((pick) => /lindon/i.test(pick.label)), false);
  assert.equal(owner.some((pick) => pick.guestRef === 'Blake Dunn' || pick.guestRef === 'Drew Holt' || pick.guestRef === 'Erin Cole'), false);
  assert.deepEqual(listPetReservationPicks([], { todayIso: TODAY }), []);
  assert.deepEqual(listPetReservationPicks(undefined, { todayIso: TODAY }), []);
  const cancelled = logPetStay(
    starterPetPolicyState(),
    { house: 'ranch', animalKind: 'pet', reservationId: 'res-cancel' },
    { todayIso: TODAY, reservations: FIXTURES },
  );
  assert.equal(cancelled.ok, false);
  if (!cancelled.ok) assert.equal(cancelled.reason, 'invalid');
  const hidden = logPetStay(
    starterPetPolicyState(),
    { house: 'lindon', animalKind: 'pet', reservationId: 'res-lindon' },
    { todayIso: TODAY, hideLindon: true, reservations: FIXTURES },
  );
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
});

test('hideLindon omits the house from exports and leaves stored rows untouched', () => {
  const original = {
    id: 'lindon:pet:9',
    house: 'lindon',
    status: 'approved',
    animalKind: 'pet',
    feeUsd: 18,
    reservationId: null,
    bookingRef: 'kept-ref',
    guestRef: 'Kept guest',
    petRef: 'Kept pet',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    notes: 'gate code is 445566',
    checklist: { hepa_vacuum: true },
    openedIso: '2026-12-01',
    extra: 'leave-me',
  };
  const store = memoryStore();
  store.setItem(PET_POLICY_STORAGE_KEY, JSON.stringify({ version: 1, stays: [original] }));
  const hiddenLoad = loadPetPolicyDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hiddenLoad.stays.length, 0);
  const added = must(
    logPetStay(
      hiddenLoad,
      { house: 'river', animalKind: 'pet', bookingRef: 'river-keep', feeUsd: null },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  savePetPolicyDesk(store, added.state, { hideLindon: true, todayIso: TODAY });
  const saved = JSON.parse(store.raw() ?? '{}') as { stays: Array<Record<string, unknown>> };
  assert.deepEqual(
    saved.stays.find((row) => row.house === 'lindon'),
    original,
  );
  assert.equal(saved.stays.some((row) => row.house === 'river'), true);
  const refusedLog = logPetStay(
    added.state,
    { house: 'lindon', animalKind: 'pet', bookingRef: 'nope-lindon', feeUsd: 12 },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(refusedLog.ok, false);
  if (!refusedLog.ok) assert.equal(refusedLog.reason, 'hidden');
  const refusedAdvance = advancePetStay(added.state, 'lindon:pet:9', { hideLindon: true, todayIso: TODAY });
  assert.equal(refusedAdvance.ok, false);
  if (!refusedAdvance.ok) assert.equal(refusedAdvance.reason, 'hidden');
  assert.equal(refusedAdvance.state.stays.some((stay) => stay.house === 'lindon'), false);
  savePetPolicyDesk(store, added.state, { hideLindon: true, todayIso: TODAY });
  const still = JSON.parse(store.raw() ?? '{}') as { stays: Array<Record<string, unknown>> };
  assert.deepEqual(
    still.stays.find((row) => row.house === 'lindon'),
    original,
  );
  const csv = exportPetCsv(
    { version: 1, stays: [original as unknown as PetPolicyState['stays'][number], added.stay] },
    { hideLindon: true, todayIso: TODAY },
  );
  const brief = formatPetTurnoverAlert(
    { version: 1, stays: [original as unknown as PetPolicyState['stays'][number], added.stay] },
    { hideLindon: true, todayIso: TODAY },
  );
  const json = exportPetJson(
    { version: 1, stays: [original as unknown as PetPolicyState['stays'][number], added.stay] },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.doesNotMatch(`${csv}\n${brief}\n${json}`, /445566|Kept guest/);
  assert.match(csv, /river-keep/);
  const view = loadPetPolicyDesk(store, { hideLindon: true, todayIso: TODAY });
  const reset = resetVisiblePetStays(view, { hideLindon: true, todayIso: TODAY });
  assert.equal(reset.stays.length, 0);
  savePetPolicyDesk(store, reset, { hideLindon: true, todayIso: TODAY });
  const afterReset = JSON.parse(store.raw() ?? '{}') as { stays: Array<Record<string, unknown>> };
  assert.deepEqual(
    afterReset.stays.find((row) => row.house === 'lindon'),
    original,
  );
  assert.equal(afterReset.stays.some((row) => row.house === 'river'), false);
  const memoryReset = resetVisiblePetStays({ version: 1, stays: [original as unknown as PetPolicyState['stays'][number], added.stay] }, { hideLindon: true });
  assert.equal(memoryReset.stays.length, 1);
  assert.equal(memoryReset.stays[0]?.notes, 'gate code is 445566');
  assert.equal((memoryReset.stays[0] as { extra?: string }).extra, 'leave-me');
  assert.deepEqual(resetVisiblePetStays(memoryReset, { hideLindon: false }).stays, []);
});

test('scrubber removes secrets and amenities that do not belong on the house', () => {
  const river = scrubPetText(
    'Door code is 445566. Lockbox PIN 44921. Wi-Fi password is canyon-guest. Call 801-555-0148 or pat@example.com. The fenced yard has a pool table and an arcade.',
    'river',
  );
  assert.doesNotMatch(river, /445566/);
  assert.doesNotMatch(river, /44921/);
  assert.doesNotMatch(river, /canyon-guest/);
  assert.doesNotMatch(river, /801-555-0148/);
  assert.doesNotMatch(river, /pat@example\.com/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);
  const ranch = scrubPetText('Barrel sauna night. Septic smell. EV charger by the riverbank. Main Lodge key.', 'ranch');
  assert.doesNotMatch(ranch, /sauna|septic|charger|riverbank|Main Lodge/i);
  const lindon = scrubPetText('Hot tub and barrel sauna and game room and septic and EV charger.', 'lindon');
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|septic|charger/i);
  const logged = must(
    logPetStay(
      starterPetPolicyState(),
      {
        house: 'river',
        animalKind: 'pet',
        bookingRef: 'scrub-ref',
        notes: 'Wi-Fi password is canyon-guest and door code is 778899',
      },
      { todayIso: TODAY },
    ),
  );
  assert.doesNotMatch(logged.stay.notes, /canyon-guest|778899/);
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  let state = starterPetPolicyState();
  const specs = [
    { bookingRef: '=1+1, now', notes: 'He said "salt, sand"', guestRef: 'Ada', petRef: 'Dog' },
    { bookingRef: 'plus-ref', notes: 'plain plus', guestRef: '+cmd now', petRef: 'Dog' },
    { bookingRef: 'minus-ref', notes: 'plain minus', guestRef: 'Ada', petRef: '-10+20 now' },
    { bookingRef: 'at-ref', notes: '@sum now', guestRef: 'Ada', petRef: 'Dog' },
  ];
  for (const spec of specs) {
    state = must(
      logPetStay(
        state,
        { house: 'river', animalKind: 'pet', ...spec },
        { todayIso: TODAY },
      ),
    ).state;
  }
  const csv = exportPetCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^stay,id,house,/);
  const empty = exportPetCsv(starterPetPolicyState(), { hideLindon: true, todayIso: TODAY });
  assert.equal(empty.trim().split('\n').length, 1);
  assert.doesNotMatch(empty, /lindon/i);
});

test('corrupt storage recovers to an empty ledger and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(PET_POLICY_STORAGE_KEY, '{not json');
  const recovered = loadPetPolicyDesk(store, { hideLindon: false, todayIso: TODAY });
  assert.deepEqual(recovered.stays, []);
  const hidden = loadPetPolicyDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(hidden.stays, []);
  savePetPolicyDesk(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  savePetPolicyDesk(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadPetPolicyDesk(store, { todayIso: TODAY });
  assert.deepEqual(repaired.stays, []);
  store.setItem(PET_POLICY_STORAGE_KEY, JSON.stringify({ version: 99, stays: [{ id: 'river:pet:1', house: 'river' }] }));
  assert.deepEqual(loadPetPolicyDesk(store).stays, []);
  store.setItem(PET_POLICY_STORAGE_KEY, JSON.stringify({ version: 1, stays: {} }));
  assert.deepEqual(loadPetPolicyDesk(store).stays, []);
  const good = must(
    logPetStay(starterPetPolicyState(), { house: 'river', animalKind: 'pet', bookingRef: 'good-row' }, { todayIso: TODAY }),
  );
  store.setItem(
    PET_POLICY_STORAGE_KEY,
    JSON.stringify({ version: 1, stays: [{ id: 'nope', house: 'river' }, good.stay] }),
  );
  const mixed = loadPetPolicyDesk(store, { todayIso: TODAY });
  assert.equal(mixed.stays.length, 1);
  assert.equal(mixed.stays[0]?.bookingRef, 'good-row');
  const exploding: PetPolicyStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadPetPolicyDesk(exploding).stays, []);
  assert.doesNotThrow(() => savePetPolicyDesk(exploding, starterPetPolicyState(), { hideLindon: true }));
});

test('the desk renders for the owner and stays free of Lindon in a partner session', () => {
  assert.match(DESK, /import type \{ Reservation \} from '\.\.\/lib\/api';/);
  assert.match(DESK, /export type PetPolicyDeskProps = \{/);
  assert.match(DESK, /reservations\?: Reservation\[\]/);
  assert.match(DESK, /hideLindon\?: boolean/);
  assert.match(DESK, /todayIso\?: string/);
  assert.match(DESK, /export function PetPolicyDesk\(\{/);
  assert.match(DESK, /reservations = \[\]/);
  assert.match(DESK, /hideLindon = false/);
  assert.match(DESK, /todayIso,/);
  assert.match(DESK, /data-bot="pet-policy-desk"/);
  const owner = renderToStaticMarkup(
    createElement(PetPolicyDesk, { hideLindon: false, todayIso: TODAY, reservations: FIXTURES }),
  );
  const partner = renderToStaticMarkup(
    createElement(PetPolicyDesk, { hideLindon: true, todayIso: TODAY, reservations: FIXTURES }),
  );
  assert.match(owner, /data-bot="pet-policy-desk"/);
  assert.match(owner, /data-storage-key="uml-pet-policy-desk-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-houses="river,ranch,lindon"/);
  assert.match(owner, /data-bot="pet-ada-notice"/);
  assert.match(owner, /qualifying service animal/);
  assert.match(owner, /data-bot="pet-kpi-total"[^>]*data-count="0"/);
  assert.match(owner, /No pet stays logged/);
  assert.match(owner, /Copy Housekeeper Alert/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Housekeeper Pet-Turnover Alert/);
  assert.match(owner, /Avery Cole/);
  assert.match(owner, /Quinn Hale/);
  assert.match(owner, /Casey Ng/);
  assert.match(owner, /Lindon House/);
  assert.doesNotMatch(owner, /Blake Dunn|Drew Holt|Erin Cole/);
  assert.doesNotMatch(owner, /801-555-0199|avery@example\.com|112233|2400/);
  const riverCard = inner(owner, 'pet-rule-river', '</article>');
  const ranchCard = inner(owner, 'pet-rule-ranch', '</article>');
  const lindonCard = inner(owner, 'pet-rule-lindon', '</article>');
  const riverReset = block(owner, 'pet-reset-template-river', '</ul>');
  const ranchReset = block(owner, 'pet-reset-template-ranch', '</ul>');
  const lindonReset = block(owner, 'pet-reset-template-lindon', '</ul>');
  assert.match(owner, /data-bot="pet-rule-river"[^>]*data-fenced-yard="no"/);
  assert.match(owner, /data-bot="pet-rule-river"[^>]*data-hot-tub="yes"/);
  assert.match(owner, /data-bot="pet-rule-river"[^>]*data-barrel-sauna="yes"/);
  assert.match(owner, /data-bot="pet-rule-ranch"[^>]*data-fenced-yard="yes"[^>]*data-barrel-sauna="no"/);
  assert.match(owner, /data-bot="pet-rule-lindon"[^>]*data-hot-tub="no"[^>]*data-barrel-sauna="no"/);
  assert.match(riverCard, /No fenced yard/);
  assert.match(riverCard, /heated game garage/);
  assert.match(riverCard, /barrel sauna/);
  assert.match(riverCard, /Main Lodge/);
  assert.match(riverCard, /Recreation Wing/);
  assert.doesNotMatch(riverCard, /pool table|arcade|detached casita|game room|covered porch|stone fireplace/i);
  assert.match(riverReset, /HEPA vacuum/);
  assert.match(riverReset, /Hot-tub cover and deck hair check/);
  assert.doesNotMatch(riverReset, /Fenced-yard waste sweep/);
  assert.match(ranchCard, /Fenced yard/);
  assert.match(ranchCard, /pergola hot tub/);
  assert.match(ranchCard, /game room/);
  assert.match(ranchCard, /detached casita/);
  assert.doesNotMatch(ranchCard, /sauna|septic|ev charger|riverbank|\blindon\b/i);
  assert.match(ranchReset, /Fenced-yard waste sweep/);
  assert.match(ranchReset, /Hot-tub cover and deck hair check/);
  assert.match(lindonCard, /Covered porch/);
  assert.match(lindonCard, /stone fireplace/);
  assert.doesNotMatch(lindonCard, /hot tub|sauna|game room|septic|ev charger/i);
  assert.match(lindonReset, /Fenced-yard waste sweep/);
  assert.doesNotMatch(lindonReset, /Hot-tub|sauna/i);
  assert.match(partner, /data-bot="pet-policy-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-houses="river,ranch"/);
  assert.match(partner, /Avery Cole/);
  assert.match(partner, /No fenced yard/);
  assert.match(partner, /Fenced yard/);
  assert.match(partner, /Copy Housekeeper Alert/);
  assert.match(partner, /data-bot="pet-kpi-total"[^>]*data-count="0"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Casey Ng|Blake Dunn|Drew Holt|Erin Cole/);
  assert.equal(partner.includes('data-bot="pet-rule-lindon"'), false);
  assert.equal(partner.includes('data-bot="pet-house-lindon"'), false);
});
