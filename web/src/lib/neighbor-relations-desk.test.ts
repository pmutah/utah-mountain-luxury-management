import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { NeighborRelationsDesk } from '../components/NeighborRelationsDesk.tsx';
import { quietHoursSentence } from './house-rules.ts';
import {
  BRIEF_FOOTER,
  HOUSE_CONTEXT,
  HOUSE_LABEL,
  NEIGHBOR_CADENCE_DAYS,
  NEIGHBOR_CATEGORIES,
  NEIGHBOR_CHECKPOINTS,
  NEIGHBOR_DUE_SOON_DAYS,
  NEIGHBOR_STORAGE_KEY,
  checkNeighborCheckpoint,
  deleteNeighborAdvisory,
  escapeNeighborCsvCell,
  evaluateNeighborCheckpoint,
  exportNeighborCsv,
  exportNeighborJson,
  formatNeighborBriefText,
  isNeighborIso,
  listNeighborAdvisories,
  listNeighborCheckpoints,
  loadNeighborRelations,
  logNeighborAdvisory,
  neighborDeskLead,
  neighborTiming,
  neighborhoodFocus,
  nextNeighborDueIso,
  resetVisibleNeighbor,
  resolveNeighborToday,
  sanitizeNeighborState,
  saveNeighborRelations,
  scrubNeighborText,
  starterNeighborState,
  summarizeNeighbor,
  visibleNeighborHouses,
  type NeighborState,
  type NeighborStore,
  type NeighborWriteResult,
} from './neighbor-relations-desk.ts';

const LIB = readFileSync(new URL('./neighbor-relations-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/NeighborRelationsDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const STREET = /\b\d{1,5}\s+(?:North|South|East|West|N|S|E|W)?\s*[A-Z][a-z]+\s+(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Way|Boulevard|Blvd)\b/;

function memoryStore(initial?: string | null): NeighborStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (typeof initial === 'string') data.set(NEIGHBOR_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(NEIGHBOR_STORAGE_KEY) ? (data.get(NEIGHBOR_STORAGE_KEY) ?? null) : null;
    },
  };
}

