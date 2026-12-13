import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GuestRequestsDesk } from '../components/GuestRequestsDesk.tsx';
import {
  CATEGORY_HINT,
  GUEST_REQUESTS_STORAGE_KEY,
  GUEST_REQUESTS_VERSION,
  addGuestRequest,
  categoriesForHouse,
  deleteGuestRequest,
  detectTurnoverConflict,
  emptyGuestRequests,
  escapeGuestRequestCsvCell,
  exportGuestRequestsCsv,
  exportGuestRequestsJson,
  formatGuestRequestsBrief,
  guestRequestsDeskLead,
  isBookedGuestStay,
  listGuestRequests,
  listTurnoverAlerts,
  listVisibleReservations,
  loadGuestRequests,
  requestCategoryAllowed,
  reservationHouseId,
  resetVisibleGuestRequests,
  resolveGuestRequestToday,
  sanitizeGuestRequestState,
  saveGuestRequests,
  scrubGuestRequestText,
  summarizeGuestRequests,
  updateGuestRequestNote,
  updateGuestRequestStatus,
  visibleGuestRequestHouses,
  type GuestRequestReservation,
  type GuestRequestStore,
  type GuestRequestWriteResult,
} from './guest-requests-desk.ts';

const TODAY = '2026-12-12';

function memoryStore(initial?: string): GuestRequestStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(GUEST_REQUESTS_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(GUEST_REQUESTS_STORAGE_KEY) ? (data.get(GUEST_REQUESTS_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: GuestRequestWriteResult): Extract<GuestRequestWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function stay(row: GuestRequestReservation): GuestRequestReservation {
  return row;
}

function riverTurn(): GuestRequestReservation[] {
  return [
    stay({
      id: 'depart',
      guestName: 'Harbor',
      propertyId: 'river',
      checkIn: '2026-08-01',
      checkOut: '2026-08-10',
      status: 'confirmed',
      source: 'direct',
      guestPhone: '801-555-0142',
      payout: 900,
    }),
    stay({
      id: 'arrive',
      guestName: 'Meadow',
      propertyId: 'river',
      checkIn: '2026-08-10',
      checkOut: '2026-08-14',
      status: 'confirmed',
      source: 'direct',
    }),
    stay({
      id: 'ranch-depart',
      guestName: 'Cedar',
      propertyId: 'ranch',
      checkIn: '2026-08-01',
      checkOut: '2026-08-10',
      status: 'confirmed',
      source: 'direct',
    }),
    stay({
      id: 'cancelled-gap',
      guestName: 'Void',
      propertyId: 'river',
      checkIn: '2026-09-01',
      checkOut: '2026-09-05',
      status: 'cancelled',
      source: 'direct',
    }),
    stay({
      id: 'inquiry-gap',
      guestName: 'Ask',
      propertyId: 'river',
      checkIn: '2026-10-01',
      checkOut: '2026-10-03',
      status: 'inquiry',
      source: 'direct',
    }),
  ];
}

test('starter ledger is empty and exports invent nothing', () => {
  assert.equal(GUEST_REQUESTS_STORAGE_KEY, 'uml-guest-requests-v1');
  assert.equal(GUEST_REQUESTS_VERSION, 1);
  assert.deepEqual(emptyGuestRequests(), { version: 1, requests: [] });
  const fresh = memoryStore();
  assert.deepEqual(loadGuestRequests(fresh, { todayIso: TODAY }).requests, []);
  assert.equal(fresh.raw(), null);
  assert.deepEqual(loadGuestRequests(memoryStore('[]'), { todayIso: TODAY }).requests, []);
  assert.equal(resolveGuestRequestToday(' 2026-12-12 '), '2026-12-12');
  assert.match(resolveGuestRequestToday('not-a-day'), /^\d{4}-\d{2}-\d{2}$/);

  const brief = formatGuestRequestsBrief(emptyGuestRequests(), { todayIso: TODAY });
  assert.match(brief, /Pre-Arrival Fulfillment & Turnover Brief/);
  assert.match(brief, /No pre-arrival requests recorded/);
  assert.match(brief, /No same-day turnover collisions/);
  assert.doesNotMatch(brief, /801-|\$\d|Harbor|Meadow|Jane/);
  assert.doesNotMatch(JSON.stringify(emptyGuestRequests()), /801-/);
  assert.doesNotMatch(exportGuestRequestsCsv(emptyGuestRequests(), { todayIso: TODAY }), /801-/);
  assert.doesNotMatch(exportGuestRequestsJson(emptyGuestRequests(), { todayIso: TODAY }), /801-/);
  const csv = exportGuestRequestsCsv(emptyGuestRequests(), { todayIso: TODAY });
  assert.match(csv, /^id,house,/);
  assert.equal(csv.trim().split('\n').length, 1);
});

test('ev charger orientation is river only', () => {
  assert.equal(requestCategoryAllowed('river', 'ev_charger_orientation'), true);
  assert.equal(requestCategoryAllowed('ranch', 'ev_charger_orientation'), false);
  assert.equal(requestCategoryAllowed('lindon', 'ev_charger_orientation'), false);
  assert.equal(requestCategoryAllowed('river', 'pool_party'), false);
  assert.equal(requestCategoryAllowed('cabin', 'early_checkin'), false);
  assert.equal(categoriesForHouse('river').length, 7);
  assert.equal(categoriesForHouse('ranch').includes('ev_charger_orientation'), false);
  assert.equal(categoriesForHouse('lindon').includes('ev_charger_orientation'), false);
  assert.match(CATEGORY_HINT.ev_charger_orientation, /three EV chargers/i);
  assert.doesNotMatch(CATEGORY_HINT.ev_charger_orientation, /lindon/i);

  const ranch = addGuestRequest(
    emptyGuestRequests(),
    { house: 'ranch', category: 'ev_charger_orientation', checkIn: '2026-08-01', checkOut: '2026-08-03' },
    { todayIso: TODAY },
  );
  assert.equal(ranch.ok, false);
  if (!ranch.ok) assert.equal(ranch.reason, 'category');

  const lindon = addGuestRequest(
    emptyGuestRequests(),
    { house: 'lindon', category: 'ev_charger_orientation', checkIn: '2026-08-01', checkOut: '2026-08-03' },
    { todayIso: TODAY },
  );
  assert.equal(lindon.ok, false);
  if (!lindon.ok) assert.equal(lindon.reason, 'category');

  const river = must(
    addGuestRequest(
      emptyGuestRequests(),
      { house: 'river', category: 'ev_charger_orientation', checkIn: '2026-08-01', checkOut: '2026-08-03' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(river.request?.category, 'ev_charger_orientation');
  assert.equal(river.request?.house, 'river');

  const dirty = sanitizeGuestRequestState({
    version: 1,
    requests: [
      {
        id: 'ranch-ev-2026-08-01',
        house: 'ranch',
        category: 'ev_charger_orientation',
        status: 'open',
        reservationId: null,
        guestLabel: '',
        checkIn: '2026-08-01',
        checkOut: '2026-08-03',
        fulfillmentNote: 'EV charger',
        createdIso: '2026-08-01',
        updatedIso: '2026-08-01',
      },
    ],
  });
  assert.equal(dirty.requests.length, 0);
});

test('tandem stays are river and ranch only', () => {
  assert.equal(requestCategoryAllowed('river', 'tandem_river_ranch'), true);
  assert.equal(requestCategoryAllowed('ranch', 'tandem_river_ranch'), true);
  assert.equal(requestCategoryAllowed('lindon', 'tandem_river_ranch'), false);
  assert.equal(categoriesForHouse('ranch').includes('tandem_river_ranch'), true);
  assert.equal(categoriesForHouse('lindon').includes('tandem_river_ranch'), false);
  assert.equal(categoriesForHouse('ranch').length, 6);
  assert.equal(categoriesForHouse('lindon').length, 5);
  assert.deepEqual(categoriesForHouse('lindon', { hideLindon: true }), []);
  assert.doesNotMatch(CATEGORY_HINT.tandem_river_ranch, /lindon/i);
  assert.match(CATEGORY_HINT.tandem_river_ranch, /Provo Canyon River House/);
  assert.match(CATEGORY_HINT.tandem_river_ranch, /Utah Mountain Ranch/);

  const blocked = addGuestRequest(
    emptyGuestRequests(),
    { house: 'lindon', category: 'tandem_river_ranch', checkIn: '2026-08-01', checkOut: '2026-08-04' },
    { todayIso: TODAY },
  );
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'category');

  const ranch = must(
    addGuestRequest(
      emptyGuestRequests(),
      {
        house: 'ranch',
        category: 'tandem_river_ranch',
        checkIn: '2026-08-01',
        checkOut: '2026-08-04',
        fulfillmentNote: 'Pair arrival with River House.',
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(ranch.request?.house, 'ranch');
  assert.match(ranch.request?.fulfillmentNote ?? '', /River House/);

  const river = must(
    addGuestRequest(
      ranch.state,
      { house: 'river', category: 'tandem_river_ranch', checkIn: '2026-08-01', checkOut: '2026-08-04' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(river.state.requests.filter((row) => row.category === 'tandem_river_ranch').length, 2);
});

test('early check-in flags a same-day checkout at the same house', () => {
  const reservations = riverTurn();
  assert.equal(isBookedGuestStay('confirmed'), true);
  assert.equal(isBookedGuestStay(undefined), true);
  assert.equal(isBookedGuestStay(''), true);
  assert.equal(isBookedGuestStay('cancelled'), false);
  assert.equal(isBookedGuestStay('inquiry'), false);
  assert.equal(reservationHouseId('river:main'), 'river');
  assert.equal(reservationHouseId('RIVER'), 'river');
  assert.equal(reservationHouseId('ranch-house'), 'ranch');
  assert.equal(reservationHouseId('lindon:primary'), 'lindon');
  assert.equal(reservationHouseId('cabin'), null);

  const linked = detectTurnoverConflict(
    { house: 'river', category: 'early_checkin', checkIn: '2026-08-10', checkOut: '2026-08-14', reservationId: 'arrive' },
    reservations,
  );
  assert.equal(linked.turnoverConflict, true);
  assert.equal(linked.collisionDate, '2026-08-10');
  assert.equal(linked.againstReservationId, 'depart');

  const manual = detectTurnoverConflict(
    { house: 'river', category: 'early_checkin', checkIn: '2026-08-10', checkOut: '2026-08-12', reservationId: null },
    reservations,
  );
  assert.equal(manual.turnoverConflict, true);

  const ranchHit = detectTurnoverConflict(
    { house: 'ranch', category: 'early_checkin', checkIn: '2026-08-10', checkOut: '2026-08-12', reservationId: null },
    reservations,
  );
  assert.equal(ranchHit.turnoverConflict, true);
  assert.equal(ranchHit.againstReservationId, 'ranch-depart');

  const ranchClear = detectTurnoverConflict(
    { house: 'ranch', category: 'early_checkin', checkIn: '2026-08-11', checkOut: '2026-08-12', reservationId: null },
    reservations,
  );
  assert.equal(ranchClear.turnoverConflict, false);

  const cancelled = detectTurnoverConflict(
    { house: 'river', category: 'early_checkin', checkIn: '2026-09-05', checkOut: '2026-09-07', reservationId: null },
    reservations,
  );
  assert.equal(cancelled.turnoverConflict, false);

  const inquiry = detectTurnoverConflict(
    { house: 'river', category: 'early_checkin', checkIn: '2026-10-03', checkOut: '2026-10-05', reservationId: null },
    reservations,
  );
  assert.equal(inquiry.turnoverConflict, false);

  const self = detectTurnoverConflict(
    { house: 'river', category: 'early_checkin', checkIn: '2026-08-01', checkOut: '2026-08-10', reservationId: 'depart' },
    reservations,
  );
  assert.equal(self.turnoverConflict, false);

  const party = detectTurnoverConflict(
    { house: 'river', category: 'celebration_note', checkIn: '2026-08-10', checkOut: '2026-08-14', reservationId: 'arrive' },
    reservations,
  );
  assert.equal(party.turnoverConflict, false);

  const wing = detectTurnoverConflict(
    { house: 'river', category: 'early_checkin', checkIn: '2026-11-02', checkOut: '2026-11-05', reservationId: null },
    [stay({ id: 'wing-out', guestName: 'Wing', propertyId: 'river:main', checkIn: '2026-11-01', checkOut: '2026-11-02', status: 'confirmed' })],
  );
  assert.equal(wing.turnoverConflict, true);
  assert.equal(wing.againstReservationId, 'wing-out');

  const saved = must(
    addGuestRequest(
      emptyGuestRequests(),
      { house: 'river', category: 'early_checkin', reservationId: 'arrive' },
      { todayIso: TODAY, reservations },
    ),
  );
  const listed = listGuestRequests(saved.state, { reservations, todayIso: TODAY });
  assert.equal(listed[0]?.turnoverConflict, true);
  assert.equal(listed[0]?.collisionDate, '2026-08-10');
  assert.equal(listed[0]?.againstReservationId, 'depart');
  assert.equal(listed[0]?.checkIn, '2026-08-10');
  assert.equal(summarizeGuestRequests(saved.state, { reservations, todayIso: TODAY }).turnoverConflicts, 1);
  const brief = formatGuestRequestsBrief(saved.state, { reservations, todayIso: TODAY });
  assert.match(brief, /another stay checks out on 2026-08-10/);
  assert.doesNotMatch(brief, /another stay checks in on/);
  assert.doesNotMatch(brief, /Harbor|Meadow|801-|\$/);
});

test('late checkout flags a same-day check-in at the same house', () => {
  const reservations = riverTurn();
  const late = detectTurnoverConflict(
    { house: 'river', category: 'late_checkout', checkIn: '2026-08-01', checkOut: '2026-08-10', reservationId: 'depart' },
    reservations,
  );
  assert.equal(late.turnoverConflict, true);
  assert.equal(late.collisionDate, '2026-08-10');
  assert.equal(late.againstReservationId, 'arrive');

  const clear = detectTurnoverConflict(
    { house: 'river', category: 'late_checkout', checkIn: '2026-08-01', checkOut: '2026-08-09', reservationId: 'depart' },
    reservations,
  );
  assert.equal(clear.turnoverConflict, false);

  const otherHouse = detectTurnoverConflict(
    { house: 'ranch', category: 'late_checkout', checkIn: '2026-08-08', checkOut: '2026-08-10', reservationId: null },
    reservations,
  );
  assert.equal(otherHouse.turnoverConflict, false);

  const saved = must(
    addGuestRequest(
      emptyGuestRequests(),
      { house: 'river', category: 'late_checkout', reservationId: 'depart' },
      { todayIso: TODAY, reservations },
    ),
  );
  const listed = listGuestRequests(saved.state, { reservations, todayIso: TODAY });
  assert.equal(listed[0]?.turnoverConflict, true);
  assert.equal(listed[0]?.category, 'late_checkout');
  assert.equal(listed[0]?.checkOut, '2026-08-10');
  const brief = formatGuestRequestsBrief(saved.state, { reservations, todayIso: TODAY });
  assert.match(brief, /another stay checks in on 2026-08-10/);
  assert.doesNotMatch(brief, /Harbor|Meadow|801-/);
});

test('owners can add, update, note, filter, and delete requests', () => {
  const reservations = riverTurn();
  const first = must(
    addGuestRequest(
      emptyGuestRequests(),
      {
        house: 'river',
        category: 'baby_mobility_staging',
        reservationId: 'arrive',
        guestLabel: 'Crib',
        fulfillmentNote: 'Door code is 4455. Place the crib.',
      },
      { todayIso: TODAY, reservations },
    ),
  );
  assert.equal(first.request?.status, 'open');
  assert.equal(first.request?.reservationId, 'arrive');
  assert.equal(first.request?.checkIn, '2026-08-10');
  assert.equal(first.request?.checkOut, '2026-08-14');
  assert.match(first.request?.fulfillmentNote ?? '', /crib/i);
  assert.doesNotMatch(first.request?.fulfillmentNote ?? '', /4455/);
  let state = first.state;
  assert.equal(listGuestRequests(state, { reservations, todayIso: TODAY })[0]?.turnoverConflict, false);

  const id = first.request?.id ?? '';
  state = must(updateGuestRequestStatus(state, id, 'owner_approved', { todayIso: TODAY })).state;
  state = must(updateGuestRequestStatus(state, id, 'staged', { todayIso: TODAY })).state;
  state = must(
    updateGuestRequestNote(state, id, 'Wi-Fi password is canyon-secret. Crib is staged.', { todayIso: TODAY }),
  ).state;
  const staged = state.requests[0];
  assert.equal(staged?.status, 'staged');
  assert.match(staged?.fulfillmentNote ?? '', /Crib is staged/);
  assert.doesNotMatch(staged?.fulfillmentNote ?? '', /canyon-secret|password/i);

  const invalid = updateGuestRequestStatus(state, id, 'nope', { todayIso: TODAY });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.reason, 'invalid');

  const second = must(
    addGuestRequest(
      state,
      {
        house: 'ranch',
        category: 'celebration_note',
        checkIn: '2026-09-01',
        checkOut: '2026-09-03',
        guestLabel: 'Anniversary',
      },
      { todayIso: TODAY },
    ),
  );
  state = second.state;
  const secondId = second.request?.id ?? '';
  state = must(updateGuestRequestStatus(state, secondId, 'declined', { todayIso: TODAY })).state;
  state = must(updateGuestRequestStatus(state, id, 'completed', { todayIso: TODAY })).state;

  assert.equal(listGuestRequests(state, { status: 'completed', todayIso: TODAY }).length, 1);
  assert.equal(listGuestRequests(state, { status: 'declined', todayIso: TODAY }).length, 1);
  assert.equal(listGuestRequests(state, { category: 'celebration_note', todayIso: TODAY }).length, 1);
  assert.equal(listGuestRequests(state, { house: 'ranch', todayIso: TODAY }).length, 1);
  assert.equal(listGuestRequests(state, { house: 'river', category: 'baby_mobility_staging', todayIso: TODAY }).length, 1);
  assert.equal(listGuestRequests(state, { house: 'lindon', todayIso: TODAY }).length, 0);

  const mismatch = addGuestRequest(
    emptyGuestRequests(),
    { house: 'ranch', category: 'general_concierge', reservationId: 'arrive' },
    { todayIso: TODAY, reservations },
  );
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.reason, 'reservation');

  const missing = addGuestRequest(
    emptyGuestRequests(),
    { house: 'river', category: 'general_concierge', reservationId: 'missing' },
    { todayIso: TODAY, reservations },
  );
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'reservation');

  const bad = addGuestRequest(
    emptyGuestRequests(),
    { house: 'river', category: 'general_concierge', checkIn: '2026-08-10', checkOut: '2026-08-10' },
    { todayIso: TODAY },
  );
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'date');

  const undated = addGuestRequest(emptyGuestRequests(), { house: 'river', category: 'general_concierge' }, { todayIso: TODAY });
  assert.equal(undated.ok, false);
  if (!undated.ok) assert.equal(undated.reason, 'date');

  const gone = deleteGuestRequest(emptyGuestRequests(), 'missing', { todayIso: TODAY });
  assert.equal(gone.ok, false);
  if (!gone.ok) assert.equal(gone.reason, 'not_found');

  state = must(deleteGuestRequest(state, secondId, { todayIso: TODAY })).state;
  assert.equal(state.requests.length, 1);
  state = must(deleteGuestRequest(state, id, { todayIso: TODAY })).state;
  assert.equal(state.requests.length, 0);
});

test('hideLindon removes the house from stays, rows, alerts, and exports', () => {
  const reservations: GuestRequestReservation[] = [
    stay({
      id: 'river-out',
      guestName: 'Harbor',
      propertyId: 'river',
      checkIn: '2026-08-01',
      checkOut: '2026-08-10',
      status: 'confirmed',
      guestPhone: '801-555-0142',
      payout: 400,
    }),
    stay({
      id: 'river-in',
      guestName: 'Meadow',
      propertyId: 'river',
      checkIn: '2026-08-10',
      checkOut: '2026-08-12',
      status: 'confirmed',
    }),
    stay({
      id: 'lindon-out',
      guestName: 'Maple',
      propertyId: 'lindon',
      checkIn: '2026-08-04',
      checkOut: '2026-08-08',
      status: 'confirmed',
      guestEmail: 'maple@example.com',
    }),
    stay({
      id: 'lindon-in',
      guestName: 'Birch',
      propertyId: 'lindon',
      checkIn: '2026-08-08',
      checkOut: '2026-08-09',
      status: 'confirmed',
    }),
  ];
  let state = emptyGuestRequests();
  state = must(
    addGuestRequest(state, { house: 'river', category: 'early_checkin', reservationId: 'river-in' }, { todayIso: TODAY, reservations }),
  ).state;
  state = must(
    addGuestRequest(
      state,
      { house: 'ranch', category: 'celebration_note', checkIn: '2026-09-01', checkOut: '2026-09-03', fulfillmentNote: 'Cake on arrival' },
      { todayIso: TODAY },
    ),
  ).state;
  state = must(
    addGuestRequest(state, { house: 'lindon', category: 'early_checkin', reservationId: 'lindon-in' }, { todayIso: TODAY, reservations }),
  ).state;

  const partnerQuery = { hideLindon: true, todayIso: TODAY, reservations };
  const rows = listGuestRequests(state, partnerQuery);
  assert.equal(rows.length, 2);
  assert.equal(rows.some((row) => row.house === 'lindon'), false);
  const alerts = listTurnoverAlerts(state, partnerQuery);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0]?.house, 'river');
  assert.equal(alerts[0]?.turnoverConflict, true);

  const stays = listVisibleReservations(reservations, { hideLindon: true });
  assert.equal(stays.length, 2);
  assert.equal(stays.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(JSON.stringify(stays), /lindon|801|example\.com|Maple|Birch/i);
  assert.equal(listVisibleReservations(reservations).length, 4);

  const named = listVisibleReservations(
    [stay({ id: 'odd', guestName: 'Lindon', propertyId: 'river', checkIn: '2026-08-01', checkOut: '2026-08-03', status: 'confirmed' })],
    { hideLindon: true },
  );
  assert.equal(named.length, 1);
  assert.doesNotMatch(`${named[0]?.guestLabel ?? ''} ${named[0]?.houseLabel ?? ''}`, /lindon/i);

  assert.deepEqual(visibleGuestRequestHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleGuestRequestHouses(false), ['river', 'ranch', 'lindon']);
  assert.doesNotMatch(guestRequestsDeskLead(true), /lindon/i);
  assert.match(guestRequestsDeskLead(false), /Lindon House/);

  const brief = formatGuestRequestsBrief(state, partnerQuery);
  assert.doesNotMatch(brief, /lindon/i);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /another stay checks out on 2026-08-10/);
  assert.doesNotMatch(brief, /2026-08-04|Harbor|Meadow|Maple|801-|example\.com/);
  const ownerBrief = formatGuestRequestsBrief(state, { todayIso: TODAY, reservations });
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /2026-08-04/);

  const partnerSummary = summarizeGuestRequests(state, partnerQuery);
  assert.equal(partnerSummary.partnerView, true);
  assert.equal(partnerSummary.total, 2);
  assert.equal(partnerSummary.turnoverConflicts, 1);
  const ownerSummary = summarizeGuestRequests(state, { todayIso: TODAY, reservations });
  assert.equal(ownerSummary.partnerView, false);
  assert.equal(ownerSummary.total, 3);
  assert.equal(ownerSummary.turnoverConflicts, 2);

  assert.doesNotMatch(exportGuestRequestsCsv(state, partnerQuery), /lindon/i);
  const partnerJson = exportGuestRequestsJson(state, partnerQuery);
  assert.doesNotMatch(partnerJson, /lindon/i);
  assert.doesNotThrow(() => JSON.parse(partnerJson));
  assert.match(exportGuestRequestsJson(state, { todayIso: TODAY, reservations }), /lindon/i);
  assert.doesNotMatch(`${brief}${partnerJson}`, /50\s*\/\s*50|partner contribution/i);
});

test('hideLindon preserves stored rows and refuses writes', () => {
  let state = emptyGuestRequests();
  state = must(
    addGuestRequest(
      state,
      { house: 'river', category: 'general_concierge', checkIn: '2026-08-01', checkOut: '2026-08-03', fulfillmentNote: 'River crib' },
      { todayIso: TODAY },
    ),
  ).state;
  state = must(
    addGuestRequest(
      state,
      {
        house: 'lindon',
        category: 'general_concierge',
        checkIn: '2026-09-01',
        checkOut: '2026-09-03',
        fulfillmentNote: 'Stone fireplace welcome',
        guestLabel: 'Front room',
      },
      { todayIso: TODAY },
    ),
  ).state;
  const store = memoryStore();
  saveGuestRequests(store, state, { todayIso: TODAY });
  const snapshot = JSON.parse(store.raw() ?? '{}') as { requests: Array<{ house?: string; fulfillmentNote?: string; status?: string }> };
  const lindonSnapshot = snapshot.requests.filter((row) => row.house === 'lindon');
  assert.equal(lindonSnapshot.length, 1);
  assert.equal(lindonSnapshot[0]?.fulfillmentNote, 'Stone fireplace welcome');

  const partner = loadGuestRequests(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.requests.length, 1);
  assert.equal(partner.requests[0]?.house, 'river');
  assert.doesNotMatch(JSON.stringify(partner), /lindon/i);

  const owner = loadGuestRequests(store, { todayIso: TODAY });
  const lindonId = owner.requests.find((row) => row.house === 'lindon')?.id ?? '';
  const deniedStatus = updateGuestRequestStatus(owner, lindonId, 'completed', { hideLindon: true, todayIso: TODAY });
  assert.equal(deniedStatus.ok, false);
  if (!deniedStatus.ok) {
    assert.equal(deniedStatus.reason, 'hidden');
    assert.equal(deniedStatus.state.requests.find((row) => row.id === lindonId)?.status, 'open');
  }
  const deniedDelete = deleteGuestRequest(owner, lindonId, { hideLindon: true, todayIso: TODAY });
  assert.equal(deniedDelete.ok, false);
  if (!deniedDelete.ok) {
    assert.equal(deniedDelete.reason, 'hidden');
    assert.equal(deniedDelete.state.requests.some((row) => row.id === lindonId), true);
  }
  const deniedAdd = addGuestRequest(
    partner,
    { house: 'lindon', category: 'general_concierge', checkIn: '2026-10-01', checkOut: '2026-10-03' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(deniedAdd.ok, false);
  if (!deniedAdd.ok) {
    assert.equal(deniedAdd.reason, 'hidden');
    assert.equal(deniedAdd.state.requests.length, partner.requests.length);
  }
  assert.equal(store.raw()?.includes('Stone fireplace welcome'), true);

  const riverId = partner.requests[0]?.id ?? '';
  const noted = must(updateGuestRequestNote(partner, riverId, 'Crib staged', { hideLindon: true, todayIso: TODAY }));
  saveGuestRequests(store, noted.state, { hideLindon: true, todayIso: TODAY });
  const afterNote = JSON.parse(store.raw() ?? '{}') as { requests: Array<{ house?: string; fulfillmentNote?: string; status?: string; guestLabel?: string }> };
  assert.deepEqual(
    afterNote.requests.filter((row) => row.house === 'lindon'),
    lindonSnapshot,
  );
  assert.equal(afterNote.requests.find((row) => row.house === 'river')?.fulfillmentNote, 'Crib staged');

  const visible = loadGuestRequests(store, { hideLindon: true, todayIso: TODAY });
  saveGuestRequests(store, resetVisibleGuestRequests(visible, { hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  const afterReset = JSON.parse(store.raw() ?? '{}') as { requests: Array<{ house?: string }> };
  assert.deepEqual(
    afterReset.requests.filter((row) => row.house === 'lindon'),
    lindonSnapshot,
  );
  assert.equal(afterReset.requests.some((row) => row.house === 'river'), false);
});

test('scrubber removes secrets and wrong-house amenities', () => {
  const river = scrubGuestRequestText(
    'Orientation for the EV charger. Door code is 4455. Wi-Fi password is canyon-secret. Email owner@example.com. Call 801-555-0142. Paid $85. Fenced yard and pool table and arcade.',
    'river',
  );
  assert.match(river, /Orientation for the EV charger/);
  assert.doesNotMatch(river, /4455|canyon-secret|example\.com|801|\$|85|fenced|pool|arcade/i);

  const ranch = scrubGuestRequestText(
    'Pair arrival with River House. Barrel sauna, septic tank, EV charger, and riverfront. Lockbox pin is 8821.',
    'ranch',
  );
  assert.match(ranch, /River House/);
  assert.doesNotMatch(ranch, /sauna|septic|charger|riverfront|8821/i);
  assert.equal(scrubGuestRequestText('Pair arrival with River House.', 'ranch'), 'Pair arrival with River House.');
  assert.doesNotMatch(scrubGuestRequestText('Meet at Lindon after breakfast.', 'river'), /lindon/i);
  assert.match(scrubGuestRequestText('Meet at Lindon after breakfast.', 'river'), /breakfast/i);

  const residential = scrubGuestRequestText(
    'Stone fireplace ready. Hot tub, barrel sauna, septic, EV charger, and game room.',
    'lindon',
  );
  assert.match(residential, /Stone fireplace/);
  assert.doesNotMatch(residential, /hot tub|sauna|septic|charger|game room/i);
  assert.equal(scrubGuestRequestText(null, 'river'), '');
  assert.equal(scrubGuestRequestText('   ', 'ranch'), '');

  const stays = listVisibleReservations([
    stay({
      id: 'phone-stay',
      guestName: 'Call 801-555-0142 now',
      propertyId: 'river',
      checkIn: '2026-08-01',
      checkOut: '2026-08-03',
      status: 'confirmed',
      guestEmail: 'a@b.co',
      guestPhone: '801-555-0142',
      payout: 50,
    }),
  ]);
  assert.equal(stays.length, 1);
  assert.equal('payout' in (stays[0] ?? {}), false);
  assert.doesNotMatch(JSON.stringify(stays), /801|@|50/);
  assert.match(stays[0]?.guestLabel ?? '', /Call/);
});

test('csv quotes special cells and neutralizes formula prefixes', () => {
  assert.equal(escapeGuestRequestCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeGuestRequestCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeGuestRequestCsvCell('-sum'), "'-sum");
  assert.equal(escapeGuestRequestCsvCell('@evil'), "'@evil");
  assert.equal(escapeGuestRequestCsvCell('Checked, vent'), '"Checked, vent"');
  assert.equal(escapeGuestRequestCsvCell('He said "clear"'), '"He said ""clear"""');

  const notes = ['=1+1', '+cmd', '-sum', '@evil'] as const;
  const ranges = [
    ['2026-08-01', '2026-08-03'],
    ['2026-08-02', '2026-08-04'],
    ['2026-08-03', '2026-08-05'],
    ['2026-08-04', '2026-08-06'],
  ] as const;
  let state = emptyGuestRequests();
  for (let index = 0; index < notes.length; index += 1) {
    const range = ranges[index];
    const note = notes[index];
    if (!range || note == null) continue;
    state = must(
      addGuestRequest(
        state,
        { house: 'river', category: 'general_concierge', checkIn: range[0], checkOut: range[1], fulfillmentNote: note },
        { todayIso: TODAY },
      ),
    ).state;
  }
  state = must(
    addGuestRequest(
      state,
      {
        house: 'lindon',
        category: 'general_concierge',
        checkIn: '2026-08-20',
        checkOut: '2026-08-22',
        fulfillmentNote: 'Stone fireplace',
      },
      { todayIso: TODAY },
    ),
  ).state;

  const csv = exportGuestRequestsCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'-sum/);
  assert.match(csv, /'@evil/);
  assert.match(csv, /id,house,/);
  for (const line of csv.trim().split('\n').slice(1)) {
    for (const cell of line.split(',')) {
      const inner = cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
      assert.doesNotMatch(inner, /^[=+\-@]/);
    }
  }
  const partnerCsv = exportGuestRequestsCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(partnerCsv, /lindon/i);
  assert.match(partnerCsv, /'=1\+1/);
  assert.match(exportGuestRequestsCsv(state, { todayIso: TODAY }), /lindon/i);
  assert.doesNotMatch(exportGuestRequestsCsv(emptyGuestRequests(), { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('corrupt or throwing storage recovers without clobbering a partner read', () => {
  const garbage = memoryStore('{');
  assert.deepEqual(loadGuestRequests(garbage, { todayIso: TODAY }).requests, []);
  assert.equal(garbage.raw(), '{');
  const partner = loadGuestRequests(garbage, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.requests.some((row) => row.house === 'lindon'), false);
  saveGuestRequests(garbage, partner, { hideLindon: true, todayIso: TODAY });
  assert.equal(garbage.raw(), '{');

  const wrongVersion = memoryStore(JSON.stringify({ version: 2, requests: [{ house: 'lindon' }] }));
  assert.equal(loadGuestRequests(wrongVersion, { todayIso: TODAY }).requests.length, 0);
  assert.match(wrongVersion.raw() ?? '', /"version":2/);
  saveGuestRequests(wrongVersion, emptyGuestRequests(), { hideLindon: true, todayIso: TODAY });
  assert.match(wrongVersion.raw() ?? '', /"version":2/);

  const missing = memoryStore(JSON.stringify({ version: 1, requests: {} }));
  assert.equal(loadGuestRequests(missing, { todayIso: TODAY }).requests.length, 0);
  saveGuestRequests(missing, emptyGuestRequests(), { hideLindon: true, todayIso: TODAY });
  assert.match(missing.raw() ?? '', /"requests":\{\}/);

  const throwing: GuestRequestStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.equal(loadGuestRequests(throwing, { todayIso: TODAY }).requests.length, 0);
  assert.doesNotThrow(() => saveGuestRequests(throwing, emptyGuestRequests(), { todayIso: TODAY }));
  assert.doesNotThrow(() => saveGuestRequests(throwing, emptyGuestRequests(), { hideLindon: true, todayIso: TODAY }));
});

test('SSR renders the owner desk and a partner desk with no hidden-house copy', () => {
  const reservations: GuestRequestReservation[] = [
    stay({
      id: 'canyon-stay',
      guestName: 'Canyon Guest',
      propertyId: 'river',
      checkIn: '2026-08-10',
      checkOut: '2026-08-14',
      status: 'confirmed',
      source: 'direct',
      guestEmail: 'secret@example.com',
      guestPhone: '801-555-0199',
      payout: 1800,
    }),
    stay({
      id: 'maple-stay',
      guestName: 'Maple Guest',
      propertyId: 'lindon',
      checkIn: '2026-08-02',
      checkOut: '2026-08-05',
      status: 'confirmed',
      source: 'direct',
    }),
  ];
  const bare = renderToStaticMarkup(createElement(GuestRequestsDesk, {}));
  const owner = renderToStaticMarkup(createElement(GuestRequestsDesk, { reservations, hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(GuestRequestsDesk, { reservations, hideLindon: true, todayIso: TODAY }));

  assert.match(bare, /data-bot="guest-requests-desk"/);
  assert.match(bare, /No booked stays in view/);
  assert.match(owner, /data-bot="guest-requests-desk"/);
  assert.match(owner, /data-storage-key="uml-guest-requests-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-today="2026-12-12"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-bot="guest-requests-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, /Maple Guest/);
  assert.match(owner, /Canyon Guest/);
  assert.match(owner, /canyon-stay/);
  assert.match(owner, /maple-stay/);
  assert.match(owner, /Pre-Arrival Fulfillment/);
  assert.match(owner, /Turnover Brief/);
  assert.match(owner, /three EV chargers/i);
  assert.match(owner, /data-bot="guest-requests-category-ev_charger_orientation"/);
  assert.match(owner, /data-bot="guest-requests-category-tandem_river_ranch"/);
  assert.match(owner, /No pre-arrival requests/);
  assert.match(owner, /No same-day turnover collisions/);
  assert.match(owner, /data-bot="guest-requests-kpi-open"[^>]*data-count="0"/);
  assert.match(owner, /data-bot="guest-requests-empty"/);
  assert.doesNotMatch(owner, /801-555-0199|secret@example\.com|\$1,?800/);

  assert.match(partner, /data-bot="guest-requests-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Canyon Guest/);
  assert.match(partner, /canyon-stay/);
  assert.match(partner, /three EV chargers/i);
  assert.match(partner, /EV charger orientation/);
  assert.match(partner, /River and Ranch tandem/);
  assert.match(partner, /No pre-arrival requests/);
  assert.match(partner, /data-bot="guest-requests-kpi-turnover"[^>]*data-count="0"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Maple Guest/);
  assert.doesNotMatch(partner, /maple-stay/);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /data-bot="guest-requests-house-lindon"/);
  assert.doesNotMatch(partner, /801-555-0199|secret@example\.com|\$\d/);
  assert.doesNotMatch(owner + partner, /50\s*\/\s*50|partner contribution/i);
});
