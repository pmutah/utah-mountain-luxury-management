import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  HOUSE_LABEL,
  INCIDENT_HOUSES,
  INCIDENT_SCENARIOS,
  INCIDENT_SEVERITIES,
  INCIDENT_STORAGE_KEY,
  PLAYBOOK_VERSION,
  addIncident,
  addIncidentNote,
  allPlaybookSteps,
  amenityFocus,
  checklistProgress,
  containsIncidentLeak,
  emptyIncidentLog,
  exportIncidentCsv,
  exportIncidentJson,
  filterIncidents,
  guestAlertDraft,
  incidentCounts,
  incidentDeskLead,
  loadIncidentLog,
  ownerDispatchBrief,
  playbookSteps,
  projectIncidentLog,
  removeIncident,
  resetChecks,
  saveIncidentLog,
  scrubIncidentText,
  toggleCheck,
  updateIncidentStatus,
  visibleIncidentHouses,
  type IncidentDraft,
  type IncidentHouseId,
  type IncidentLogState,
  type IncidentScenarioId,
  type IncidentSeverity,
  type IncidentWriteResult,
} from './incident-playbook.ts';

const AT = '2026-02-02T15:04:00.000Z';
const PHONE = ['801', '555', '0100'].join('-');

function memory(initial?: string): Storage {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(INCIDENT_STORAGE_KEY, initial);
  return {
    get length() {
      return mem.size;
    },
    clear() {
      mem.clear();
    },
    getItem(key: string) {
      return mem.get(key) ?? null;
    },
    key(index: number) {
      return [...mem.keys()][index] ?? null;
    },
    removeItem(key: string) {
      mem.delete(key);
    },
    setItem(key: string, value: string) {
      mem.set(key, value);
    },
  };
}

function mustOk(result: IncidentWriteResult): Extract<IncidentWriteResult, { ok: true }> {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved incident');
  return result;
}

function mustAdd(state: IncidentLogState, draft: IncidentDraft, hideLindon?: boolean) {
  return mustOk(addIncident(state, draft, { hideLindon }));
}

function corpus(house: IncidentHouseId, scenario?: IncidentScenarioId): string {
  const scenarios = scenario ? [scenario] : [...INCIDENT_SCENARIOS];
  const chunks: string[] = [amenityFocus(house)];
  for (const item of scenarios) {
    for (const severity of INCIDENT_SEVERITIES) {
      for (const step of playbookSteps(house, item, severity)) chunks.push(step.title, step.detail);
      const guest = guestAlertDraft({ house, scenario: item, severity });
      const brief = ownerDispatchBrief({ house, scenario: item, severity });
      if (guest.ok) chunks.push(guest.subject, guest.text);
      if (brief.ok) chunks.push(brief.text);
    }
  }
  return chunks.join('\n');
}

test('visible houses and the empty log stay exact', () => {
  assert.deepEqual(visibleIncidentHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleIncidentHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleIncidentHouses(), ['river', 'ranch', 'lindon']);
  assert.deepEqual(emptyIncidentLog().entries, []);
  assert.deepEqual(emptyIncidentLog().checks, []);
  assert.equal(emptyIncidentLog().version, PLAYBOOK_VERSION);
  assert.equal(/lindon/i.test(incidentDeskLead(true)), false);
  assert.match(incidentDeskLead(false), /Lindon House/);
  assert.match(incidentDeskLead(true), /River House and Ranch House/);
});

test('six scenarios have two steps at each severity for every house', () => {
  const steps = allPlaybookSteps();
  assert.equal(steps.length, 108);
  assert.equal(new Set(steps.map((step) => step.id)).size, 108);
  assert.deepEqual(INCIDENT_SCENARIOS.length, 6);
  for (const house of INCIDENT_HOUSES) {
    for (const scenario of INCIDENT_SCENARIOS) {
      assert.equal(playbookSteps(house, scenario, 'advisory').length, 2);
      assert.equal(playbookSteps(house, scenario, 'urgent').length, 4);
      assert.equal(playbookSteps(house, scenario, 'critical').length, 6);
      assert.equal(playbookSteps(house, scenario, 'advisory').every((step) => step.severity === 'advisory'), true);
      assert.equal(playbookSteps(house, scenario, 'urgent').some((step) => step.severity === 'critical'), false);
      assert.equal(playbookSteps(house, scenario, 'critical').some((step) => step.severity === 'advisory'), true);
    }
  }
});

