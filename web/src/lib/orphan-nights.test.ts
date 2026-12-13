import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OrphanNightsDesk, type OrphanNightsDeskProps } from '../components/OrphanNightsDesk.tsx';
import type { Reservation } from './api.ts';
import { isConfirmedPacingStay } from './booking-pacing.ts';
import { addDays, weekdayIndex } from './market/dates.ts';
import {
  ORPHAN_CSV_HEADER,
  ORPHAN_NIGHTS_STORAGE_KEY,
  buildOrphanNightsCsv,
  classifyGapShape,
  detectOrphanGaps,
  emptyOrphanDecisions,
  escapeOrphanCsvCell,
  houseCareAlternative,
  isConfirmedOrphanStay,
  loadOrphanDecisions,
  orphanHouseId,
  orphanTextIsClean,
  projectOrphanDesk,
  sanitizeGuestLabel,
  saveOrphanDecisions,
  scrubOwnerNote,
  setOrphanDecision,
  type OrphanDecisionState,
  type OrphanGap,
} from './orphan-nights.ts';

const TODAY = '2026-06-01';
const root = dirname(fileURLToPath(import.meta.url));
const libSource = readFileSync(join(root, 'orphan-nights.ts'), 'utf8');
const deskSource = readFileSync(join(root, '../components/OrphanNightsDesk.tsx'), 'utf8');

const SECRETS = [
  '801-555-0199',
  'stay-secret@example.com',
  'HMSECRET99',
  'SnowPine',
  '7788',
  '887766',
  '9999',
  'survey-secret-token',
  'door code',
  'Wi-Fi',
  'password',
  'Book now',
  'Instantly book',
  'pay now',
  'we will charge',
];

function stay(
  partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>,
): Reservation {
  return {
    guestName: 'Ada Guest',
    payout: 9999,
    source: 'Airbnb',
    guestPhone: '801-555-0199',
    guestEmail: 'stay-secret@example.com',
    confirmationCode: 'HMSECRET99',
    note: 'door code 7788 and Wi-Fi password SnowPine',
    surveyToken: 'survey-secret-token',
    guestTotal: 887766.55,
    status: 'confirmed',
    ...partial,
  };
}

function portfolio(): Reservation[] {
  return [
    stay({ id: 'ada', propertyId: 'river', checkIn: '2026-06-01', checkOut: '2026-06-05', guestName: 'Ada Guest', status: '  ' }),
    stay({ id: 'nix', propertyId: 'river', checkIn: '2026-06-05', checkOut: '2026-06-06', guestName: 'Nix Cancel', status: 'cancelled' }),
    stay({ id: 'no', propertyId: 'river', checkIn: '2026-06-05', checkOut: '2026-06-06', guestName: 'No Guest', status: 'declined' }),
    stay({
      id: 'block',
      propertyId: 'river',
      checkIn: '2026-06-05',
      checkOut: '2026-06-06',
      guestName: 'Block Guest',
      status: 'Blocked — owner',
    }),
    stay({ id: 'ben', propertyId: 'river', checkIn: '2026-06-06', checkOut: '2026-06-08', guestName: 'Ben 801-555-0199' }),
    stay({ id: 'cy', propertyId: 'river', checkIn: '2026-06-08', checkOut: '2026-06-10', guestName: 'Cy Moss' }),
    stay({ id: 'dee', propertyId: 'river', checkIn: '2026-06-15', checkOut: '2026-06-19', guestName: 'Dee Park' }),
    stay({ id: 'hold', propertyId: 'ranch', checkIn: '2026-06-07', checkOut: '2026-06-09', guestName: 'Pat Hold', status: 'pending' }),
    stay({ id: 'rita', propertyId: 'ranch', checkIn: '2026-06-01', checkOut: '2026-06-07', guestName: 'Rita Snow' }),
    stay({ id: 'ned', propertyId: 'ranch', checkIn: '2026-06-09', checkOut: '2026-06-11', guestName: 'Ned Wi-Fi password SnowPine' }),
    stay({ id: 'omar', propertyId: 'ranch', checkIn: '2026-06-11', checkOut: '2026-06-16', guestName: 'Omar West' }),
    stay({ id: 'ivy', propertyId: 'ranch', checkIn: '2026-06-19', checkOut: '2026-06-21', guestName: 'Ivy Chen' }),
    stay({ id: 'ask', propertyId: 'lindon', checkIn: '2026-06-04', checkOut: '2026-06-06', guestName: 'Ina Query', status: 'inquiry' }),
    stay({ id: 'lila', propertyId: 'lindon', checkIn: '2026-06-01', checkOut: '2026-06-04', guestName: 'Lila North' }),
    stay({ id: 'owen', propertyId: 'lindon', checkIn: '2026-06-08', checkOut: '2026-06-10', guestName: 'Owen East' }),
    stay({ id: 'moab', propertyId: 'moab', checkIn: '2026-06-05', checkOut: '2026-06-06', guestName: 'Moab Guest' }),
  ];
}

