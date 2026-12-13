import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { defaultGovernanceState } from '../../../functions/_lib/muse/governance.ts';
import {
  FEATURE_BOARD,
  INDEPENDENT_DESK_FEATURES,
  MASTER_CONTROL_FEATURE_ID,
  boardCounts,
  canOpenFeatureBoard,
  choosePublicFlags,
  confirmFeature,
  countsLine,
  fetchPublicFeatureFlags,
  interpretPublicPayload,
  nextSwitchIndex,
  postFeatureToggle,
  publicFlagOn,
  statusLabel,
} from './owner-feature-board.ts';

test('the board is the 24 governed modules, with guest and owner labels and no vendor audience', () => {
  const modules = defaultGovernanceState().modules;
  assert.equal(FEATURE_BOARD.length, 24);
  assert.equal(modules.length, 24);
  assert.deepEqual(
    FEATURE_BOARD.map((row) => row.id),
    modules.map((row) => row.id),
  );
  assert.deepEqual(
    FEATURE_BOARD.map((row) => row.label),
    modules.map((row) => row.name),
  );
  const guest = FEATURE_BOARD.filter((row) => row.audience === 'guest');
  const owner = FEATURE_BOARD.filter((row) => row.audience === 'owner');
  assert.equal(guest.length, 17);
  assert.equal(owner.length, 7);
  assert.equal(FEATURE_BOARD.some((row) => (row.audience as string) === 'vendor'), false);
  assert.equal(FEATURE_BOARD.every((row) => row.reachesGuest !== true || row.audience === 'owner'), true);
  assert.equal(INDEPENDENT_DESK_FEATURES.includes(MASTER_CONTROL_FEATURE_ID as never), false);
  for (const id of INDEPENDENT_DESK_FEATURES) {
    assert.equal(FEATURE_BOARD.find((row) => row.id === id)?.audience, 'owner');
  }
});

test('public confirmation is on only for a ready true flag', () => {
  assert.equal(confirmFeature({ phase: 'pending' }, 'spatial-3d-tour'), 'pending');
  assert.equal(statusLabel('pending'), 'Pending');
  assert.equal(confirmFeature({ phase: 'unconfirmed' }, 'spatial-3d-tour'), 'unconfirmed');
  assert.equal(statusLabel('unconfirmed'), 'Unconfirmed');
  assert.equal(statusLabel('live'), 'On');
  assert.equal(statusLabel('off'), 'Off');

  const failed = interpretPublicPayload(503, { ok: true, version: 4, liveFlags: { 'spatial-3d-tour': true } });
  assert.equal(confirmFeature(failed, 'spatial-3d-tour'), 'unconfirmed');
  const dishonest = interpretPublicPayload(200, { ok: false, version: 0, liveFlags: { 'spatial-3d-tour': true } });
  assert.equal(confirmFeature(dishonest, 'spatial-3d-tour'), 'unconfirmed');
  const coerced = interpretPublicPayload(200, { ok: true, version: 2, liveFlags: { 'spatial-3d-tour': 'true' } });
  assert.equal(confirmFeature(coerced, 'spatial-3d-tour'), 'unconfirmed');
  const missing = interpretPublicPayload(200, { ok: true, version: 2, liveFlags: {} });
  assert.equal(confirmFeature(missing, 'spatial-3d-tour'), 'unconfirmed');
  const ready = interpretPublicPayload(200, {
    ok: true,
    version: 2,
    liveFlags: { 'spatial-3d-tour': true, 'guest-pwa-side-2': false },
  });
  assert.equal(confirmFeature(ready, 'spatial-3d-tour'), 'live');
  assert.equal(confirmFeature(ready, 'guest-pwa-side-2'), 'off');

  const counts = boardCounts(
    ['live', 'off', 'pending', 'unconfirmed'],
    ['guest', 'guest', 'owner', 'owner'],
  );
  assert.equal(counts.live, 1);
  assert.equal(countsLine(counts).includes('1 on'), true);
  assert.equal(countsLine(counts).includes('2 guest'), true);
  assert.equal(countsLine(counts).includes('2 owner'), true);
});

test('the public read bypasses cache and a thrown or failed response is not on', async () => {
  let init: RequestInit | undefined;
  let url = '';
  const thrown = await fetchPublicFeatureFlags(async () => {
    throw new Error('offline');
  });
  assert.equal(confirmFeature(thrown, 'master-control-side-1'), 'unconfirmed');

  const bad = await fetchPublicFeatureFlags(async (input, options) => {
    url = String(input);
    init = options;
    return new Response(JSON.stringify({ ok: false, version: 1, liveFlags: { 'master-control-side-1': true } }), { status: 200 });
  }, 99);
  assert.equal(bad.phase, 'unconfirmed');
  assert.equal(url, '/api/public/site-control?fresh=99');
  assert.equal(init?.cache, 'no-store');
  assert.equal(publicFlagOn(null, 'master-control-side-1'), false);
  const chosen = choosePublicFlags({ ok: false, version: 9, liveFlags: { 'master-control-side-1': true } }, null);
  assert.equal(publicFlagOn(chosen, 'master-control-side-1'), false);
  const newerBoard = choosePublicFlags(
    { ok: true, version: 2, liveFlags: { 'master-control-side-1': true } },
    { version: 4, liveFlags: { 'master-control-side-1': false } },
  );
  assert.equal(publicFlagOn(newerBoard, 'master-control-side-1'), false);
});