test('amenity copy stays on the published house', () => {
  const river = corpus('river');
  const ranch = corpus('ranch');
  const lindon = corpus('lindon');
  const riverUtility = corpus('river', 'utility_amenity');
  const ranchUtility = corpus('ranch', 'utility_amenity');
  const lindonUtility = corpus('lindon', 'utility_amenity');

  assert.match(riverUtility, /septic/i);
  assert.match(riverUtility, /barrel sauna/i);
  assert.match(riverUtility, /EV chargers/);
  assert.doesNotMatch(river, /hot tub/i);
  assert.match(corpus('river', 'winter_storm'), /US-189/);
  assert.match(corpus('river', 'winter_storm'), /Provo Canyon/);
  assert.match(corpus('river', 'winter_storm'), /driveway/i);
  assert.match(corpus('river', 'river_runoff'), /Provo River/);
  assert.match(corpus('river', 'river_runoff'), /Vivian Park/);
  assert.match(corpus('river', 'power_freeze'), /canyon/i);
  assert.match(corpus('river', 'wildfire_air'), /red-flag/i);
  assert.match(corpus('river', 'access_wifi'), /Wi-Fi/);
  assert.match(corpus('river', 'access_wifi'), /smart lock/i);

  assert.match(ranchUtility, /hot tub/i);
  assert.match(ranch, /pergola/i);
  assert.match(corpus('ranch', 'river_runoff'), /not on the Provo River/i);
  assert.doesNotMatch(ranch, /sauna/i);
  assert.doesNotMatch(ranch, /septic/i);
  assert.doesNotMatch(ranch, /\bEV\b/);
  assert.doesNotMatch(ranch, /lindon/i);

  assert.match(lindonUtility, /air conditioning/i);
  assert.match(lindonUtility, /water main/i);
  assert.match(lindon, /Lindon House/);
  assert.doesNotMatch(lindon, /hot tub/i);
  assert.doesNotMatch(lindon, /sauna/i);
  assert.doesNotMatch(lindon, /septic/i);
  assert.doesNotMatch(lindon, /\bEV\b/);

  assert.equal(amenityFocus('river'), 'Septic, barrel sauna, and EV chargers');
  assert.equal(amenityFocus('ranch'), 'Hot tub under the pergola');
  assert.equal(amenityFocus('lindon'), 'Air conditioning and the water main');
  assert.equal(amenityFocus('lindon', { hideLindon: true }), '');
  assert.equal(playbookSteps('lindon', 'utility_amenity', 'critical', { hideLindon: true }).length, 0);
});

test('generated notes never carry a leak', () => {
  for (const house of INCIDENT_HOUSES) {
    for (const scenario of INCIDENT_SCENARIOS) {
      for (const severity of INCIDENT_SEVERITIES) {
        const guest = guestAlertDraft({ house, scenario, severity });
        const brief = ownerDispatchBrief({ house, scenario, severity });
        assert.equal(guest.ok, true);
        assert.equal(brief.ok, true);
        if (!guest.ok || !brief.ok) continue;
        const blob = [guest.subject, guest.text, brief.text, ...playbookSteps(house, scenario, severity).flatMap((step) => [step.title, step.detail])].join('\n');
        assert.equal(containsIncidentLeak(blob), false, `${house} ${scenario} ${severity}`);
        assert.doesNotMatch(blob, /801-/);
        assert.doesNotMatch(blob, /\$\d/);
        assert.doesNotMatch(blob, /instant[\s-]?book/i);
        assert.doesNotMatch(blob, /\b(?:panic|disaster|evacuate)\b/i);
      }
    }
  }
  assert.equal(containsIncidentLeak('US-189 is open through Provo Canyon.'), false);
  assert.equal(containsIncidentLeak(`Call ${PHONE} now`), true);
  assert.equal(containsIncidentLeak('wifi password is AlpineSnow'), true);
  assert.equal(containsIncidentLeak('door code is 4491'), true);
  assert.equal(containsIncidentLeak('PIN 4491'), true);
  assert.equal(containsIncidentLeak('Rate $250'), true);
  assert.equal(containsIncidentLeak('instant booking tonight'), true);
});