function memory(initial?: string): Storage {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(ORPHAN_NIGHTS_STORAGE_KEY, initial);
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

function renderDesk(props: OrphanNightsDeskProps): string {
  return renderToStaticMarkup(createElement(OrphanNightsDesk, props));
}

function assertClean(text: string): void {
  assert.equal(orphanTextIsClean(text), true);
  for (const secret of SECRETS) assert.equal(text.includes(secret), false, secret);
  assert.equal(text.includes('$'), false);
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? '';
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      if (row.some((item) => item !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  return rows;
}

test('confirmed stays match booking pace', () => {
  const statuses = [
    'confirmed',
    '  ',
    '',
    undefined,
    null,
    'cancelled',
    'canceled',
    'cancelled by guest',
    'Blocked — owner',
    'blocked',
    'declined',
    'declined by host',
    'inquiry',
    'requested',
    'request',
    'pending',
    'hold',
    'held',
    'expired',
    'draft',
    'owner',
    'accepted',
  ];
  for (const status of statuses) {
    assert.equal(isConfirmedOrphanStay(status), isConfirmedPacingStay(status), String(status));
  }
});

test('house ids accept the three houses and their prefixes only', () => {
  assert.equal(orphanHouseId('RIVER'), 'river');
  assert.equal(orphanHouseId(' river:main '), 'river');
  assert.equal(orphanHouseId('ranch-house'), 'ranch');
  assert.equal(orphanHouseId('lindon:primary'), 'lindon');
  assert.equal(orphanHouseId('moab'), null);
  assert.equal(orphanHouseId('riverside'), null);
  assert.equal(orphanHouseId(''), null);
  assert.equal(orphanHouseId(undefined), null);
});

test('detects 1 to 4 night orphan windows and ignores back-to-backs, wide openings, and non-stays', () => {
  assert.equal(weekdayIndex('2026-06-05'), 5);
  assert.equal(weekdayIndex('2026-06-07'), 0);
  assert.equal(weekdayIndex('2026-06-16'), 2);
  const gaps = detectOrphanGaps(portfolio(), { todayIso: TODAY, horizon: 'all' });
  assert.deepEqual(
    gaps.map((gap) => gap.key),
    [
      'lindon:2026-06-04:2026-06-08',
      'river:2026-06-05:2026-06-06',
      'ranch:2026-06-07:2026-06-09',
      'ranch:2026-06-16:2026-06-19',
    ],
  );
  assert.deepEqual(
    gaps.map((gap) => gap.gapNights),
    [4, 1, 2, 3],
  );
  const lindon = gaps[0];
  const river = gaps[1];
  const bridge = gaps[2];
  const midweek = gaps[3];
  assert.ok(lindon && river && bridge && midweek);

  assert.equal(river.shape, 'friday_saturday_gold');
  assert.equal(river.recommendedPlay, 'extend_adjacent_or_turnover');
  assert.deepEqual(river.weekdayBadges, ['Fri']);
  assert.deepEqual(river.nights, ['2026-06-05']);
  assert.equal(river.previousGuestLabel, 'Ada');
  assert.equal(river.nextGuestLabel, 'Ben');

  assert.equal(bridge.shape, 'sunday_monday_bridge');
  assert.equal(bridge.recommendedPlay, 'relax_min_stay_or_extend');
  assert.deepEqual(bridge.weekdayBadges, ['Sun', 'Mon']);
  assert.equal(bridge.previousGuestLabel, 'Rita');
  assert.equal(bridge.nextGuestLabel, 'Ned');

  assert.equal(midweek.shape, 'midweek_pocket');
  assert.equal(midweek.recommendedPlay, 'targeted_short_stay');
  assert.deepEqual(midweek.weekdayBadges, ['Tue', 'Wed', 'Thu']);
  assert.equal(midweek.previousGuestLabel, 'Omar');
  assert.equal(midweek.nextGuestLabel, 'Ivy');

  assert.equal(lindon.shape, 'friday_saturday_gold');
  assert.equal(lindon.recommendedPlay, 'targeted_short_stay');
  assert.deepEqual(lindon.weekdayBadges, ['Thu', 'Fri', 'Sat', 'Sun']);
  assert.equal(lindon.previousGuestLabel, 'Lila');
  assert.equal(lindon.nextGuestLabel, 'Owen');

  assert.equal(classifyGapShape(['2026-06-02']), 'midweek_pocket');
  assert.equal(classifyGapShape(['2026-06-08']), 'sunday_monday_bridge');
  assert.equal(classifyGapShape(['2026-06-04', '2026-06-05']), 'friday_saturday_gold');

  const labels = gaps.flatMap((gap) => [gap.previousGuestLabel, gap.nextGuestLabel]);
  for (const hidden of ['Nix', 'No', 'Block', 'Cy', 'Dee', 'Pat', 'Ina', 'Moab']) {
    assert.equal(labels.includes(hidden), false, hidden);
  }
  assert.equal(
    gaps.some((gap) => gap.startIso === '2026-06-08' || gap.startIso === '2026-06-10'),
    false,
  );
});

test('overlapping and contained stays merge before the gap is measured', () => {
  const gaps = detectOrphanGaps(
    [
      stay({ id: 'ann', propertyId: 'RIVER', checkIn: '2026-06-01', checkOut: '2026-06-10', guestName: 'Ann Hale' }),
      stay({ id: 'ben', propertyId: 'river:main', checkIn: '2026-06-04', checkOut: '2026-06-06', guestName: 'Ben Cole' }),
      stay({ id: 'cam', propertyId: 'river-garage', checkIn: '2026-06-12', checkOut: '2026-06-14', guestName: 'Cam Diaz' }),
    ],
    { todayIso: TODAY, horizon: 'all' },
  );
  assert.equal(gaps.length, 1);
  const gap = gaps[0];
  assert.ok(gap);
  assert.equal(gap.startIso, '2026-06-10');
  assert.equal(gap.endIso, '2026-06-12');
  assert.equal(gap.gapNights, 2);
  assert.equal(gap.previousGuestLabel, 'Ann');
  assert.equal(gap.nextGuestLabel, 'Cam');
  assert.equal(gap.recommendedPlay, 'relax_min_stay_or_extend');
});

test('horizon keeps forward gaps inside the window and drops past gaps', () => {
  const edge = addDays(TODAY, 30);
  const inside = addDays(edge, -1);
  const rows = [
    stay({ id: 'a', propertyId: 'river', checkIn: '2026-05-01', checkOut: '2026-05-02', guestName: 'Ada Guest' }),
    stay({ id: 'b', propertyId: 'river', checkIn: '2026-05-04', checkOut: '2026-05-06', guestName: 'Bea Guest' }),
    stay({ id: 'g', propertyId: 'river', checkIn: addDays(edge, -2), checkOut: edge, guestName: 'Gus Guest' }),
    stay({ id: 'h', propertyId: 'river', checkIn: addDays(edge, 1), checkOut: addDays(edge, 3), guestName: 'Hua Guest' }),
    stay({ id: 'c', propertyId: 'ranch', checkIn: '2026-05-28', checkOut: '2026-05-31', guestName: 'Sue Guest' }),
    stay({ id: 'd', propertyId: 'ranch', checkIn: '2026-06-03', checkOut: '2026-06-05', guestName: 'Mai Guest' }),
    stay({ id: 'e', propertyId: 'lindon', checkIn: addDays(inside, -2), checkOut: inside, guestName: 'In Guest' }),
    stay({ id: 'f', propertyId: 'lindon', checkIn: addDays(inside, 1), checkOut: addDays(inside, 3), guestName: 'Out Guest' }),
  ];
  const thirty = detectOrphanGaps(rows, { todayIso: TODAY, horizon: 30 });
  const all = detectOrphanGaps(rows, { todayIso: TODAY, horizon: 'all' });
  assert.deepEqual(
    thirty.map((gap) => gap.key).sort(),
    [`lindon:${inside}:${addDays(inside, 1)}`, 'ranch:2026-05-31:2026-06-03'].sort(),
  );
  assert.equal(thirty.find((gap) => gap.house === 'ranch')?.gapNights, 3);
  assert.equal(thirty.find((gap) => gap.house === 'ranch')?.shape, 'sunday_monday_bridge');
  assert.equal(thirty.some((gap) => gap.startIso === edge), false);
  assert.equal(all.some((gap) => gap.startIso === '2026-05-02'), false);
  assert.equal(all.find((gap) => gap.startIso === edge)?.gapNights, 1);
  assert.equal(all.length, 3);

  const closed = detectOrphanGaps(
    [
      stay({ id: 'c', propertyId: 'ranch', checkIn: '2026-05-28', checkOut: '2026-05-31', guestName: 'Sue Guest' }),
      stay({ id: 'd', propertyId: 'ranch', checkIn: '2026-06-03', checkOut: '2026-06-05', guestName: 'Mai Guest' }),
    ],
    { todayIso: '2026-06-03', horizon: 'all' },
  );
  assert.equal(closed.length, 0);
});

test('hideLindon drops Lindon from gaps, the brief, and the CSV', () => {
  const owner = projectOrphanDesk({ reservations: portfolio(), todayIso: TODAY, horizon: 'all' });
  const partner = projectOrphanDesk({ reservations: portfolio(), todayIso: TODAY, horizon: 'all', hideLindon: true });
  assert.equal(owner.summary.gaps, 4);
  assert.equal(owner.summary.nights, 10);
  assert.equal(owner.summary.meanNights, 2.5);
  assert.equal(owner.summary.weekendTouching, 2);
  assert.equal(owner.summary.openGaps, 4);
  assert.equal(owner.summary.unbookedNights, 10);
  assert.equal(owner.summary.actioned, 0);
  assert.equal(owner.summary.resolved, 0);
  assert.deepEqual(
    owner.summary.byHouse.map((row) => [row.house, row.gaps, row.nights]),
    [
      ['river', 1, 1],
      ['ranch', 2, 5],
      ['lindon', 1, 4],
    ],
  );
  assert.equal(partner.summary.gaps, 3);
  assert.equal(partner.summary.nights, 6);
  assert.equal(partner.summary.meanNights, 2);
  assert.equal(partner.summary.weekendTouching, 1);
  assert.equal(partner.summary.byHouse.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.gaps.some((gap) => gap.house === 'lindon'), false);
  assert.doesNotMatch(partner.brief.toLowerCase(), /lindon/);
  assert.doesNotMatch(partner.csv.toLowerCase(), /lindon/);
  assert.doesNotMatch(partner.brief, /Lila|Owen/);
  assert.match(owner.brief, /Lindon House/);
  assert.match(owner.brief, /Lila/);
  assert.match(partner.brief, /Open orphan gaps: 3/);
  assert.match(partner.brief, /Mean gap length \(nights\): 2/);
  assert.match(partner.csv, /river,2026-06-05,2026-06-06,1/);
  assertClean(owner.brief);
  assertClean(owner.csv);
  assertClean(partner.brief);
  assertClean(partner.csv);

  const forced = buildOrphanNightsCsv(owner.gaps, { hideLindon: true });
  assert.doesNotMatch(forced.toLowerCase(), /lindon/);
  assert.match(forced, /ranch,2026-06-07/);
});

test('localStorage keeps hidden Lindon decisions and ignores corrupt JSON', () => {
  const lindonKey = 'lindon:2026-06-04:2026-06-08';
  const riverKey = 'river:2026-06-05:2026-06-06';
  const store = memory();
  let owner: OrphanDecisionState = setOrphanDecision(emptyOrphanDecisions(), lindonKey, {
    status: 'filled',
    note: 'Keep the yard',
  });
  owner = setOrphanDecision(owner, riverKey, { status: 'open', note: 'River note' });
  saveOrphanDecisions(store, owner);

  const partner = loadOrphanDecisions(store, { hideLindon: true });
  assert.equal(partner.decisions[lindonKey], undefined);
  assert.equal(partner.decisions[riverKey]?.note, 'River note');

  const attempted = setOrphanDecision(partner, lindonKey, { status: 'skipped', note: 'wipe' }, { hideLindon: true });
  assert.equal(attempted.decisions[lindonKey], undefined);
  const edited = setOrphanDecision(attempted, riverKey, { status: 'skipped', note: 'Pass for now' }, { hideLindon: true });
  saveOrphanDecisions(store, edited, { hideLindon: true });

  const sneaky: OrphanDecisionState = {
    version: 1,
    decisions: {
      ...edited.decisions,
      [lindonKey]: { status: 'skipped', note: 'wipe' },
    },
  };
  saveOrphanDecisions(store, sneaky, { hideLindon: true });
  const reloaded = loadOrphanDecisions(store);
  assert.equal(reloaded.decisions[lindonKey]?.status, 'filled');
  assert.equal(reloaded.decisions[lindonKey]?.note, 'Keep the yard');
  assert.equal(reloaded.decisions[riverKey]?.status, 'skipped');
  assert.equal(reloaded.decisions[riverKey]?.note, 'Pass for now');

  const phoneNote = setOrphanDecision(emptyOrphanDecisions(), riverKey, { note: 'Call 801-555-0144 please' });
  assert.doesNotMatch(phoneNote.decisions[riverKey]?.note ?? '', /801/);

  assert.deepEqual(loadOrphanDecisions(memory('{')), emptyOrphanDecisions());
  assert.deepEqual(loadOrphanDecisions(memory('{"version":2,"decisions":{}}')), emptyOrphanDecisions());
  assert.deepEqual(
    loadOrphanDecisions(memory('{"version":1,"decisions":{"river:nope:nope":{"status":"filled"}}}')),
    emptyOrphanDecisions(),
  );
  assert.deepEqual(
    loadOrphanDecisions(memory('{"version":1,"decisions":{"river:2026-06-05:2026-06-06":{"status":"bogus"}}}')),
    emptyOrphanDecisions(),
  );

  const broken: Storage = {
    get length() {
      return 0;
    },
    clear() {},
    getItem() {
      throw new Error('blocked');
    },
    key() {
      return null;
    },
    removeItem() {},
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadOrphanDecisions(broken), emptyOrphanDecisions());
  assert.doesNotThrow(() => saveOrphanDecisions(broken, emptyOrphanDecisions(), { hideLindon: true }));
});

test('house-care lines stay factual for each house', () => {
  const river = houseCareAlternative('river');
  const ranch = houseCareAlternative('ranch');
  const lindon = houseCareAlternative('lindon');
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /EV chargers/i);
  assert.match(river, /septic/i);
  assert.match(river, /heated game garage/i);
  assert.doesNotMatch(river, /fenced/i);

  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /fenced yard/i);
  assert.doesNotMatch(ranch, /sauna/i);
  assert.doesNotMatch(ranch, /septic/i);
  assert.doesNotMatch(ranch, /\bEV\b/);
  assert.doesNotMatch(ranch, /river/i);

  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /porch/i);
  assert.match(lindon, /balcony/i);
  assert.match(lindon, /grill/i);
  assert.doesNotMatch(lindon, /hot tub/i);
  assert.doesNotMatch(lindon, /sauna/i);
  assert.doesNotMatch(lindon, /septic/i);
  assert.doesNotMatch(lindon, /\bEV\b/);
});

