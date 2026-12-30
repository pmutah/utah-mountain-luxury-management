import assert from 'node:assert/strict';
import test from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PortfolioSnapshotView } from '../components/PortfolioSnapshot.tsx';
import { RiverPartCalendar } from '../components/RiverPartCalendar.tsx';
import { RiverComboList } from '../components/RiverUnitsPanel.tsx';
import { RevenueLog } from '../components/OccupancyCalendar.tsx';
import { PROPERTIES } from './api.ts';
import { occupiedNights } from './availability.ts';
import { analyzeBookingPacing } from './booking-pacing.ts';
import { attributeChannels } from './direct-attribution.ts';
import { occupiedInventory } from './demand-events.ts';
import { addDays, denverToday } from './market/dates.ts';
import {
  hospitableContactPropertyIds,
  hospitableMissing,
  hospitablePropertyFor,
  hospitablePropertyIdsForHouse,
  houseForHospitableProperty,
  stayPropertyForHospitableProperty,
} from './market/hospitable-properties.ts';
import { houseMonthMath, houseOwnerShare } from './month-math.ts';
import { occupancyCalendar } from './occupancy-calendar.ts';
import { publicCalendarFromLists } from './public-calendar.ts';
import { buildPortfolioReport } from './report.ts';
import { grossPace } from './revenue-goals.ts';
import { riverMonth } from './river-calendar.ts';
import { riverComboViews, type RiverPropertyRow } from './river-combos.ts';
import { PUBLISHED_UNIT_RATES } from './river-unit-rates.ts';
import { unitRequestCheck } from './river-unit-request.ts';
import { RIVER_UNITS, riverAvailability, unitsTakenBy } from './river-units.ts';
import {
  RIVER_COMBOS,
  RIVER_COMBO_PROPERTY_IDS,
  RIVER_UNIT_TO_PROPERTY,
  STAY_PROPERTY_IDS,
  houseOfStay,
  isRiverComboPropertyId,
  stayPropertyName,
} from './stay-properties.ts';
import { layoutTape } from './tape-chart.ts';
import { buildTurnovers } from './today.ts';
import { analyzeYoyPace } from './yoy-pace.ts';
import { executeAgentTool } from '../../functions/_lib/agent/execute-tool.ts';
import { AGENT_TOOLS } from '../../functions/_lib/agent/tool-registry.ts';
import { loadBills, seededBills } from '../../functions/_lib/bills-store.ts';
import { checkCalendarDiscrepancies, findCalendarGaps, syncIcalAndReservations } from '../../functions/_lib/calendar-store.ts';
import { completeCleaningTask, ensureCheckoutCleaningTasks } from '../../functions/_lib/cleaning-ops.ts';
import { calculateMetrics, isExpenseProperty, isStayProperty, propertyName } from '../../functions/_lib/data.ts';
import { loadCustomExpenses } from '../../functions/_lib/expenses.ts';
import { syncHospitablePayouts } from '../../functions/_lib/hospitable-payout-sync.ts';
import { syncHospitableReservations } from '../../functions/_lib/hospitable-reservation-sync.ts';
import { syncHospitableTasks } from '../../functions/_lib/hospitable-task-sync.ts';
import { museUmlOpenApiSpec } from '../../functions/_lib/muse/openapi.ts';
import { loadOpsTasks, loadPropertyConfig } from '../../functions/_lib/operations-store.ts';
import { loadPayments } from '../../functions/_lib/payments-store.ts';
import { getThreeSidedSynergyState } from '../../functions/_lib/platform/synergy-bus.ts';
import { filterReservations, getAllReservations } from '../../functions/_lib/reservations-store.ts';
import { mayReadHouse, stripHouses } from '../../functions/_lib/roles.ts';
import { buildPortfolioSnapshot } from '../../functions/_lib/snapshot.ts';
import { onRequestPost as postMcp } from '../../functions/api/mcp/index.ts';
import { onRequestGet as getSnapshot } from '../../functions/api/portfolio/snapshot.ts';
import { onRequestGet as getRiverUnits } from '../../functions/api/pricing/river-units.ts';
import { onRequestGet as getReservations, onRequestPost as postReservation } from '../../functions/api/reservations/index.ts';

