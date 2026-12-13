import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvNetworkDesk } from '../components/AvNetworkDesk';
import {
  AV_SECURITY_REMINDER,
  AV_STARTER_SLOTS,
  AV_STORAGE_KEY,
  addAvDevice,
  avDaysBetween,
  createStarterState,
  deleteAvDevice,
  escapeAvCsvCell,
  evaluateAvDevice,
  exportAvCsv,
  exportAvJson,
  formatAvChecklistText,
  isAvIsoDate,
  kindAllowed,
  loadAvState,
  resetVisibleAv,
  resolveAvToday,
  saveAvState,
  scrubAvNote,
  setAvGuestMode,
  setAvNote,
  setAvSpeed,
  summarizeAv,
  verifyAvDevice,
  visibleAvHouses,
  type AvDevice,
  type AvNetworkState,
  type AvStore,
  type AvWriteResult,
} from './av-network-desk';

const TODAY = '2026-06-15';
const DIR = dirname(fileURLToPath(import.meta.url));
const LIB = readFileSync(join(DIR, 'av-network-desk.ts'), 'utf8');
const UI = readFileSync(join(DIR, '../components/AvNetworkDesk.tsx'), 'utf8');

const RIVER_BANNED = /fenced\s+yards?|pool\s+tables?|\barcades?\b/i;
const RANCH_BANNED = /barrel\s+sauna|\bsaunas?\b|\bseptics?\b|EV\s+charger|riverfront|Provo\s+River/i;
const LINDON_BANNED = /hot\s+tubs?|barrel\s+sauna|\bsaunas?\b|\bseptics?\b|EV\s+charger|game\s+rooms?/i;

function memory(initial?: string | null): AvStore & { snapshot(): string | null } {
  let raw = initial === undefined ? null : initial;
  return {
    getItem(key: string) {
      return key === AV_STORAGE_KEY ? raw : null;
    },
    setItem(key: string, value: string) {
      if (key === AV_STORAGE_KEY) raw = value;
    },
    snapshot() {
      return raw;
    },
  };
}

