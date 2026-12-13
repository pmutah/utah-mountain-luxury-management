import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Reservation } from './api.ts';
import { SLEEPS } from './house-stay.ts';
import { addDays } from './market/dates.ts';
import { TrashCurbsideDesk } from '../components/TrashCurbsideDesk.tsx';
import {
  OVERFLOW_GAP_DAYS,
  OVERFLOW_MIN_NIGHTS,
  PICKUP_UNCONFIGURED_LINE,
  TRASH_CHART_DAYS,
  TRASH_STORAGE_KEY,
  TRASH_WINDOW_DAYS,
  buildGuestTrashCard,
  checkoutLoad,
  curbsideWeek,
  defaultSchedule,
  emptyTrashState,
  escapeTrashCsvCell,
  exportTrashLogCsv,
  exportTrashStateJson,
  loadTrashState,
  logHaul,
  publishedSleeps,
  saveTrashState,
  scrubTrashNote,
  trashCopyIsClean,
  updateSchedule,
  type TrashState,
  type TrashStore,
} from './trash-curbside.ts';

const LIB_PATH = fileURLToPath(new URL('./trash-curbside.ts', import.meta.url));
const UI_PATH = fileURLToPath(new URL('../components/TrashCurbsideDesk.tsx', import.meta.url));

const TODAY = '2026-12-14';
const THROUGH = addDays(TODAY, TRASH_WINDOW_DAYS);
const GUEST = 'GUEST-NAME-SHOULD-NOT-RENDER';
const SECRET_EMAIL = 'secret-guest@example.com';
const SECRET_PHONE = '801-555-0199';
const SECRET_PAYOUT = 4321;

function memory(initial?: string): TrashStore & { raw(): string | null } {
  let raw = initial ?? null;
  return {
    getItem(key: string) {
      return key === TRASH_STORAGE_KEY ? raw : null;
    },
    setItem(key: string, value: string) {
      if (key === TRASH_STORAGE_KEY) raw = value;
    },
    raw() {
      return raw;
    },
  };
}

function stay(partial: Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'> & { status?: string }): Reservation {
  return {
    guestName: GUEST,
    guestEmail: SECRET_EMAIL,
    guestPhone: SECRET_PHONE,
    payout: SECRET_PAYOUT,
    source: 'direct',
    ...partial,
  };
}

function mustSchedule(state: TrashState, house: 'river' | 'ranch' | 'lindon') {
  const schedule = state.schedules.find((row) => row.house === house);
  assert.ok(schedule);
  return schedule;
}

test('pickup weekday and recycling cadence start unset', () => {
  assert.equal(TRASH_STORAGE_KEY, 'uml-trash-curbside-v1');
  assert.equal(TRASH_WINDOW_DAYS, 14);
  assert.equal(TRASH_CHART_DAYS, 7);
  assert.equal(OVERFLOW_MIN_NIGHTS, 3);
  assert.equal(OVERFLOW_GAP_DAYS, 2);

  const state = emptyTrashState();
  assert.equal(state.log.length, 0);
  assert.equal(state.schedules.length, 3);
  for (const row of state.schedules) {
    assert.equal(row.pickupDay, null);
    assert.equal(row.recyclingCadence, 'unconfigured');
    assert.equal(row.trashBinCount, 0);
    assert.equal(row.recyclingBinCount, 0);
    assert.equal(row.placementNote, '');
    assert.equal(row.winterBermNote, '');
  }
  assert.equal(mustSchedule(state, 'river').wildlifeLatchRequired, true);
  assert.equal(mustSchedule(state, 'ranch').wildlifeLatchRequired, false);
  assert.equal(mustSchedule(state, 'lindon').wildlifeLatchRequired, false);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const card = buildGuestTrashCard(house, defaultSchedule(house));
    assert.match(card, new RegExp(PICKUP_UNCONFIGURED_LINE));
    assert.doesNotMatch(card, /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/);
    assert.doesNotMatch(card, /\$|\b801-\d|Republic|Waste Management|Ace Disposal/i);
    assert.equal(trashCopyIsClean(card), true);
  }

  const loaded = loadTrashState(memory());
  assert.equal(loaded.log.length, 0);
  assert.equal(mustSchedule(loaded, 'river').pickupDay, null);

  const tooMany = updateSchedule(state, 'ranch', { trashBinCount: 11 });
  assert.equal(tooMany.ok, false);
  assert.equal(mustSchedule(tooMany.state, 'ranch').trashBinCount, 0);
  const four = updateSchedule(state, 'ranch', { trashBinCount: 4, recyclingBinCount: 2 });
  assert.equal(four.ok, true);
  if (four.ok) {
    assert.equal(mustSchedule(four.state, 'ranch').trashBinCount, 4);
    assert.equal(mustSchedule(four.state, 'ranch').recyclingBinCount, 2);
    assert.equal(mustSchedule(four.state, 'ranch').pickupDay, null);
  }

  const hidden = updateSchedule(state, 'lindon', { pickupDay: 'mon' }, { hideLindon: true });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.state.schedules.some((row) => row.house === 'lindon'), false);
});