// tsx compiles components with the classic JSX transform under test.
(globalThis as { React?: unknown }).React = React;

type Store = Map<string, string>;

const COOKIE = `wpm_auth=${btoa('wpm:pw').replace(/=+$/, '')}`;
const WHOLE = '012e8f6e-ff41-4619-b039-bf92d12d94ab';
const MAIN = 'd73579bd-8609-47c0-b23d-b6bb1ab2b286';

const EXPECTED = [
  { id: 'river-main-wing', uuid: 'e1e526e7-ad65-48f7-abe6-592dd64a437b', name: 'River Main Lodge + Recreation Wing', rate: 1280, sleeps: 18, beds: 11, baths: 6, units: ['main-lodge', 'recreation-wing'], other: 'garage-suite' },
  { id: 'river-main-suite', uuid: '4c840b17-725c-4cb8-81b0-3cc2774bda05', name: 'River Main Lodge + Garage Suite', rate: 1010, sleeps: 14, beds: 8, baths: 4, units: ['main-lodge', 'garage-suite'], other: 'recreation-wing' },
  { id: 'river-wing-suite', uuid: 'd88f677b-6fa0-4e87-bfdf-051b0219f594', name: 'River Recreation Wing + Garage Suite', rate: 800, sleeps: 12, beds: 7, baths: 4, units: ['recreation-wing', 'garage-suite'], other: 'main-lodge' },
] as const;

function envFor(store: Store, extra: Record<string, string> = {}) {
  return {
    SETTINGS: {
      async get(key: string) {
        return store.get(key) ?? null;
      },
      async put(key: string, value: string) {
        store.set(key, value);
      },
    },
    ...extra,
  } as never;
}

const synced = (store: Store) => envFor(store, { HOSPITABLE_PAT: 'test-token' });

function stay(propertyId: string, over: Record<string, unknown> = {}) {
  return {
    id: 'combo-stay',
    guestName: 'Combo Guest',
    propertyId,
    checkIn: '2027-06-07',
    checkOut: '2027-06-10',
    payout: 4000,
    source: 'Direct',
    status: 'confirmed',
    ...over,
  };
}

function storeWith(...rows: unknown[]): Store {
  return new Map([['reservations', JSON.stringify(rows)]]);
}

// The full calendar sync refuses to run against an empty saved list.
const syncStore = () => storeWith(stay('lindon', { id: 'old', guestName: 'Old Guest', checkIn: '2025-01-05', checkOut: '2025-01-07' }));

function remoteStay(uuids: string[], checkIn: string, checkOut: string, over: Record<string, unknown> = {}) {
  return {
    id: 'hosp-combo-1',
    code: 'HOST-ABC123',
    platform: 'manual',
    platform_id: 'HOST-ABC123',
    arrival_date: `${checkIn}T00:00:00-06:00`,
    departure_date: `${checkOut}T00:00:00-06:00`,
    status: 'accepted',
    reservation_status: { current: { category: 'accepted' } },
    guest: { first_name: 'Combo', last_name: 'Guest' },
    properties: uuids.map((id) => ({ id })),
    financials: { host: { revenue: { amount: 400000 } } },
    ...over,
  };
}

async function withHospitable<T>(
  data: { reservations?: unknown[]; tasks?: unknown[]; properties?: unknown[] },
  run: (asked: Set<string>) => Promise<T>,
): Promise<T> {
  const original = globalThis.fetch;
  const asked = new Set<string>();
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    for (const id of url.searchParams.getAll('properties[]')) asked.add(id);
    const kind = url.pathname.split('/').pop() as 'reservations' | 'tasks' | 'properties';
    return Response.json({ data: data[kind] ?? [], meta: { last_page: 1 } });
  }) as typeof fetch;
  try {
    return await run(asked);
  } finally {
    globalThis.fetch = original;
  }
}