test('a toggle post sends one feature and does not treat the save body as on', async () => {
  let sent: { url?: string; init?: RequestInit } = {};
  const saved = await postFeatureToggle(
    async (input, init) => {
      sent = { url: String(input), init };
      return new Response(JSON.stringify({ ok: true, version: 8, confirmation: 'live', storedEnabled: true, actor: 'muse' }), {
        status: 200,
      });
    },
    { id: 'spatial-3d-tour', enabled: true, expectedVersion: 7 },
  );
  assert.deepEqual(saved, { ok: true, version: 8 });
  const headers = new Headers(sent.init?.headers);
  assert.equal(headers.get('Authorization'), null);
  assert.equal(sent.init?.cache, 'no-store');
  assert.equal(sent.url, '/api/platform/features');
  const body = JSON.parse(String(sent.init?.body)) as Record<string, unknown>;
  assert.deepEqual(body, { id: 'spatial-3d-tour', enabled: true, expectedVersion: 7 });
  assert.equal(nextSwitchIndex(0, 24, 'ArrowDown'), 1);
  assert.equal(nextSwitchIndex(0, 24, 'ArrowUp'), 23);
  assert.equal(nextSwitchIndex(-1, 24, 'Home'), 0);
  assert.equal(nextSwitchIndex(-1, 24, 'ArrowDown'), null);
});

test('the board opens for a verified host admin and stays shut for everyone else', () => {
  assert.equal(canOpenFeatureBoard({ known: true, role: 'admin', readOnly: false }), true);
  assert.equal(canOpenFeatureBoard({ known: false, role: 'admin', readOnly: false }), false);
  assert.equal(canOpenFeatureBoard({ known: true, role: 'admin', readOnly: true }), false);
  assert.equal(canOpenFeatureBoard({ known: true, role: 'owner', readOnly: true }), false);
  assert.equal(canOpenFeatureBoard({ known: true, role: 'owner', readOnly: false }), false);
  assert.equal(canOpenFeatureBoard({ known: true, role: 'vendor', readOnly: false }), false);
  assert.equal(canOpenFeatureBoard({ known: true, role: 'cleaner', readOnly: false }), false);
  assert.equal(canOpenFeatureBoard(null), false);
});

test('the agents route mounts the board without a feature gate and keeps the other desks independent', () => {
  const board = readFileSync('src/components/OwnerFeatureBoard.tsx', 'utf8');
  const hub = readFileSync('src/components/AgentsHub.tsx', 'utf8');
  const app = readFileSync('src/App.tsx', 'utf8');
  const route = readFileSync('functions/api/platform/features.ts', 'utf8');
  const guards = readFileSync('scripts/check-route-guards.cjs', 'utf8');

  assert.match(board, /prefers-reduced-motion:\s*reduce/);
  assert.match(board, /role="switch"/);
  assert.match(board, /fetchPublicFeatureFlags/);
  assert.match(board, /data-bot="feature-board-refresh"/);
  assert.match(board, /data-bot="feature-board-counts"/);
  assert.match(board, /data-bot="feature-board-error"/);
  assert.equal(board.includes('MUSE_BOT_SECRET'), false);
  assert.equal(board.includes('AMANDA_BOT_SECRET'), false);
  assert.equal(board.includes('Authorization'), false);
  assert.equal(board.includes('feature-filter-vendor'), false);

  assert.match(app, /viewer=\{viewer\}/);
  assert.match(hub, /import\('\.\/OwnerFeatureBoard'\)/);
  assert.match(hub, /canOpenFeatureBoard\(viewer\)/);
  assert.match(hub, /publicFlagOn\(publicFlags, 'master-control-side-1'\)/);
  assert.match(hub, /data-bot="owner-ops-studios"/);
  assert.equal(hub.includes('featuresOnly={'), false);
  for (const id of INDEPENDENT_DESK_FEATURES) {
    assert.match(hub, new RegExp(`publicFlagOn\\(flags, '${id}'\\)`));
  }
  const at = hub.indexOf('<OwnerFeatureBoard');
  const pre = hub.slice(Math.max(0, at - 500), at);
  assert.match(pre, /showFeatureBoard/);
  assert.equal(pre.includes('publicFlagOn'), false);
  assert.equal(pre.includes('master-control'), false);

  assert.match(guards, /'platform\/features\.ts'/);
  assert.ok(route.indexOf('hostOnly(') < route.indexOf('runGovernanceAction('));
  assert.equal(route.includes('set_loop_control'), false);
  assert.equal(route.includes('trigger_deploy'), false);
  assert.equal(route.includes('MUSE_BOT_SECRET'), false);
  assert.equal(route.includes('AMANDA_BOT_SECRET'), false);
  assert.match(route, /actor: 'host'/);
  assert.match(route, /confirmation: 'pending'/);
});