test('sleep counts come from the published SLEEPS table', () => {
  const lib = readFileSync(LIB_PATH, 'utf8');
  const desk = readFileSync(UI_PATH, 'utf8');
  assert.match(lib, /import \{ SLEEPS \} from '\.\/house-stay'/);
  assert.match(desk, /publishedSleeps\(/);
  assert.doesNotMatch(lib, /sleeps \d+/i);
  assert.doesNotMatch(desk, /sleeps \d+/i);
  assert.doesNotMatch(`${lib}\n${desk}`, /river:\s*22|ranch:\s*20|lindon:\s*12/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(publishedSleeps(house), SLEEPS[house]);
    const card = buildGuestTrashCard(house, defaultSchedule(house));
    assert.match(card, new RegExp(`Published sleep count: ${SLEEPS[house]}`));
  }
});

test('guest cards stay inside each house', () => {
  const river = buildGuestTrashCard('river', defaultSchedule('river'));
  const ranch = buildGuestTrashCard('ranch', defaultSchedule('ranch'));
  const lindon = buildGuestTrashCard('lindon', defaultSchedule('lindon'));

  assert.match(river, /Provo Canyon River House/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /game garage/i);
  assert.match(river, /wildlife/i);
  assert.match(river, /latch/i);
  assert.match(river, /snow berm/i);
  assert.match(river, /driveway approach/i);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /casita/i);
  assert.doesNotMatch(river, /coffee station/i);

  assert.match(ranch, /Utah Mountain Ranch/);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Main House/);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /pergola/i);
  assert.doesNotMatch(ranch, /\bsauna\b/i);
  assert.doesNotMatch(ranch, /\bseptic\b/i);
  assert.doesNotMatch(ranch, /\bev chargers?\b/i);
  assert.doesNotMatch(ranch, /riverfront|river frontage/i);
  assert.doesNotMatch(ranch, /Main Lodge/);
  assert.doesNotMatch(ranch, /canyon wildlife/i);

  assert.match(lindon, /Lindon House/);
  assert.match(lindon, /Utah Valley/);
  assert.match(lindon, /coffee station/i);
  assert.match(lindon, /grill/i);
  assert.match(lindon, /porch/i);
  assert.doesNotMatch(lindon, /\bhot tub\b/i);
  assert.doesNotMatch(lindon, /\bsauna\b/i);
  assert.doesNotMatch(lindon, /\bseptic\b/i);
  assert.doesNotMatch(lindon, /\bev chargers?\b/i);
  assert.doesNotMatch(lindon, /casita/i);
  assert.doesNotMatch(lindon, /Main Lodge/);

  assert.equal(buildGuestTrashCard('lindon', defaultSchedule('lindon'), { hideLindon: true }), '');
  assert.match(buildGuestTrashCard('ranch', defaultSchedule('ranch'), { hideLindon: true }), /casita/i);
});