function shift(iso: string, delta: number): string {
  const parts = iso.split('-').map((part) => Number(part));
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

function must(result: NeighborWriteResult): Extract<NeighborWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return [
    HOUSE_CONTEXT[house],
    ...NEIGHBOR_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone} ${row.label} ${row.notes}`),
  ].join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; advisories: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string }>;
    advisories: Array<{ house?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon'),
    advisories: parsed.advisories.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unverified and the advisory log is empty', () => {
  assert.equal(NEIGHBOR_STORAGE_KEY, 'uml-neighbor-relations-v1');
  assert.equal(NEIGHBOR_CHECKPOINTS.length, 15);
  assert.match(LIB, /quietHoursSentence/);
  assert.match(LIB, /from '\.\/house-rules'/);
  const fresh = starterNeighborState();
  assert.deepEqual(fresh.advisories, []);
  assert.equal(fresh.checkpoints.length, NEIGHBOR_CHECKPOINTS.length);
  const published = [
    ...NEIGHBOR_CHECKPOINTS.map((row) => `${row.zone} ${row.label}`),
    ...Object.values(HOUSE_CONTEXT),
    neighborDeskLead(false),
    neighborDeskLead(true),
    BRIEF_FOOTER,
  ].join('\n');
  for (const row of NEIGHBOR_CHECKPOINTS) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(evaluateNeighborCheckpoint(row, TODAY), 'unverified');
    assert.equal(neighborTiming(row, TODAY).nextDueIso, null);
    const blob = `${row.zone} ${row.label}`;
    assert.equal(PHONE.test(blob), false);
    assert.equal(/@/.test(blob), false);
    assert.equal(/\$\d/.test(blob), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
  }
  assert.equal(PHONE.test(published), false);
  assert.equal(/@/.test(published), false);
  assert.equal(/\$\d/.test(published), false);
  assert.equal(/\bHOA\b/i.test(published), false);
  assert.equal(/\bfees?\b/i.test(published), false);
  assert.equal(/\bfines?\b/i.test(published), false);
  assert.equal(STREET.test(published), false);
  assert.equal(/\b(?:Mr|Mrs|Ms)\.?\s+[A-Z]/.test(published), false);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(DESK, /50\s*\/\s*50/);
  assert.doesNotMatch(DESK, /partner contribution/i);
  assert.doesNotMatch(LIB, /\bHOA\b/);
  assert.doesNotMatch(LIB, /\bfees?\b/i);
  assert.doesNotMatch(LIB, /\bfines?\b/i);
  assert.doesNotMatch(neighborDeskLead(true), /lindon/i);
  assert.match(neighborDeskLead(false), /Lindon House/);
  const empty = loadNeighborRelations(memoryStore());
  assert.equal(empty.advisories.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
});

test('River checkpoints keep the canyon hot tub and barrel sauna and omit a fenced yard', () => {
  const river = houseText('river');
  assert.match(river, /Vivian Park/);
  assert.match(river, /Provo Canyon/);
  assert.match(river, /trailhead/i);
  assert.match(river, /dark-sky/i);
  assert.match(river, /downward/i);
  assert.match(river, /wildlife/i);
  assert.match(river, /canyon plow/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.equal(river.includes(quietHoursSentence('river')), true);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade/i);
  assert.doesNotMatch(river, /pergola|casita|lindon/i);
  assert.equal(NEIGHBOR_CHECKPOINTS.filter((row) => row.house === 'river').length, 5);
  for (const category of NEIGHBOR_CATEGORIES) {
    assert.equal(NEIGHBOR_CHECKPOINTS.filter((row) => row.house === 'river' && row.category === category).length, 1);
  }
  const brief = formatNeighborBriefText(starterNeighborState(), { todayIso: TODAY, house: 'river' });
  assert.match(brief, /Good-Neighbor Stewardship Brief/);
  assert.match(brief, /hot tub/i);
  assert.match(brief, /barrel sauna/i);
  assert.match(brief, /canyon plow/i);
  assert.doesNotMatch(brief, /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(brief, /lindon/i);
});

test('Ranch checkpoints keep the pergola hot tub, casita, and fenced yard', () => {
  const ranch = houseText('ranch');
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /mailbox/i);
  assert.match(ranch, /cul-de-sac/i);
  assert.match(ranch, /inward/i);
  assert.match(ranch, /curbside/i);
  assert.match(ranch, /foothill/i);
  assert.equal(ranch.includes(quietHoursSentence('ranch')), true);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|septic|ev charger|riverbank|lindon/i);
  assert.equal(NEIGHBOR_CHECKPOINTS.filter((row) => row.house === 'ranch').length, 5);
  for (const category of NEIGHBOR_CATEGORIES) {
    assert.equal(NEIGHBOR_CHECKPOINTS.filter((row) => row.house === 'ranch' && row.category === category).length, 1);
  }
  const brief = formatNeighborBriefText(starterNeighborState(), { todayIso: TODAY, house: 'ranch' });
  assert.match(brief, /pergola hot tub/i);
  assert.match(brief, /detached casita/i);
  assert.match(brief, /fenced yard/i);
  assert.doesNotMatch(brief, /barrel sauna|\bsauna\b|septic|ev charger|riverbank/i);
  assert.doesNotMatch(brief, /lindon/i);
});

test('Lindon checkpoints keep the covered porch and fenced yard and omit a hot tub', () => {
  const lindon = houseText('lindon');
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /front walkway/i);
  assert.match(lindon, /residential driveway/i);
  assert.match(lindon, /curbside/i);
  assert.match(lindon, /downward/i);
  assert.equal(lindon.includes(quietHoursSentence('lindon')), true);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|game room|septic|ev charger|pergola|casita/i);
  assert.equal(HOUSE_LABEL.lindon, 'Lindon House');
  assert.equal(NEIGHBOR_CHECKPOINTS.filter((row) => row.house === 'lindon').length, 5);
  const brief = formatNeighborBriefText(starterNeighborState(), { todayIso: TODAY, house: 'lindon' });
  assert.match(brief, /Lindon House/);
  assert.match(brief, /covered porch/i);
  assert.match(brief, /fenced yard/i);
  assert.match(brief, /front walkway/i);
  assert.doesNotMatch(brief, /hot tub|\bsauna\b|game room|septic|ev charger/i);
});

test('UTC cadence and seasonal focus are deterministic', () => {
  assert.equal(isNeighborIso('2024-02-29'), true);
  assert.equal(isNeighborIso('2025-02-29'), false);
  assert.equal(isNeighborIso('2026-04-31'), false);
  assert.equal(nextNeighborDueIso('2024-02-01', 30), '2024-03-02');
  assert.equal(nextNeighborDueIso('2025-02-01', 30), '2025-03-03');
  assert.equal(nextNeighborDueIso('2024-02-01', 30), shift('2024-02-01', 30));
  assert.equal(nextNeighborDueIso('2025-02-01', 30), shift('2025-02-01', 30));
  assert.equal(nextNeighborDueIso('2026-06-15', 30), '2026-07-15');
  assert.equal(nextNeighborDueIso('2026-06-15', 90), '2026-09-13');
  assert.equal(nextNeighborDueIso('2026-01-31', 1), '2026-02-01');
  assert.equal(nextNeighborDueIso('2026-12-31', 1), '2027-01-01');
  assert.equal(nextNeighborDueIso(null, 30), null);
  assert.equal(resolveNeighborToday('not-a-day', new Date(Date.UTC(2026, 0, 5))), '2026-01-05');
  assert.equal(neighborhoodFocus('2026-01-15'), 'winter_plow_and_walkways');
  assert.equal(neighborhoodFocus('2026-03-31'), 'winter_plow_and_walkways');
  assert.equal(neighborhoodFocus('2026-04-01'), 'spring_curb_cleanup');
  assert.equal(neighborhoodFocus('2026-05-31'), 'spring_curb_cleanup');
  assert.equal(neighborhoodFocus('2026-06-01'), 'summer_parking_and_dusk');
  assert.equal(neighborhoodFocus('2026-08-31'), 'summer_parking_and_dusk');
  assert.equal(neighborhoodFocus('2026-09-01'), 'autumn_leaf_and_holiday');
  assert.equal(neighborhoodFocus('2026-11-30'), 'autumn_leaf_and_holiday');
  assert.equal(neighborhoodFocus('2026-12-01'), 'winter_plow_and_walkways');
  assert.equal(neighborhoodFocus('2026-12-12'), 'winter_plow_and_walkways');
  const cadence = NEIGHBOR_CADENCE_DAYS.parking_driveway_courtesy;
  assert.equal(cadence, 30);
  assert.equal(NEIGHBOR_CADENCE_DAYS.exterior_lighting_glare, 90);
  assert.ok(cadence > NEIGHBOR_DUE_SOON_DAYS);
  assert.equal(evaluateNeighborCheckpoint({ lastCheckedIso: null, cadenceDays: cadence }, TODAY), 'unverified');
  assert.equal(evaluateNeighborCheckpoint({ lastCheckedIso: TODAY, cadenceDays: cadence }, TODAY), 'current');
  assert.equal(
    evaluateNeighborCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence - NEIGHBOR_DUE_SOON_DAYS - 1)), cadenceDays: cadence }, TODAY),
    'current',
  );
  assert.equal(
    evaluateNeighborCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence - NEIGHBOR_DUE_SOON_DAYS)), cadenceDays: cadence }, TODAY),
    'due_soon',
  );
  assert.equal(evaluateNeighborCheckpoint({ lastCheckedIso: shift(TODAY, -cadence), cadenceDays: cadence }, TODAY), 'due_soon');
  assert.equal(
    evaluateNeighborCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence }, TODAY),
    'overdue',
  );
  const lighting = NEIGHBOR_CADENCE_DAYS.exterior_lighting_glare;
  let state = starterNeighborState({ todayIso: TODAY });
  state = must(
    checkNeighborCheckpoint(state, 'river:parking_driveway_courtesy:canyon-shoulders', { checkedIso: TODAY }, { todayIso: TODAY }),
  ).state;
  state = must(
    checkNeighborCheckpoint(
      state,
      'river:trash_curb_etiquette:wildlife-bins',
      { checkedIso: shift(TODAY, -(cadence - NEIGHBOR_DUE_SOON_DAYS)) },
      { todayIso: TODAY },
    ),
  ).state;
  state = must(
    checkNeighborCheckpoint(
      state,
      'river:exterior_lighting_glare:dark-sky',
      { checkedIso: shift(TODAY, -(lighting + 1)) },
      { todayIso: TODAY },
    ),
  ).state;
  const summary = summarizeNeighbor(state, { todayIso: TODAY });
  assert.equal(summary.asOf, TODAY);
  assert.equal(summary.focus, 'summer_parking_and_dusk');
  assert.equal(summary.total, 15);
  assert.equal(summary.current, 1);
  assert.equal(summary.dueSoon, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.unverified, 12);
  assert.equal(summary.advisories, 0);
  const shoulders = listNeighborCheckpoints(state, { todayIso: TODAY }).find(
    (row) => row.id === 'river:parking_driveway_courtesy:canyon-shoulders',
  );
  assert.equal(shoulders?.status, 'current');
  assert.equal(shoulders?.nextDueIso, '2026-07-15');
  const partner = summarizeNeighbor(state, { todayIso: TODAY, hideLindon: true });
  assert.equal(partner.partnerView, true);
  assert.equal(partner.total, 10);
  assert.equal(partner.unverified, 7);
  assert.equal(partner.current, 1);
  assert.equal(partner.dueSoon, 1);
  assert.equal(partner.overdue, 1);
});

test('owners can check items, log advisories, and cannot delete starter checkpoints', () => {
  const opts = { hideLindon: false, todayIso: TODAY };
  const bad = checkNeighborCheckpoint(
    starterNeighborState(),
    'river:parking_driveway_courtesy:canyon-shoulders',
    { checkedIso: '2026-02-31' },
    opts,
  );
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'invalid');
  assert.equal(bad.state.checkpoints.every((row) => row.lastCheckedIso === null), true);
  const checked = must(
    checkNeighborCheckpoint(
      starterNeighborState(),
      'river:parking_driveway_courtesy:canyon-shoulders',
      { checkedIso: TODAY, notes: 'Shoulders were clear' },
      opts,
    ),
  );
  assert.equal(checked.checkpoint?.lastCheckedIso, TODAY);
  assert.equal(checked.checkpoint?.status, 'current');
  assert.equal(checked.checkpoint?.notes, 'Shoulders were clear');
  assert.equal(evaluateNeighborCheckpoint(checked.checkpoint, TODAY), 'current');
  const open = must(
    logNeighborAdvisory(
      checked.state,
      {
        house: 'river',
        category: 'parking_driveway_courtesy',
        status: 'open_followup',
        loggedIso: TODAY,
        summary: 'Asked guests to keep the canyon shoulder clear',
      },
      opts,
    ),
  );
  assert.equal(open.advisory?.id, 'river:advisory-1');
  const sent = must(
    logNeighborAdvisory(
      open.state,
      {
        house: 'ranch',
        category: 'outdoor_space_courtesy',
        status: 'courtesy_sent',
        loggedIso: TODAY,
        summary: 'Pergola conversations stayed inside quiet hours',
      },
      opts,
    ),
  );
  const resolved = must(
    logNeighborAdvisory(
      sent.state,
      {
        house: 'ranch',
        category: 'trash_curb_etiquette',
        status: 'resolved',
        summary: 'Bins were pulled back',
      },
      opts,
    ),
  );
  assert.equal(resolved.advisory?.loggedIso, TODAY);
  const summary = summarizeNeighbor(resolved.state, opts);
  assert.equal(summary.advisories, 3);
  assert.equal(summary.openFollowup, 1);
  assert.equal(summary.courtesySent, 1);
  assert.equal(summary.resolved, 1);
  const protectedRow = deleteNeighborAdvisory(resolved.state, 'river:outdoor_space_courtesy:tub-sauna', opts);
  assert.equal(protectedRow.ok, false);
  if (!protectedRow.ok) assert.equal(protectedRow.reason, 'protected');
  assert.equal(protectedRow.state.checkpoints.length, 15);
  assert.equal(protectedRow.state.advisories.length, 3);
  const removed = must(deleteNeighborAdvisory(resolved.state, 'ranch:advisory-1', opts));
  assert.equal(removed.state.advisories.length, 2);
  assert.equal(removed.state.checkpoints.length, 15);
  assert.equal(removed.state.checkpoints.every((row) => NEIGHBOR_CHECKPOINTS.some((starter) => starter.id === row.id)), true);
  const store = memoryStore();
  saveNeighborRelations(store, removed.state, opts);
  const reloaded = loadNeighborRelations(store, opts);
  assert.equal(reloaded.advisories.length, 2);
  assert.equal(
    reloaded.checkpoints.find((row) => row.id === 'river:parking_driveway_courtesy:canyon-shoulders')?.lastCheckedIso,
    TODAY,
  );
  const reset = resetVisibleNeighbor(reloaded, opts);
  assert.equal(reset.advisories.length, 0);
  assert.equal(reset.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
  assert.equal(reset.checkpoints.length, 15);
});

test('hideLindon omits Lindon from the desk and exports and preserves stored rows', () => {
  const store = memoryStore();
  const ownerOpts = { hideLindon: false, todayIso: '2026-11-02' };
  const seeded = must(
    checkNeighborCheckpoint(
      starterNeighborState(),
      'lindon:snowplow_walkway_access:front-walk',
      { checkedIso: '2026-11-02', notes: 'Front walkway was clear' },
      ownerOpts,
    ),
  );
  const withLog = must(
    logNeighborAdvisory(
      seeded.state,
      {
        house: 'lindon',
        category: 'outdoor_space_courtesy',
        status: 'open_followup',
        loggedIso: '2026-11-02',
        summary: 'Porch gathering ended on time',
      },
      ownerOpts,
    ),
  );
  saveNeighborRelations(store, withLog.state, ownerOpts);
  const raw = store.raw();
  if (raw == null) throw new Error('storage missing');
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<Record<string, unknown>>;
    advisories: Array<Record<string, unknown>>;
  };
  const walk = parsed.checkpoints.find((row) => row.id === 'lindon:snowplow_walkway_access:front-walk');
  const advisory = parsed.advisories.find((row) => row.house === 'lindon');
  if (!walk || !advisory) throw new Error('lindon rows missing');
  walk.witness = 'keep-me';
  advisory.witness = 'keep-log';
  store.setItem(NEIGHBOR_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerOpts = { hideLindon: true, todayIso: '2026-12-12' };
  const partner = loadNeighborRelations(store, partnerOpts);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.advisories.some((row) => row.house === 'lindon'), false);
  assert.deepEqual(visibleNeighborHouses({ hideLindon: true }), ['river', 'ranch']);
  assert.deepEqual(visibleNeighborHouses(true), ['river', 'ranch']);
  const fresh = starterNeighborState();
  const refusedCheck = checkNeighborCheckpoint(
    fresh,
    'lindon:parking_driveway_courtesy:driveway-first',
    { checkedIso: '2026-12-12' },
    partnerOpts,
  );
  const refusedLog = logNeighborAdvisory(
    partner,
    { house: 'lindon', category: 'trash_curb_etiquette', status: 'resolved', summary: 'Pull bins' },
    partnerOpts,
  );
  const refusedDelete = deleteNeighborAdvisory(withLog.state, 'lindon:advisory-1', partnerOpts);
  assert.equal(refusedCheck.ok, false);
  assert.equal(refusedLog.ok, false);
  assert.equal(refusedDelete.ok, false);
  if (!refusedCheck.ok) assert.equal(refusedCheck.reason, 'hidden');
  if (!refusedLog.ok) assert.equal(refusedLog.reason, 'hidden');
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  assert.equal(fresh.checkpoints.find((row) => row.id === 'lindon:parking_driveway_courtesy:driveway-first')?.lastCheckedIso, null);
  assert.equal(refusedCheck.state.checkpoints.some((row) => row.house === 'lindon'), false);
  saveNeighborRelations(store, refusedLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const noted = must(
    logNeighborAdvisory(
      partner,
      {
        house: 'river',
        category: 'parking_driveway_courtesy',
        status: 'courtesy_sent',
        loggedIso: '2026-12-12',
        summary: 'Follow up after the Lindon visit',
      },
      partnerOpts,
    ),
  );
  saveNeighborRelations(store, noted.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const brief = formatNeighborBriefText(noted.state, partnerOpts);
  const csv = exportNeighborCsv(noted.state, partnerOpts);
  const json = exportNeighborJson(noted.state, partnerOpts);
  const listed = listNeighborCheckpoints(noted.state, partnerOpts);
  const logs = listNeighborAdvisories(noted.state, partnerOpts);
  assert.equal(listed.some((row) => row.house === 'lindon'), false);
  assert.equal(logs.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.match(brief, /Follow up after the visit/);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /barrel sauna/i);
  assert.match(brief, /pergola hot tub/i);
  assert.doesNotMatch(brief, /covered porch|front walkway|residential driveway/i);
  assert.doesNotMatch(brief, /Porch gathering ended on time/);
  assert.doesNotMatch(brief, /Front walkway was clear/);
  const ownerBrief = formatNeighborBriefText(withLog.state, { hideLindon: false, todayIso: '2026-11-02' });
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /covered porch/i);
  assert.match(ownerBrief, /Porch gathering ended on time/);
  const blocked = formatNeighborBriefText(starterNeighborState(), { hideLindon: true, house: 'lindon', todayIso: TODAY });
  assert.doesNotMatch(blocked, /lindon/i);
  assert.match(blocked, /No houses are on this desk/);
  assert.equal(JSON.parse(json).checkpoints.length, 10);
  assert.equal(JSON.parse(json).partnerView, true);

  const reset = resetVisibleNeighbor(loadNeighborRelations(store, partnerOpts), partnerOpts);
  saveNeighborRelations(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastCheckedIso: string | null }>;
    advisories: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:parking_driveway_courtesy:canyon-shoulders')?.lastCheckedIso, null);
  assert.equal(afterReset.advisories.some((row) => row.house === 'river'), false);
  assert.equal(afterReset.advisories.some((row) => row.house === 'lindon'), true);
  const ownerAgain = loadNeighborRelations(store, { hideLindon: false, todayIso: '2026-12-12' });
  assert.equal(
    ownerAgain.checkpoints.find((row) => row.id === 'lindon:snowplow_walkway_access:front-walk')?.lastCheckedIso,
    '2026-11-02',
  );
  assert.equal(ownerAgain.advisories.some((row) => row.summary === 'Porch gathering ended on time'), true);
});

test('scrubber removes phones, door codes, lockbox PINs, Wi-Fi passwords, prices, and wrong-house notes', () => {
  const river = scrubNeighborText(
    'Call 801-555-0134 or owner@example.com. Door code is 4488. Lockbox pin 2468. Wi-Fi password CanyonGuest. The amount is $250. Fenced yard, pool table, and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '4488', '2468', 'CanyonGuest', '$250', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  assert.equal(scrubNeighborText('(801) 555-0199', { house: 'ranch' }), '');
  assert.equal(scrubNeighborText('801.555.0100', { house: 'ranch' }), '');
  const priced = scrubNeighborText('USD 40 and 40 dollars', { house: 'river' });
  assert.doesNotMatch(priced, /\d|usd|dollars/i);
  const ranch = scrubNeighborText('The barrel sauna, septic, and EV charger sit on the riverbank.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverbank/i);
  const keptRanch = scrubNeighborText('Sweep the fenced yard and aim the detached casita path lights inward', { house: 'ranch' });
  assert.match(keptRanch, /fenced yard/);
  assert.match(keptRanch, /detached casita/);
  const lindon = scrubNeighborText('Hot tub soak, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|soak|sauna|septic|ev charger|game room/i);
  const keptLindon = scrubNeighborText('Covered porch and fenced yard stayed quiet', { house: 'lindon' });
  assert.match(keptLindon, /covered porch/i);
  assert.match(keptLindon, /fenced yard/i);
  const keptRiver = scrubNeighborText('Hot tub and barrel sauna groups heard the quiet hours', { house: 'river' });
  assert.match(keptRiver, /hot tub/i);
  assert.match(keptRiver, /barrel sauna/i);
  const amenity = logNeighborAdvisory(
    starterNeighborState(),
    { house: 'ranch', category: 'outdoor_space_courtesy', status: 'open_followup', summary: 'barrel sauna' },
    { todayIso: TODAY },
  );
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');
  assert.equal(amenity.state.advisories.length, 0);
  const logged = must(
    logNeighborAdvisory(
      starterNeighborState(),
      {
        house: 'river',
        category: 'trash_curb_etiquette',
        status: 'resolved',
        loggedIso: TODAY,
        summary: 'Door code is 9021. Wi-Fi password LodgeNet. Call 801-555-0199. Bins were secured.',
      },
      { todayIso: TODAY },
    ),
  );
  assert.doesNotMatch(logged.advisory?.summary ?? '', /9021|LodgeNet|801-555-0199/);
  assert.match(logged.advisory?.summary ?? '', /Bins were secured/);
  const emailOnly = must(
    logNeighborAdvisory(
      starterNeighborState(),
      { house: 'ranch', category: 'trash_curb_etiquette', status: 'courtesy_sent', summary: 'host@example.com' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(emailOnly.advisory?.summary, '');
  const brief = formatNeighborBriefText(logged.state, { todayIso: TODAY });
  assert.doesNotMatch(brief, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(brief, /9021|LodgeNet/);
  assert.match(brief, /Bins were secured/);
});

test('CSV neutralizes formula prefixes', () => {
  assert.equal(escapeNeighborCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeNeighborCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeNeighborCsvCell('-1+1'), "'-1+1");
  assert.equal(escapeNeighborCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeNeighborCsvCell('safe, value'), '"safe, value"');
  assert.equal(escapeNeighborCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeNeighborCsvCell('=1,2'), `"'=1,2"`);
  let state: NeighborState = starterNeighborState();
  const prefixes = ['=EQUAL', '+PLUS', '-MINUS', '@AT'];
  for (const summary of prefixes) {
    state = must(
      logNeighborAdvisory(
        state,
        { house: 'river', category: 'trash_curb_etiquette', status: 'open_followup', loggedIso: TODAY, summary },
        { todayIso: TODAY },
      ),
    ).state;
  }
  const csv = exportNeighborCsv(state, { todayIso: TODAY });
  assert.ok(csv.endsWith('\n'));
  assert.match(csv, /'=EQUAL/);
  assert.match(csv, /'\+PLUS/);
  assert.match(csv, /'-MINUS/);
  assert.match(csv, /'@AT/);
  assert.doesNotMatch(csv, /(^|\n)=/);
  assert.doesNotMatch(csv, /(^|\n)\+/);
  assert.doesNotMatch(csv, /(^|\n)-/);
  assert.doesNotMatch(csv, /(^|\n)@/);
  const json = exportNeighborJson(state, { todayIso: TODAY });
  assert.match(json, /=EQUAL/);
  assert.equal(JSON.parse(json).title, 'Good-Neighbor Stewardship Brief');
  assert.equal(JSON.parse(json).advisories.length, 4);
});

test('corrupt localStorage recovers and a partner save leaves the bad payload untouched', () => {
  const store = memoryStore('{not json');
  const recovered = loadNeighborRelations(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.advisories.length, 0);
  assert.equal(recovered.checkpoints.length, NEIGHBOR_CHECKPOINTS.length);
  assert.equal(recovered.checkpoints.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
  const hidden = loadNeighborRelations(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(hidden.checkpoints.length, 10);
  saveNeighborRelations(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveNeighborRelations(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadNeighborRelations(store, { todayIso: TODAY });
  assert.equal(repaired.advisories.length, 0);
  assert.equal(repaired.checkpoints.every((row) => row.lastCheckedIso === null), true);
  store.setItem(NEIGHBOR_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], advisories: [] }));
  const beforeVersion = store.raw();
  saveNeighborRelations(store, starterNeighborState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), beforeVersion);
  const wrongVersion = loadNeighborRelations(store, { todayIso: TODAY });
  assert.equal(wrongVersion.checkpoints.length, NEIGHBOR_CHECKPOINTS.length);
  assert.equal(wrongVersion.advisories.length, 0);
  store.setItem(
    NEIGHBOR_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      checkpoints: [
        {
          id: 'river:trash_curb_etiquette:wildlife-bins',
          house: 'river',
          category: 'trash_curb_etiquette',
          lastCheckedIso: '2026-06-01',
          status: 'current',
          notes: 'Bins secured',
        },
        { id: 'made-up', house: 'river', notes: 'nope' },
      ],
      advisories: [
        { id: 'not-valid', house: 'ranch', summary: 'x' },
        {
          id: 'river:advisory-9',
          house: 'river',
          category: 'trash_curb_etiquette',
          status: 'resolved',
          loggedIso: '2026-06-01',
          summary: 'Neighbor wave',
        },
      ],
    }),
  );
  const partial = loadNeighborRelations(store, { todayIso: TODAY });
  assert.equal(partial.checkpoints.length, 15);
  assert.equal(partial.checkpoints.find((row) => row.id === 'river:trash_curb_etiquette:wildlife-bins')?.lastCheckedIso, '2026-06-01');
  assert.equal(partial.checkpoints.find((row) => row.id === 'river:parking_driveway_courtesy:canyon-shoulders')?.lastCheckedIso, null);
  assert.equal(partial.advisories.length, 1);
  assert.equal(partial.advisories[0]?.summary, 'Neighbor wave');
  const garbage = sanitizeNeighborState({ checkpoints: 'nope', advisories: { bad: true } });
  assert.equal(garbage.checkpoints.length, 15);
  assert.equal(garbage.advisories.length, 0);
  let writes = 0;
  const blocked: NeighborStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      writes += 1;
    },
  };
  assert.equal(loadNeighborRelations(blocked).advisories.length, 0);
  saveNeighborRelations(blocked, starterNeighborState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(writes, 0);
  const full: NeighborStore = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('full');
    },
  };
  assert.doesNotThrow(() => saveNeighborRelations(full, starterNeighborState(), { hideLindon: false, todayIso: TODAY }));
});

test('the desk renders for the owner and a partner session has no Lindon markup', () => {
  assert.match(DESK, /export type NeighborRelationsDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function NeighborRelationsDesk\(\{ hideLindon = false, todayIso \}: NeighborRelationsDeskProps\)/);
  assert.match(DESK, /data-bot="neighbor-relations-desk"/);
  assert.match(DESK, /Check off/);
  assert.match(DESK, /Copy stewardship brief/);
  assert.match(DESK, /Delete advisory/);
  assert.match(DESK, /Reset visible/);
  const owner = renderToStaticMarkup(createElement(NeighborRelationsDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(NeighborRelationsDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const summer = renderToStaticMarkup(createElement(NeighborRelationsDesk, { hideLindon: true, todayIso: '2026-07-04' }));
  const visible = NEIGHBOR_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="neighbor-relations-desk"/);
  assert.match(owner, /data-storage-key="uml-neighbor-relations-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-today="2026-12-12"/);
  assert.match(owner, /data-focus="winter_plow_and_walkways"/);
  assert.match(owner, /Winter plow and walkways/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /front walkway/i);
  assert.match(owner, /residential driveway/i);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /pergola hot tub/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /Check off/);
  assert.match(owner, /Copy stewardship brief/);
  assert.match(owner, /No neighborhood advisories recorded yet/);
  assert.match(owner, /data-bot="neighbor-house-lindon"/);
  assert.match(owner, /data-status="unverified"/);
  assert.doesNotMatch(owner, /data-status="current"/);
  assert.match(owner, new RegExp(`data-bot="neighbor-kpi-total"[^>]*data-count="${NEIGHBOR_CHECKPOINTS.length}"`));
  assert.match(owner, new RegExp(`data-bot="neighbor-kpi-unverified"[^>]*data-count="${NEIGHBOR_CHECKPOINTS.length}"`));
  assert.match(partner, /data-bot="neighbor-relations-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-focus="winter_plow_and_walkways"/);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /hot tub/i);
  assert.match(partner, /pergola hot tub/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /fenced yard/i);
  assert.match(partner, /Copy stewardship brief/);
  assert.match(partner, new RegExp(`data-bot="neighbor-kpi-unverified"[^>]*data-count="${visible}"`));
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /front walkway/i);
  assert.doesNotMatch(partner, /residential driveway/i);
  assert.doesNotMatch(partner, /game room|ev charger|septic/i);
  assert.equal(partner.includes('data-bot="neighbor-house-lindon"'), false);
  assert.match(summer, /data-focus="summer_parking_and_dusk"/);
  assert.match(summer, /Summer parking and dusk/);
  assert.doesNotMatch(summer, /lindon/i);
});

test('category filters narrow the sheet and partner JSON stays a valid brief', () => {
  const outdoor = listNeighborCheckpoints(starterNeighborState(), { category: 'outdoor_space_courtesy', todayIso: TODAY });
  assert.equal(outdoor.length, 3);
  assert.equal(outdoor.every((row) => row.category === 'outdoor_space_courtesy'), true);
  const partnerOutdoor = listNeighborCheckpoints(starterNeighborState(), {
    hideLindon: true,
    category: 'outdoor_space_courtesy',
    todayIso: TODAY,
  });
  assert.equal(partnerOutdoor.length, 2);
  assert.equal(partnerOutdoor.some((row) => row.house === 'lindon'), false);
  const summary = summarizeNeighbor(starterNeighborState(), {
    category: 'snowplow_walkway_access',
    hideLindon: true,
    todayIso: '2026-01-15',
  });
  assert.equal(summary.total, 2);
  assert.equal(summary.unverified, 2);
  assert.equal(summary.focus, 'winter_plow_and_walkways');
  assert.equal(summary.partnerView, true);
  const partnerJson = exportNeighborJson(starterNeighborState(), { hideLindon: true, todayIso: '2026-04-10' });
  assert.doesNotMatch(partnerJson, /lindon/i);
  const partnerParsed = JSON.parse(partnerJson) as {
    title: string;
    focus: string;
    checkpoints: Array<{ house: string; status: string; lastCheckedIso: string | null }>;
    advisories: unknown[];
    partnerView: boolean;
  };
  assert.equal(partnerParsed.title, 'Good-Neighbor Stewardship Brief');
  assert.equal(partnerParsed.focus, 'spring_curb_cleanup');
  assert.equal(partnerParsed.partnerView, true);
  assert.equal(partnerParsed.checkpoints.length, 10);
  assert.equal(partnerParsed.advisories.length, 0);
  assert.equal(partnerParsed.checkpoints.every((row) => row.status === 'unverified' && row.lastCheckedIso === null), true);
  assert.equal(partnerParsed.checkpoints.some((row) => row.house === 'lindon'), false);
  const ownerJson = exportNeighborJson(starterNeighborState(), { todayIso: '2026-10-15' });
  const ownerParsed = JSON.parse(ownerJson) as { focus: string; checkpoints: unknown[] };
  assert.equal(ownerParsed.focus, 'autumn_leaf_and_holiday');
  assert.equal(ownerParsed.checkpoints.length, 15);
  assert.match(ownerJson, /Lindon House/);
  const spring = formatNeighborBriefText(starterNeighborState(), { hideLindon: true, todayIso: '2026-05-01' });
  assert.match(spring, /Spring curb cleanup/);
  assert.match(spring, /Good-Neighbor Stewardship Brief/);
  assert.doesNotMatch(spring, /lindon/i);
});
