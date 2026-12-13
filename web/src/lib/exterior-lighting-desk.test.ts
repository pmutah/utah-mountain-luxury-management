import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ExteriorLightingDesk } from '../components/ExteriorLightingDesk.tsx';
import { SLEEPS } from './house-stay.ts';
import {
  DARK_SKY_NOTICE,
  DUSK_SEASONS,
  HOUSE_CONTEXT,
  LIGHTING_BRIEF_TITLE,
  LIGHTING_CATEGORIES,
  LIGHTING_DUE_SOON_DAYS,
  LIGHTING_FIXTURES,
  LIGHTING_HOUSES,
  LIGHTING_STORAGE_KEY,
  LIGHTING_WALK_RESULTS,
  addLightingDays,
  addLightingFixture,
  deleteLightingFixture,
  deleteLightingLog,
  duskSeasonCue,
  escapeLightingCsvCell,
  evaluateLightingFixture,
  exportLightingCsv,
  exportLightingJson,
  exteriorLightingDeskLead,
  formatLightingBrief,
  isLightingIso,
  lightingAmenityForbidden,
  lightingCategoriesForHouse,
  lightingTiming,
  listLightingAlerts,
  listLightingFixtures,
  listLightingLogs,
  loadLightingDesk,
  nextDueIso,
  recordLightingWalk,
  resetVisibleLighting,
  resolveLightingToday,
  saveLightingDesk,
  scrubLightingText,
  starterLightingState,
  summarizeLighting,
  visibleLightingHouses,
  type LightingCategory,
  type LightingHouseId,
  type LightingState,
  type LightingStore,
  type LightingWalkResult,
  type LightingWriteResult,
} from './exterior-lighting-desk.ts';