test('heavy checkouts inside 14 days raise an overflow watch', () => {
  const reservations: Reservation[] = [
    stay({ id: 'river-heavy', propertyId: 'river', checkIn: addDays(TODAY, -OVERFLOW_MIN_NIGHTS), checkOut: TODAY, status: 'confirmed' }),
    stay({ id: 'river-short', propertyId: 'river', checkIn: addDays(TODAY, -(OVERFLOW_MIN_NIGHTS - 1)), checkOut: TODAY, status: 'confirmed' }),
    stay({ id: 'river-close', propertyId: 'RIVER', checkIn: addDays('2026-12-15', -4), checkOut: '2026-12-15', status: 'confirmed' }),
    stay({ id: 'river-on-day', propertyId: 'river', checkIn: addDays('2026-12-17', -OVERFLOW_MIN_NIGHTS), checkOut: '2026-12-17' }),
    stay({ id: 'river-after', propertyId: 'river', checkIn: addDays('2026-12-18', -OVERFLOW_MIN_NIGHTS), checkOut: '2026-12-18', status: 'confirmed' }),
    stay({ id: 'river-edge', propertyId: 'river', checkIn: addDays(THROUGH, -OVERFLOW_MIN_NIGHTS), checkOut: THROUGH, status: '' }),
    stay({ id: 'river-late', propertyId: 'river', checkIn: addDays(addDays(THROUGH, 1), -4), checkOut: addDays(THROUGH, 1), status: 'confirmed' }),
    stay({ id: 'river-past', propertyId: 'river', checkIn: addDays('2026-12-13', -4), checkOut: '2026-12-13', status: 'confirmed' }),
    stay({ id: 'river-cancel', propertyId: 'river', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'cancelled' }),
    stay({ id: 'river-canceled', propertyId: 'river', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'Canceled by guest' }),
    stay({ id: 'ranch-block', propertyId: 'ranch', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'blocked' }),
    stay({ id: 'ranch-blocked', propertyId: 'ranch', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'Blocked for maintenance' }),
    stay({ id: 'ranch-decline', propertyId: 'ranch', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'declined' }),
    stay({ id: 'ranch-inquiry', propertyId: 'ranch', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'inquiry' }),
    stay({ id: 'lindon-heavy', propertyId: 'lindon', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'confirmed' }),
    stay({ id: 'cabin', propertyId: 'cabin', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'confirmed' }),
  ];

  const bare = checkoutLoad(emptyTrashState(), reservations, { todayIso: TODAY });
  const heavyBare = bare.rows.find((row) => row.stayId === 'river-heavy');
  assert.ok(heavyBare);
  assert.equal(heavyBare.overflowWatch, false);
  assert.equal(heavyBare.timing, 'unconfigured');
  assert.equal(heavyBare.pickupDay, null);
  assert.equal(bare.overflow.length, 0);
  assert.equal(JSON.stringify(bare).includes(GUEST), false);
  assert.equal(JSON.stringify(bare).includes(SECRET_EMAIL), false);
  assert.equal(JSON.stringify(bare).includes(String(SECRET_PAYOUT)), false);

  const configured = updateSchedule(emptyTrashState(), 'river', { pickupDay: 'thu' });
  const ranchSet = configured.ok ? updateSchedule(configured.state, 'ranch', { pickupDay: 'thu' }) : configured;
  const lindonSet = ranchSet.ok ? updateSchedule(ranchSet.state, 'lindon', { pickupDay: 'thu' }) : ranchSet;
  assert.equal(lindonSet.ok, true);
  if (!lindonSet.ok) return;

  const report = checkoutLoad(lindonSet.state, reservations, { todayIso: TODAY });
  assert.equal(report.todayIso, TODAY);
  assert.equal(report.throughIso, THROUGH);
  assert.equal(report.windowDays, 14);

  const ids = report.rows.map((row) => row.stayId);
  for (const id of ['river-cancel', 'river-canceled', 'ranch-block', 'ranch-blocked', 'ranch-decline', 'ranch-inquiry', 'river-late', 'river-past', 'cabin']) {
    assert.equal(ids.includes(id), false, id);
  }
  assert.equal(ids.includes('river-heavy'), true);
  assert.equal(ids.includes('river-short'), true);
  assert.equal(ids.includes('river-close'), true);
  assert.equal(ids.includes('river-on-day'), true);
  assert.equal(ids.includes('river-after'), true);
  assert.equal(ids.includes('river-edge'), true);
  assert.equal(ids.includes('lindon-heavy'), true);

  const heavy = report.rows.find((row) => row.stayId === 'river-heavy');
  assert.ok(heavy);
  assert.equal(heavy.nights, OVERFLOW_MIN_NIGHTS);
  assert.equal(heavy.timing, 'before');
  assert.equal(heavy.daysUntilPickup, 3);
  assert.equal(heavy.overflowWatch, true);

  const short = report.rows.find((row) => row.stayId === 'river-short');
  assert.ok(short);
  assert.equal(short.nights, 2);
  assert.equal(short.overflowWatch, false);

  const close = report.rows.find((row) => row.stayId === 'river-close');
  assert.ok(close);
  assert.equal(close.checkOut, '2026-12-15');
  assert.equal(close.daysUntilPickup, OVERFLOW_GAP_DAYS);
  assert.equal(close.timing, 'before');
  assert.equal(close.overflowWatch, false);

  const onDay = report.rows.find((row) => row.stayId === 'river-on-day');
  assert.ok(onDay);
  assert.equal(onDay.timing, 'on');
  assert.equal(onDay.daysUntilPickup, 0);
  assert.equal(onDay.overflowWatch, false);

  const after = report.rows.find((row) => row.stayId === 'river-after');
  assert.ok(after);
  assert.equal(after.timing, 'after');
  assert.equal(after.daysUntilPickup, 6);
  assert.equal(after.overflowWatch, true);

  const edge = report.rows.find((row) => row.stayId === 'river-edge');
  assert.ok(edge);
  assert.equal(edge.checkOut, THROUGH);
  assert.equal(edge.overflowWatch, true);

  const partner = checkoutLoad(lindonSet.state, reservations, { todayIso: TODAY, hideLindon: true });
  assert.equal(partner.rows.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.counts.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.overflow.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.rows.some((row) => row.stayId === 'river-heavy'), true);

  const week = curbsideWeek({
    state: lindonSet.state,
    reservations,
    house: 'river',
    todayIso: TODAY,
  });
  assert.equal(week.length, TRASH_CHART_DAYS);
  assert.equal(week[0]?.iso, TODAY);
  assert.equal(week[0]?.checkouts, 2);
  assert.equal(week[0]?.overflow, 1);
  assert.equal(week.find((bar) => bar.iso === '2026-12-17')?.pickup, true);
  assert.equal(curbsideWeek({ state: lindonSet.state, house: 'lindon', todayIso: TODAY, hideLindon: true }).length, 0);

  const card = buildGuestTrashCard('river', mustSchedule(lindonSet.state, 'river'));
  assert.match(card, /Thursday/);
  assert.doesNotMatch(card, new RegExp(PICKUP_UNCONFIGURED_LINE));
  assert.match(card, /Main Lodge/);
});