test('scrub keeps the useful sentence and drops secrets', () => {
  const clean = scrubIncidentText(`Driveway is open. Call ${PHONE}. wifi password is AlpineSnow. door code 4491. PIN 4491. instant book. $40 usd.`);
  assert.match(clean, /Driveway is open/);
  assert.equal(clean.includes(PHONE), false);
  assert.equal(/AlpineSnow|4491|instant book|\$40/i.test(clean), false);
  const onlySecret = addIncident(emptyIncidentLog(), {
    house: 'river',
    scenario: 'winter_storm',
    severity: 'advisory',
    note: PHONE,
    at: AT,
  });
  assert.equal(onlySecret.ok, false);
  if (!onlySecret.ok) assert.equal(onlySecret.reason, 'note');
});

test('hideLindon drops Lindon from views, counts, drafts, and exports', () => {
  let state = emptyIncidentLog();
  state = mustAdd(state, {
    house: 'lindon',
    scenario: 'power_freeze',
    severity: 'urgent',
    title: 'Lindon pipes',
    note: 'Water main watched',
    at: '2026-02-01T00:00:00.000Z',
  }).state;
  state = mustAdd(state, {
    house: 'ranch',
    scenario: 'winter_storm',
    severity: 'advisory',
    title: 'Ranch drive',
    at: '2026-02-03T00:00:00.000Z',
  }).state;
  state = mustAdd(state, {
    house: 'river',
    scenario: 'river_runoff',
    severity: 'critical',
    status: 'active',
    title: 'River bank',
    at: '2026-02-04T00:00:00.000Z',
  }).state;

  const partnerRows = filterIncidents(state, { hideLindon: true });
  assert.equal(partnerRows.some((entry) => entry.house === 'lindon'), false);
  assert.equal(partnerRows.length, 2);
  assert.equal(filterIncidents(state, { hideLindon: true, house: 'lindon' }).length, 0);
  const counts = incidentCounts(state, { hideLindon: true });
  assert.equal(counts.total, 2);
  assert.equal(counts.active, 1);
  assert.equal('lindon' in counts.byHouse, false);

  const csv = exportIncidentCsv(state, { hideLindon: true });
  const json = exportIncidentJson(state, { hideLindon: true, house: 'lindon' });
  assert.equal(/lindon/i.test(csv), false);
  assert.equal(/lindon/i.test(json), false);
  const parsed: unknown = JSON.parse(exportIncidentJson(state, { hideLindon: true }));
  assert.equal(typeof parsed === 'object' && parsed !== null && 'hideLindon' in parsed, false);

  const guest = guestAlertDraft({ house: 'all', scenario: 'utility_amenity', severity: 'critical', hideLindon: true });
  const brief = ownerDispatchBrief({ house: 'all', scenario: 'utility_amenity', severity: 'critical', hideLindon: true });
  assert.equal(guest.ok && brief.ok, true);
  if (guest.ok && brief.ok) {
    assert.deepEqual(guest.houses, ['river', 'ranch']);
    assert.equal(/lindon/i.test(guest.text), false);
    assert.equal(/lindon/i.test(brief.text), false);
    assert.match(guest.text, /River House/);
    assert.match(guest.text, /Ranch House/);
    assert.match(guest.text, /septic/i);
    assert.match(guest.text, /hot tub/i);
    assert.doesNotMatch(guest.text, /air conditioning/i);
  }
  const hidden = guestAlertDraft({ house: 'lindon', scenario: 'power_freeze', severity: 'urgent', hideLindon: true });
  const hiddenBrief = ownerDispatchBrief({ house: 'lindon', scenario: 'power_freeze', severity: 'urgent', hideLindon: true });
  assert.deepEqual(hidden, { ok: false, reason: 'hidden' });
  assert.deepEqual(hiddenBrief, { ok: false, reason: 'hidden' });
});