test('outreach drafts and guest labels stay free of prices, phones, and secrets', () => {
  assert.equal(sanitizeGuestLabel('Ben 801-555-0199', 'Guest'), 'Ben');
  assert.equal(sanitizeGuestLabel('Ned Wi-Fi password SnowPine', 'Guest'), 'Ned');
  assert.equal(sanitizeGuestLabel('Wi-Fi password SnowPine', 'Guest'), 'Guest');
  assert.equal(sanitizeGuestLabel('rita stay-secret@example.com', 'Guest'), 'Rita');
  assert.equal(sanitizeGuestLabel('Door code 7788', 'Guest'), 'Guest');
  assert.equal(sanitizeGuestLabel('mary-jane', 'Guest'), 'Mary-Jane');
  assert.equal(sanitizeGuestLabel("o'brien", 'Guest'), "O'Brien");
  assert.equal(scrubOwnerNote('Say "hi", pal'), 'Say "hi", pal');
  assert.equal(scrubOwnerNote('Wi-Fi password SnowPine'), '');
  assert.doesNotMatch(scrubOwnerNote('Please book now at 801-555-0199'), /book now|801/i);
  assert.doesNotMatch(scrubOwnerNote('Hold for $50'), /\$/);

  const gaps = detectOrphanGaps(portfolio(), { todayIso: TODAY, horizon: 'all' });
  for (const gap of gaps) {
    assert.match(gap.outreachDrafts.extendDepartureDraft, /optional inquiry/i);
    assert.match(gap.outreachDrafts.arriveEarlyDraft, /optional inquiry/i);
    assert.doesNotMatch(gap.outreachDrafts.extendDepartureDraft, /book now|instantly book|pay now|we will charge/i);
    assert.doesNotMatch(gap.outreachDrafts.arriveEarlyDraft, /book now|instantly book|pay now|we will charge/i);
    assertClean(gap.outreachDrafts.extendDepartureDraft);
    assertClean(gap.outreachDrafts.arriveEarlyDraft);
    assertClean(gap.houseCare);
    assertClean(gap.playLine);
    assert.equal(JSON.stringify(gap).includes('9999'), false);
  }
  const river = gaps.find((gap) => gap.house === 'river');
  assert.ok(river);
  assert.match(river.outreachDrafts.extendDepartureDraft, /Hello Ada/);
  assert.match(river.outreachDrafts.arriveEarlyDraft, /Hello Ben/);
  assert.match(river.playLine, /late checkout/i);
  assert.match(river.houseCare, /barrel sauna/i);
});