test('notes lose secrets, phones, prices, and booking lines', () => {
  const raw = [
    'Gate PIN is 4491.',
    'Door code 8821.',
    'Wi-Fi password is CanyonSecret.',
    'SSN 123-45-6789.',
    'Card 4111 1111 1111 1111.',
    'Call 801-787-4722 or 555-010-0199.',
    'Email host@example.com.',
    'Fee $45.',
    'Book now.',
    'Instantly book.',
    'pay now.',
    'we will charge.',
    'Bins go at the driveway edge.',
  ].join(' ');
  const clean = scrubTrashNote(raw, 'river');
  assert.match(clean, /driveway edge/);
  assert.doesNotMatch(clean, /4491|8821|CanyonSecret|123-45-6789|4111/);
  assert.doesNotMatch(clean, /801-787-4722|555-010-0199|host@example\.com/);
  assert.doesNotMatch(clean, /\$45|Book now|Instantly book|pay now|we will charge/i);
  assert.doesNotMatch(clean, /door code|password|\bPIN\b/i);
  assert.equal(trashCopyIsClean(clean), true);

  const noted = updateSchedule(emptyTrashState(), 'river', {
    placementNote: 'Put bins in the fenced yard. Door code 8821. Wi-Fi password is SecretPass.',
    winterBermNote: 'Fee $80. Book now. Call 801-555-0100.',
  });
  assert.equal(noted.ok, true);
  if (!noted.ok) return;
  const schedule = mustSchedule(noted.state, 'river');
  assert.doesNotMatch(schedule.placementNote, /8821|door code|password|fenced yard|SecretPass/i);
  assert.doesNotMatch(schedule.winterBermNote, /\$80|book now|801-555-0100/i);
  const card = buildGuestTrashCard('river', schedule);
  assert.doesNotMatch(card, /8821|fenced yard|\$|Book now|801-/i);
  assert.match(card, /Main Lodge/);
  assert.match(card, /snow berm/i);
});