test('partner save preserves Lindon log rows and checklist marks', () => {
  const store = memory();
  const lindonStep = allPlaybookSteps().find((step) => step.house === 'lindon' && step.scenario === 'power_freeze');
  const riverStep = allPlaybookSteps().find((step) => step.house === 'river' && step.scenario === 'winter_storm' && step.severity === 'advisory');
  assert.ok(lindonStep);
  assert.ok(riverStep);
  let owner = mustAdd(emptyIncidentLog(), {
    house: 'lindon',
    scenario: 'utility_amenity',
    severity: 'urgent',
    title: 'Lindon cooling',
    note: 'Air conditioning paused',
    at: '2026-07-01T18:00:00.000Z',
  }).state;
  owner = toggleCheck(owner, lindonStep.id);
  saveIncidentLog(store, owner);

  const partner = loadIncidentLog(store, { hideLindon: true });
  assert.equal(partner.entries.some((entry) => entry.house === 'lindon'), false);
  assert.equal(partner.checks.some((mark) => mark.house === 'lindon'), false);
  const refused = addIncident(
    partner,
    { house: 'lindon', scenario: 'winter_storm', severity: 'critical', title: 'Should not land', at: AT },
    { hideLindon: true },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');

  const edited = mustAdd(
    partner,
    { house: 'river', scenario: 'winter_storm', severity: 'critical', title: 'Canyon storm', at: '2026-07-02T18:00:00.000Z' },
    true,
  );
  const withCheck = toggleCheck(edited.state, riverStep.id, { hideLindon: true });
  saveIncidentLog(store, withCheck, { hideLindon: true });

  const again = loadIncidentLog(store, { hideLindon: false });
  assert.equal(again.entries.some((entry) => entry.title === 'Lindon cooling'), true);
  assert.equal(again.entries.some((entry) => entry.title === 'Canyon storm'), true);
  assert.equal(again.checks.some((mark) => mark.stepId === lindonStep.id), true);
  assert.equal(again.checks.some((mark) => mark.stepId === riverStep.id), true);
  const raw = store.getItem(INCIDENT_STORAGE_KEY) ?? '';
  assert.match(raw, /Lindon cooling/);
  assert.equal(/lindon/i.test(exportIncidentJson(again, { hideLindon: true })), false);
});

test('log edits cover status, notes, removal, filters, and checklist reset', () => {
  let state = emptyIncidentLog();
  const opened = mustAdd(state, {
    house: 'ranch',
    scenario: 'utility_amenity',
    severity: 'urgent',
    title: 'Hot tub cover',
    note: `Cover seated. Ignore ${PHONE}.`,
    at: '2026-03-01T12:00:00.000Z',
  });
  assert.equal(opened.entry.status, 'monitoring');
  assert.equal(opened.entry.notes[0]?.text.includes(PHONE), false);
  assert.match(opened.entry.notes[0]?.text ?? '', /Cover seated/);
  state = opened.state;

  const active = mustOk(updateIncidentStatus(state, opened.entry.id, 'active', { at: '2026-03-01T13:00:00.000Z' }));
  assert.equal(active.entry.status, 'active');
  assert.equal(active.entry.updatedAt, '2026-03-01T13:00:00.000Z');
  state = active.state;

  const noted = mustOk(addIncidentNote(state, opened.entry.id, 'Still resting under the pergola.', { at: '2026-03-01T14:00:00.000Z' }));
  assert.equal(noted.entry.notes.length, 2);
  assert.equal(noted.entry.notes[1]?.at, '2026-03-01T14:00:00.000Z');
  state = noted.state;
  const blank = addIncidentNote(state, opened.entry.id, '   ');
  assert.equal(blank.ok, false);

  const resolved = mustOk(updateIncidentStatus(state, opened.entry.id, 'resolved', { at: '2026-03-01T15:00:00.000Z' }));
  state = resolved.state;
  assert.equal(filterIncidents(state, { status: 'resolved' })[0]?.title, 'Hot tub cover');
  assert.equal(filterIncidents(state, { house: 'river' }).length, 0);
  assert.equal(filterIncidents(state, { scenario: 'utility_amenity' }).length, 1);
  assert.equal(incidentCounts(state).resolved, 1);

  const missing = updateIncidentStatus(state, 'missing-id', 'active');
  assert.equal(missing.ok, false);
  const removed = mustOk(removeIncident(state, opened.entry.id));
  assert.equal(removed.state.entries.length, 0);
  assert.equal(removeIncident(removed.state, opened.entry.id).ok, false);

  const badHouse = addIncident(emptyIncidentLog(), { house: 'park', scenario: 'winter_storm', severity: 'advisory', at: AT });
  assert.equal(badHouse.ok, false);
  const badStatus = addIncident(emptyIncidentLog(), {
    house: 'river',
    scenario: 'winter_storm',
    severity: 'advisory',
    status: 'closed',
    at: AT,
  });
  assert.equal(badStatus.ok, false);

  const step = playbookSteps('ranch', 'utility_amenity', 'critical')[0];
  assert.ok(step);
  const marked = toggleCheck(emptyIncidentLog(), step.id);
  assert.equal(checklistProgress(marked, 'ranch', 'utility_amenity', 'critical').done, 1);
  assert.equal(toggleCheck(marked, step.id).checks.length, 0);
  assert.equal(toggleCheck(marked, 'not-a-step').checks.length, 1);
  const other = playbookSteps('ranch', 'winter_storm', 'advisory')[0];
  assert.ok(other);
  const both = toggleCheck(marked, other.id);
  const reset = resetChecks(both, { house: 'ranch', scenario: 'utility_amenity' });
  assert.equal(reset.checks.some((mark) => mark.stepId === step.id), false);
  assert.equal(reset.checks.some((mark) => mark.stepId === other.id), true);
});

test('exports quote formula cells and keep a stable header', () => {
  const state = mustAdd(emptyIncidentLog(), {
    house: 'river',
    scenario: 'winter_storm',
    severity: 'advisory',
    title: '=HYPERLINK',
    note: 'Driveway watch',
    at: AT,
  }).state;
  const csv = exportIncidentCsv(state);
  assert.match(csv, /^id,house,houseLabel,scenario,scenarioLabel,severity,status,title,openedAt,updatedAt,notes/);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /River House/);
  const json = JSON.parse(exportIncidentJson(state)) as { version: number; entries: { title: string }[]; counts: { total: number } };
  assert.equal(json.version, 1);
  assert.equal(json.counts.total, 1);
  assert.equal(json.entries[0]?.title, '=HYPERLINK');
  const emptyCsv = exportIncidentCsv(emptyIncidentLog());
  assert.equal(emptyCsv.includes('\n'), false);
});

