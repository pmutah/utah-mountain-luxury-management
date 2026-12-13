import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WelcomeStagingDesk } from '../components/WelcomeStagingDesk.tsx';
import type { Reservation } from './api.ts';
import {
  STAY_TIERS,
  TIER_PRESETS,
  WELCOME_STORAGE_KEY,
  addBasketItem,
  deleteStagingLog,
  emptyWelcomeState,
  escapeWelcomeCsvCell,
  exportWelcomeCsv,
  exportWelcomeJson,
  formatArrivalOffset,
  formatCaretakerSheet,
  houseSetting,
  listUpcomingArrivals,
  loadWelcomeDesk,
  logWelcomeStaging,
  resetVisibleWelcome,
  saveWelcomeDesk,
  scrubWelcomeText,
  signatureFor,
  visibleWelcomeHouses,
  welcomeDaysUntil,
  welcomeDeskLead,
  welcomeRefusalMessage,
  welcomeSeason,
  type StagingLog,
  type WelcomeState,
  type WelcomeStore,
  type WelcomeWriteResult,
} from './welcome-staging.ts';

const TODAY = '2026-12-12';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function memory(initial?: string): WelcomeStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial !== undefined) mem.set(WELCOME_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(WELCOME_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: WelcomeWriteResult): WelcomeState {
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

function blob(house: 'river' | 'ranch' | 'lindon'): string {
  const row = signatureFor(house);
  return [row.seasonal.winter, row.seasonal.summer, row.seasonal.shoulder, ...row.steps.flatMap((item) => [item.label, item.detail])].join('\n');
}

const queue: Reservation[] = [
  stay({
    id: 'stay-river',
    propertyId: 'river',
    guestName: 'Casey Quinn',
    checkIn: '2026-12-15',
    checkOut: '2026-12-18',
    status: 'confirmed',
    source: 'airbnb',
    payout: 4321,
    guestEmail: 'casey@example.com',
    guestPhone: '801-555-0199',
    note: 'door code 4821',
  }),
  stay({
    id: 'stay-ranch',
    propertyId: 'ranch',
    guestName: 'Avery Cole',
    checkIn: '2026-12-13',
    checkOut: '2026-12-16',
    source: 'direct',
  }),
  stay({
    id: 'stay-lindon',
    propertyId: 'lindon',
    guestName: 'Nora Blake',
    checkIn: '2026-12-14',
    checkOut: '2026-12-17',
    status: 'confirmed',
    source: 'direct',
  }),
  stay({
    id: 'stay-cancel',
    propertyId: 'river',
    guestName: 'Riley Stone',
    checkIn: '2026-12-14',
    checkOut: '2026-12-16',
    status: 'Cancelled by guest',
  }),
  stay({
    id: 'stay-past',
    propertyId: 'ranch',
    guestName: 'Morgan Lee',
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    status: 'confirmed',
  }),
];

test('starter log is empty and invents no guests, prices, phones, or bookings', () => {
  const first = emptyWelcomeState();
  const second = emptyWelcomeState();
  assert.equal(WELCOME_STORAGE_KEY, 'uml-welcome-staging-v1');
  assert.equal(first.version, 1);
  assert.deepEqual(first.logs, []);
  assert.deepEqual(first.items, []);
  assert.notEqual(first.logs, second.logs);
  first.logs.push({
    id: 'log-fake',
    house: 'river',
    tier: 'standard_stay',
    checkIn: TODAY,
    note: 'nope',
    costUsd: 40,
    recordedOn: TODAY,
  });
  assert.equal(second.logs.length, 0);
  assert.equal(listUpcomingArrivals([], { todayIso: TODAY }).length, 0);
  assert.equal(listUpcomingArrivals(null, { todayIso: TODAY }).length, 0);
  const sheet = formatCaretakerSheet(emptyWelcomeState(), { todayIso: TODAY });
  const partner = formatCaretakerSheet(emptyWelcomeState(), { hideLindon: true, todayIso: TODAY });
  assert.match(sheet, /Caretaker Arrival Staging Sheet/);
  assert.match(sheet, /No upcoming arrivals/);
  assert.match(sheet, /No arrival staging logged/);
  assert.match(sheet, /No custom welcome-basket items yet/);
  assert.match(partner, /No upcoming arrivals/);
  assert.doesNotMatch(sheet, /\$\d/);
  assert.doesNotMatch(partner, /\$\d/);
  assert.doesNotMatch(sheet, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(sheet, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  assert.doesNotMatch(`${sheet}\n${partner}`, /Jane Doe|John Smith|Harmons|Vendor Co/i);
  assert.doesNotMatch(welcomeDeskLead(true), /lindon/i);
  assert.match(welcomeDeskLead(false), /Lindon House/);
});

test('River arrival signature has the canyon amenities and not the ranch ones', () => {
  const text = blob('river');
  assert.equal(signatureFor('river').steps.length, 6);
  assert.match(text, /Main Lodge/);
  assert.match(text, /Rec Wing/);
  assert.match(text, /dining table/);
  assert.match(text, /hot tub/i);
  assert.match(text, /barrel sauna/i);
  assert.match(text, /heated game garage/i);
  assert.match(text, /3 EV chargers/);
  assert.doesNotMatch(text, /fenced yard|pool table|arcade/i);
  assert.equal(scrubWelcomeText('Coil the 3 EV chargers and stage the barrel sauna', 'river'), 'Coil the 3 EV chargers and stage the barrel sauna');
});

test('Ranch arrival signature has the foothill amenities and not a sauna or EV charger', () => {
  const text = blob('ranch');
  assert.equal(signatureFor('ranch').steps.length, 6);
  assert.match(text, /brick fireplace/i);
  assert.match(text, /pergola hot tub/i);
  assert.match(text, /game room/i);
  assert.match(text, /pool table/i);
  assert.match(text, /arcade/i);
  assert.match(text, /detached casita/i);
  assert.match(text, /fenced yard/i);
  assert.doesNotMatch(text, /sauna|septic|ev charger|riverbank|river front|riverfront/i);
  assert.equal(houseSetting('ranch', true), 'Utah foothills');
  assert.equal(houseSetting('ranch', false), 'Lindon foothills');
});

test('Lindon arrival signature has the porch, hearth, coffee, and yard only', () => {
  const text = blob('lindon');
  assert.equal(signatureFor('lindon').steps.length, 4);
  assert.match(text, /covered porch/i);
  assert.match(text, /stone fireplace/i);
  assert.match(text, /coffee station/i);
  assert.match(text, /welcome basket/i);
  assert.match(text, /fenced yard/i);
  assert.doesNotMatch(text, /hot tub|sauna|game room|septic|ev charger|pool table|arcade/i);
  assert.equal(houseSetting('lindon', false), "Brandon's house");
});

test('upcoming arrivals keep confirmed future stays and skip cancelled and past ones', () => {
  assert.equal(welcomeDaysUntil('2026-12-15', TODAY), 3);
  assert.equal(welcomeDaysUntil('2026-12-13', TODAY), 1);
  assert.equal(formatArrivalOffset(0), 'Arrives today');
  assert.equal(formatArrivalOffset(1), '1 day');
  const rows = listUpcomingArrivals(queue, { todayIso: TODAY });
  assert.deepEqual(rows.map((row) => row.id), ['stay-ranch', 'stay-lindon', 'stay-river']);
  assert.equal(rows.find((row) => row.id === 'stay-river')?.daysUntil, 3);
  assert.equal(rows.find((row) => row.id === 'stay-ranch')?.daysUntil, 1);
  assert.equal(rows.find((row) => row.id === 'stay-lindon')?.guestLabel, 'Nora Blake');
  const names = rows.map((row) => row.guestLabel).join(' ');
  assert.doesNotMatch(names, /Riley Stone|Morgan Lee/);
  const todayStay = listUpcomingArrivals(
    [stay({ id: 'stay-today', propertyId: 'river', guestName: 'Same Day', checkIn: TODAY, checkOut: '2026-12-14', status: '' })],
    { todayIso: TODAY },
  );
  assert.equal(todayStay[0]?.daysUntil, 0);
  assert.equal(todayStay[0]?.dayLabel, 'Arrives today');
  const inHouse = listUpcomingArrivals(
    [stay({ id: 'stay-in', propertyId: 'ranch', guestName: 'In House', checkIn: '2026-12-01', checkOut: '2026-12-20' })],
    { todayIso: TODAY },
  );
  assert.equal(inHouse.length, 0);
  const sheet = formatCaretakerSheet(emptyWelcomeState(), { reservations: queue, todayIso: TODAY });
  assert.match(sheet, /Casey Quinn/);
  assert.match(sheet, /Avery Cole/);
  assert.doesNotMatch(sheet, /Riley Stone|Morgan Lee|casey@example.com|801-555-0199|4321|door code 4821/);
  const named = listUpcomingArrivals(
    [stay({ id: 'stay-name', propertyId: 'river', guestName: 'Lindon Only', checkIn: '2026-12-16', checkOut: '2026-12-18' })],
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(named[0]?.guestLabel, 'Only');
  assert.doesNotMatch(named[0]?.guestLabel ?? '', /lindon/i);
});

test('hideLindon omits the house from the desk and preserves stored rows', () => {
  assert.deepEqual(visibleWelcomeHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleWelcomeHouses(true), ['river', 'ranch']);
  const hiddenLog = {
    id: 'log-lindon-1',
    house: 'lindon',
    tier: 'standard_stay',
    checkIn: '2026-12-24',
    note: 'Porch light stays',
    costUsd: null,
    recordedOn: '2026-12-01',
    vendor: 'Keep Me',
  };
  const hiddenItem = {
    id: 'item-lindon-1',
    house: 'lindon',
    label: 'Local honey',
    note: 'untouched',
    extra: true,
  };
  const store = memory(JSON.stringify({ version: 1, logs: [hiddenLog], items: [hiddenItem] }));
  const loaded = loadWelcomeDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.items.length, 0);
  const added = must(
    logWelcomeStaging(
      loaded,
      { id: 'log-river-1', house: 'river', tier: 'winter_ski_crew', checkIn: '2026-12-18', note: 'Meet near Lindon foothills' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  saveWelcomeDesk(store, added, { hideLindon: true, todayIso: TODAY });
  const raw = JSON.parse(store.raw() ?? '') as { logs: Array<Record<string, unknown>>; items: Array<Record<string, unknown>> };
  const kept = raw.logs.find((row) => row.id === 'log-lindon-1');
  assert.equal(kept?.note, 'Porch light stays');
  assert.equal(kept?.vendor, 'Keep Me');
  assert.equal(raw.items.find((row) => row.id === 'item-lindon-1')?.extra, true);
  assert.equal(raw.logs.some((row) => row.house === 'river'), true);

  const refused = logWelcomeStaging(added, { house: 'lindon', tier: 'standard_stay', checkIn: TODAY, note: 'Porch' }, { hideLindon: true, todayIso: TODAY });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  assert.equal(welcomeRefusalMessage('hidden').toLowerCase().includes('lindon'), false);
  const itemRefuse = addBasketItem(added, { house: 'lindon', label: 'Honey' }, { hideLindon: true, todayIso: TODAY });
  assert.equal(itemRefuse.ok, false);
  const attack = deleteStagingLog(
    {
      version: 1,
      logs: [
        {
          id: 'log-lindon-1',
          house: 'lindon',
          tier: 'standard_stay',
          checkIn: '2026-12-24',
          note: 'Porch light stays',
          costUsd: null,
          recordedOn: TODAY,
        },
      ],
      items: [],
    },
    'log-lindon-1',
    { hideLindon: true },
  );
  assert.equal(attack.ok, false);
  if (!attack.ok) assert.equal(attack.reason, 'hidden');

  const full: WelcomeState = {
    version: 1,
    logs: [
      {
        id: 'log-l',
        house: 'lindon',
        tier: 'standard_stay',
        checkIn: '2026-12-24',
        note: 'Porch secret',
        costUsd: null,
        recordedOn: TODAY,
      },
      {
        id: 'log-r',
        house: 'river',
        tier: 'standard_stay',
        checkIn: '2026-12-18',
        note: 'Lights',
        costUsd: null,
        recordedOn: TODAY,
      },
    ],
    items: [
      { id: 'item-l', house: 'lindon', label: 'Honey', note: '' },
      { id: 'item-r', house: 'river', label: 'Cocoa', note: '' },
    ],
  };
  const sheet = formatCaretakerSheet(full, { hideLindon: true, todayIso: TODAY, reservations: queue });
  const csv = exportWelcomeCsv(full, { hideLindon: true, todayIso: TODAY, reservations: queue });
  const json = exportWelcomeJson(full, { hideLindon: true, todayIso: TODAY, reservations: queue });
  assert.doesNotMatch(`${sheet}\n${csv}\n${json}`, /lindon/i);
  assert.doesNotMatch(sheet, /Nora Blake|Porch secret|Honey/);
  assert.match(sheet, /Casey Quinn/);
  assert.match(sheet, /Avery Cole/);
  assert.match(sheet, /Lights/);
  assert.match(sheet, /Cocoa/);
  assert.match(csv, /Barrel sauna staged/);
  assert.match(csv, /Pergola hot tub/);
  assert.doesNotMatch(csv, /Covered porch|Stone fireplace/);

  const wiped = resetVisibleWelcome(added, { hideLindon: true });
  assert.equal(wiped.logs.some((row) => row.house === 'river'), false);
  saveWelcomeDesk(store, wiped, { hideLindon: true, todayIso: TODAY });
  const after = JSON.parse(store.raw() ?? '') as { logs: Array<Record<string, unknown>> };
  assert.equal(after.logs.some((row) => row.id === 'log-lindon-1' && row.note === 'Porch light stays' && row.vendor === 'Keep Me'), true);
  assert.equal(after.logs.some((row) => row.house === 'river'), false);
});

test('scrubber strips secrets and amenities that do not belong on the house', () => {
  const river = scrubWelcomeText('Lights on. door code 4821. Wi-Fi password is secret123. ada@example.com basket $48 or 48 USD. Call 801-555-0199. pool table is out.', 'river');
  assert.match(river, /Lights on/);
  assert.doesNotMatch(river, /4821|secret123|ada@example|\$48|48 USD|801-555-0199|pool table/i);
  const pin = scrubWelcomeText('lockbox pin 9182 and the hot tub is ready', 'river');
  assert.doesNotMatch(pin, /9182/);
  assert.match(pin, /hot tub/i);
  assert.doesNotMatch(scrubWelcomeText('Heat the barrel sauna beside the riverbank', 'ranch'), /sauna|riverbank/i);
  assert.equal(scrubWelcomeText('Heat the pergola hot tub', 'ranch'), 'Heat the pergola hot tub');
  assert.doesNotMatch(scrubWelcomeText('Stage the hot tub in the game room', 'lindon'), /hot tub|game room/i);
  assert.equal(scrubWelcomeText('Tidy the fenced yard', 'lindon'), 'Tidy the fenced yard');
  assert.equal(scrubWelcomeText(42, 'river'), '');
  const emptied = addBasketItem(emptyWelcomeState(), { house: 'river', label: 'Pool table' }, { todayIso: TODAY });
  assert.equal(emptied.ok, false);
  if (!emptied.ok) assert.equal(emptied.reason, 'empty');
});

test('CSV neutralizes formula prefixes', () => {
  assert.equal(escapeWelcomeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeWelcomeCsvCell('+plus'), "'+plus");
  assert.equal(escapeWelcomeCsvCell('-minus'), "'-minus");
  assert.equal(escapeWelcomeCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeWelcomeCsvCell('Say "hi", then lights'), '"Say ""hi"", then lights"');
  let state = must(
    logWelcomeStaging(emptyWelcomeState(), { id: 'log-formula', house: 'river', tier: 'standard_stay', checkIn: TODAY, note: '=1+1' }, { todayIso: TODAY }),
  );
  state = must(addBasketItem(state, { id: 'item-plus', house: 'river', label: '+plus' }, { todayIso: TODAY }));
  state = must(addBasketItem(state, { id: 'item-minus', house: 'ranch', label: '-minus' }, { todayIso: TODAY }));
  state = must(addBasketItem(state, { id: 'item-at', house: 'river', label: '@cmd' }, { todayIso: TODAY }));
  const csv = exportWelcomeCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+plus/);
  assert.match(csv, /'-minus/);
  assert.match(csv, /'@cmd/);
  const partnerCsv = exportWelcomeCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(partnerCsv, /'=1\+1/);
  assert.match(partnerCsv, /'-minus/);
  assert.doesNotMatch(partnerCsv, /lindon/i);
});

test('corrupt storage recovers and a partner save leaves unreadable storage alone', () => {
  const broken = memory('{not json');
  assert.deepEqual(loadWelcomeDesk(broken), emptyWelcomeState());
  const river = must(logWelcomeStaging(emptyWelcomeState(), { house: 'river', tier: 'standard_stay', checkIn: TODAY, note: 'Lights' }, { hideLindon: true, todayIso: TODAY }));
  saveWelcomeDesk(broken, river, { hideLindon: true, todayIso: TODAY });
  assert.equal(broken.raw(), '{not json');

  const wrong = memory(JSON.stringify({ version: 4, logs: [{ house: 'river' }], items: [] }));
  assert.equal(loadWelcomeDesk(wrong).logs.length, 0);
  const partial = memory(
    JSON.stringify({
      version: 1,
      logs: [
        { id: 'log-keep', house: 'river', tier: 'standard_stay', checkIn: '2026-12-20', note: 'Lights on', costUsd: null, recordedOn: TODAY },
        { id: 'bad', house: 'moon' },
        null,
      ],
      items: [{ id: 'item-keep', house: 'ranch', label: 'Local honey', note: '' }, { nope: true }],
    }),
  );
  const loaded = loadWelcomeDesk(partial);
  assert.equal(loaded.logs.length, 1);
  assert.equal(loaded.logs[0]?.id, 'log-keep');
  assert.equal(loaded.logs[0]?.note, 'Lights on');
  assert.equal(loaded.items.length, 1);
  assert.equal(loaded.items[0]?.label, 'Local honey');

  let writes = 0;
  const blocked: WelcomeStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      writes += 1;
    },
  };
  assert.equal(loadWelcomeDesk(blocked).logs.length, 0);
  saveWelcomeDesk(blocked, emptyWelcomeState(), { hideLindon: true, todayIso: TODAY });
  assert.equal(writes, 0);
  const full: WelcomeStore = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('full');
    },
  };
  assert.doesNotThrow(() => saveWelcomeDesk(full, emptyWelcomeState(), { hideLindon: false, todayIso: TODAY }));
});

test('the desk renders for the owner and a partner session', () => {
  const lib = readFileSync(join(root, 'src/lib/welcome-staging.ts'), 'utf8');
  const desk = readFileSync(join(root, 'src/components/WelcomeStagingDesk.tsx'), 'utf8');
  assert.match(lib, /import type \{ Reservation \} from '\.\/api'/);
  assert.match(desk, /import type \{ Reservation \} from '\.\.\/lib\/api'/);
  assert.match(desk, /export type WelcomeStagingDeskProps = \{\s*reservations\?: Reservation\[\];\s*hideLindon\?: boolean;\s*todayIso\?: string;\s*\}/);
  assert.match(desk, /export function WelcomeStagingDesk\(\{\s*reservations = \[\],\s*hideLindon = false,\s*todayIso,\s*\}: WelcomeStagingDeskProps\)/);
  assert.match(desk, /data-bot="welcome-staging-desk"/);
  assert.doesNotMatch(lib, /\blocalStorage\b|\bwindow\b|\bdocument\b/);
  assert.match(desk, /localStorage/);

  const owner = renderToStaticMarkup(createElement(WelcomeStagingDesk, { reservations: queue, hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(WelcomeStagingDesk, { reservations: queue, hideLindon: true, todayIso: TODAY }));
  const emptyOwner = renderToStaticMarkup(createElement(WelcomeStagingDesk, { hideLindon: false, todayIso: TODAY }));
  const emptyPartner = renderToStaticMarkup(createElement(WelcomeStagingDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="welcome-staging-desk"/);
  assert.match(owner, /data-storage-key="uml-welcome-staging-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-season="winter"/);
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
  assert.match(owner, /data-bot="welcome-house-lindon"/);
  assert.match(owner, /data-bot="welcome-kpi-arrivals"[^>]*data-count="3"/);
  assert.match(owner, /data-bot="welcome-kpi-soon"[^>]*data-count="2"/);
  assert.match(owner, /data-bot="welcome-kpi-steps"[^>]*data-count="16"/);
  assert.match(owner, /data-bot="welcome-arrival-stay-river"[^>]*data-days="3"/);
  assert.match(owner, /Copy caretaker sheet/);
  assert.match(owner, /Log arrival staging/);
  assert.doesNotMatch(owner, /Riley Stone|Morgan Lee|casey@example.com|801-555-0199|\$4321|door code 4821/);

  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-season="winter"/);
  assert.match(partner, /Utah foothills/);
  assert.match(partner, /Casey Quinn/);
  assert.match(partner, /Avery Cole/);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /3 EV chargers/);
  assert.match(partner, /heated game garage/i);
  assert.match(partner, /pergola hot tub/i);
  assert.match(partner, /brick fireplace/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /game room/i);
  assert.match(partner, /data-bot="welcome-kpi-arrivals"[^>]*data-count="2"/);
  assert.match(partner, /data-bot="welcome-kpi-soon"[^>]*data-count="1"/);
  assert.match(partner, /data-bot="welcome-kpi-steps"[^>]*data-count="12"/);
  assert.equal(partner.includes('data-bot="welcome-house-lindon"'), false);
  assert.equal(partner.includes('welcome-arrival-stay-lindon'), false);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Nora Blake|covered porch|stone fireplace|coffee station/i);

  assert.match(emptyOwner, /No upcoming arrivals/);
  assert.match(emptyOwner, /No arrival staging logged/);
  assert.match(emptyOwner, /No custom welcome-basket items yet/);
  assert.match(emptyOwner, /data-bot="welcome-kpi-arrivals"[^>]*data-count="0"/);
  assert.match(emptyOwner, /data-bot="welcome-kpi-logs"[^>]*data-count="0"/);
  assert.doesNotMatch(emptyOwner, /Casey Quinn|Avery Cole|Nora Blake|\$\d|801-\d{3}-\d{4}/);
  assert.match(emptyPartner, /No upcoming arrivals/);
  assert.doesNotMatch(emptyPartner, /lindon/i);
  assert.doesNotMatch(emptyPartner, /Casey Quinn|\$\d|801-\d{3}-\d{4}/);
});

test('hospitality tiers and the winter season stay factual', () => {
  assert.deepEqual(TIER_PRESETS.map((tier) => tier.id), [...STAY_TIERS]);
  assert.equal(TIER_PRESETS.length, 6);
  const copy = TIER_PRESETS.map((tier) => `${tier.label} ${tier.emphasis} ${tier.basket.join(' ')}`).join('\n');
  assert.match(copy, /Standard stay/);
  assert.match(copy, /Anniversary milestone/);
  assert.match(copy, /Family reunion/);
  assert.match(copy, /Winter ski crew/);
  assert.match(copy, /Corporate retreat/);
  assert.match(copy, /Repeat guest/);
  assert.doesNotMatch(copy, /\$\d|801-\d{3}-\d{4}|@|sauna|ev charger|fenced yard|pool table|arcade|hot tub/i);
  assert.equal(welcomeSeason('2026-12-12'), 'winter');
  assert.equal(welcomeSeason('2026-01-15'), 'winter');
  assert.equal(welcomeSeason('2026-07-04'), 'summer');
  assert.equal(welcomeSeason('2026-04-10'), 'shoulder');
  const summer = renderToStaticMarkup(createElement(WelcomeStagingDesk, { hideLindon: true, todayIso: '2026-07-04' }));
  assert.match(summer, /data-season="summer"/);
  assert.match(summer, /detached casita/i);
  assert.match(summer, /barrel sauna/i);
  assert.doesNotMatch(summer, /lindon/i);
});

test('caretakers can log staging and basket items without inventing a cost', () => {
  const logged = must(
    logWelcomeStaging(
      emptyWelcomeState(),
      { id: 'log-cost', house: 'river', tier: 'standard_stay', checkIn: '2026-12-18', note: 'Call 801-555-0199 then coil chargers', costUsd: '12.50' },
      { todayIso: TODAY },
    ),
  );
  const row = logged.logs[0] as StagingLog;
  assert.equal(row.costUsd, 12.5);
  assert.equal(row.recordedOn, TODAY);
  assert.match(row.note, /coil chargers/);
  assert.doesNotMatch(row.note, /801/);
  const badCost = logWelcomeStaging(emptyWelcomeState(), { house: 'river', tier: 'standard_stay', checkIn: TODAY, costUsd: '$12' }, { todayIso: TODAY });
  assert.equal(badCost.ok, false);
  if (!badCost.ok) assert.equal(badCost.reason, 'cost');
  const blank = must(logWelcomeStaging(emptyWelcomeState(), { house: 'ranch', tier: 'repeat_guest', checkIn: TODAY, note: 'Basket staged' }, { todayIso: TODAY }));
  assert.equal(blank.logs[0]?.costUsd, null);
  const withItem = must(addBasketItem(blank, { id: 'item-honey', house: 'ranch', label: 'Local honey', note: 'On the table' }, { todayIso: TODAY }));
  assert.equal(withItem.items[0]?.label, 'Local honey');
  const removed = must(deleteStagingLog(withItem, withItem.logs[0]?.id ?? '', { todayIso: TODAY }));
  assert.equal(removed.logs.length, 0);
  assert.equal(removed.items.length, 1);
  const ownerLindon = must(logWelcomeStaging(emptyWelcomeState(), { house: 'lindon', tier: 'standard_stay', checkIn: TODAY, note: 'Porch light' }, { hideLindon: false, todayIso: TODAY }));
  assert.equal(ownerLindon.logs[0]?.house, 'lindon');
  assert.equal(resetVisibleWelcome(ownerLindon, { hideLindon: false }).logs.length, 0);

  const store = memory();
  saveWelcomeDesk(store, logged, { hideLindon: false, todayIso: TODAY });
  const loaded = loadWelcomeDesk(store, { todayIso: TODAY });
  assert.equal(loaded.logs.length, 1);
  assert.equal(loaded.logs[0]?.note.includes('801'), false);

  let state = emptyWelcomeState();
  for (let i = 0; i < 200; i += 1) {
    state = must(logWelcomeStaging(state, { id: `log-cap-${i}`, house: 'river', tier: 'standard_stay', checkIn: TODAY, note: 'Lights' }, { todayIso: TODAY }));
  }
  const overflow = logWelcomeStaging(state, { house: 'river', tier: 'standard_stay', checkIn: TODAY, note: 'Lights' }, { todayIso: TODAY });
  assert.equal(overflow.ok, false);
  if (!overflow.ok) assert.equal(overflow.reason, 'full');
});