test('CSV escapes quotes and formula cells, and decisions change the KPIs', () => {
  assert.equal(escapeOrphanCsvCell('Say "hi", pal'), '"Say ""hi"", pal"');
  assert.equal(escapeOrphanCsvCell('=SUM(1)'), "'=SUM(1)");
  const riverKey = 'river:2026-06-05:2026-06-06';
  const ranchKey = 'ranch:2026-06-07:2026-06-09';
  let decisions = setOrphanDecision(emptyOrphanDecisions(), riverKey, {
    status: 'offered_extension',
    note: 'Say "hi", pal',
  });
  decisions = setOrphanDecision(decisions, ranchKey, { status: 'maintenance_hold', note: '=SUM(1)' });
  const model = projectOrphanDesk({
    reservations: portfolio(),
    todayIso: TODAY,
    horizon: 'all',
    hideLindon: true,
    decisions,
  });
  assert.equal(model.summary.gaps, 3);
  assert.equal(model.summary.actioned, 2);
  assert.equal(model.summary.resolved, 1);
  assert.equal(model.summary.openGaps, 1);
  assert.equal(model.summary.unbookedNights, 6);
  const table = parseCsv(model.csv);
  assert.deepEqual(table[0], [...ORPHAN_CSV_HEADER]);
  for (const row of table) assert.equal(row.length, ORPHAN_CSV_HEADER.length);
  const river = table.find((row) => row[0] === 'river');
  const ranch = table.find((row) => row[1] === '2026-06-07');
  assert.ok(river && ranch);
  assert.equal(river[9], 'offered_extension');
  assert.equal(river[10], 'Say "hi", pal');
  assert.equal(ranch[9], 'maintenance_hold');
  assert.equal(ranch[10], "'=SUM(1)");
  assert.match(model.csv, /"Say ""hi"", pal"/);
  assertClean(model.csv);

  const filled = setOrphanDecision(decisions, riverKey, { status: 'filled' });
  const closed = projectOrphanDesk({
    reservations: portfolio(),
    todayIso: TODAY,
    horizon: 'all',
    hideLindon: true,
    decisions: filled,
    status: 'open',
  });
  assert.equal(closed.summary.gaps, 1);
  assert.equal(closed.summary.unbookedNights, 3);
  assert.equal(closed.summary.meanNights, 3);
});