test('storage ignores corrupt payloads and a blocked store', () => {
  const store = memory('{');
  assert.deepEqual(loadIncidentLog(store).entries, []);
  const wrong = memory(JSON.stringify({ version: 0, entries: [{ id: 'x', house: 'lindon' }] }));
  assert.deepEqual(loadIncidentLog(wrong).entries, []);
  const blocked = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  } as Storage;
  assert.deepEqual(loadIncidentLog(blocked).entries, []);
  assert.doesNotThrow(() => saveIncidentLog(blocked, emptyIncidentLog()));
  const fresh = memory();
  const state = mustAdd(emptyIncidentLog(), {
    house: 'ranch',
    scenario: 'access_wifi',
    severity: 'advisory',
    title: 'Front door wait',
    at: AT,
  }).state;
  saveIncidentLog(fresh, state);
  assert.equal(loadIncidentLog(fresh).entries[0]?.title, 'Front door wait');
  const snapshot = JSON.stringify(state);
  projectIncidentLog(state, { hideLindon: true });
  assert.equal(JSON.stringify(state), snapshot);
});

test('active incidents sort ahead of monitoring', () => {
  let state = mustAdd(emptyIncidentLog(), {
    house: 'river',
    scenario: 'wildfire_air',
    severity: 'advisory',
    status: 'monitoring',
    title: 'Smoke watch',
    at: '2026-08-01T00:00:00.000Z',
  }).state;
  state = mustAdd(state, {
    house: 'ranch',
    scenario: 'wildfire_air',
    severity: 'urgent',
    status: 'active',
    title: 'Windows closed',
    at: '2026-08-01T01:00:00.000Z',
  }).state;
  state = mustAdd(state, {
    house: 'river',
    scenario: 'wildfire_air',
    severity: 'critical',
    status: 'resolved',
    title: 'Party counted',
    at: '2026-08-01T02:00:00.000Z',
  }).state;
  assert.deepEqual(
    filterIncidents(state).map((entry) => entry.status),
    ['active', 'monitoring', 'resolved'],
  );
  assert.equal(filterIncidents(state, { severity: 'urgent' }).length, 1);
  assert.equal(HOUSE_LABEL.ranch, 'Ranch House');
});

test('the desk source is the partner-safe Alpine Pine surface', () => {
  const desk = readFileSync(new URL('../components/IncidentPlaybookDesk.tsx', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('./incident-playbook.ts', import.meta.url), 'utf8');
  assert.match(desk, /data-bot="incident-playbook-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /visibleIncidentHouses\(hideLindon\)/);
  assert.match(desk, /focus-visible/);
  assert.match(desk, /prefers-reduced-motion/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /window\.localStorage/);
  assert.match(desk, /--uml-/);
  assert.equal(desk.includes('801-'), false);
  assert.equal(lib.includes('801-'), false);
  assert.equal(desk.includes('instant book'), false);
  assert.equal(/password\s+is/i.test(desk), false);
});
