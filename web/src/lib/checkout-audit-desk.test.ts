import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CheckoutAuditDesk } from '../components/CheckoutAuditDesk.tsx';
import type { Reservation } from './api.ts';
import {
  CHECKOUT_STORAGE_KEY,
  checkoutDaysSince,
  checkoutDeskLead,
  checkoutItemsForHouse,
  checkoutRefusalMessage,
  deleteCheckoutRecord,
  emptyCheckoutState,
  escapeCheckoutCsvCell,
  exportCheckoutCsv,
  exportCheckoutJson,
  formatDepartureOffset,
  formatSignOffBrief,
  houseSetting,
  listDepartures,
  loadCheckoutDesk,
  logManualWalkoff,
  resetVisibleCheckout,
  saveCheckoutDesk,
  scrubCheckoutText,
  setCheckoutDisposition,
  setCheckoutNote,
  startCheckoutAudit,
  toggleCheckoutItem,
  visibleCheckoutHouses,
  type CheckoutHouseId,
  type CheckoutState,
  type CheckoutStore,
  type CheckoutWriteResult,
  type InspectionLog,
} from './checkout-audit-desk.ts';

const TODAY = '2026-12-12';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function memory(initial?: string): CheckoutStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial !== undefined) mem.set(CHECKOUT_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(CHECKOUT_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: CheckoutWriteResult): CheckoutState {
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function stay(partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>): Reservation {
  return {
    guestName: 'Casey Quinn',
    payout: 0,
    source: 'direct',
    status: 'confirmed',
    ...partial,
  };
}

function blob(house: CheckoutHouseId): string {
  return checkoutItemsForHouse(house)
    .flatMap((entry) => [entry.label, entry.detail])
    .join('\n');
}

function itemId(house: CheckoutHouseId, pattern: RegExp): string {
  const found = checkoutItemsForHouse(house).find((entry) => pattern.test(entry.label) || pattern.test(entry.detail));
  assert.ok(found, pattern.source);
  return found!.id;
}

const queue: Reservation[] = [
  stay({
    id: 'stay-casey',
    propertyId: 'river',
    guestName: 'Casey Quinn',
    checkIn: '2026-12-06',
    checkOut: '2026-12-09',
    status: 'confirmed',
    source: 'airbnb',
    payout: 4321,
    guestEmail: 'casey@example.com',
    guestPhone: '801-555-0199',
    note: 'door code 4821',
  }),
  stay({
    id: 'stay-avery',
    propertyId: 'ranch',
    guestName: 'Avery Cole',
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    source: 'direct',
  }),
  stay({
    id: 'stay-nora',
    propertyId: 'lindon',
    guestName: 'Nora Blake',
    checkIn: '2026-12-08',
    checkOut: '2026-12-10',
    source: 'direct',
  }),
  stay({
    id: 'stay-future',
    propertyId: 'river',
    guestName: 'Future Quinn',
    checkIn: '2026-12-18',
    checkOut: '2026-12-19',
    source: 'direct',
  }),
  stay({
    id: 'stay-past',
    propertyId: 'ranch',
    guestName: 'Past Cole',
    checkIn: '2026-11-26',
    checkOut: '2026-11-28',
    source: 'direct',
  }),
  stay({
    id: 'stay-four',
    propertyId: 'ranch',
    guestName: 'Four Day',
    checkIn: '2026-12-05',
    checkOut: '2026-12-08',
    source: 'direct',
  }),
  stay({
    id: 'stay-old',
    propertyId: 'river',
    guestName: 'Old Quinn',
    checkIn: '2026-11-24',
    checkOut: '2026-11-27',
    source: 'direct',
  }),
  stay({
    id: 'stay-far',
    propertyId: 'ranch',
    guestName: 'Far Cole',
    checkIn: '2026-12-18',
    checkOut: '2026-12-20',
    source: 'direct',
  }),
  stay({
    id: 'stay-cancel',
    propertyId: 'river',
    guestName: 'Riley Stone',
    checkIn: '2026-12-09',
    checkOut: '2026-12-11',
    status: 'Cancelled by guest',
    source: 'direct',
  }),
];

test('starter inspection log is empty and invents no guests, prices, phones, or bookings', () => {
  const first = emptyCheckoutState();
  const second = emptyCheckoutState();
  assert.equal(CHECKOUT_STORAGE_KEY, 'uml-checkout-audit-v1');
  assert.equal(first.version, 1);
  assert.deepEqual(first.inspections, []);
  assert.notEqual(first.inspections, second.inspections);
  first.inspections.push({
    id: 'audit-fake',
    house: 'river',
    origin: 'manual',
    reservationId: '',
    guestLabel: 'Nope',
    checkOut: TODAY,
    disposition: 'in_progress',
    checks: [],
    note: 'nope',
    recordedOn: TODAY,
  });
  assert.equal(second.inspections.length, 0);
  assert.equal(listDepartures([], emptyCheckoutState(), { todayIso: TODAY }).length, 0);
  assert.equal(listDepartures(null, emptyCheckoutState(), { todayIso: TODAY }).length, 0);
  const brief = formatSignOffBrief(emptyCheckoutState(), { todayIso: TODAY });
  const partner = formatSignOffBrief(emptyCheckoutState(), { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Post-Checkout Sign-Off Brief/);
  assert.match(brief, /No departures in this window/);
  assert.match(brief, /No checkout inspections logged/);
  assert.match(partner, /No departures in this window/);
  assert.match(partner, /3 EV chargers/);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /pergola hot tub/i);
  assert.doesNotMatch(partner, /covered porch|stone fireplace|coffee station/i);
  assert.doesNotMatch(brief, /\$\d/);
  assert.doesNotMatch(partner, /\$\d/);
  assert.doesNotMatch(`${brief}\n${partner}`, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(`${brief}\n${partner}`, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  assert.doesNotMatch(`${brief}\n${partner}`, /Jane Doe|John Smith|Harmons|Vendor Co/i);
  assert.doesNotMatch(checkoutDeskLead(true), /lindon/i);
  assert.match(checkoutDeskLead(false), /Lindon House/);
  assert.match(checkoutDeskLead(false), /Lindon foothills/);
  assert.doesNotMatch(`${checkoutDeskLead(true)}\n${checkoutDeskLead(false)}`, /50\/50|partner contribution/i);
});

test('River walkthrough has the canyon amenities and not a fenced yard, pool table, or arcade', () => {
  const text = blob('river');
  assert.equal(checkoutItemsForHouse('river').length, 8);
  assert.match(text, /Main Lodge/);
  assert.match(text, /Rec Wing/);
  assert.match(text, /thermostat setback/i);
  assert.match(text, /hot tub/i);
  assert.match(text, /barrel sauna/i);
  assert.match(text, /3 EV chargers/);
  assert.match(text, /heated game garage/i);
  assert.match(text, /bear-safe/i);
  assert.match(text, /keys and remotes/i);
  assert.doesNotMatch(text, /fenced yard|pool table|arcade/i);
  assert.equal(houseSetting('river', true), 'Provo Canyon');
  assert.equal(
    scrubCheckoutText('Coil the 3 EV chargers and switch the barrel sauna off', 'river'),
    'Coil the 3 EV chargers and switch the barrel sauna off',
  );
});

test('Ranch walkthrough has the foothill amenities and not a sauna, septic, or EV charger', () => {
  const text = blob('ranch');
  assert.equal(checkoutItemsForHouse('ranch').length, 7);
  assert.match(text, /detached casita/i);
  assert.match(text, /pergola hot tub/i);
  assert.match(text, /game room/i);
  assert.match(text, /pool table/i);
  assert.match(text, /arcade/i);
  assert.match(text, /brick fireplace/i);
  assert.match(text, /fenced yard/i);
  assert.match(text, /thermostat setback/i);
  assert.match(text, /keys and remotes/i);
  assert.doesNotMatch(text, /sauna|septic|ev charger|riverbank|river front|riverfront/i);
  assert.equal(houseSetting('ranch', true), 'Utah foothills');
  assert.equal(houseSetting('ranch', false), 'Lindon foothills');
});

test('Lindon walkthrough has the porch, stone hearth, and yard and not a tub, sauna, or game room', () => {
  const text = blob('lindon');
  assert.equal(checkoutItemsForHouse('lindon').length, 6);
  assert.match(text, /covered porch/i);
  assert.match(text, /stone fireplace/i);
  assert.match(text, /fenced yard/i);
  assert.match(text, /coffee station/i);
  assert.match(text, /kitchen/i);
  assert.match(text, /thermostat setback/i);
  assert.match(text, /keys and remotes/i);
  assert.doesNotMatch(text, /hot tub|sauna|game room|septic|ev charger|pool table|arcade/i);
  assert.equal(houseSetting('lindon', false), "Brandon's house");
});

test('UTC departure queue flags a checkout 0 to 3 days ago until a clean sign-off exists', () => {
  assert.equal(checkoutDaysSince('2026-12-09', TODAY), 3);
  assert.equal(checkoutDaysSince('2026-12-12', TODAY), 0);
  assert.equal(checkoutDaysSince('2026-12-11', TODAY), 1);
  assert.equal(checkoutDaysSince('2026-12-19', TODAY), -7);
  assert.equal(checkoutDaysSince('2026-11-28', TODAY), 14);
  assert.equal(checkoutDaysSince('2026-11-27', TODAY), 15);
  assert.equal(checkoutDaysSince('2026-12-20', TODAY), -8);
  assert.equal(checkoutDaysSince('2026-02-31', TODAY), null);
  assert.equal(formatDepartureOffset(0), 'Departed today');
  assert.equal(formatDepartureOffset(1), '1 day ago');
  assert.equal(formatDepartureOffset(3), '3 days ago');
  assert.equal(formatDepartureOffset(-1), 'Departs tomorrow');
  assert.equal(formatDepartureOffset(-7), 'Departs in 7 days');

  const rows = listDepartures(queue, emptyCheckoutState(), { todayIso: TODAY });
  assert.deepEqual(
    rows.map((row) => row.id),
    ['stay-past', 'stay-four', 'stay-casey', 'stay-nora', 'stay-avery', 'stay-future'],
  );
  assert.equal(rows.find((row) => row.id === 'stay-casey')?.claimWindowUrgent, true);
  assert.equal(rows.find((row) => row.id === 'stay-casey')?.daysSince, 3);
  assert.equal(rows.find((row) => row.id === 'stay-nora')?.claimWindowUrgent, true);
  assert.equal(rows.find((row) => row.id === 'stay-avery')?.claimWindowUrgent, true);
  assert.equal(rows.find((row) => row.id === 'stay-avery')?.dayLabel, 'Departed today');
  assert.equal(rows.find((row) => row.id === 'stay-four')?.claimWindowUrgent, false);
  assert.equal(rows.find((row) => row.id === 'stay-four')?.daysSince, 4);
  assert.equal(rows.find((row) => row.id === 'stay-past')?.claimWindowUrgent, false);
  assert.equal(rows.find((row) => row.id === 'stay-past')?.daysSince, 14);
  assert.equal(rows.find((row) => row.id === 'stay-future')?.claimWindowUrgent, false);
  assert.equal(rows.find((row) => row.id === 'stay-future')?.daysSince, -7);
  const names = rows.map((row) => row.guestLabel).join(' ');
  assert.doesNotMatch(names, /Riley Stone|Old Quinn|Far Cole/);
  const brief = formatSignOffBrief(emptyCheckoutState(), { reservations: queue, todayIso: TODAY });
  assert.match(brief, /Casey Quinn/);
  assert.match(brief, /Claim window urgent/);
  assert.doesNotMatch(brief, /Riley Stone|Old Quinn|Far Cole|casey@example.com|801-555-0199|4321|door code 4821/);

  const edges = listDepartures(
    [
      stay({ id: 'stay-one', propertyId: 'river', guestName: 'One Day', checkIn: '2026-12-09', checkOut: '2026-12-11', status: '' }),
      stay({ id: 'stay-tmw', propertyId: 'ranch', guestName: 'Next Day', checkIn: '2026-12-12', checkOut: '2026-12-13' }),
      stay({ id: 'stay-same', propertyId: 'river', guestName: 'Same Day', checkIn: TODAY, checkOut: TODAY }),
    ],
    emptyCheckoutState(),
    { todayIso: TODAY },
  );
  assert.deepEqual(
    edges.map((row) => row.id),
    ['stay-one', 'stay-tmw'],
  );
  assert.equal(edges.find((row) => row.id === 'stay-one')?.claimWindowUrgent, true);
  assert.equal(edges.find((row) => row.id === 'stay-one')?.dayLabel, '1 day ago');
  assert.equal(edges.find((row) => row.id === 'stay-tmw')?.claimWindowUrgent, false);
  assert.equal(edges.find((row) => row.id === 'stay-tmw')?.dayLabel, 'Departs tomorrow');

  const named = listDepartures(
    [stay({ id: 'stay-name', propertyId: 'river', guestName: 'Lindon Only', checkIn: '2026-12-12', checkOut: '2026-12-13' })],
    emptyCheckoutState(),
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(named[0]?.guestLabel, 'Only');
  assert.doesNotMatch(named[0]?.guestLabel ?? '', /lindon/i);

  let state = must(
    startCheckoutAudit(emptyCheckoutState(), { id: 'audit-casey', reservationId: 'stay-casey' }, { reservations: queue, todayIso: TODAY }),
  );
  assert.equal(listDepartures(queue, state, { todayIso: TODAY }).find((row) => row.id === 'stay-casey')?.claimWindowUrgent, true);
  state = must(setCheckoutDisposition(state, 'audit-casey', 'hold_open_evidence', { todayIso: TODAY }));
  assert.equal(listDepartures(queue, state, { todayIso: TODAY }).find((row) => row.id === 'stay-casey')?.claimWindowUrgent, true);
  state = must(setCheckoutDisposition(state, 'audit-casey', 'clean_signoff', { todayIso: TODAY }));
  const signed = listDepartures(queue, state, { todayIso: TODAY }).find((row) => row.id === 'stay-casey');
  assert.equal(signed?.claimWindowUrgent, false);
  assert.equal(signed?.signedOff, true);
  state = must(setCheckoutDisposition(state, 'audit-casey', 'in_progress', { todayIso: TODAY }));
  assert.equal(listDepartures(queue, state, { todayIso: TODAY }).find((row) => row.id === 'stay-casey')?.claimWindowUrgent, true);

  let manual = must(logManualWalkoff(emptyCheckoutState(), { id: 'audit-walk', house: 'river', checkOut: '2026-12-09' }, { todayIso: TODAY }));
  manual = must(setCheckoutDisposition(manual, 'audit-walk', 'clean_signoff', { todayIso: TODAY }));
  assert.equal(listDepartures(queue, manual, { todayIso: TODAY }).find((row) => row.id === 'stay-casey')?.claimWindowUrgent, false);
  let ranchWalk = must(
    logManualWalkoff(emptyCheckoutState(), { id: 'audit-ranch-walk', house: 'ranch', checkOut: '2026-12-09' }, { todayIso: TODAY }),
  );
  ranchWalk = must(setCheckoutDisposition(ranchWalk, 'audit-ranch-walk', 'clean_signoff', { todayIso: TODAY }));
  assert.equal(listDepartures(queue, ranchWalk, { todayIso: TODAY }).find((row) => row.id === 'stay-casey')?.claimWindowUrgent, true);
});

test('hideLindon filters reservations, logs, briefs, and exports and preserves stored rows', () => {
  assert.deepEqual(visibleCheckoutHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleCheckoutHouses(true), ['river', 'ranch']);
  const hidden: InspectionLog & { vendor: string } = {
    id: 'audit-lindon-1',
    house: 'lindon',
    origin: 'manual',
    reservationId: '',
    guestLabel: 'Keep Guest',
    checkOut: '2026-12-24',
    disposition: 'in_progress',
    checks: ['lindon-yard'],
    note: 'Porch light stays',
    recordedOn: '2026-12-01',
    vendor: 'Keep Me',
  };
  const store = memory(JSON.stringify({ version: 1, inspections: [hidden] }));
  const loaded = loadCheckoutDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(loaded.inspections.length, 0);
  const added = must(
    logManualWalkoff(
      loaded,
      { id: 'audit-river-1', house: 'river', checkOut: '2026-12-18', note: 'Meet near Lindon foothills' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  saveCheckoutDesk(store, added, { hideLindon: true, todayIso: TODAY });
  const raw = JSON.parse(store.raw() ?? '{}') as { inspections: Array<Record<string, unknown>> };
  const kept = raw.inspections.find((row) => row.id === 'audit-lindon-1');
  assert.equal(kept?.note, 'Porch light stays');
  assert.equal(kept?.vendor, 'Keep Me');
  assert.equal(raw.inspections.some((row) => row.house === 'river'), true);

  const refused = logManualWalkoff(added, { house: 'lindon', checkOut: TODAY, note: 'Porch' }, { hideLindon: true, todayIso: TODAY });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  assert.doesNotMatch(checkoutRefusalMessage('hidden'), /lindon/i);
  for (const reason of ['hidden', 'house', 'date', 'disposition', 'item', 'full', 'not_found', 'window', 'status'] as const) {
    assert.doesNotMatch(checkoutRefusalMessage(reason), /lindon/i);
  }

  const full: CheckoutState = {
    version: 1,
    inspections: [
      {
        id: 'audit-l',
        house: 'lindon',
        origin: 'manual',
        reservationId: '',
        guestLabel: 'Nora Blake',
        checkOut: '2026-12-10',
        disposition: 'in_progress',
        checks: [],
        note: 'Porch secret',
        recordedOn: TODAY,
      },
      {
        id: 'audit-r',
        house: 'river',
        origin: 'manual',
        reservationId: '',
        guestLabel: 'Casey Quinn',
        checkOut: '2026-12-09',
        disposition: 'in_progress',
        checks: [],
        note: 'Lights',
        recordedOn: TODAY,
      },
    ],
  };
  const attack = deleteCheckoutRecord(full, 'audit-l', { hideLindon: true });
  assert.equal(attack.ok, false);
  if (!attack.ok) assert.equal(attack.reason, 'hidden');
  assert.equal(setCheckoutNote(full, 'audit-l', 'Changed', { hideLindon: true }).ok, false);
  assert.equal(setCheckoutDisposition(full, 'audit-l', 'clean_signoff', { hideLindon: true }).ok, false);
  assert.equal(toggleCheckoutItem(full, 'audit-l', 'lindon-yard', { hideLindon: true }).ok, false);
  const started = startCheckoutAudit(emptyCheckoutState(), { reservationId: 'stay-nora' }, { hideLindon: true, reservations: queue, todayIso: TODAY });
  assert.equal(started.ok, false);
  if (!started.ok) assert.equal(started.reason, 'hidden');

  const partnerRows = listDepartures(queue, full, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(
    partnerRows.map((row) => row.id),
    ['stay-past', 'stay-four', 'stay-casey', 'stay-avery', 'stay-future'],
  );
  assert.equal(partnerRows.some((row) => row.house === 'lindon'), false);
  const sheet = formatSignOffBrief(full, { hideLindon: true, todayIso: TODAY, reservations: queue });
  const csv = exportCheckoutCsv(full, { hideLindon: true, todayIso: TODAY, reservations: queue });
  const json = exportCheckoutJson(full, { hideLindon: true, todayIso: TODAY, reservations: queue });
  assert.doesNotMatch(`${sheet}\n${csv}\n${json}`, /lindon/i);
  assert.doesNotMatch(sheet, /Nora Blake|Porch secret/);
  assert.match(sheet, /Casey Quinn/);
  assert.match(sheet, /Avery Cole/);
  assert.match(sheet, /Lights/);
  assert.match(csv, /3 EV chargers/);
  assert.match(csv, /Pergola hot tub/);
  assert.doesNotMatch(csv, /Covered porch|Stone fireplace/);
  assert.match(json, /Casey Quinn/);
  assert.doesNotMatch(json, /Nora Blake|Porch secret/);

  const partnerBrief = formatSignOffBrief(added, { hideLindon: true, todayIso: TODAY });
  assert.match(partnerBrief, /Meet near foothills/);
  assert.doesNotMatch(partnerBrief, /lindon/i);

  const wiped = resetVisibleCheckout(added, { hideLindon: true });
  assert.equal(wiped.inspections.some((row) => row.house === 'river'), false);
  saveCheckoutDesk(store, wiped, { hideLindon: true, todayIso: TODAY });
  const after = JSON.parse(store.raw() ?? '{}') as { inspections: Array<Record<string, unknown>> };
  assert.equal(after.inspections.some((row) => row.id === 'audit-lindon-1' && row.note === 'Porch light stays' && row.vendor === 'Keep Me'), true);
  assert.equal(after.inspections.some((row) => row.house === 'river'), false);
});

test('scrubber strips secrets and amenities that do not belong on the house', () => {
  const river = scrubCheckoutText(
    'Lights on. door code 4821. Wi-Fi password is secret123. ada@example.com basket $48 or 48 USD. Call 801-555-0199. pool table is out.',
    'river',
  );
  assert.match(river, /Lights on/);
  assert.doesNotMatch(river, /4821|secret123|ada@example|\$48|48 USD|801-555-0199|pool table/i);
  const pin = scrubCheckoutText('lockbox pin 9182 and the hot tub is ready', 'river');
  assert.doesNotMatch(pin, /9182/);
  assert.match(pin, /hot tub/i);
  assert.doesNotMatch(scrubCheckoutText('Heat the barrel sauna beside the riverbank', 'ranch'), /sauna|riverbank/i);
  assert.equal(scrubCheckoutText('Latch the pergola hot tub', 'ranch'), 'Latch the pergola hot tub');
  assert.doesNotMatch(scrubCheckoutText('The pool table is out', 'river'), /pool table/i);
  assert.equal(scrubCheckoutText('The pool table and arcade are intact', 'ranch'), 'The pool table and arcade are intact');
  assert.doesNotMatch(scrubCheckoutText('Holster the 3 EV chargers', 'ranch'), /ev charger/i);
  assert.doesNotMatch(scrubCheckoutText('The septic tank is fine', 'ranch'), /septic/i);
  assert.doesNotMatch(scrubCheckoutText('Stage the hot tub in the game room', 'lindon'), /hot tub|game room/i);
  assert.equal(scrubCheckoutText('Latch the fenced yard gates', 'lindon'), 'Latch the fenced yard gates');
  assert.doesNotMatch(scrubCheckoutText('Open the heated game garage', 'lindon'), /game garage/i);
  assert.equal(scrubCheckoutText('Close the heated game garage', 'river'), 'Close the heated game garage');
  assert.doesNotMatch(scrubCheckoutText('Latch the fenced yard gate', 'river'), /fenced yard/i);
  assert.equal(scrubCheckoutText(42, 'river'), '');
});

test('CSV neutralizes formula prefixes', () => {
  assert.equal(escapeCheckoutCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCheckoutCsvCell('+plus'), "'+plus");
  assert.equal(escapeCheckoutCsvCell('-minus'), "'-minus");
  assert.equal(escapeCheckoutCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeCheckoutCsvCell('Say "hi", then lights'), '"Say ""hi"", then lights"');
  let state = must(logManualWalkoff(emptyCheckoutState(), { id: 'audit-eq', house: 'river', checkOut: TODAY, note: '=1+1' }, { todayIso: TODAY }));
  state = must(logManualWalkoff(state, { id: 'audit-plus', house: 'river', checkOut: TODAY, note: '+plus' }, { todayIso: TODAY }));
  state = must(logManualWalkoff(state, { id: 'audit-minus', house: 'ranch', checkOut: TODAY, note: '-minus' }, { todayIso: TODAY }));
  state = must(logManualWalkoff(state, { id: 'audit-at', house: 'river', checkOut: TODAY, note: '@cmd' }, { todayIso: TODAY }));
  state = must(
    logManualWalkoff(state, { id: 'audit-hidden-note', house: 'lindon', checkOut: TODAY, note: 'Porch secret' }, { hideLindon: false, todayIso: TODAY }),
  );
  const csv = exportCheckoutCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+plus/);
  assert.match(csv, /'-minus/);
  assert.match(csv, /'@cmd/);
  const partnerCsv = exportCheckoutCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(partnerCsv, /'=1\+1/);
  assert.match(partnerCsv, /'-minus/);
  assert.match(partnerCsv, /'@cmd/);
  assert.doesNotMatch(partnerCsv, /lindon/i);
  assert.doesNotMatch(partnerCsv, /Porch secret/);
});

test('corrupt storage recovers and a partner save leaves unreadable storage alone', () => {
  const broken = memory('{not json');
  assert.deepEqual(loadCheckoutDesk(broken), emptyCheckoutState());
  const river = must(logManualWalkoff(emptyCheckoutState(), { house: 'river', checkOut: TODAY, note: 'Lights' }, { hideLindon: true, todayIso: TODAY }));
  saveCheckoutDesk(broken, river, { hideLindon: true, todayIso: TODAY });
  assert.equal(broken.raw(), '{not json');

  const wrong = memory(JSON.stringify({ version: 4, inspections: [{ house: 'river' }] }));
  assert.equal(loadCheckoutDesk(wrong).inspections.length, 0);
  const partial = memory(
    JSON.stringify({
      version: 1,
      inspections: [
        {
          id: 'audit-keep',
          house: 'river',
          origin: 'reservation',
          reservationId: 'stay-1',
          guestLabel: 'Casey Quinn',
          checkOut: '2026-12-09',
          disposition: 'in_progress',
          checks: ['river-tub', 'not-real'],
          note: 'Call 801-555-0199 then latch the hot tub',
          recordedOn: TODAY,
        },
        { id: 'bad', house: 'moon' },
        null,
      ],
    }),
  );
  const loaded = loadCheckoutDesk(partial);
  assert.equal(loaded.inspections.length, 1);
  assert.equal(loaded.inspections[0]?.id, 'audit-keep');
  assert.match(loaded.inspections[0]?.note ?? '', /hot tub/i);
  assert.doesNotMatch(loaded.inspections[0]?.note ?? '', /801/);
  assert.deepEqual(loaded.inspections[0]?.checks, ['river-tub']);

  let writes = 0;
  const blocked: CheckoutStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      writes += 1;
    },
  };
  assert.equal(loadCheckoutDesk(blocked).inspections.length, 0);
  saveCheckoutDesk(blocked, emptyCheckoutState(), { hideLindon: true, todayIso: TODAY });
  assert.equal(writes, 0);
  const full: CheckoutStore = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('full');
    },
  };
  assert.doesNotThrow(() => saveCheckoutDesk(full, emptyCheckoutState(), { hideLindon: false, todayIso: TODAY }));
});

test('the desk renders for the owner and a partner session', () => {
  const lib = readFileSync(join(root, 'src/lib/checkout-audit-desk.ts'), 'utf8');
  const desk = readFileSync(join(root, 'src/components/CheckoutAuditDesk.tsx'), 'utf8');
  assert.match(lib, /import type \{ Reservation \} from '\.\/api'/);
  assert.match(desk, /import type \{ Reservation \} from '\.\.\/lib\/api'/);
  assert.match(desk, /export type CheckoutAuditDeskProps = \{\s*reservations\?: Reservation\[\];\s*hideLindon\?: boolean;\s*todayIso\?: string;\s*\}/);
  assert.match(desk, /export function CheckoutAuditDesk\(\{\s*reservations = \[\],\s*hideLindon = false,\s*todayIso,\s*\}: CheckoutAuditDeskProps\)/);
  assert.match(desk, /data-bot="checkout-audit-desk"/);
  assert.doesNotMatch(lib, /\blocalStorage\b|\bdocument\.(body|createElement|getElementById)\b|\bwindow\.(localStorage|document|setTimeout)\b/);
  assert.match(desk, /localStorage/);
  assert.doesNotMatch(`${lib}\n${desk}`, /50\/50|partner contribution|801-\d{3}-\d{4}/i);

  const owner = renderToStaticMarkup(createElement(CheckoutAuditDesk, { reservations: queue, hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(CheckoutAuditDesk, { reservations: queue, hideLindon: true, todayIso: TODAY }));
  const emptyOwner = renderToStaticMarkup(createElement(CheckoutAuditDesk, { hideLindon: false, todayIso: TODAY }));
  const emptyPartner = renderToStaticMarkup(createElement(CheckoutAuditDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="checkout-audit-desk"/);
  assert.match(owner, /data-storage-key="uml-checkout-audit-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Lindon foothills/);
  assert.match(owner, /Casey Quinn/);
  assert.match(owner, /Nora Blake/);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /stone fireplace/i);
  assert.match(owner, /coffee station/i);
  assert.match(owner, /3 EV chargers/);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, /pergola hot tub/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /pool table/i);
  assert.match(owner, /arcade/i);
  assert.match(owner, /brick fireplace/i);
  assert.match(owner, /fenced yard/i);
  assert.match(owner, /data-bot="checkout-house-lindon"/);
  assert.match(owner, /data-bot="checkout-kpi-departures"[^>]*data-count="6"/);
  assert.match(owner, /data-bot="checkout-kpi-urgent"[^>]*data-count="3"/);
  assert.match(owner, /data-bot="checkout-kpi-inspections"[^>]*data-count="0"/);
  assert.match(owner, /data-bot="checkout-kpi-items"[^>]*data-count="21"/);
  assert.match(owner, /data-bot="checkout-departure-stay-casey"[^>]*data-urgent="yes"/);
  assert.match(owner, /data-bot="checkout-departure-stay-casey"[^>]*data-days="3"/);
  assert.match(owner, /data-bot="checkout-departure-stay-four"[^>]*data-urgent="no"/);
  assert.match(owner, /data-bot="checkout-departure-stay-future"[^>]*data-days="-7"/);
  assert.match(owner, /data-bot="checkout-departure-stay-avery"[^>]*data-urgent="yes"/);
  assert.match(owner, /Copy sign-off brief/);
  assert.match(owner, /Start checkout audit/);
  assert.match(owner, /Log manual walk-off/);
  assert.doesNotMatch(owner, /Riley Stone|Old Quinn|Far Cole|casey@example.com|801-555-0199|4321|door code 4821/);

  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /Utah foothills/);
  assert.match(partner, /Casey Quinn/);
  assert.match(partner, /Avery Cole/);
  assert.match(partner, /Past Cole/);
  assert.match(partner, /Future Quinn/);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /3 EV chargers/);
  assert.match(partner, /heated game garage/i);
  assert.match(partner, /pergola hot tub/i);
  assert.match(partner, /brick fireplace/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /game room/i);
  assert.match(partner, /pool table/i);
  assert.match(partner, /arcade/i);
  assert.match(partner, /fenced yard/i);
  assert.match(partner, /data-bot="checkout-kpi-departures"[^>]*data-count="5"/);
  assert.match(partner, /data-bot="checkout-kpi-urgent"[^>]*data-count="2"/);
  assert.match(partner, /data-bot="checkout-kpi-items"[^>]*data-count="15"/);
  assert.equal(partner.includes('data-bot="checkout-house-lindon"'), false);
  assert.equal(partner.includes('checkout-departure-stay-nora'), false);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Nora Blake|covered porch|stone fireplace|coffee station/i);
  assert.doesNotMatch(partner, /Withheld/);

  assert.match(emptyOwner, /No departures in this window/);
  assert.match(emptyOwner, /No checkout inspections logged/);
  assert.match(emptyOwner, /data-bot="checkout-kpi-departures"[^>]*data-count="0"/);
  assert.match(emptyOwner, /data-bot="checkout-kpi-inspections"[^>]*data-count="0"/);
  assert.doesNotMatch(emptyOwner, /Casey Quinn|Avery Cole|Nora Blake|\$\d|801-\d{3}-\d{4}/);
  assert.match(emptyPartner, /No departures in this window/);
  assert.doesNotMatch(emptyPartner, /lindon/i);
  assert.doesNotMatch(emptyPartner, /Casey Quinn|\$\d|801-\d{3}-\d{4}/);
});

test('turnover leads can open an audit, toggle the house checklist, sign off, and delete it', () => {
  const outside = startCheckoutAudit(emptyCheckoutState(), { reservationId: 'stay-old' }, { reservations: queue, todayIso: TODAY });
  assert.equal(outside.ok, false);
  if (!outside.ok) assert.equal(outside.reason, 'window');
  const cancelled = startCheckoutAudit(emptyCheckoutState(), { reservationId: 'stay-cancel' }, { reservations: queue, todayIso: TODAY });
  assert.equal(cancelled.ok, false);
  if (!cancelled.ok) assert.equal(cancelled.reason, 'status');
  const badDate = logManualWalkoff(emptyCheckoutState(), { house: 'river', checkOut: '2026-02-31' }, { todayIso: TODAY });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'date');

  const opened = must(
    startCheckoutAudit(emptyCheckoutState(), { id: 'audit-casey', reservationId: 'stay-casey' }, { reservations: queue, todayIso: TODAY }),
  );
  const again = startCheckoutAudit(opened, { reservationId: 'stay-casey' }, { reservations: queue, todayIso: TODAY });
  assert.equal(again.ok, true);
  if (again.ok) {
    assert.equal(again.id, 'audit-casey');
    assert.equal(again.state.inspections.length, 1);
  }
  const row = opened.inspections[0] as InspectionLog;
  assert.equal(row.house, 'river');
  assert.equal(row.disposition, 'in_progress');
  assert.equal(row.guestLabel, 'Casey Quinn');
  assert.equal(row.recordedOn, TODAY);
  assert.deepEqual(row.checks, []);
  assert.doesNotMatch(row.guestLabel, /801|@|\$/);

  const tub = itemId('river', /hot tub/i);
  const toggled = must(toggleCheckoutItem(opened, 'audit-casey', tub, { todayIso: TODAY }));
  assert.deepEqual(toggled.inspections[0]?.checks, [tub]);
  const cleared = must(toggleCheckoutItem(toggled, 'audit-casey', tub, { todayIso: TODAY }));
  assert.deepEqual(cleared.inspections[0]?.checks, []);
  const wrongItem = toggleCheckoutItem(opened, 'audit-casey', itemId('ranch', /pool table/i), { todayIso: TODAY });
  assert.equal(wrongItem.ok, false);
  if (!wrongItem.ok) assert.equal(wrongItem.reason, 'item');

  const noted = must(setCheckoutNote(opened, 'audit-casey', 'Call 801-555-0199 then latch the hot tub cover', { todayIso: TODAY }));
  assert.match(noted.inspections[0]?.note ?? '', /hot tub/i);
  assert.doesNotMatch(noted.inspections[0]?.note ?? '', /801/);
  const badDisposition = setCheckoutDisposition(opened, 'audit-casey', 'refunded', { todayIso: TODAY });
  assert.equal(badDisposition.ok, false);
  if (!badDisposition.ok) assert.equal(badDisposition.reason, 'disposition');

  const manual = must(logManualWalkoff(opened, { id: 'audit-walk', house: 'ranch', checkOut: TODAY, note: 'Gates latched' }, { todayIso: TODAY }));
  assert.equal(manual.inspections.find((entry) => entry.id === 'audit-walk')?.guestLabel, '');
  const removed = must(deleteCheckoutRecord(manual, 'audit-walk', { todayIso: TODAY }));
  assert.equal(removed.inspections.some((entry) => entry.id === 'audit-walk'), false);
  assert.equal(removed.inspections.some((entry) => entry.id === 'audit-casey'), true);
  const missing = deleteCheckoutRecord(removed, 'audit-missing', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');

  const ownerLindon = must(
    logManualWalkoff(emptyCheckoutState(), { house: 'lindon', checkOut: TODAY, note: 'Porch clear' }, { hideLindon: false, todayIso: TODAY }),
  );
  assert.equal(ownerLindon.inspections[0]?.house, 'lindon');
  assert.equal(resetVisibleCheckout(ownerLindon, { hideLindon: false }).inspections.length, 0);
  const store = memory();
  saveCheckoutDesk(store, ownerLindon, { hideLindon: false, todayIso: TODAY });
  const loaded = loadCheckoutDesk(store, { todayIso: TODAY });
  assert.equal(loaded.inspections.length, 1);
  assert.equal(loaded.inspections[0]?.house, 'lindon');
  assert.match(loaded.inspections[0]?.note ?? '', /Porch clear/);

  let capped = emptyCheckoutState();
  for (let i = 0; i < 200; i += 1) {
    capped = must(logManualWalkoff(capped, { id: `audit-cap-${i}`, house: 'river', checkOut: TODAY }, { todayIso: TODAY }));
  }
  const overflow = logManualWalkoff(capped, { house: 'river', checkOut: TODAY }, { todayIso: TODAY });
  assert.equal(overflow.ok, false);
  if (!overflow.ok) assert.equal(overflow.reason, 'full');
});