test('an empty calendar reports zero gaps and a null average', () => {
  const model = projectOrphanDesk({ reservations: [], todayIso: 'not-a-day' });
  assert.equal(model.summary.gaps, 0);
  assert.equal(model.summary.nights, 0);
  assert.equal(model.summary.openGaps, 0);
  assert.equal(model.summary.unbookedNights, 0);
  assert.equal(model.summary.weekendTouching, 0);
  assert.equal(model.summary.meanNights, null);
  assert.equal(model.emptyReason, 'no_stays');
  assert.match(model.brief, /Open orphan gaps: 0/);
  assert.match(model.brief, /Mean gap length \(nights\): n\/a/);
  assert.match(model.brief, /No confirmed stays are in this view/);
  assert.doesNotMatch(model.brief, /\$|occupancy|ADR/i);
  assert.equal(model.csv, `${ORPHAN_CSV_HEADER.join(',')}\n`);
  assert.equal(model.todayIso >= '2020-01-01', true);

  const quiet = projectOrphanDesk({
    reservations: [stay({ id: 'solo', propertyId: 'ranch', checkIn: '2026-06-02', checkOut: '2026-06-05', guestName: 'Solo Guest' })],
    todayIso: TODAY,
    horizon: 'all',
  });
  assert.equal(quiet.summary.gaps, 0);
  assert.equal(quiet.summary.meanNights, null);
  assert.equal(quiet.confirmedStays, 1);
  assert.equal(quiet.emptyReason, 'no_gaps');
  assert.match(quiet.brief, /No orphan gaps of 1 to 4 nights/);
});