function must(result: AvWriteResult): AvNetworkState {
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function device(id: string): AvDevice {
  const found = createStarterState().devices.find((row) => row.id === id);
  assert.ok(found, id);
  return found;
}

function lindonRows(raw: string): Record<string, unknown>[] {
  const parsed = JSON.parse(raw) as { devices: Record<string, unknown>[] };
  return parsed.devices.filter((row) => row.house === 'lindon');
}

test('starter slots are unverified and carry no secrets, speeds, dates, or phones', () => {
  assert.equal(AV_STORAGE_KEY, 'uml-av-network-v1');
  assert.equal(AV_STARTER_SLOTS.length, 17);
  const state = createStarterState();
  assert.equal(state.version, 1);
  assert.equal(state.devices.length, AV_STARTER_SLOTS.length);
  for (const row of state.devices) {
    assert.equal(row.lastVerifiedIso, null);
    assert.equal(row.lastSpeedMbps, null);
    assert.equal(row.notes, '');
    assert.equal(row.guestModeReset, false);
    assert.equal(row.starter, true);
    assert.equal(evaluateAvDevice(row, TODAY), 'unverified');
  }
  const first = createStarterState();
  const editable = first.devices[0];
  assert.ok(editable);
  editable.notes = 'changed';
  editable.lastSpeedMbps = 100;
  assert.equal(createStarterState().devices[0]?.notes, '');
  assert.equal(createStarterState().devices[0]?.lastSpeedMbps, null);

  const blob = JSON.stringify(AV_STARTER_SLOTS);
  assert.doesNotMatch(blob, /password|pass:|ssid|@[a-z0-9.-]+\.[a-z]{2,}|\bpin\b|\$\d|\d{3}-\d{3}-\d{4}/i);
  assert.doesNotMatch(LIB, /lastSpeedMbps:\s*[1-9]/);
  assert.doesNotMatch(LIB, /lastVerifiedIso:\s*['"]\d{4}-/);
  assert.doesNotMatch(LIB, /\b\d{3}-\d{3}-\d{4}\b/);
  assert.match(LIB, /AV_SECURITY_REMINDER/);
  const summary = summarizeAv(state, { todayIso: TODAY });
  assert.equal(summary.total, 17);
  assert.equal(summary.unverified, 17);
  assert.equal(summary.ready, 0);
  assert.equal(summary.resetNeeded, 0);
  assert.equal(summary.stale, 0);
});

test('arcade gear is ranch-only and starter copy stays house-true', () => {
  assert.equal(kindAllowed('ranch', 'arcade_media'), true);
  assert.equal(kindAllowed('river', 'arcade_media'), false);
  assert.equal(kindAllowed('lindon', 'arcade_media'), false);
  assert.deepEqual(
    AV_STARTER_SLOTS.filter((slot) => slot.kind === 'arcade_media').map((slot) => slot.house),
    ['ranch'],
  );

  const riverText = AV_STARTER_SLOTS.filter((slot) => slot.house === 'river')
    .map((slot) => `${slot.label} ${slot.zone}`)
    .join('\n');
  const ranchText = AV_STARTER_SLOTS.filter((slot) => slot.house === 'ranch')
    .map((slot) => `${slot.label} ${slot.zone}`)
    .join('\n');
  const lindonText = AV_STARTER_SLOTS.filter((slot) => slot.house === 'lindon')
    .map((slot) => `${slot.label} ${slot.zone}`)
    .join('\n');
  assert.match(riverText, /Main Lodge/);
  assert.match(riverText, /Recreation Wing/);
  assert.match(riverText, /Heated Game Garage/);
  assert.doesNotMatch(riverText, RIVER_BANNED);
  assert.match(ranchText, /Casita/);
  assert.match(ranchText, /arcade/i);
  assert.match(ranchText, /Game Room/);
  assert.doesNotMatch(ranchText, RANCH_BANNED);
  assert.doesNotMatch(ranchText, /Lindon/);
  assert.match(lindonText, /Primary bedroom/);
  assert.match(lindonText, /Living room TV/);
  assert.doesNotMatch(lindonText, LINDON_BANNED);

  for (const slot of AV_STARTER_SLOTS) {
    assert.equal(kindAllowed(slot.house, slot.kind), true);
    assert.equal(scrubAvNote(slot.label, slot.house), slot.label);
    assert.equal(scrubAvNote(slot.zone, slot.house), slot.zone);
  }

  const state = createStarterState();
  const riverArcade = addAvDevice(state, { house: 'river', kind: 'arcade_media', label: 'Cabinet power check' });
  assert.equal(riverArcade.ok, false);
  if (!riverArcade.ok) assert.equal(riverArcade.reason, 'kind');
  const lindonArcade = addAvDevice(state, { house: 'lindon', kind: 'arcade_media', label: 'Cabinet power check' });
  assert.equal(lindonArcade.ok, false);
  if (!lindonArcade.ok) assert.equal(lindonArcade.reason, 'kind');
  const pool = addAvDevice(state, { house: 'river', kind: 'smart_tv', label: 'Pool table TV', zone: 'Arcade alcove' });
  assert.equal(pool.ok, false);
  if (!pool.ok) assert.equal(pool.reason, 'amenity');
  const ranchArcade = must(
    addAvDevice(state, {
      id: 'av-ranch-extra-arcade',
      house: 'ranch',
      kind: 'arcade_media',
      label: 'Game Room arcade power check',
      zone: 'Game Room',
    }),
  );
  const added = ranchArcade.devices.find((row) => row.id === 'av-ranch-extra-arcade');
  assert.ok(added);
  assert.equal(added.kind, 'arcade_media');
  assert.equal(added.lastVerifiedIso, null);
  assert.equal(added.lastSpeedMbps, null);
  assert.equal(added.starter, false);
});

test('readiness uses UTC days for unverified, ready, reset needed, and stale', () => {
  assert.equal(avDaysBetween('2026-01-01', '2026-01-31'), 30);
  assert.equal(avDaysBetween('2026-01-01', '2026-02-01'), 31);
  assert.equal(avDaysBetween('2024-02-01', '2024-03-02'), 30);
  assert.equal(avDaysBetween('2024-02-01', '2024-03-03'), 31);
  assert.equal(avDaysBetween('2025-02-29', '2025-03-01'), null);
  assert.equal(isAvIsoDate('2024-02-29'), true);
  assert.equal(isAvIsoDate('2025-02-29'), false);
  assert.equal(isAvIsoDate('2026-02-31'), false);
  assert.equal(resolveAvToday('2026-06-15'), '2026-06-15');
  assert.equal(resolveAvToday('nope', new Date(Date.UTC(2026, 0, 1, 2, 0, 0))), '2026-01-01');

  const tv = (iso: string | null, guest: boolean): AvDevice => ({
    ...device('river-lodge-tv'),
    lastVerifiedIso: iso,
    guestModeReset: guest,
  });
  const mesh = (iso: string | null): AvDevice => ({
    ...device('river-lodge-mesh'),
    lastVerifiedIso: iso,
  });
  const audio = (iso: string): AvDevice => ({
    ...device('ranch-living-audio'),
    lastVerifiedIso: iso,
    guestModeReset: false,
  });

  assert.equal(evaluateAvDevice(tv(null, true), TODAY), 'unverified');
  assert.equal(evaluateAvDevice(tv('2026-02-31', true), TODAY), 'unverified');
  assert.equal(evaluateAvDevice(tv('2026-12-01', true), TODAY), 'unverified');
  assert.equal(evaluateAvDevice(tv(TODAY, false), TODAY), 'reset_needed');
  assert.equal(evaluateAvDevice(tv(TODAY, true), TODAY), 'ready');
  assert.equal(evaluateAvDevice(tv('2026-01-01', false), '2026-01-31'), 'reset_needed');
  assert.equal(evaluateAvDevice(tv('2026-01-01', true), '2026-01-31'), 'ready');
  assert.equal(evaluateAvDevice(tv('2026-01-01', false), '2026-02-01'), 'stale');
  assert.equal(evaluateAvDevice(tv('2026-01-01', true), '2026-02-01'), 'stale');
  assert.equal(evaluateAvDevice(mesh(null), TODAY), 'unverified');
  assert.equal(evaluateAvDevice(mesh('2026-01-01'), '2026-01-31'), 'ready');
  assert.equal(evaluateAvDevice(mesh('2026-01-01'), '2026-02-01'), 'stale');
  assert.equal(evaluateAvDevice(mesh('2024-02-01'), '2024-03-02'), 'ready');
  assert.equal(evaluateAvDevice(mesh('2024-02-01'), '2024-03-03'), 'stale');
  assert.equal(evaluateAvDevice(audio(TODAY), TODAY), 'ready');
  assert.equal(mesh(TODAY).lastSpeedMbps, null);
});

test('hideLindon removes Lindon from counts, checklist, CSV, and JSON', () => {
  assert.deepEqual(visibleAvHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleAvHouses(false), ['river', 'ranch', 'lindon']);
  let state = createStarterState();
  state = must(verifyAvDevice(state, 'lindon-living-tv', { todayIso: TODAY }));
  state = must(setAvGuestMode(state, 'lindon-living-tv', true, { todayIso: TODAY }));
  state = must(setAvNote(state, 'lindon-primary-tv', 'Drawer marker for the primary set'));
  state = must(verifyAvDevice(state, 'river-lodge-tv', { todayIso: TODAY }));
  state = must(setAvGuestMode(state, 'river-lodge-tv', true, { todayIso: TODAY }));

  const owner = summarizeAv(state, { todayIso: TODAY, hideLindon: false });
  const partner = summarizeAv(state, { todayIso: TODAY, hideLindon: true });
  assert.equal(owner.total, 17);
  assert.equal(owner.ready, 2);
  assert.equal(partner.total, 14);
  assert.equal(partner.ready, 1);
  assert.equal(partner.partnerView, true);
  assert.equal(summarizeAv(state, { hideLindon: true, house: 'lindon', todayIso: TODAY }).total, 0);

  const ownerText = formatAvChecklistText(state, { hideLindon: false, todayIso: TODAY });
  const partnerText = formatAvChecklistText(state, { hideLindon: true, todayIso: TODAY });
  assert.match(ownerText, /AV & Wi-Fi Turnover Checklist/);
  assert.ok(ownerText.includes(AV_SECURITY_REMINDER));
  assert.match(ownerText, /Lindon House/);
  assert.match(ownerText, /Primary bedroom TV/);
  assert.match(ownerText, /Drawer marker/);
  assert.ok(partnerText.includes(AV_SECURITY_REMINDER));
  assert.match(partnerText, /Provo Canyon River House/);
  assert.match(partnerText, /Utah Mountain Ranch/);
  assert.doesNotMatch(partnerText, /lindon/i);
  assert.doesNotMatch(partnerText, /Primary bedroom|Living room TV|Residential router|Drawer marker/i);

  const ownerCsv = exportAvCsv(state, { hideLindon: false, todayIso: TODAY });
  const partnerCsv = exportAvCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.ok(ownerCsv.includes(AV_SECURITY_REMINDER));
  assert.match(ownerCsv, /lindon-primary-tv/);
  assert.ok(partnerCsv.includes(AV_SECURITY_REMINDER));
  assert.doesNotMatch(partnerCsv, /lindon/i);
  assert.doesNotMatch(partnerCsv, /Drawer marker/);

  const ownerJson = JSON.parse(exportAvJson(state, { hideLindon: false, todayIso: TODAY })) as {
    securityReminder: string;
    devices: { house: string }[];
  };
  const partnerRaw = exportAvJson(state, { hideLindon: true, todayIso: TODAY });
  const partnerJson = JSON.parse(partnerRaw) as {
    securityReminder: string;
    partnerView: boolean;
    summary: { total: number; ready: number };
    devices: { house: string; label: string }[];
  };
  assert.equal(ownerJson.securityReminder, AV_SECURITY_REMINDER);
  assert.equal(ownerJson.devices.some((row) => row.house === 'lindon'), true);
  assert.equal(partnerJson.securityReminder, AV_SECURITY_REMINDER);
  assert.equal(partnerJson.partnerView, true);
  assert.equal(partnerJson.summary.total, 14);
  assert.equal(partnerJson.summary.ready, 1);
  assert.equal(partnerJson.devices.every((row) => row.house === 'river' || row.house === 'ranch'), true);
  assert.doesNotMatch(partnerRaw, /lindon/i);
  assert.doesNotMatch(partnerRaw, /Drawer marker/);
});

test('hideLindon saves and resets keep Lindon rows and refuse Lindon writes', () => {
  let state = createStarterState();
  state = must(verifyAvDevice(state, 'lindon-living-tv', { todayIso: '2026-04-01' }));
  state = must(setAvGuestMode(state, 'lindon-living-tv', true));
  state = must(setAvNote(state, 'lindon-primary-tv', 'Remote in the drawer.'));
  state = must(
    addAvDevice(state, {
      id: 'av-lindon-extra',
      house: 'lindon',
      kind: 'audio_hdmi',
      label: 'Hall streaming stick',
      zone: 'Hall',
    }),
  );
  state = must(verifyAvDevice(state, 'river-lodge-tv', { todayIso: TODAY }));
  state = must(setAvGuestMode(state, 'river-lodge-tv', true, { todayIso: TODAY }));

  const store = memory();
  saveAvState(store, state);
  const parsed = JSON.parse(store.snapshot() ?? '') as { devices: Record<string, unknown>[] };
  const living = parsed.devices.find((row) => row.id === 'lindon-living-tv');
  assert.ok(living);
  living.ownerOnlyFlag = 'keep-me';
  store.setItem(AV_STORAGE_KEY, JSON.stringify(parsed));
  const preserved = lindonRows(store.snapshot() ?? '');
  assert.equal(preserved.some((row) => row.id === 'av-lindon-extra'), true);

  const partnerView = loadAvState(store, { hideLindon: true });
  assert.equal(partnerView.devices.some((row) => row.house === 'lindon'), false);
  const signed = must(setAvGuestMode(must(verifyAvDevice(partnerView, 'ranch-living-tv', { hideLindon: true, todayIso: TODAY })), 'ranch-living-tv', true, { hideLindon: true }));
  saveAvState(store, signed, { hideLindon: true });
  assert.deepEqual(lindonRows(store.snapshot() ?? ''), preserved);
  const afterEdit = JSON.parse(store.snapshot() ?? '') as { devices: AvDevice[] };
  assert.equal(afterEdit.devices.find((row) => row.id === 'river-lodge-tv')?.lastVerifiedIso, TODAY);
  assert.equal(afterEdit.devices.find((row) => row.id === 'ranch-living-tv')?.guestModeReset, true);

  const full = loadAvState(store);
  assert.equal(verifyAvDevice(full, 'lindon-living-tv', { hideLindon: true, todayIso: '2026-08-01' }).ok, false);
  assert.equal(full.devices.find((row) => row.id === 'lindon-living-tv')?.lastVerifiedIso, '2026-04-01');
  const deniedAdd = addAvDevice(full, { house: 'lindon', kind: 'smart_tv', label: 'Extra bedroom TV' }, { hideLindon: true });
  assert.equal(deniedAdd.ok, false);
  if (!deniedAdd.ok) assert.equal(deniedAdd.reason, 'hidden');
  const deniedDelete = deleteAvDevice(full, 'av-lindon-extra', { hideLindon: true });
  assert.equal(deniedDelete.ok, false);
  if (!deniedDelete.ok) assert.equal(deniedDelete.reason, 'hidden');
  assert.equal(setAvNote(full, 'lindon-primary-tv', 'rewrite', { hideLindon: true }).ok, false);
  assert.equal(setAvSpeed(full, 'lindon-mesh', 40, { hideLindon: true }).ok, false);
  assert.equal(setAvGuestMode(full, 'lindon-living-tv', false, { hideLindon: true }).ok, false);
  assert.equal(verifyAvDevice(partnerView, 'lindon-living-tv', { hideLindon: true, todayIso: TODAY }).ok, false);
  assert.equal(verifyAvDevice(partnerView, 'lindon-primary-tv', { hideLindon: true, todayIso: TODAY }).ok, false);

  const resetMem = resetVisibleAv(full, { hideLindon: true });
  assert.deepEqual(
    resetMem.devices.filter((row) => row.house === 'lindon'),
    full.devices.filter((row) => row.house === 'lindon'),
  );
  assert.equal(resetMem.devices.find((row) => row.id === 'river-lodge-tv')?.lastVerifiedIso, null);
  assert.equal(resetMem.devices.find((row) => row.id === 'av-lindon-extra')?.label, 'Hall streaming stick');

  const reset = resetVisibleAv(loadAvState(store, { hideLindon: true }), { hideLindon: true });
  saveAvState(store, reset, { hideLindon: true });
  assert.deepEqual(lindonRows(store.snapshot() ?? ''), preserved);
  const afterReset = JSON.parse(store.snapshot() ?? '') as { devices: AvDevice[] };
  assert.equal(afterReset.devices.find((row) => row.id === 'river-lodge-tv')?.lastVerifiedIso, null);
  assert.equal(afterReset.devices.find((row) => row.id === 'ranch-living-tv')?.lastVerifiedIso, null);
  assert.equal(afterReset.devices.find((row) => row.id === 'lindon-living-tv')?.ownerOnlyFlag, 'keep-me');
  assert.equal(afterReset.devices.find((row) => row.id === 'lindon-living-tv')?.lastVerifiedIso, '2026-04-01');

  const broken = memory('{not json');
  saveAvState(broken, createStarterState(), { hideLindon: true });
  assert.equal(broken.snapshot(), '{not json');
  let writes = 0;
  const exploding: AvStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      writes += 1;
    },
  };
  saveAvState(exploding, createStarterState(), { hideLindon: true });
  assert.equal(writes, 0);
  assert.equal(loadAvState(exploding).devices.length, AV_STARTER_SLOTS.length);
});

test('scrubber strips secrets, prices, and wrong-house amenities', () => {
  const secrets = scrubAvNote(
    'pass: canyon pw: hunter2 wifi: CanyonGuest wifi password canyon-guest pin: 4412 code: 9981 tech@example.com 801-555-0199 $1,250.00',
    'river',
  );
  assert.equal(secrets, '');
  assert.equal(scrubAvNote('HDMI seated. Mesh Wi-Fi node is up.', 'river'), 'HDMI seated. Mesh Wi-Fi node is up.');

  const riverLeak = scrubAvNote(
    'Skip the fenced yard, the pool table, and the arcade. The casita, pergola, and game room are elsewhere.',
    'river',
  );
  assert.doesNotMatch(riverLeak, /fenced yard|pool table|arcade|casita|pergola|game room/i);
  const riverTrue = scrubAvNote('Hot tub, barrel sauna, EV charger, septic, Heated Game Garage, Main Lodge, Recreation Wing.', 'river');
  assert.match(riverTrue, /Hot tub/);
  assert.match(riverTrue, /barrel sauna/i);
  assert.match(riverTrue, /EV charger/);
  assert.match(riverTrue, /Heated Game Garage/);
  assert.match(riverTrue, /Main Lodge/);
  assert.match(riverTrue, /Recreation Wing/);

  const ranchLeak = scrubAvNote(
    'No barrel sauna, no septic, no EV charger, no riverfront, no Main Lodge, no Recreation Wing, no Heated Game Garage.',
    'ranch',
  );
  assert.doesNotMatch(ranchLeak, /sauna|septic|EV charger|riverfront|Main Lodge|Recreation Wing|Game Garage/i);
  const ranchTrue = scrubAvNote('Casita, arcade, pool table, fenced yard, pergola, hot tub, and Game Room stay.', 'ranch');
  assert.match(ranchTrue, /Casita/);
  assert.match(ranchTrue, /arcade/);
  assert.match(ranchTrue, /pool table/);
  assert.match(ranchTrue, /Game Room/);
  assert.match(ranchTrue, /hot tub/i);

  const lindonLeak = scrubAvNote(
    'No hot tub, barrel sauna, septic, EV charger, game room, arcade, casita, or riverfront.',
    'lindon',
  );
  assert.doesNotMatch(lindonLeak, /hot tub|sauna|septic|EV charger|game room|arcade|casita|riverfront/i);
  const lindonTrue = scrubAvNote('Primary bedroom TV and the fenced yard.', 'lindon');
  assert.match(lindonTrue, /Primary bedroom/);
  assert.match(lindonTrue, /fenced yard/);
});

test('corrupt storage reloads starter defaults', () => {
  assert.deepEqual(loadAvState(memory()), createStarterState());
  assert.deepEqual(loadAvState(memory('')), createStarterState());
  assert.deepEqual(loadAvState(memory('{not json')), createStarterState());
  assert.deepEqual(loadAvState(memory('null')), createStarterState());
  assert.deepEqual(loadAvState(memory('[]')), createStarterState());
  assert.deepEqual(loadAvState(memory(JSON.stringify({ version: 1, devices: 'nope' }))), createStarterState());
  assert.deepEqual(loadAvState(memory(JSON.stringify({ version: 9 }))), createStarterState());

  const seeded = createStarterState();
  const doctored = {
    version: 1,
    devices: [
      ...seeded.devices.map((row) => {
        if (row.id === 'river-lodge-tv') {
          return { ...row, lastSpeedMbps: 88, lastVerifiedIso: 'not-a-date', notes: 'pass: secret', guestModeReset: true };
        }
        if (row.id === 'river-lodge-mesh') return { ...row, lastSpeedMbps: 88, guestModeReset: true };
        return row;
      }),
      {
        id: 'av-bad-arcade',
        house: 'river',
        kind: 'arcade_media',
        label: 'Cabinet',
        zone: 'Main Lodge',
        notes: '',
        starter: false,
        guestModeReset: false,
        lastVerifiedIso: null,
        lastSpeedMbps: null,
      },
    ],
  };
  const loaded = loadAvState(memory(JSON.stringify(doctored)));
  const tv = loaded.devices.find((row) => row.id === 'river-lodge-tv');
  const mesh = loaded.devices.find((row) => row.id === 'river-lodge-mesh');
  assert.ok(tv && mesh);
  assert.equal(tv.lastSpeedMbps, null);
  assert.equal(tv.lastVerifiedIso, null);
  assert.equal(tv.notes, '');
  assert.equal(tv.guestModeReset, true);
  assert.equal(mesh.lastSpeedMbps, 88);
  assert.equal(mesh.guestModeReset, false);
  assert.equal(loaded.devices.some((row) => row.id === 'av-bad-arcade'), false);
  assert.equal(loaded.devices.length, AV_STARTER_SLOTS.length);
});

test('checks, speeds, and custom devices persist and starters cannot be deleted', () => {
  const store = memory();
  let state = createStarterState();
  state = must(verifyAvDevice(state, 'river-lodge-tv', { todayIso: TODAY }));
  assert.equal(evaluateAvDevice(state.devices.find((row) => row.id === 'river-lodge-tv') as AvDevice, TODAY), 'reset_needed');
  state = must(setAvGuestMode(state, 'river-lodge-tv', true, { todayIso: TODAY }));
  assert.equal(evaluateAvDevice(state.devices.find((row) => row.id === 'river-lodge-tv') as AvDevice, TODAY), 'ready');
  state = must(setAvSpeed(state, 'river-lodge-mesh', 240.5, { todayIso: TODAY }));
  state = must(setAvNote(state, 'river-lodge-soundbar', 'HDMI seated'));
  state = must(
    addAvDevice(state, {
      id: 'av-river-den',
      house: 'river',
      kind: 'smart_tv',
      label: 'Den streaming TV',
      zone: 'Main Lodge',
      notes: 'pass: secret',
    }),
  );
  const added = state.devices.find((row) => row.id === 'av-river-den');
  assert.ok(added);
  assert.equal(added.starter, false);
  assert.equal(added.lastVerifiedIso, null);
  assert.equal(added.lastSpeedMbps, null);
  assert.equal(added.notes, '');
  assert.equal(setAvSpeed(state, 'river-lodge-tv', 100).ok, false);
  assert.equal(setAvGuestMode(state, 'river-lodge-mesh', true).ok, false);
  const refusedSpeed = setAvSpeed(state, 'river-lodge-mesh', 'fast');
  assert.equal(refusedSpeed.ok, false);
  if (!refusedSpeed.ok) assert.equal(refusedSpeed.reason, 'speed');
  assert.equal(state.devices.find((row) => row.id === 'river-lodge-mesh')?.lastSpeedMbps, 240.5);

  saveAvState(store, state);
  let loaded = loadAvState(store);
  assert.equal(loaded.devices.find((row) => row.id === 'river-lodge-tv')?.lastVerifiedIso, TODAY);
  assert.equal(loaded.devices.find((row) => row.id === 'river-lodge-tv')?.guestModeReset, true);
  assert.equal(loaded.devices.find((row) => row.id === 'river-lodge-mesh')?.lastSpeedMbps, 240.5);
  assert.equal(loaded.devices.find((row) => row.id === 'river-lodge-soundbar')?.notes, 'HDMI seated');
  assert.equal(loaded.devices.find((row) => row.id === 'av-river-den')?.label, 'Den streaming TV');

  const cleared = must(setAvSpeed(loaded, 'river-lodge-mesh', ''));
  assert.equal(cleared.devices.find((row) => row.id === 'river-lodge-mesh')?.lastSpeedMbps, null);
  const removed = must(deleteAvDevice(cleared, 'av-river-den'));
  assert.equal(removed.devices.some((row) => row.id === 'av-river-den'), false);
  const keep = deleteAvDevice(removed, 'river-lodge-tv');
  assert.equal(keep.ok, false);
  if (!keep.ok) assert.equal(keep.reason, 'starter');
  assert.equal(keep.state.devices.some((row) => row.id === 'river-lodge-tv'), true);
  saveAvState(store, removed);
  loaded = loadAvState(store);
  assert.equal(loaded.devices.some((row) => row.id === 'av-river-den'), false);
  assert.equal(loaded.devices.some((row) => row.id === 'river-lodge-tv'), true);
  assert.equal(loaded.devices.find((row) => row.id === 'river-lodge-mesh')?.lastSpeedMbps, null);
  assert.equal(loaded.devices.filter((row) => row.starter).length, AV_STARTER_SLOTS.length);
});

test('CSV quotes special characters and neutralizes formulas', () => {
  assert.equal(escapeAvCsvCell('plain'), 'plain');
  assert.equal(escapeAvCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeAvCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeAvCsvCell('-1+1'), "'-1+1");
  assert.equal(escapeAvCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeAvCsvCell('Left, he said "ok"'), '"Left, he said ""ok"""');
  assert.equal(escapeAvCsvCell('=cmd, "go"'), `"'=cmd, ""go"""`);

  let state = createStarterState();
  state = must(setAvNote(state, 'river-lodge-soundbar', 'Left, he said "ok"'));
  state = must(setAvNote(state, 'river-rec-media', '=1+1'));
  state = must(setAvNote(state, 'river-lodge-mesh', '+1+1'));
  state = must(setAvNote(state, 'river-rec-mesh', '-1+1'));
  state = must(setAvNote(state, 'ranch-main-mesh', '@SUM(A1)'));
  state = must(setAvNote(state, 'ranch-living-audio', '=cmd, "go"'));
  const csv = exportAvCsv(state, { todayIso: TODAY, hideLindon: true });
  assert.equal(csv.includes('\r\n'), true);
  assert.equal(csv.endsWith('\r\n'), true);
  assert.ok(csv.includes(AV_SECURITY_REMINDER));
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\r\n')[0] ?? '';
  assert.equal(header.split(',').length, 11);
  assert.match(csv, /"Left, he said ""ok"""/);
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+1\+1/);
  assert.match(csv, /'-1\+1/);
  assert.match(csv, /'@SUM\(A1\)/);
  assert.match(csv, /"'=cmd, ""go"""/);
});

test('the desk renders for the owner and hides Lindon for a partner', () => {
  assert.match(UI, /export type AvNetworkDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function AvNetworkDesk\(\{ hideLindon = false, todayIso \}: AvNetworkDeskProps\)/);
  assert.match(UI, /data-bot="av-network-desk"/);
  assert.match(UI, /Verify Today/);
  assert.match(UI, /Guest-Mode Signout/);
  assert.match(UI, /Copy Checklist/);
  assert.match(UI, /Export CSV/);
  assert.match(UI, /Export JSON/);
  assert.match(UI, /Reset Visible/);
  assert.match(UI, /Add Device/);

  const owner = renderToStaticMarkup(createElement(AvNetworkDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(AvNetworkDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="av-network-desk"/);
  assert.match(partner, /data-bot="av-network-desk"/);
  assert.ok(owner.includes(AV_SECURITY_REMINDER));
  assert.ok(partner.includes(AV_SECURITY_REMINDER));
  assert.match(owner, /data-partner-view="no"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(owner, /Total Devices/);
  assert.match(owner, /Guest-Mode Reset Needed/);
  assert.match(owner, /Stale (?:&gt;|>)30d/);
  assert.match(owner, /Unverified/);
  assert.match(owner, /Verify Today/);
  assert.match(owner, /Guest-Mode Signout/);
  assert.match(owner, /Measured Mbps/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Primary bedroom TV/);
  assert.match(owner, /Living room TV and streaming remote/);
  assert.match(owner, /Heated Game Garage/);
  assert.match(owner, /Game Room arcade/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Heated Game Garage/);
  assert.match(partner, /Game Room arcade/);
  assert.match(partner, /Detached Casita/);
  assert.doesNotMatch(partner, /Lindon/);
  assert.doesNotMatch(partner, /lindon/);
  assert.doesNotMatch(partner, /Primary bedroom/);
  assert.doesNotMatch(partner, /Living room TV/);
  assert.doesNotMatch(partner, /Residential router/);
  assert.doesNotMatch(partner, /value="lindon"/);
  assert.doesNotMatch(owner, /fenced yard|pool table|barrel sauna|septic|EV charger|riverfront|hot tub/i);
  assert.doesNotMatch(partner, /fenced yard|pool table|barrel sauna|septic|EV charger|riverfront|hot tub/i);
  assert.doesNotMatch(owner, /\d+(?:\.\d+)?\s*Mbps/);
  assert.doesNotMatch(partner, /\d+(?:\.\d+)?\s*Mbps/);
  assert.equal(owner.match(/data-bot="av-device-/g)?.length, AV_STARTER_SLOTS.length);
  assert.equal(
    partner.match(/data-bot="av-device-/g)?.length,
    AV_STARTER_SLOTS.filter((slot) => slot.house !== 'lindon').length,
  );
  assert.equal(owner.match(/data-readiness="unverified"/g)?.length, AV_STARTER_SLOTS.length);
  assert.doesNotMatch(owner, /data-readiness="ready"|data-readiness="stale"|data-readiness="reset_needed"/);
  assert.doesNotMatch(partner, /data-turnover-house="lindon"/);
  assert.match(owner, /data-turnover-house="lindon"/);
});