test('a partner save keeps Lindon records that the desk cannot see', () => {
  const store = memory(
    JSON.stringify({
      version: 1,
      schedules: [
        {
          house: 'lindon',
          pickupDay: 'tue',
          recyclingCadence: 'weekly',
          trashBinCount: 2,
          recyclingBinCount: 1,
          wildlifeLatchRequired: false,
          placementNote: 'Door code 8821',
          winterBermNote: 'Fee $45. Book now.',
          ownerMark: 'keep',
        },
        {
          house: 'river',
          pickupDay: null,
          recyclingCadence: 'unconfigured',
          trashBinCount: 0,
          recyclingBinCount: 0,
          wildlifeLatchRequired: true,
          placementNote: '',
          winterBermNote: '',
        },
      ],
      log: [
        {
          id: 'lindon:curbside_set_out:2026-01-02:1',
          house: 'lindon',
          kind: 'curbside_set_out',
          dateIso: '2026-01-02',
          note: 'Door code 8821',
          ownerMark: 'keep-log',
        },
      ],
    }),
  );

  const partner = loadTrashState(store, { hideLindon: true });
  assert.equal(partner.schedules.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.log.some((row) => row.house === 'lindon'), false);

  const denied = updateSchedule(partner, 'lindon', { pickupDay: 'mon' }, { hideLindon: true });
  assert.equal(denied.ok, false);
  const edited = updateSchedule(denied.state, 'river', { pickupDay: 'fri' }, { hideLindon: true });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  saveTrashState(store, edited.state, { hideLindon: true });

  const again = JSON.parse(store.raw() ?? '{}') as {
    schedules: Array<Record<string, unknown>>;
    log: Array<Record<string, unknown>>;
  };
  const kept = again.schedules.find((row) => row.house === 'lindon');
  const keptLog = again.log.find((row) => row.house === 'lindon');
  assert.ok(kept);
  assert.equal(kept.ownerMark, 'keep');
  assert.equal(kept.pickupDay, 'tue');
  assert.equal(kept.trashBinCount, 2);
  assert.equal(kept.placementNote, 'Door code 8821');
  assert.ok(keptLog);
  assert.equal(keptLog.ownerMark, 'keep-log');
  assert.equal(keptLog.note, 'Door code 8821');
  assert.equal(again.schedules.find((row) => row.house === 'river')?.pickupDay, 'fri');

  const owner = loadTrashState(store);
  const lindon = mustSchedule(owner, 'lindon');
  assert.equal(lindon.pickupDay, 'tue');
  assert.equal(lindon.trashBinCount, 2);
  assert.equal(lindon.recyclingCadence, 'weekly');
  assert.doesNotMatch(lindon.placementNote, /8821|door code/i);
  assert.doesNotMatch(lindon.winterBermNote, /\$45|book now/i);
  const ownerLog = owner.log.find((row) => row.house === 'lindon');
  assert.ok(ownerLog);
  assert.doesNotMatch(ownerLog.note, /8821/);

  const reservations = [
    stay({ id: 'lindon-heavy', propertyId: 'lindon', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'confirmed' }),
    stay({ id: 'river-heavy', propertyId: 'river', checkIn: addDays(TODAY, -3), checkOut: TODAY, status: 'confirmed' }),
  ];
  const json = exportTrashStateJson(partner, { hideLindon: true, reservations, todayIso: TODAY });
  assert.equal(json.includes('"lindon"'), false);
  assert.equal(json.includes(GUEST), false);
  assert.equal(json.includes(SECRET_EMAIL), false);
  assert.equal(json.includes(SECRET_PHONE), false);
  assert.equal(json.includes(String(SECRET_PAYOUT)), false);
  assert.match(json, /"house": "river"/);

  const csv = exportTrashLogCsv(owner, { hideLindon: true });
  assert.doesNotMatch(csv, /lindon/);
  const ownerJson = exportTrashStateJson(owner, { reservations, todayIso: TODAY });
  assert.match(ownerJson, /"house": "lindon"/);
});