const LIB = readFileSync(new URL('./exterior-lighting-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/ExteriorLightingDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(initial?: string): LightingStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(LIGHTING_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(LIGHTING_STORAGE_KEY) ? (data.get(LIGHTING_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: LightingWriteResult): Extract<LightingWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function fixtureId(house: LightingHouseId, category: LightingCategory, slug?: string): string {
  const row = LIGHTING_FIXTURES.find(
    (item) => item.house === house && item.category === category && (slug == null || item.id.endsWith(`:${slug}`)),
  );
  if (!row) throw new Error(`missing ${house} ${category} ${slug ?? ''}`);
  return row.id;
}

function houseText(house: LightingHouseId): string {
  return [HOUSE_CONTEXT[house], ...LIGHTING_FIXTURES.filter((row) => row.house === house).map((row) => `${row.area} ${row.label}`)].join(
    '\n',
  );
}

function lindonSlice(raw: string): { fixtures: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as {
    fixtures: Array<{ house?: string; id?: string }>;
    logs: Array<{ house?: string; id?: string }>;
  };
  return {
    fixtures: parsed.fixtures.filter((row) => row.house === 'lindon' || (row.id ?? '').startsWith('lindon:') || (row.id ?? '').startsWith('custom:lindon:')),
    logs: parsed.logs.filter((row) => row.house === 'lindon' || (row.id ?? '').startsWith('lindon:')),
  };
}

test('starter fixtures are unverified, the service log is empty, and nothing is invented', () => {
  assert.equal(LIGHTING_STORAGE_KEY, 'uml-exterior-lighting-v1');
  assert.equal(LIGHTING_BRIEF_TITLE, 'Exterior Lighting & Night-Arrival Brief');
  assert.deepEqual(LIGHTING_CATEGORIES, [
    'entry_keypad_illumination',
    'driveway_garage_floods',
    'step_walkway_path_lights',
    'outdoor_amenity_lighting',
    'dusk_dawn_timers_photocells',
  ]);
  assert.deepEqual(LIGHTING_WALK_RESULTS, ['working', 'bulb_out', 'replaced']);
  assert.deepEqual(DUSK_SEASONS, ['early_dusk_winter', 'spring_shift', 'late_sunset_summer', 'autumn_dusk_prep']);
  assert.equal(LIGHTING_FIXTURES.length, 17);
  assert.match(DARK_SKY_NOTICE, /shielded downward/);
  assert.match(DARK_SKY_NOTICE, /photocells/);
  assert.doesNotMatch(DARK_SKY_NOTICE, /lindon/i);

  const fresh = starterLightingState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.fixtures.length, 17);
  for (const row of LIGHTING_FIXTURES) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(evaluateLightingFixture(row, TODAY), 'unverified');
    assert.equal(nextDueIso(row.lastCheckedIso, row.cadenceDays), null);
    assert.equal(PHONE.test(`${row.area} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.area} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(row.label), false);
  }
  const summary = summarizeLighting(fresh, { todayIso: TODAY });
  assert.equal(summary.unverified, 17);
  assert.equal(summary.working, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.bulbOut, 0);
  assert.equal(summary.total, 17);
  assert.equal(summary.season, 'late_sunset_summer');
  assert.equal(listLightingLogs(fresh, { todayIso: TODAY }).length, 0);
  assert.equal(listLightingAlerts(fresh, { todayIso: TODAY }).length, 0);
  const brief = formatLightingBrief(fresh, { todayIso: TODAY });
  const partnerBrief = formatLightingBrief(fresh, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Exterior Lighting & Night-Arrival Brief/);
  assert.match(brief, /shielded downward/);
  assert.match(brief, /Bulb and fixture service log is empty/);
  assert.match(partnerBrief, /shielded downward/);
  assert.match(partnerBrief, /Bulb and fixture service log is empty/);
  const parsed = JSON.parse(exportLightingJson(fresh, { todayIso: TODAY })) as {
    storageKey: string;
    title: string;
    darkSkyNotice: string;
    logs: unknown[];
    summary: { unverified: number; season: string };
  };
  assert.equal(parsed.storageKey, LIGHTING_STORAGE_KEY);
  assert.equal(parsed.title, LIGHTING_BRIEF_TITLE);
  assert.equal(parsed.darkSkyNotice, DARK_SKY_NOTICE);
  assert.equal(parsed.logs.length, 0);
  assert.equal(parsed.summary.unverified, 17);
  assert.equal(parsed.summary.season, 'late_sunset_summer');
  assert.match(exportLightingCsv(fresh, { todayIso: TODAY }), /shielded downward/);
  const empty = loadLightingDesk(memoryStore(), { todayIso: TODAY });
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.fixtures.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
  assert.doesNotMatch(LIB + DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB + DESK, /\$\d/);
  assert.doesNotMatch(LIB + DESK, /\b(?:philips|feit|cree|sylvania|lutron)\b|\blumens?\b|\bwattage\b|\bwatts?\b/i);
  assert.doesNotMatch(LIB + DESK, /50\s*\/\s*50|partner contribution|equity split/i);
});

test('house zones keep heated game garage, pergola hot tub, and covered porch on the right houses', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.deepEqual(LIGHTING_HOUSES, ['river', 'ranch', 'lindon']);
  assert.equal(LIGHTING_FIXTURES.filter((row) => row.house === 'river').length, 7);
  assert.equal(LIGHTING_FIXTURES.filter((row) => row.house === 'ranch').length, 6);
  assert.equal(LIGHTING_FIXTURES.filter((row) => row.house === 'lindon').length, 4);

  assert.match(river, /Provo Canyon/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /heated game garage/);
  assert.match(river, /apron flood/);
  assert.match(river, /canyon driveway path lights/);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /step-edge/);
  assert.match(river, /shielded downward/);
  assert.match(river, /dark-sky/);
  assert.match(river, new RegExp(`up to ${SLEEPS.river} guests`));
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade|casita|pergola|covered porch|barbecue/i);

  assert.match(ranch, /foothill/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /string lighting/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /patio step lighting/i);
  assert.match(ranch, /parking-pad/i);
  assert.match(ranch, /motion/i);
  assert.match(ranch, /photocell/i);
  assert.match(ranch, new RegExp(`up to ${SLEEPS.ranch} guests`));
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|septic|ev charger|covered porch|\blindon\b|\briver\b|heated game garage|game room/i);

  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /front-lock/i);
  assert.match(lindon, /front-walkway/i);
  assert.match(lindon, /motion flood/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, new RegExp(`up to ${SLEEPS.lindon} guests`));
  assert.doesNotMatch(lindon, /hot tub|hot-tub|\bsauna\b|game room|septic|ev charger|pergola|casita|main lodge|heated game garage/i);

  assert.equal(lightingCategoriesForHouse('river').length, 5);
  assert.equal(lightingCategoriesForHouse('ranch').length, 5);
  assert.equal(lightingCategoriesForHouse('lindon').length, 5);
  assert.equal(lightingAmenityForbidden('river', 'Fenced yard gate'), true);
  assert.equal(lightingAmenityForbidden('river', 'Heated game garage apron'), false);
  assert.equal(lightingAmenityForbidden('river', 'Barrel sauna step'), false);
  assert.equal(lightingAmenityForbidden('ranch', 'Detached casita entry'), false);
  assert.equal(lightingAmenityForbidden('ranch', 'Pergola hot tub path'), false);
  assert.equal(lightingAmenityForbidden('ranch', 'Barrel sauna night'), true);
  assert.equal(lightingAmenityForbidden('ranch', 'EV charger cord'), true);
  assert.equal(lightingAmenityForbidden('ranch', 'Septic lid'), true);
  assert.equal(lightingAmenityForbidden('lindon', 'Covered porch light'), false);
  assert.equal(lightingAmenityForbidden('lindon', 'Barbecue grill task light'), false);
  assert.equal(lightingAmenityForbidden('lindon', 'Hot tub path'), true);
  assert.equal(lightingAmenityForbidden('lindon', 'Game room lamp'), true);
});

test('UTC cadence and dusk season stay on the calendar, including leap day', () => {
  assert.equal(addLightingDays('2026-07-01', 30), '2026-07-31');
  assert.equal(addLightingDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addLightingDays('2024-02-28', 2), '2024-03-01');
  assert.equal(nextDueIso(null, 30), null);
  assert.equal(nextDueIso('2026-07-01', 30), '2026-07-31');
  assert.equal(isLightingIso('2026-02-31'), false);
  assert.equal(isLightingIso('2024-02-29'), true);
  assert.equal(isLightingIso('2025-02-29'), false);
  assert.equal(resolveLightingToday(' 2026-01-15 '), '2026-01-15');
  assert.equal(resolveLightingToday('nope', new Date('2026-07-16T02:00:00.000Z')), '2026-07-16');
  assert.equal(resolveLightingToday('2026-01-15', new Date('2026-07-16T02:00:00.000Z')), '2026-01-15');

  const sameDay = lightingTiming({ lastCheckedIso: TODAY, status: 'working', cadenceDays: 30 }, TODAY);
  assert.equal(sameDay.status, 'working');
  assert.equal(sameDay.daysSince, 0);
  assert.equal(sameDay.daysRemaining, 30);

  const stillWorking = lightingTiming({ lastCheckedIso: '2026-06-30', status: 'working', cadenceDays: 30 }, TODAY);
  assert.equal(stillWorking.status, 'working');
  assert.equal(stillWorking.daysSince, 15);
  assert.equal(stillWorking.daysRemaining, 15);
  assert.equal(stillWorking.nextDueIso, '2026-07-30');

  const dueSoon = lightingTiming({ lastCheckedIso: '2026-06-29', status: 'working', cadenceDays: 30 }, TODAY);
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.daysRemaining, 14);
  assert.equal(dueSoon.nextDueIso, '2026-07-29');
  assert.equal(LIGHTING_DUE_SOON_DAYS, 14);

  const dueToday = lightingTiming({ lastCheckedIso: '2026-06-15', status: 'working', cadenceDays: 30 }, TODAY);
  assert.equal(dueToday.status, 'due_soon');
  assert.equal(dueToday.daysRemaining, 0);
  assert.equal(dueToday.nextDueIso, TODAY);

  const overdue = lightingTiming({ lastCheckedIso: '2026-06-14', status: 'working', cadenceDays: 30 }, TODAY);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysSince, 31);
  assert.equal(overdue.nextDueIso, '2026-07-14');

  const leapDue = lightingTiming({ lastCheckedIso: '2024-02-28', status: 'working', cadenceDays: 1 }, '2024-02-29');
  assert.equal(leapDue.status, 'due_soon');
  assert.equal(leapDue.nextDueIso, '2024-02-29');
  const leapOver = lightingTiming({ lastCheckedIso: '2024-02-28', status: 'working', cadenceDays: 1 }, '2024-03-01');
  assert.equal(leapOver.status, 'overdue');

  const future = lightingTiming({ lastCheckedIso: '2026-07-20', status: 'working', cadenceDays: 30 }, TODAY);
  assert.equal(future.status, 'working');
  assert.equal(future.daysSince, -5);

  const dark = lightingTiming({ lastCheckedIso: '2020-01-01', status: 'bulb_out', cadenceDays: 30 }, TODAY);
  assert.equal(dark.status, 'bulb_out');
  assert.equal(dark.nextDueIso, null);
  assert.equal(dark.daysRemaining, null);

  const blank = lightingTiming({ lastCheckedIso: TODAY, status: 'unverified', cadenceDays: 30 }, TODAY);
  assert.equal(blank.status, 'unverified');
  assert.equal(evaluateLightingFixture({ lastCheckedIso: null, status: 'working', cadenceDays: 30 }, TODAY), 'unverified');

  assert.equal(duskSeasonCue('2026-11-01'), 'early_dusk_winter');
  assert.equal(duskSeasonCue('2026-12-31'), 'early_dusk_winter');
  assert.equal(duskSeasonCue('2026-01-31'), 'early_dusk_winter');
  assert.equal(duskSeasonCue('2026-02-28'), 'early_dusk_winter');
  assert.equal(duskSeasonCue('2024-02-29'), 'early_dusk_winter');
  assert.equal(duskSeasonCue('2026-03-01'), 'spring_shift');
  assert.equal(duskSeasonCue('2026-05-31'), 'spring_shift');
  assert.equal(duskSeasonCue('2026-06-01'), 'late_sunset_summer');
  assert.equal(duskSeasonCue('2026-08-31'), 'late_sunset_summer');
  assert.equal(duskSeasonCue('2026-09-01'), 'autumn_dusk_prep');
  assert.equal(duskSeasonCue('2026-10-31'), 'autumn_dusk_prep');
  assert.equal(summarizeLighting(starterLightingState(), { todayIso: '2026-01-15' }).season, 'early_dusk_winter');
  assert.equal(summarizeLighting(starterLightingState(), { todayIso: '2026-04-02' }).season, 'spring_shift');
  assert.equal(summarizeLighting(starterLightingState(), { todayIso: '2026-10-01' }).season, 'autumn_dusk_prep');
});

test('owners log a walk, add a custom fixture, and cannot delete a starter row', () => {
  const porch = fixtureId('river', 'entry_keypad_illumination', 'main-lodge');
  const sauna = fixtureId('river', 'outdoor_amenity_lighting', 'barrel-sauna');
  let state = starterLightingState();
  const replaced = must(
    recordLightingWalk(
      state,
      { fixtureId: porch, result: 'replaced', checkedIso: TODAY, walker: 'Caretaker', notes: 'Apron lit. Door code is 9999.' },
      { todayIso: TODAY },
    ),
  );
  state = replaced.state;
  const porchRow = state.fixtures.find((row) => row.id === porch);
  assert.equal(porchRow?.status, 'working');
  assert.equal(porchRow?.lastCheckedIso, TODAY);
  assert.match(porchRow?.notes ?? '', /Apron lit/);
  assert.doesNotMatch(porchRow?.notes ?? '', /9999/);
  const log = state.logs.find((entry) => entry.id === replaced.id);
  assert.equal(log?.result, 'replaced');
  assert.equal(evaluateLightingFixture(porchRow, TODAY), 'working');

  const out = must(
    recordLightingWalk(state, { fixtureId: sauna, result: 'bulb_out', checkedIso: '2026-07-10', notes: 'Step edge is dark.' }, { todayIso: TODAY }),
  );
  state = out.state;
  assert.equal(state.fixtures.find((row) => row.id === sauna)?.status, 'bulb_out');
  assert.equal(evaluateLightingFixture(state.fixtures.find((row) => row.id === sauna), TODAY), 'bulb_out');
  assert.equal(listLightingAlerts(state, { todayIso: TODAY }).some((row) => row.id === sauna && row.status === 'bulb_out'), true);

  const restored = must(recordLightingWalk(state, { fixtureId: sauna, result: 'working', checkedIso: TODAY }, { todayIso: TODAY }));
  state = restored.state;
  assert.equal(state.fixtures.find((row) => row.id === sauna)?.status, 'working');

  const removed = must(deleteLightingLog(state, restored.id, { todayIso: TODAY }));
  state = removed.state;
  assert.equal(state.fixtures.find((row) => row.id === sauna)?.status, 'bulb_out');
  assert.equal(state.fixtures.find((row) => row.id === sauna)?.lastCheckedIso, '2026-07-10');

  const added = must(
    addLightingFixture(
      state,
      {
        house: 'ranch',
        category: 'step_walkway_path_lights',
        area: 'Side path',
        label: 'Side path bollard',
        cadenceDays: '45',
      },
      { todayIso: TODAY },
    ),
  );
  state = added.state;
  const custom = state.fixtures.find((row) => row.id === added.id);
  assert.equal(custom?.custom, true);
  assert.equal(custom?.status, 'unverified');
  assert.equal(custom?.lastCheckedIso, null);
  assert.equal(custom?.cadenceDays, 45);
  assert.equal(custom?.house, 'ranch');

  const blocked = addLightingFixture(
    state,
    { house: 'river', category: 'outdoor_amenity_lighting', area: 'Back', label: 'Fenced yard gate light' },
    { todayIso: TODAY },
  );
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'amenity');
  assert.equal(blocked.state.fixtures.some((row) => /fenced yard/i.test(row.label) && row.house === 'river'), false);

  const protect = deleteLightingFixture(state, porch, { todayIso: TODAY });
  assert.equal(protect.ok, false);
  if (!protect.ok) assert.equal(protect.reason, 'protected');
  assert.equal(protect.state.fixtures.some((row) => row.id === porch), true);

  const deleted = must(deleteLightingFixture(state, added.id, { todayIso: TODAY }));
  assert.equal(deleted.state.fixtures.some((row) => row.id === added.id), false);
  assert.equal(deleted.state.fixtures.filter((row) => row.custom).length, 0);

  const badDate = recordLightingWalk(state, { fixtureId: porch, result: 'working', checkedIso: '2026-02-31' }, { todayIso: TODAY });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
});

test('hideLindon omits that house from lists, the brief, CSV, and JSON', () => {
  const owner = starterLightingState();
  const partner = starterLightingState({ hideLindon: true });
  assert.equal(partner.fixtures.length, 13);
  assert.equal(partner.fixtures.some((row) => row.house === 'lindon'), false);
  assert.deepEqual(visibleLightingHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleLightingHouses(false), ['river', 'ranch', 'lindon']);
  assert.equal(listLightingFixtures(owner, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);
  assert.equal(listLightingLogs(owner, { hideLindon: true }).some((row) => row.house === 'lindon'), false);
  assert.equal(summarizeLighting(owner, { hideLindon: true, todayIso: TODAY }).unverified, 13);
  assert.equal(summarizeLighting(owner, { hideLindon: true, todayIso: TODAY }).total, 13);
  assert.doesNotMatch(exteriorLightingDeskLead(true), /lindon/i);
  assert.match(exteriorLightingDeskLead(false), /Lindon House/);
  assert.match(exteriorLightingDeskLead(true), /icy steps/);
  assert.match(exteriorLightingDeskLead(true), /pathway bulbs/);

  const brief = formatLightingBrief(owner, { hideLindon: true, todayIso: TODAY });
  const csv = exportLightingCsv(owner, { hideLindon: true, todayIso: TODAY });
  const json = exportLightingJson(owner, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /heated game garage/i);
  assert.match(brief, /barrel sauna/i);
  assert.match(brief, /detached casita/i);
  assert.match(brief, /pergola hot tub/i);
  assert.match(brief, /fenced yard/i);
  assert.match(brief, /late_sunset_summer/);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(brief, /covered porch/i);
  assert.doesNotMatch(brief, /barbecue/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(csv, /covered porch/i);
  assert.doesNotMatch(csv, /barbecue/i);
  assert.match(csv, /shielded downward/);
  assert.doesNotMatch(json, /lindon/i);
  assert.doesNotMatch(json, /covered porch/i);
  assert.doesNotMatch(json, /barbecue/i);
  const parsed = JSON.parse(json) as { summary: { unverified: number }; partnerView: boolean; darkSkyNotice: string };
  assert.equal(parsed.summary.unverified, 13);
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.darkSkyNotice, DARK_SKY_NOTICE);
  assert.match(formatLightingBrief(owner, { todayIso: TODAY }), /Lindon House/);
  assert.match(formatLightingBrief(owner, { todayIso: TODAY }), /covered porch/i);
  assert.match(formatLightingBrief(owner, { todayIso: TODAY }), /barbecue grill/i);
  assert.equal(listLightingFixtures(owner, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
});

test('hideLindon preserves stored rows and refuses writes against that house', () => {
  const lindonId = fixtureId('lindon', 'entry_keypad_illumination', 'covered-porch');
  const riverId = fixtureId('river', 'dusk_dawn_timers_photocells', 'dark-sky');
  const starter = starterLightingState();
  const seeded = {
    version: 1,
    fixtures: starter.fixtures.map((row) =>
      row.id === lindonId
        ? { ...row, lastCheckedIso: '2026-05-01', status: 'working', notes: 'porch latch marker', auditMark: 'keep-me' }
        : row,
    ),
    logs: [
      {
        id: 'lindon:log-1',
        fixtureId: lindonId,
        house: 'lindon',
        category: 'entry_keypad_illumination',
        result: 'working',
        checkedIso: '2026-05-01',
        walker: 'Owner',
        notes: 'kept log',
        auditMark: 'keep-log',
      },
    ],
  };
  const store = memoryStore(JSON.stringify(seeded));
  const snapshot = lindonSlice(store.raw() ?? '');
  const partner = loadLightingDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.fixtures.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(formatLightingBrief(partner, { hideLindon: true, todayIso: TODAY }), /porch latch marker|lindon/i);

  const input = starterLightingState();
  const before = input.fixtures.find((row) => row.id === lindonId)?.lastCheckedIso;
  const refused = recordLightingWalk(
    input,
    { fixtureId: lindonId, result: 'bulb_out', checkedIso: TODAY },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  assert.equal(input.fixtures.find((row) => row.id === lindonId)?.lastCheckedIso, before);
  assert.equal(refused.state.fixtures.some((row) => row.house === 'lindon'), false);

  const added = addLightingFixture(
    partner,
    { house: 'lindon', category: 'outdoor_amenity_lighting', area: 'Patio', label: 'Extra patio lamp' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(added.ok, false);
  if (!added.ok) assert.equal(added.reason, 'hidden');
  const deleted = deleteLightingFixture(starter, lindonId, { hideLindon: true, todayIso: TODAY });
  assert.equal(deleted.ok, false);
  if (!deleted.ok) assert.equal(deleted.reason, 'hidden');
  const logDelete = deleteLightingLog(starter, 'lindon:log-1', { hideLindon: true, todayIso: TODAY });
  assert.equal(logDelete.ok, false);
  if (!logDelete.ok) assert.equal(logDelete.reason, 'hidden');

  const recorded = must(
    recordLightingWalk(
      partner,
      { fixtureId: riverId, result: 'working', checkedIso: '2026-07-02', notes: 'Shield points down.' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  saveLightingDesk(store, recorded.state, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const raw = JSON.parse(store.raw() ?? '{}') as {
    fixtures: Array<{ id?: string; lastCheckedIso?: string; auditMark?: string }>;
    logs: Array<{ id?: string; auditMark?: string }>;
  };
  assert.equal(raw.fixtures.find((row) => row.id === lindonId)?.auditMark, 'keep-me');
  assert.equal(raw.fixtures.find((row) => row.id === lindonId)?.lastCheckedIso, '2026-05-01');
  assert.equal(raw.logs.find((row) => row.id === 'lindon:log-1')?.auditMark, 'keep-log');
  assert.equal(raw.fixtures.find((row) => row.id === riverId)?.lastCheckedIso, '2026-07-02');

  const reset = resetVisibleLighting(loadLightingDesk(store, { hideLindon: true, todayIso: TODAY }), {
    hideLindon: true,
    todayIso: TODAY,
  });
  assert.equal(reset.fixtures.find((row) => row.id === riverId)?.lastCheckedIso, null);
  assert.equal(reset.fixtures.some((row) => row.house === 'lindon'), false);
  saveLightingDesk(store, reset, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const ownerAgain = loadLightingDesk(store, { todayIso: TODAY });
  assert.equal(ownerAgain.fixtures.find((row) => row.id === lindonId)?.lastCheckedIso, '2026-05-01');
  assert.equal(ownerAgain.logs.some((row) => row.house === 'lindon'), true);
  assert.doesNotMatch(formatLightingBrief(reset, { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('scrubber removes secrets and amenities that do not belong on the house', () => {
  const river = scrubLightingText(
    'Apron checked. Door code is 4821. Lockbox PIN is 9090. Wi-Fi password is canyon-secret. Email owner@example.com. Call 801-555-0199. Paid $25. Fenced yard pool table in the arcade. Covered porch and detached casita pergola. Barbecue grill.',
    'river',
  );
  assert.match(river, /Apron checked/);
  assert.doesNotMatch(river, /4821|9090|canyon-secret|example\.com|801|\$|25|fenced|pool|arcade|covered porch|casita|pergola|barbecue/i);

  const ranch = scrubLightingText(
    'Gate checked. Barrel sauna by the riverbank. EV charger and septic. Lindon covered porch. Heated game garage.',
    'ranch',
  );
  assert.match(ranch, /Gate checked/);
  assert.doesNotMatch(ranch, /sauna|river|ev charger|septic|lindon|covered porch|game garage/i);

  const lindon = scrubLightingText(
    'Covered porch step light. No hot tub, barrel sauna, game room, or EV charger.',
    'lindon',
  );
  assert.match(lindon, /Covered porch/);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|ev charger/i);

  assert.equal(scrubLightingText(null, 'river'), '');
  assert.equal(scrubLightingText('   ', 'ranch'), '');
  assert.equal(lightingAmenityForbidden('river', 'Pool table lamp'), true);
  assert.equal(lightingAmenityForbidden('river', 'Arcade sign'), true);
  assert.equal(lightingAmenityForbidden('ranch', 'Fenced yard gate'), false);
});

test('CSV quotes special cells and neutralizes formula prefixes', () => {
  assert.equal(escapeLightingCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeLightingCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeLightingCsvCell('-sum'), "'-sum");
  assert.equal(escapeLightingCsvCell('@evil'), "'@evil");
  assert.equal(escapeLightingCsvCell('Checked, latch'), '"Checked, latch"');
  assert.equal(escapeLightingCsvCell('He said "clear"'), '"He said ""clear"""');

  const notes = ['=1+1', '+cmd', '-sum', '@evil'] as const;
  const ids = [
    fixtureId('river', 'entry_keypad_illumination', 'main-lodge'),
    fixtureId('river', 'entry_keypad_illumination', 'rec-wing'),
    fixtureId('river', 'driveway_garage_floods', 'game-garage'),
    fixtureId('river', 'step_walkway_path_lights', 'canyon-drive'),
  ];
  let state = starterLightingState();
  for (let index = 0; index < notes.length; index += 1) {
    state = must(
      recordLightingWalk(
        state,
        { fixtureId: ids[index] ?? '', result: 'working', checkedIso: '2026-01-01', notes: notes[index] },
        { todayIso: TODAY },
      ),
    ).state;
  }
  state = must(
    addLightingFixture(
      state,
      { house: 'ranch', category: 'step_walkway_path_lights', area: 'Side path', label: 'Path, "bollard"' },
      { todayIso: TODAY },
    ),
  ).state;
  const csv = exportLightingCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'-sum/);
  assert.match(csv, /'@evil/);
  assert.match(csv, /"Path, ""bollard"""/);
  assert.match(csv, /record,id,house,/);
  assert.match(csv, /overdue/);
  for (const line of csv.trim().split('\n').slice(1)) {
    for (const cell of line.split(',')) {
      const inner = cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
      assert.doesNotMatch(inner, /^[=+\-@]/);
    }
  }
  assert.doesNotMatch(exportLightingCsv(starterLightingState(), { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('corrupt or throwing storage recovers to the empty starter without clobbering a partner read', () => {
  const garbage = memoryStore('{');
  const loaded = loadLightingDesk(garbage, { todayIso: TODAY });
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.fixtures.every((row) => row.lastCheckedIso === null && row.status === 'unverified'), true);
  assert.equal(garbage.raw(), '{');
  const partner = loadLightingDesk(garbage, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.fixtures.some((row) => row.house === 'lindon'), false);
  saveLightingDesk(garbage, partner, { hideLindon: true, todayIso: TODAY });
  assert.equal(garbage.raw(), '{');

  const wrongVersion = memoryStore(JSON.stringify({ version: 2, fixtures: [], logs: [] }));
  assert.equal(loadLightingDesk(wrongVersion, { todayIso: TODAY }).logs.length, 0);
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);
  saveLightingDesk(wrongVersion, starterLightingState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);

  const riverId = fixtureId('river', 'driveway_garage_floods', 'game-garage');
  const messy = memoryStore(
    JSON.stringify({
      version: 1,
      fixtures: [
        {
          id: riverId,
          house: 'river',
          lastCheckedIso: '2026-07-01',
          status: 'working',
          notes: 'Apron lit. Door code is 9999',
        },
        { id: 'not-real', house: 'ranch', label: 'Pool table lamp' },
      ],
      logs: [{ id: 'bad', house: 'ranch' }],
    }),
  );
  const recovered = loadLightingDesk(messy, { todayIso: TODAY });
  assert.equal(recovered.fixtures.length, 17);
  assert.equal(recovered.logs.length, 0);
  const row = recovered.fixtures.find((item) => item.id === riverId);
  assert.equal(row?.status, 'working');
  assert.equal(row?.lastCheckedIso, '2026-07-01');
  assert.match(row?.notes ?? '', /Apron lit/);
  assert.doesNotMatch(row?.notes ?? '', /9999/);
  assert.equal(recovered.fixtures.some((item) => item.id === 'not-real'), false);

  const throwing: LightingStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.equal(loadLightingDesk(throwing, { todayIso: TODAY }).logs.length, 0);
  assert.doesNotThrow(() => saveLightingDesk(throwing, starterLightingState(), { todayIso: TODAY }));
  assert.doesNotThrow(() => saveLightingDesk(throwing, starterLightingState(), { hideLindon: true, todayIso: TODAY }));
});

test('alert order follows overdue, due soon, then bulb out, and a reset clears only the visible houses', () => {
  const dueId = fixtureId('river', 'entry_keypad_illumination', 'main-lodge');
  const soonId = fixtureId('ranch', 'entry_keypad_illumination', 'casita');
  const outId = fixtureId('river', 'outdoor_amenity_lighting', 'hot-tub');
  let state: LightingState = starterLightingState();
  state = must(recordLightingWalk(state, { fixtureId: dueId, result: 'working', checkedIso: '2026-01-01' }, { todayIso: TODAY })).state;
  state = must(recordLightingWalk(state, { fixtureId: soonId, result: 'working', checkedIso: '2026-06-29' }, { todayIso: TODAY })).state;
  state = must(recordLightingWalk(state, { fixtureId: outId, result: 'bulb_out', checkedIso: '2026-07-01' }, { todayIso: TODAY })).state;
  const alerts = listLightingAlerts(state, { todayIso: TODAY });
  assert.deepEqual(
    alerts.map((row) => row.id),
    [dueId, soonId, outId],
  );
  assert.deepEqual(
    alerts.map((row) => row.status),
    ['overdue', 'due_soon', 'bulb_out'],
  );
  const summary = summarizeLighting(state, { todayIso: TODAY });
  assert.equal(summary.overdue, 1);
  assert.equal(summary.dueSoon, 1);
  assert.equal(summary.bulbOut, 1);
  assert.equal(summary.unverified, 14);

  const partnerAlerts = listLightingAlerts(state, { hideLindon: true, todayIso: TODAY });
  assert.equal(partnerAlerts.some((row) => row.house === 'lindon'), false);
  const reset = resetVisibleLighting(state, { todayIso: TODAY });
  assert.equal(reset.logs.length, 0);
  assert.equal(reset.fixtures.every((row) => row.status === 'unverified' && row.lastCheckedIso === null), true);
  assert.equal(listLightingAlerts(reset, { todayIso: TODAY }).length, 0);
});

test('SSR renders the owner desk and a partner desk with no hidden-house copy', () => {
  const owner = renderToStaticMarkup(createElement(ExteriorLightingDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(ExteriorLightingDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="exterior-lighting-desk"/);
  assert.match(owner, /data-storage-key="uml-exterior-lighting-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-season="late_sunset_summer"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-bot="exterior-lighting-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, /Main Lodge/);
  assert.match(owner, /Rec Wing/);
  assert.match(owner, /Recreation Wing/);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, /hot tub/i);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /shielded downward/i);
  assert.match(owner, /dark-sky/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /pergola hot tub/i);
  assert.match(owner, /fenced yard/i);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /barbecue grill/i);
  assert.match(owner, /Exterior Lighting &amp; Night-Arrival Brief/);
  assert.match(owner, /Unverified/);
  assert.match(owner, /Bulb and fixture service log is empty/);
  assert.match(owner, /No overdue, due-soon, or bulb-out fixtures/);
  assert.match(owner, /data-bot="exterior-lighting-kpi-unverified"[^>]*data-count="17"/);
  assert.equal(owner.match(/data-status="unverified"/g)?.length, 17);
  assert.doesNotMatch(owner, /pool table|arcade|septic|ev charger|game room/i);
  assert.doesNotMatch(owner, PRICE);
  assert.doesNotMatch(owner, PHONE);

  assert.match(partner, /data-bot="exterior-lighting-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-season="late_sunset_summer"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /Rec Wing/);
  assert.match(partner, /heated game garage/i);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /hot tub/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /pergola hot tub/i);
  assert.match(partner, /fenced yard/i);
  assert.match(partner, /shielded downward/i);
  assert.match(partner, /Bulb and fixture service log is empty/);
  assert.match(partner, /data-bot="exterior-lighting-kpi-unverified"[^>]*data-count="13"/);
  assert.equal(partner.match(/data-status="unverified"/g)?.length, 13);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /covered porch|barbecue|front-lock|game room|septic|ev charger|pool table|arcade/i);
  assert.doesNotMatch(partner, PRICE);
  assert.doesNotMatch(partner, PHONE);
});