async function call(handler: unknown, store: Store, path: string, body?: unknown) {
  const request = new Request(`https://x${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Cookie: COOKIE, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const res = await (handler as (ctx: unknown) => Promise<Response>)({
    request,
    env: envFor(store, { DASHBOARD_PASSWORD: 'pw' }),
    params: {},
    waitUntil() {},
  });
  return { status: res.status, body: (await res.json()) as Record<string, any> };
}

const today = denverToday();
const soonIn = addDays(today, 5);
const soonOut = addDays(today, 8);

test('the three combos are registered with their capacities and Hospitable ids', async () => {
  assert.deepEqual([...RIVER_COMBO_PROPERTY_IDS], EXPECTED.map((c) => c.id));
  assert.equal(RIVER_UNITS.length, 3, 'combos are not physical units');
  const config = await loadPropertyConfig(envFor(new Map()));
  for (const c of EXPECTED) {
    const combo = RIVER_COMBOS.find((row) => row.id === c.id)!;
    assert.deepEqual([combo.name, combo.baseRate, combo.sleeps, combo.beds, combo.baths], [c.name, c.rate, c.sleeps, c.beds, c.baths]);
    assert.deepEqual([...combo.units], [...c.units]);
    assert.equal(combo.address, '6802 East Fairfax Drive, Provo, UT 84604');
    assert.deepEqual([combo.cleaningFee, combo.petFeePerDog, combo.minNights, combo.minNightsThuSat], [350, 150, 2, 3]);
    assert.equal(stayPropertyForHospitableProperty(c.uuid), c.id);
    assert.equal(hospitablePropertyFor(c.id), c.uuid);
    assert.equal(hospitablePropertyFor(c.uuid), c.uuid);
    assert.equal(houseForHospitableProperty(c.uuid), 'river');
    assert.deepEqual(hospitablePropertyIdsForHouse(c.id), [c.uuid]);
    assert.ok(hospitablePropertyIdsForHouse('river').includes(c.uuid));
    assert.ok(hospitableContactPropertyIds().includes(c.uuid));
    assert.equal(houseOfStay(c.id), 'river');
    assert.equal(stayPropertyName(c.id), c.name);
    assert.equal(propertyName(c.id), c.name);
    assert.ok(isStayProperty(c.id) && isExpenseProperty(c.id));
    assert.equal(PROPERTIES[c.id]?.name, c.name);
    assert.equal(PROPERTIES[c.id]?.mortgage, 0);
    assert.ok(config[c.id].houseRules?.includes(c.name));
    assert.ok(mayReadHouse('owner', c.id));
    assert.equal(stripHouses([{ propertyId: c.id }], 'owner').length, 1);
  }
  assert.deepEqual(hospitableMissing(), []);
});

test('every agent tool that accepts River units accepts the combos', () => {
  const enums = AGENT_TOOLS.map((tool) => (tool.parameters as any).properties?.propertyId?.enum as string[] | undefined).filter(
    (list): list is string[] => Boolean(list?.includes('river-main')),
  );
  assert.equal(enums.length, 5);
  for (const list of enums) for (const id of STAY_PROPERTY_IDS) assert.ok(list.includes(id), id);
  const paths = museUmlOpenApiSpec().paths as Record<string, any>;
  assert.ok(paths['/api/pricing/river-units']?.get);
  assert.match(JSON.stringify(paths['/api/portfolio/snapshot']), /river-main-wing/);
});

test('a Hospitable combo reservation lands on the combo only', async () => {
  for (const c of EXPECTED) {
    const store: Store = new Map();
    await withHospitable({ reservations: [remoteStay([c.uuid], soonIn, soonOut)] }, async (asked) => {
      const first = await syncHospitableReservations(synced(store));
      assert.ok(asked.has(c.uuid));
      assert.equal(first.ok, true);
      assert.equal(first.created, 1);
      const again = await syncHospitableReservations(synced(store));
      assert.equal(again.created, 0);
      assert.equal(again.updated, 0);
    });
    const all = await getAllReservations(envFor(store));
    const landed = all.filter((row) => row.hospitableReservationId === 'hosp-combo-1');
    assert.deepEqual(landed.map((row) => row.propertyId), [c.id]);
    assert.equal(landed[0]?.expectedPayout, 4000);
    assert.equal(filterReservations(landed, { propertyId: c.id }).length, 1);
    assert.equal(filterReservations(landed, { propertyId: 'river' }).length, 1);
    for (const unit of RIVER_UNITS) {
      assert.equal(filterReservations(landed, { propertyId: RIVER_UNIT_TO_PROPERTY[unit] }).length, 0);
    }
    assert.deepEqual(await checkCalendarDiscrepancies(envFor(store)), []);
  }
});

test('a combo reservation that also names a component or the whole house stays on the combo', async () => {
  const store: Store = new Map();
  await withHospitable({ reservations: [remoteStay([WHOLE, MAIN, EXPECTED[0].uuid], soonIn, soonOut)] }, () =>
    syncHospitableReservations(synced(store)),
  );
  const landed = (await getAllReservations(envFor(store))).filter((row) => row.hospitableReservationId === 'hosp-combo-1');
  assert.deepEqual(landed.map((row) => row.propertyId), ['river-main-wing']);
});

test('combo revenue counts once in River totals and in Brandon\'s take', () => {
  const expenses = [{ propertyId: 'river', month: '2027-06', category: 'Utilities', amount: 400 }];
  const whole = stay('river', { id: 'whole', checkIn: '2027-06-20', checkOut: '2027-06-22', payout: 9000 });
  for (const c of EXPECTED) {
    const math = houseMonthMath('river', '2027-06', expenses, [stay(c.id), whole]);
    assert.equal(math.revenue, 13000);
    assert.equal(math.stayCount, 2);
    assert.deepEqual(math, houseMonthMath('river', '2027-06', expenses, [stay('river'), whole]));

    // 20% fee on revenue after cleaning, plus half of what is left after expenses.
    const share = houseOwnerShare('river', math);
    const basis = 13000 - math.cleaning;
    const fee = basis * 0.2;
    assert.equal(share.mgtFee, Math.round(fee * 100) / 100);
    assert.equal(share.brandon, Math.round((fee + (basis - fee - math.mortgage - 400) / 2) * 100) / 100);

    const metrics = calculateMetrics('river', '2027-06', {}, expenses, [stay(c.id), whole]);
    assert.deepEqual(metrics, calculateMetrics('river', '2027-06', {}, expenses, [stay('river'), whole]));
    for (const other of ['ranch', 'lindon', 'river-main', 'river-wing', 'river-suite']) {
      assert.equal(houseMonthMath(other, '2027-06', [], [stay(c.id)]).revenue, 0, other);
    }

    const report = buildPortfolioReport('2027-06', 'month', [stay(c.id)] as never, []);
    assert.equal(report.totals.revenue, 4000);
    assert.equal(report.totals.stayCount, 1);
    assert.equal(report.topStays.length, 1);
    assert.equal(buildPortfolioReport('2027-05', 'month', [stay(c.id)] as never, []).forward.revenue, 4000);
    assert.deepEqual(grossPace('river', [stay(c.id)], '2027-06-01'), grossPace('river', [stay('river')], '2027-06-01'));
  }
});

test('the snapshot and the profit tool count combo revenue once for Brandon', async () => {
  const month = addDays(today, 70).slice(0, 7);
  const dates = { checkIn: `${month}-10`, checkOut: `${month}-13` };
  const read = async (store: Store) => {
    const snap = (await buildPortfolioSnapshot(envFor(store), month)) as any;
    const tool = await executeAgentTool(envFor(store), 'manage_finances', { action: 'get_profit_summary', month });
    return { rent: snap.rent, tool: tool.result };
  };
  const empty = await read(new Map());
  const combo = await read(storeWith(stay('river-main-suite', dates)));
  const whole = await read(storeWith(stay('river', dates)));
  assert.equal(combo.rent.byProperty.river.revenue - empty.rent.byProperty.river.revenue, 4000);
  assert.notEqual(combo.rent.byProperty.river.brandonTake, empty.rent.byProperty.river.brandonTake);
  assert.deepEqual(combo, whole);

  const now = { checkIn: `${today.slice(0, 7)}-01`, checkOut: `${today.slice(0, 7)}-03` };
  const take = async (id: string) => ((await buildPortfolioSnapshot(envFor(storeWith(stay(id, now))))) as any).brandonTakeMonthToDate;
  assert.deepEqual(await take('river-wing-suite'), await take('river'));
});

test('Hospitable payout sync counts combo revenue once under River', async () => {
  const store = storeWith(stay('river-main-wing', { checkIn: '2026-12-20', checkOut: '2026-12-23', payout: 0, hospitableReservationId: 'hosp-combo-1' }));
  const result = await withHospitable(
    { reservations: [remoteStay([EXPECTED[0].uuid], '2026-12-20', '2026-12-23', { platform_id: null })] },
    () => syncHospitablePayouts(synced(store)),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.byHouse.river, { reservations: 1, grossCents: 400000 });
  assert.equal(result.byHouse.unmapped.reservations, 0);
  assert.equal(result.matchedBookings, 1);
});

function section(html: string, marker: string): string {
  const start = html.indexOf(marker);
  assert.ok(start >= 0, marker);
  return html.slice(start, html.indexOf('</ul>', start));
}

test('a snapshot with empty combos renders cleanly', async () => {
  const { status, body } = await call(getSnapshot, new Map(), '/api/portfolio/snapshot');
  assert.equal(status, 200);
  const rows = body.riverProperties as RiverPropertyRow[];
  assert.equal(rows.length, 7);
  const html = section(renderToStaticMarkup(createElement(PortfolioSnapshotView, { data: body })), 'snapshot-river-properties');
  assert.doesNotMatch(html, /\$|pending|NaN|undefined|error/i);
  for (const c of EXPECTED) {
    const row = rows.find((r) => r.propertyId === c.id)!;
    assert.equal(row.kind, 'combo');
    assert.equal(row.upcomingStays, 0);
    assert.ok(html.includes(`${c.name}<span`));
    assert.ok(html.includes(`Sleeps ${c.sleeps} · ${c.beds} beds · ${c.baths} baths · No upcoming stays`));
    assert.equal(JSON.stringify([body.upcomingReservations, body.outgoingQueue, body.rent, body.brandonTakeMonthToDate, body.payments]).includes(c.id), false);
  }
});

test('a booked combo shows once on the snapshot under its own name', async () => {
  const snap = (await buildPortfolioSnapshot(envFor(storeWith(stay('river-main-wing', { checkIn: soonIn, checkOut: soonOut }))))) as any;
  const mine = snap.upcomingReservations.filter((row: any) => row.id === 'combo-stay');
  assert.deepEqual(mine.map((row: any) => row.propertyName), ['River Main Lodge + Recreation Wing']);
  assert.equal(snap.riverProperties.find((row: RiverPropertyRow) => row.propertyId === 'river-main-wing').upcomingStays, 1);
});

test('syncing combos with no listings and no reservations raises nothing', async () => {
  const store = syncStore();
  const result = await withHospitable({}, () => syncIcalAndReservations(synced(store)));
  assert.equal(result.hospitableSync.ok, true);
  assert.equal(result.hospitableSync.error, undefined);
  assert.deepEqual(result.discrepancies, []);
  assert.equal(result.channelContacts.ok, true);
  assert.equal(JSON.parse(store.get('hospitable-task-mirror')!).ok, true);
  const payouts = await withHospitable({ properties: EXPECTED.map((c) => ({ id: c.uuid, name: c.name })) }, () =>
    syncHospitablePayouts(synced(store)),
  );
  assert.equal(payouts.ok, true);
  assert.equal(payouts.error, undefined);
});

test('a combo stay holds its two units and the whole house and leaves the third unit open', () => {
  for (const c of EXPECTED) {
    const stays = [stay(c.id)];
    const nights = ['2027-06-07', '2027-06-08', '2027-06-09'];
    assert.deepEqual(unitsTakenBy(stays[0]!), [...c.units]);
    const free = riverAvailability(stays, '2027-06-07', '2027-06-10');
    assert.deepEqual(free.wholeHouse, []);
    assert.deepEqual(free.units[c.other], nights);
    for (const unit of c.units) assert.deepEqual(free.units[unit], []);
    for (const view of riverComboViews(free)) assert.equal(view.freeNights, 0);

    assert.deepEqual(occupiedNights(stays, 'river', '2027-06-01', '2027-07-01'), nights);
    assert.deepEqual(occupiedNights(stays, c.id, '2027-06-01', '2027-07-01'), nights);
    assert.deepEqual(occupiedNights(stays, RIVER_UNIT_TO_PROPERTY[c.other], '2027-06-01', '2027-07-01'), []);
    assert.deepEqual(occupiedNights([stay(RIVER_UNIT_TO_PROPERTY[c.other])], c.id, '2027-06-01', '2027-07-01'), []);
    assert.deepEqual(occupiedNights([stay('river')], c.id, '2027-06-01', '2027-07-01'), nights);

    const day = riverMonth('2027-06', stays)[6]!;
    assert.equal(day.houseTaken, true);
    assert.deepEqual(day.freeParts, [c.other]);
    assert.equal(occupiedInventory(stays, `river:${c.units[0]}`, '2027-06-07'), true);
    assert.equal(occupiedInventory(stays, `river:${c.other}`, '2027-06-07'), false);
    assert.match(occupancyCalendar(stays, '2027-06-01'), /River unavailable/);
    assert.deepEqual(findCalendarGaps(stays as never, [], 'river', '2027-06-07', '2027-06-10'), []);

    const ask = (unit: string) => unitRequestCheck(stays, PUBLISHED_UNIT_RATES, { units: [unit], checkIn: '2027-06-07', checkOut: '2027-06-10' });
    const taken = ask(c.units[0]);
    assert.equal(taken.ok === false && taken.code, 'taken');
    assert.equal(ask(c.other).ok, true);
  }
});

test('the tape chart draws one bar on the combo row and shades what it blocks', () => {
  const empty = layoutTape({ reservations: [], start: '2027-06-07', days: 5 });
  for (const c of EXPECTED) assert.ok(empty.rows.some((row) => row.id === c.id));
  assert.deepEqual([empty.bars, empty.cascades, empty.gaps], [[], [], []]);

  const layout = layoutTape({ reservations: [stay('river-main-wing')], start: '2027-06-07', days: 5 });
  assert.deepEqual(layout.bars.map((bar) => bar.row), ['river-main-wing']);
  const shaded = layout.cascades.filter((cell) => cell.day === 0).map((cell) => cell.row).sort();
  assert.deepEqual(shaded, ['river-main-lodge', 'river-main-suite', 'river-recreation-wing', 'river-whole', 'river-wing-suite']);

  const blocked = layoutTape({ reservations: [], start: '2027-06-07', days: 5, blocks: [{ propertyId: 'river-wing-suite', start: '2027-06-07', end: '2027-06-08' }] });
  assert.deepEqual(blocked.bars.map((bar) => bar.row), ['river-wing-suite']);
  assert.equal(blocked.cascades.some((cell) => cell.row === 'river-main-lodge'), false);
});

test('the River calendars and revenue log show combos', async () => {
  const render = (rows: unknown[]) =>
    renderToStaticMarkup(createElement(RiverPartCalendar, { month: '2027-06', reservations: rows as never, blocks: [], todayIso: '2027-06-01' }));
  const empty = section(render([]), 'river-parts-combos');
  assert.equal(empty.match(/30 open nights · no combo stays/g)?.length, 3);
  const booked = section(render([stay('river-main-wing')]), 'river-parts-combos');
  assert.match(booked, /27 open nights · 1 combo stay</);

  const log = renderToStaticMarkup(createElement(RevenueLog, { propertyId: 'river', month: '2027-06', reservations: [stay('river-main-wing')] as never }));
  assert.match(log, /Combo Guest/);
  assert.match(log, /Main \+ Rec/);

  const { status, body } = await call(getRiverUnits, new Map(), '/api/pricing/river-units');
  assert.equal(status, 200);
  assert.equal(body.units.length, 3);
  assert.deepEqual(body.combos.map((c: any) => [c.id, c.hospitablePropertyId, c.baseRate]), EXPECTED.map((c) => [c.id, c.uuid, c.rate]));
  const list = renderToStaticMarkup(createElement(RiverComboList, { combos: body.combos }));
  assert.match(list, /\$1,280 a night base · \$350 cleaning · \$150 per dog per stay · 2-night minimum \(3 for Thursday–Saturday check-ins\)/);
  assert.doesNotMatch(list, /\$0\b|pending|not sellable/i);
});

test('a combo checkout creates one $350 cleaning task for April Jenson / Bubbles', async () => {
  for (const c of EXPECTED) {
    const row = stay(c.id, { checkIn: soonIn, checkOut: soonOut });
    const store = storeWith(row);
    const { tasks } = await ensureCheckoutCleaningTasks(envFor(store));
    const mine = tasks.filter((task) => task.reservationId === row.id);
    assert.equal(mine.length, 1);
    const task = mine[0]!;
    assert.equal(task.propertyId, c.id);
    assert.equal(task.fee, 350);
    assert.equal(task.assignee, 'April Jenson');
    assert.match(task.notes ?? '', /Bubbles Cleaning Solutions/);
    assert.ok(task.notes?.includes(c.name));
    assert.equal((await ensureCheckoutCleaningTasks(envFor(store))).created, 0);

    const listed = (await executeAgentTool(envFor(store), 'manage_operations', { action: 'list_tasks', propertyId: c.id })).result as any;
    assert.equal(listed.tasks.length, 1);
    assert.equal(listed.turnovers.length, 1);

    const done = await completeCleaningTask(envFor(store), task.id);
    assert.ok(!('error' in done));
    assert.equal(done.expense.amount, 350);
    assert.equal(done.expense.vendor, 'Bubbles Cleaning Solutions LLC');
    assert.equal(houseMonthMath('river', soonOut.slice(0, 7), [done.expense], []).cleaning, 350);
    const payment = (await loadPayments(envFor(store))).find((p) => p.sourceId === task.id);
    assert.equal(payment?.payeeName, 'Bubbles Cleaning Solutions LLC');
    assert.equal(payment?.amount, 350);

    const [turn] = buildTurnovers([row] as never, today, 14);
    assert.equal(turn?.houseName, c.name);
    assert.deepEqual(turn?.checkoutUnits, [...c.units]);
  }
});

test('a full sync of a combo stay leaves one stay, one cleaning task, and one ledger cleaning row', async () => {
  const store = syncStore();
  const reservations = [remoteStay([EXPECTED[2].uuid], soonIn, soonOut)];
  await withHospitable({ reservations }, () => syncIcalAndReservations(synced(store)));
  await withHospitable({ reservations }, () => syncIcalAndReservations(synced(store)));
  const landed = (await getAllReservations(envFor(store))).filter((row) => row.hospitableReservationId === 'hosp-combo-1');
  assert.equal(landed.length, 1);
  const tasks = (await loadOpsTasks(envFor(store))).filter((task) => task.reservationId === landed[0]!.id);
  assert.deepEqual(tasks.map((task) => [task.propertyId, task.fee]), [['river-wing-suite', 350]]);
  const ledger = (await loadCustomExpenses(envFor(store))).filter((row) => row.id === `clean-${landed[0]!.id}`);
  assert.deepEqual(ledger.map((row) => [row.propertyId, row.amount]), [['river', 600]]);
});

test('a mirrored Hospitable cleaning task for a combo keeps the standing cleaner and fee', async () => {
  const store: Store = new Map();
  const tasks = [{ id: 't1', start_date: `${soonOut}T11:00:00-06:00`, property: { id: EXPECTED[1].uuid }, teammate: { name: 'April Jeson' }, reservation: { id: 'hosp-combo-1' } }];
  const state = await withHospitable({ tasks }, () => syncHospitableTasks(synced(store)));
  assert.equal(state.ok, true);
  const [task] = await loadOpsTasks(envFor(store));
  assert.deepEqual([task?.propertyId, task?.assignee, task?.fee], ['river-main-suite', 'April Jenson', 350]);
});

test('no bills are seeded for combos', async () => {
  assert.equal(seededBills('2026-12-30').some((bill) => isRiverComboPropertyId(bill.propertyId)), false);
  const store = storeWith(stay('river-main-wing', { checkIn: soonIn, checkOut: soonOut }));
  await buildPortfolioSnapshot(envFor(store));
  const bills = await loadBills(envFor(store));
  assert.equal(bills.length, 5);
  assert.equal(bills.some((bill) => isRiverComboPropertyId(bill.propertyId)), false);
});

test('the reservations API and agent tools accept combo stays', async () => {
  const store: Store = new Map();
  const created = await call(postReservation, store, '/api/reservations', stay('river-main-suite', { checkIn: '2029-06-07', checkOut: '2029-06-10' }));
  assert.equal(created.status, 201);
  const listed = await call(getReservations, store, '/api/reservations?propertyId=river-main-suite');
  assert.equal(listed.body.reservations.length, 1);

  const clash = await executeAgentTool(envFor(store), 'manage_reservations', { action: 'create', propertyId: 'river-wing-suite', checkIn: '2029-06-08', checkOut: '2029-06-11' });
  assert.equal(clash.result.refused, true);
  const open = await executeAgentTool(envFor(store), 'manage_reservations', { action: 'create', propertyId: 'river-wing', checkIn: '2029-06-08', checkOut: '2029-06-11' });
  assert.equal(open.result.ok, true);

  const rates = await executeAgentTool(envFor(store), 'manage_pricing', { action: 'get_rates', propertyId: 'river-main-wing' });
  assert.deepEqual(rates.result.rates, { 'river-main-wing': {} });
});

test('pace, attribution, the quote tool, and checkout turns see a combo stay once under River', async () => {
  const combo = [stay('river-main-wing')] as never;
  const whole = [stay('river')] as never;
  const yoy = (reservations: never) => analyzeYoyPace({ reservations, baseYear: 2026, compareYear: 2027, house: 'river' });
  assert.notDeepEqual(yoy(combo), yoy([] as never));
  assert.deepEqual(yoy(combo), yoy(whole));
  const pacing = (reservations: never) => analyzeBookingPacing({ reservations, house: 'river' });
  assert.notDeepEqual(pacing(combo), pacing([] as never));
  assert.deepEqual(pacing(combo), pacing(whole));
  const attributed = attributeChannels(combo);
  assert.equal(attributed.stays, 1);
  assert.equal(attributed.receivedRevenue, attributeChannels(whole).receivedRevenue);

  const pulse = async (id: string) => ((await getThreeSidedSynergyState(envFor(storeWith(stay(id))), new Date('2027-06-01T18:00:00Z'))) as any).houses.river;
  assert.equal((await pulse('river-main-wing')).bookedAheadCents, 400000);
  assert.deepEqual(await pulse('river-main-wing'), await pulse('river'));

  const calendar = publicCalendarFromLists(combo, [], '2027-06-01');
  assert.deepEqual(calendar.nights?.river, ['2027-06-07', '2027-06-08', '2027-06-09']);
  assert.deepEqual(calendar.turns, [{ house: 'river', checkOut: '2027-06-10' }]);

  const quote = async (store: Store) =>
    (await call(postMcp, store, '/api/mcp', { name: 'quote_stay', arguments: { house: 'river', checkIn: soonIn, checkOut: soonOut } })).body.quote;
  const dates = { checkIn: soonIn, checkOut: soonOut };
  const blocked = await quote(storeWith(stay('river-main-wing', dates)));
  assert.equal(blocked.ok, false);
  assert.deepEqual(blocked, await quote(storeWith(stay('river', dates))));
});