test('haul-out CSV neutralizes formula injection', () => {
  assert.equal(escapeTrashCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeTrashCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeTrashCsvCell('-10'), "'-10");
  assert.equal(escapeTrashCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeTrashCsvCell('left, right'), '"left, right"');
  assert.equal(escapeTrashCsvCell('say "hi"'), '"say ""hi"""');

  let state = emptyTrashState();
  for (const note of ['=HYPERLINK("http://evil.test")', '+SUM(A1)', '-cmd', '@SUM(A1)', 'left, right', 'say "hi"']) {
    const logged = logHaul(state, { house: 'river', kind: 'overflow_extra_run', dateIso: TODAY, note });
    assert.equal(logged.ok, true);
    if (logged.ok) state = logged.state;
  }
  const csv = exportTrashLogCsv(state);
  assert.match(csv, /house,date,kind,note/);
  assert.match(csv, /'=HYPERLINK\(""http:\/\/evil\.test""\)"|\"'=HYPERLINK\(\"\"http:\/\/evil\.test\"\"\)\"/);
  for (const line of csv.split('\n')) {
    if (line.startsWith('house,')) continue;
    assert.equal(/^[=+\-@]/.test(line), false, line);
  }
  assert.match(csv, /"left, right"/);
  assert.match(csv, /"say ""hi"""/);
  assert.doesNotMatch(csv, /lindon/);
});

test('corrupt storage does not throw', () => {
  assert.equal(loadTrashState(memory('not json')).log.length, 0);
  assert.equal(mustSchedule(loadTrashState(memory('{')), 'river').pickupDay, null);
  assert.equal(loadTrashState(memory('[]')).schedules.length, 3);
  const blocked: TrashStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadTrashState(blocked).log.length, 0);
  assert.doesNotThrow(() => saveTrashState(blocked, emptyTrashState()));
  assert.equal(checkoutLoad(emptyTrashState(), [], { todayIso: '2026-13-40' }).rows.length, 0);
});

test('the desk renders for both themes and a partner session', () => {
  const lib = readFileSync(LIB_PATH, 'utf8');
  const desk = readFileSync(UI_PATH, 'utf8');
  const bareDesk = desk.replace(/\$\{/g, '');
  assert.equal(bareDesk.includes('$'), false);
  assert.match(desk, /data-bot="trash-curbside-desk"/);
  assert.match(desk, /prefers-reduced-motion/);
  assert.match(desk, /focus-visible/);
  assert.match(desk, /--uml-gold/);
  assert.match(desk, /--uml-glacier/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /reservations\?: Reservation\[\]/);
  assert.match(desk, /export function TrashCurbsideDesk/);
  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\b|\bdocument\b/);
  assert.doesNotMatch(lib, /guestName|guestEmail|guestPhone|\bpayout\b/);
  assert.doesNotMatch(`${lib}\n${desk}`, /50\/50|partner contribution|partner spend|construction split|management fee|\bTodd\b|\bBrandon\b/i);
  assert.doesNotMatch(`${lib}\n${desk}`, /Republic Services|Waste Management|Ace Disposal/i);
  assert.doesNotMatch(desk, /801-\d/);

  const reservations = [
    stay({ id: 'river-heavy', propertyId: 'river', checkIn: addDays(TODAY, -3), checkOut: TODAY, status: 'confirmed' }),
    stay({ id: 'lindon-heavy', propertyId: 'lindon', checkIn: addDays(TODAY, -4), checkOut: TODAY, status: 'confirmed' }),
  ];
  const open = renderToStaticMarkup(createElement(TrashCurbsideDesk, { reservations, todayIso: TODAY }));
  const hidden = renderToStaticMarkup(
    createElement(TrashCurbsideDesk, { reservations, todayIso: TODAY, hideLindon: true }),
  );

  assert.match(open, /data-bot="trash-curbside-desk"/);
  assert.match(open, /role="img"/);
  assert.match(open, /<title>/);
  assert.match(open, /7-Day Curbside &amp; Checkout Load Chart|7-Day Curbside & Checkout Load Chart/);
  assert.match(open, /var\(--uml-gold\)/);
  assert.match(open, /var\(--uml-glacier\)/);
  assert.match(open, /data-bot="trash-house-river"/);
  assert.match(open, /data-bot="trash-house-ranch"/);
  assert.match(open, /data-bot="trash-house-lindon"/);
  assert.match(open, /data-bot="trash-latch-river"/);
  assert.doesNotMatch(open, /data-bot="trash-latch-ranch"/);
  assert.match(open, /Lindon House/);
  assert.match(open, /coffee station/i);
  assert.match(open, /casita/i);
  assert.match(open, /Main Lodge/);
  assert.match(open, /snow berm/i);
  assert.match(open, new RegExp(`Sleeps ${SLEEPS.river}`));
  assert.match(open, new RegExp(`Sleeps ${SLEEPS.lindon}`));
  assert.match(open, new RegExp(PICKUP_UNCONFIGURED_LINE));
  assert.match(open, /data-bot="trash-copy-guest-card"/);
  assert.match(open, /data-bot="trash-download-csv"/);
  assert.match(open, /Bins Set Out Today/);
  assert.match(open, /Bins Pulled Back/);
  assert.match(open, /Overflow Run/);
  assert.match(open, /Latch Checked/);

  assert.match(hidden, /data-bot="trash-house-ranch"/);
  assert.doesNotMatch(hidden, /data-bot="trash-house-lindon"/);
  assert.doesNotMatch(hidden, /Lindon House/);
  assert.doesNotMatch(hidden, /coffee station/i);
  assert.doesNotMatch(hidden, /data-stay="lindon-heavy"/);
  assert.match(hidden, /casita/i);
  assert.match(hidden, /Main Lodge/);
  assert.match(hidden, new RegExp(`Sleeps ${SLEEPS.ranch}`));
  assert.doesNotMatch(hidden, new RegExp(`Sleeps ${SLEEPS.lindon}`));

  for (const html of [open, hidden]) {
    assert.doesNotMatch(html, new RegExp(GUEST));
    assert.doesNotMatch(html, new RegExp(SECRET_EMAIL.replace('.', '\\.')));
    assert.doesNotMatch(html, /801-555-0199/);
    assert.doesNotMatch(html, /4321/);
    assert.doesNotMatch(html, /\$/);
    assert.doesNotMatch(html, /Book now|Instantly book|pay now|we will charge/i);
    assert.doesNotMatch(html, /fenced yard|\bsauna\b|\bseptic\b|\bhot tub\b|\bev charger\b|riverfront/i);
  }
});