test('night bounds can narrow the 1 to 4 night window', () => {
  const onlyWide = detectOrphanGaps(portfolio(), { todayIso: TODAY, horizon: 'all', minNights: 2, maxNights: 4 });
  assert.deepEqual(
    onlyWide.map((gap) => gap.gapNights),
    [4, 2, 3],
  );
  const onlyOne = detectOrphanGaps(portfolio(), { todayIso: TODAY, horizon: 'all', minNights: 1, maxNights: 1 });
  assert.deepEqual(
    onlyOne.map((gap) => gap.gapNights),
    [1],
  );
});

test('the desk renders an honest empty state and a partner view without Lindon', () => {
  const emptyHtml = renderDesk({ reservations: [], hideLindon: true, todayIso: TODAY });
  assert.match(emptyHtml, /data-bot="orphan-nights-desk"/);
  assert.match(emptyHtml, /data-hide-lindon="yes"/);
  assert.match(emptyHtml, /data-gap-count="0"/);
  assert.match(emptyHtml, /data-bot="orphan-nights-empty"/);
  assert.match(emptyHtml, /role="img"/);
  assert.match(emptyHtml, /<title>/);
  assert.match(emptyHtml, /Mean gap length \(nights\): n\/a/);
  assert.match(emptyHtml, /prefers-reduced-motion/);
  assert.match(emptyHtml, /--uml-gold/);
  assert.match(emptyHtml, /--uml-glacier/);
  assert.doesNotMatch(emptyHtml, /data-house="lindon"/);
  assert.doesNotMatch(emptyHtml, />Lindon</);

  const partnerHtml = renderDesk({ reservations: portfolio(), hideLindon: true, todayIso: TODAY });
  assert.match(partnerHtml, /data-gap-count="3"/);
  assert.match(partnerHtml, /data-house="river"/);
  assert.match(partnerHtml, /data-house="ranch"/);
  assert.match(partnerHtml, /data-start="2026-06-05"/);
  assert.match(partnerHtml, /2026-06-05 → 2026-06-06/);
  assert.doesNotMatch(partnerHtml, /data-house="lindon"/);
  assert.doesNotMatch(partnerHtml, />Lindon</);
  assert.doesNotMatch(partnerHtml, /Lila|Owen|stone fireplace/i);
  assertClean(partnerHtml);

  const riverHtml = renderDesk({
    reservations: portfolio().filter((row) => row.propertyId === 'river'),
    hideLindon: true,
    todayIso: TODAY,
  });
  assert.match(riverHtml, /barrel sauna/i);
  assert.match(riverHtml, /septic/i);
  assert.match(riverHtml, /heated game garage/i);
  assert.doesNotMatch(riverHtml, /fenced/i);

  const ranchHtml = renderDesk({
    reservations: portfolio().filter((row) => row.propertyId === 'ranch'),
    hideLindon: true,
    todayIso: TODAY,
  });
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /casita/i);
  assert.match(ranchHtml, /fenced yard/i);
  assert.doesNotMatch(ranchHtml, /sauna/i);
  assert.doesNotMatch(ranchHtml, /septic/i);
  assert.doesNotMatch(ranchHtml, /\bEV\b/);

  const lindonHtml = renderDesk({
    reservations: portfolio().filter((row) => row.propertyId === 'lindon'),
    hideLindon: false,
    todayIso: TODAY,
  });
  assert.match(lindonHtml, /stone fireplace/i);
  assert.match(lindonHtml, /fenced yard/i);
  assert.match(lindonHtml, /grill/i);
  assert.doesNotMatch(lindonHtml, /hot tub/i);
  assert.doesNotMatch(lindonHtml, /sauna/i);

  const hiddenLindon = renderDesk({
    reservations: portfolio().filter((row) => row.propertyId === 'lindon'),
    hideLindon: true,
    todayIso: TODAY,
  });
  assert.match(hiddenLindon, /data-gap-count="0"/);
  assert.doesNotMatch(hiddenLindon, /stone fireplace|Lila|Owen/i);
  assert.doesNotMatch(hiddenLindon, />Lindon</);

  assert.match(deskSource, /data-bot="orphan-nights-desk"/);
  assert.match(deskSource, /data-hide-lindon=\{hideLindon \? 'yes' : 'no'\}/);
  assert.match(deskSource, /export type OrphanNightsDeskProps/);
  assert.match(deskSource, /export function OrphanNightsDesk/);
  assert.match(deskSource, /visibleOrphanHouses\(hideLindon\)/);
  assert.match(deskSource, /--uml-/);
  assert.match(deskSource, /focus-visible/);
  assert.match(deskSource, /prefers-reduced-motion/);
  assert.match(deskSource, /\.select\(\)/);
  assert.match(deskSource, /font-display/);
  assert.doesNotMatch(libSource, /from 'react'|from "react"/);
  assert.doesNotMatch(libSource, /\bwindow\b|\bdocument\b/);
  assert.doesNotMatch(deskSource, /\b(?:book\s+now|instantly\s+book|pay\s+now|we will charge)\b/i);
  assert.doesNotMatch(deskSource, /\b801-\d{3}-\d{4}\b/);
});

test('gap objects do not carry reservation money or private fields', () => {
  const gaps: OrphanGap[] = detectOrphanGaps(portfolio(), { todayIso: TODAY, horizon: 'all' });
  const blob = JSON.stringify(gaps);
  assert.equal(blob.includes('payout'), false);
  assert.equal(blob.includes('guestPhone'), false);
  assert.equal(blob.includes('guestEmail'), false);
  assert.equal(blob.includes('confirmationCode'), false);
  assertClean(blob);
});
