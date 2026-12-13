import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { SLEEPS } from './house-stay.ts';
import { houseRules, quietHoursSentence } from './house-rules.ts';
import {
  HOUSE_LABEL,
  QUIET_STEWARD_STORAGE_KEY,
  STEWARD_HOUSES,
  STEWARD_TIERS,
  STEWARD_TRIGGERS,
  STEWARD_VERSION,
  addStewardEntry,
  composeEscalation,
  containsStewardLeak,
  emptyStewardLog,
  exportStewardCsv,
  exportStewardJson,
  filterStewardEntries,
  hostMessageDraft,
  houseHasSauna,
  houseHasSpa,
  houseStewardBoundary,
  isStewardDate,
  loadStewardLog,
  overnightCap,
  projectStewardLog,
  publishedQuietClock,
  removeStewardEntry,
  saveStewardLog,
  scrubStewardText,
  setStewardStatus,
  stewardCounts,
  stewardDeskLead,
  stewardshipBrief,
  triggersForHouse,
  visibleStewardHouses,
  type HostMessageDraft,
  type StewardDraft,
  type StewardHouseId,
  type StewardLog,
  type StewardTierId,
  type StewardTriggerId,
  type StewardWriteResult,
} from './quiet-steward.ts';

const DAY = '2026-08-14';
const PHONE = ['801', '555', '0199'].join('-');
const LIB = readFileSync(join(process.cwd(), 'src', 'lib', 'quiet-steward.ts'), 'utf8');
const UI = readFileSync(join(process.cwd(), 'src', 'components', 'QuietStewardDesk.tsx'), 'utf8');

function memory(initial?: string): Storage {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(QUIET_STEWARD_STORAGE_KEY, initial);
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

function mustOk(result: StewardWriteResult): Extract<StewardWriteResult, { ok: true }> {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved entry');
  return result;
}

function draft(partial: Partial<StewardDraft> & Pick<StewardDraft, 'house' | 'trigger' | 'tier'>): StewardDraft {
  return { dateIso: DAY, notes: 'Guests moved inside.', ...partial };
}

function mustDraft(house: StewardHouseId, trigger: StewardTriggerId, tier: StewardTierId): HostMessageDraft {
  const result = hostMessageDraft({ house, trigger, tier });
  assert.equal(result.ok, true, `${house} ${trigger} ${tier}`);
  if (!result.ok) throw new Error('expected a draft');
  return result;
}

test('the log starts empty and the storage key is exact', () => {
  assert.equal(QUIET_STEWARD_STORAGE_KEY, 'uml-quiet-steward-v1');
  assert.equal(STEWARD_VERSION, 1);
  assert.deepEqual(emptyStewardLog().entries, []);
  assert.deepEqual(visibleStewardHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleStewardHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleStewardHouses(), [...STEWARD_HOUSES]);
  assert.equal(/lindon/i.test(stewardDeskLead(true)), false);
  assert.match(stewardDeskLead(false), /Lindon House/);
  assert.match(stewardDeskLead(true), /River House and the Ranch House/);
  assert.match(LIB, /quietHoursSentence/);
  assert.match(LIB, /SLEEPS\[house\]/);
  assert.doesNotMatch(LIB, /10:00 PM/);
  assert.doesNotMatch(LIB, /sleeps\s+\d+/i);
  assert.doesNotMatch(LIB, /river:\s*22\b/);
});

test('quiet hours and overnight caps are read from the published sources', () => {
  const clock = publishedQuietClock('river');
  assert.match(clock, /^10:00 PM \S 6:00 AM$/);
  assert.equal(publishedQuietClock('ranch'), clock);
  assert.equal(publishedQuietClock('lindon'), clock);
  assert.equal(publishedQuietClock('lindon', { hideLindon: true }), '');
  for (const house of STEWARD_HOUSES) {
    assert.equal(quietHoursSentence(house), 'Quiet hours 10 PM to 6 AM.');
    assert.equal(overnightCap(house), SLEEPS[house]);
    assert.equal(overnightCap(house, { hideLindon: house === 'lindon' }), house === 'lindon' ? null : SLEEPS[house]);
  }
  assert.equal(overnightCap('river'), SLEEPS.river);
  assert.equal(overnightCap('ranch'), SLEEPS.ranch);
  assert.equal(overnightCap('lindon'), SLEEPS.lindon);
  assert.equal(isStewardDate(DAY), true);
  assert.equal(isStewardDate('2026-02-31'), false);
  assert.equal(isStewardDate('2026-13-01'), false);
  assert.equal(isStewardDate('08/14/2026'), false);
});

test('each house gets three calm steps and cites the published clock', () => {
  for (const house of STEWARD_HOUSES) {
    const triggers = triggersForHouse(house);
    for (const trigger of triggers) {
      const playbook = composeEscalation({ house, trigger });
      assert.equal(playbook.ok, true, `${house} ${trigger}`);
      if (!playbook.ok) continue;
      assert.equal(playbook.steps.length, 3);
      assert.deepEqual(
        playbook.steps.map((step) => step.tier),
        [...STEWARD_TIERS],
      );
      assert.equal(playbook.overnightCap, SLEEPS[house]);
      assert.equal(playbook.quietHours, quietHoursSentence(house));
      assert.equal(playbook.boundary, houseStewardBoundary(house));
      const [courtesy, reminder, formal] = playbook.steps;
      assert.match(courtesy.text, /warm, hospitable nudge/);
      assert.match(courtesy.text, /Quiet hours 10 PM to 6 AM\./);
      assert.match(courtesy.text, new RegExp(playbook.quietClock.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.doesNotMatch(courtesy.text, /overnight cap/);
      assert.equal(new RegExp(`\\b${SLEEPS[house]}\\b`).test(courtesy.text), false);
      assert.match(reminder.text, /clear, calm reminder of the house rules/);
      assert.match(reminder.text, new RegExp(`The published overnight cap is ${SLEEPS[house]} guests`));
      assert.match(reminder.text, /good-neighbor expectations/);
      assert.match(formal.text, /formal final host notice/);
      assert.match(formal.text, /wrap up immediately/i);
      assert.match(formal.text, /neighborhood standing/);
      assert.match(formal.text, new RegExp(`The published overnight cap is ${SLEEPS[house]} guests`));
      for (const step of playbook.steps) {
        assert.equal(step.text.includes(playbook.boundary), true);
        assert.match(step.text, /Utah Mountain Luxury/);
        assert.equal(step.text.includes('$'), false);
        assert.equal(step.text.includes(PHONE.slice(0, 3) + '-'), false);
      }
    }
  }
});

test('house boundaries stay on the published amenities', () => {
  assert.equal(houseHasSpa('river'), true);
  assert.equal(houseHasSpa('ranch'), true);
  assert.equal(houseHasSpa('lindon'), false);
  assert.equal(houseHasSauna('river'), true);
  assert.equal(houseHasSauna('ranch'), false);
  assert.equal(houseHasSauna('lindon'), false);
  assert.deepEqual(triggersForHouse('lindon'), STEWARD_TRIGGERS.filter((trigger) => trigger !== 'spa_after_hours'));
  assert.equal(triggersForHouse('lindon', { hideLindon: true }).length, 0);
  assert.equal(triggersForHouse('river').includes('spa_after_hours'), true);

  for (const tier of STEWARD_TIERS) {
    for (const trigger of triggersForHouse('river')) {
      const text = mustDraft('river', trigger, tier).text;
      assert.match(text, /Provo Riverbank/);
      assert.match(text, /Vivian Park/);
      assert.match(text, /barrel sauna/);
      assert.match(text, /canyon walls/);
      assert.match(text, /Sound carries across the water/);
    }
    for (const trigger of triggersForHouse('ranch')) {
      const text = mustDraft('ranch', trigger, tier).text;
      assert.match(text, /pergola/);
      assert.match(text, /fenced yard and lawn/);
      assert.match(text, /foothill/);
      assert.match(text, /There is no sauna/);
      assert.doesNotMatch(text, /barrel sauna/i);
    }
    for (const trigger of triggersForHouse('lindon')) {
      const text = mustDraft('lindon', trigger, tier).text;
      assert.match(text, /residential/);
      assert.match(text, /fenced yard/);
      assert.match(text, /porch/);
      assert.match(text, /driveway/);
      assert.match(text, /curb/);
      assert.match(text, /There is no hot tub and no sauna/);
      assert.doesNotMatch(text, /barrel sauna/i);
    }
  }

  const tub = houseRules('ranch').find((rule) => rule.id === 'tub')?.text ?? '';
  assert.match(tub, /hot tub cover/);
  const ranchSpa = mustDraft('ranch', 'spa_after_hours', 'tier_2_reminder');
  assert.equal(ranchSpa.text.includes(tub), true);
  const riverSpa = mustDraft('river', 'spa_after_hours', 'tier_2_reminder');
  assert.equal(riverSpa.text.includes(tub), false);
  assert.match(riverSpa.text, /outdoor hot tub and the barrel sauna/);

  const refused = hostMessageDraft({ house: 'lindon', trigger: 'spa_after_hours', tier: 'tier_1_courtesy' });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'spa');
  const hiddenSpa = composeEscalation({ house: 'lindon', trigger: 'spa_after_hours', hideLindon: true });
  assert.equal(hiddenSpa.ok, false);
  if (!hiddenSpa.ok) assert.equal(hiddenSpa.reason, 'hidden');
  const parked = addStewardEntry(emptyStewardLog(), draft({ house: 'lindon', trigger: 'spa_after_hours', tier: 'tier_1_courtesy' }));
  assert.equal(parked.ok, false);
  if (!parked.ok) assert.equal(parked.reason, 'spa');
});

test('neighbor check-ins do not invent a complaint, a guest, or a fine', () => {
  for (const house of STEWARD_HOUSES) {
    const text = mustDraft(house, 'neighbor_check_in', 'tier_1_courtesy').text;
    assert.match(text, /does not describe a complaint/);
    assert.match(text, /does not name a neighbor/);
    assert.doesNotMatch(text, /the neighbor said|yelled|music was|they called/i);
    assert.doesNotMatch(text, /\$|\bfines?\b|801-/i);
  }
  const parking = mustDraft('river', 'parking_overflow', 'tier_1_courtesy').text;
  assert.match(parking, /parking for a crowd/);
  assert.match(parking, /canyon road/);
});

test('generated copy stays free of secrets, fines, and partner splits', () => {
  const chunks: string[] = [];
  for (const house of STEWARD_HOUSES) {
    chunks.push(houseStewardBoundary(house), publishedQuietClock(house), quietHoursSentence(house));
    for (const trigger of triggersForHouse(house)) {
      const playbook = composeEscalation({ house, trigger });
      const brief = stewardshipBrief(emptyStewardLog(), { house, todayIso: DAY });
      if (playbook.ok) chunks.push(...playbook.steps.map((step) => step.text));
      if (brief.ok) chunks.push(brief.text);
    }
  }
  const corpus = chunks.join('\n');
  assert.equal(corpus.includes('$'), false);
  assert.equal(corpus.includes('801-'), false);
  assert.equal(containsStewardLeak(corpus), false);
  assert.doesNotMatch(corpus, /door\s*code|password|wi-?fi/i);
  assert.doesNotMatch(corpus, /50\s*\/\s*50|management fee|partner split|contribution/i);
  assert.doesNotMatch(corpus, /\b(Brandon|Stephanie|Todd)\b/);
  assert.doesNotMatch(corpus, /\bfines?\b/i);
});

test('the scrubber removes codes, passwords, phones, SSNs, cards, and dollar fines', () => {
  const raw = `Yard settled. Door code 4491. Wi-Fi password AlpinePine. Call ${PHONE}. SSN 123-45-6789. Card 4111 1111 1111 1111. A $250 fine. guest@example.com`;
  const clean = scrubStewardText(raw);
  assert.match(clean, /Yard settled/);
  assert.equal(clean.includes('4491'), false);
  assert.equal(clean.includes('AlpinePine'), false);
  assert.equal(clean.includes(PHONE), false);
  assert.equal(clean.includes('123-45-6789'), false);
  assert.equal(clean.includes('4111'), false);
  assert.equal(clean.includes('$'), false);
  assert.equal(clean.includes('250'), false);
  assert.equal(clean.includes('guest@example.com'), false);
  assert.equal(containsStewardLeak(clean), false);
  const kept = scrubStewardText(`The published overnight cap is ${SLEEPS.river} guests. Quiet hours are ${publishedQuietClock('river')}.`);
  assert.match(kept, new RegExp(`\\b${SLEEPS.river}\\b`));
  assert.match(kept, /10:00 PM/);
  assert.equal(scrubStewardText('Guests moved inside before quiet hours.'), 'Guests moved inside before quiet hours.');
});

test('entries validate, scrub, filter, and count without sample guests', () => {
  const badDate = addStewardEntry(emptyStewardLog(), draft({ house: 'river', trigger: 'outdoor_noise', tier: 'tier_1_courtesy', dateIso: '2026-02-31' }));
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'date');
  const badHouse = addStewardEntry(emptyStewardLog(), draft({ house: 'cabin', trigger: 'outdoor_noise', tier: 'tier_1_courtesy' }));
  assert.equal(badHouse.ok, false);
  if (!badHouse.ok) assert.equal(badHouse.reason, 'house');
  const badTier = addStewardEntry(emptyStewardLog(), draft({ house: 'ranch', trigger: 'outdoor_noise', tier: 'urgent' }));
  assert.equal(badTier.ok, false);
  if (!badTier.ok) assert.equal(badTier.reason, 'tier');

  const saved = mustOk(
    addStewardEntry(
      emptyStewardLog(),
      draft({
        house: 'ranch',
        trigger: 'extra_day_guests',
        tier: 'tier_2_reminder',
        notes: `Driveway cleared. Door code is 4491. ${PHONE}. Fine of $40.`,
      }),
    ),
  );
  assert.equal(saved.entry.house, 'ranch');
  assert.equal(saved.entry.status, 'open');
  assert.equal(saved.entry.dateIso, DAY);
  assert.match(saved.entry.notes, /Driveway cleared/);
  assert.equal(saved.entry.notes.includes('4491'), false);
  assert.equal(saved.entry.notes.includes(PHONE), false);
  assert.equal(saved.entry.notes.includes('$'), false);
  assert.equal(saved.entry.notes.includes('40'), false);
  assert.match(saved.entry.id, /^ranch-extra-day-guests-2026-08-14$/);

  const secretOnly = mustOk(
    addStewardEntry(saved.log, draft({ house: 'river', trigger: 'outdoor_noise', tier: 'tier_1_courtesy', notes: PHONE })),
  );
  assert.equal(secretOnly.entry.notes, '');

  const edited = mustOk(
    addStewardEntry(secretOnly.log, {
      id: saved.entry.id,
      house: 'ranch',
      trigger: 'extra_day_guests',
      tier: 'tier_3_formal',
      status: 'resolved',
      dateIso: DAY,
      notes: 'Headcount was back inside the cap.',
    }),
  );
  assert.equal(edited.entry.status, 'resolved');
  assert.equal(edited.log.entries.length, 2);

  const openOnly = filterStewardEntries(edited.log, { status: 'open' });
  assert.equal(openOnly.length, 1);
  assert.equal(openOnly[0]?.house, 'river');
  const counts = stewardCounts(edited.log, { hideLindon: true });
  assert.equal(counts.total, 2);
  assert.equal(counts.resolved, 1);
  assert.equal(counts.open, 1);
  assert.equal(counts.byHouse.lindon, undefined);
  assert.equal(counts.byHouse.ranch, 1);
  assert.equal(counts.byHouse.river, 1);

  const removed = mustOk(removeStewardEntry(edited.log, secretOnly.entry.id));
  assert.equal(removed.log.entries.some((entry) => entry.id === secretOnly.entry.id), false);
  const missing = removeStewardEntry(removed.log, secretOnly.entry.id);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'missing');
  const reopened = mustOk(setStewardStatus(removed.log, saved.entry.id, 'open'));
  assert.equal(reopened.entry.status, 'open');
  const badStatus = setStewardStatus(reopened.log, saved.entry.id, 'closed');
  assert.equal(badStatus.ok, false);
  if (!badStatus.ok) assert.equal(badStatus.reason, 'status');
});

test('partner mode hides Lindon everywhere and a save keeps those rows', () => {
  const lindon = mustOk(
    addStewardEntry(emptyStewardLog(), draft({ house: 'lindon', trigger: 'neighbor_check_in', tier: 'tier_1_courtesy', notes: 'Porch quieted.' })),
  );
  const both = mustOk(
    addStewardEntry(lindon.log, draft({ house: 'river', trigger: 'parking_overflow', tier: 'tier_2_reminder', notes: 'Cars moved into the lot.' })),
  );
  assert.equal(both.log.entries.length, 2);

  const hiddenDraft = hostMessageDraft({
    house: 'lindon',
    trigger: 'outdoor_noise',
    tier: 'tier_1_courtesy',
    hideLindon: true,
  });
  assert.equal(hiddenDraft.ok, false);
  if (!hiddenDraft.ok) assert.equal(hiddenDraft.reason, 'hidden');
  const hiddenAdd = addStewardEntry(both.log, draft({ house: 'lindon', trigger: 'outdoor_noise', tier: 'tier_1_courtesy' }), {
    hideLindon: true,
  });
  assert.equal(hiddenAdd.ok, false);
  if (!hiddenAdd.ok) assert.equal(hiddenAdd.reason, 'hidden');

  const projected = projectStewardLog(both.log, { hideLindon: true });
  assert.deepEqual(
    projected.entries.map((entry) => entry.house),
    ['river'],
  );
  const brief = stewardshipBrief(both.log, { hideLindon: true, todayIso: DAY });
  assert.equal(brief.ok, true);
  if (!brief.ok) return;
  assert.deepEqual(brief.houses, ['river', 'ranch']);
  assert.match(brief.text, new RegExp(`The published overnight cap is ${SLEEPS.river} guests`));
  assert.match(brief.text, new RegExp(`The published overnight cap is ${SLEEPS.ranch} guests`));
  assert.equal(brief.text.includes(`is ${SLEEPS.lindon} guests`), false);
  assert.doesNotMatch(brief.text, /Lindon House/);
  assert.match(brief.text, /The log starts empty|Cars moved into the lot/);
  assert.equal(brief.text.includes('$'), false);

  const csv = exportStewardCsv(both.log, { hideLindon: true });
  const json = exportStewardJson(both.log, { hideLindon: true });
  assert.equal(/lindon/i.test(csv), false);
  assert.equal(/lindon/i.test(json), false);
  const parsed = JSON.parse(json) as { entries: Array<{ house: string }>; counts: { total: number } };
  assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.counts.total, 1);
  assert.match(exportStewardJson(both.log), /Lindon House/);

  const store = memory();
  saveStewardLog(store, both.log);
  const partner = loadStewardLog(store, { hideLindon: true });
  assert.equal(partner.entries.some((entry) => entry.house === 'lindon'), false);
  const resolved = mustOk(setStewardStatus(partner, partner.entries[0]?.id ?? '', 'resolved', { hideLindon: true }));
  saveStewardLog(store, resolved.log, { hideLindon: true });
  const full = loadStewardLog(store);
  assert.equal(full.entries.length, 2);
  assert.equal(full.entries.find((entry) => entry.house === 'lindon')?.notes, 'Porch quieted.');
  assert.equal(full.entries.find((entry) => entry.house === 'river')?.status, 'resolved');

  const cleared = removeStewardEntry(resolved.log, resolved.entry.id, { hideLindon: true });
  assert.equal(cleared.ok, true);
  if (!cleared.ok) return;
  saveStewardLog(store, cleared.log, { hideLindon: true });
  const afterDelete = loadStewardLog(store);
  assert.equal(afterDelete.entries.some((entry) => entry.house === 'river'), false);
  assert.equal(afterDelete.entries.find((entry) => entry.house === 'lindon')?.notes, 'Porch quieted.');
});

test('a partner save cannot replace a Lindon row that shares an id', () => {
  const store = memory();
  saveStewardLog(
    store,
    mustOk(
      addStewardEntry(emptyStewardLog(), {
        id: 'shared-id',
        house: 'lindon',
        trigger: 'outdoor_noise',
        tier: 'tier_1_courtesy',
        dateIso: DAY,
        notes: 'Keep this Lindon note.',
      }),
    ).log,
  );
  const partner = loadStewardLog(store, { hideLindon: true });
  const clash = mustOk(
    addStewardEntry(partner, {
      id: 'shared-id',
      house: 'river',
      trigger: 'outdoor_noise',
      tier: 'tier_3_formal',
      dateIso: DAY,
      notes: 'This should not erase Lindon.',
    }),
  );
  saveStewardLog(store, clash.log, { hideLindon: true });
  const full = loadStewardLog(store);
  assert.equal(full.entries.length, 1);
  assert.equal(full.entries[0]?.house, 'lindon');
  assert.equal(full.entries[0]?.notes, 'Keep this Lindon note.');
});

test('storage ignores corrupt payloads and survives a blocked store', () => {
  const store = memory('{');
  assert.deepEqual(loadStewardLog(store).entries, []);
  store.setItem(QUIET_STEWARD_STORAGE_KEY, JSON.stringify({ version: 2, entries: [{ id: 'nope' }] }));
  assert.deepEqual(loadStewardLog(store).entries, []);
  store.setItem(QUIET_STEWARD_STORAGE_KEY, '[]');
  assert.deepEqual(loadStewardLog(store).entries, []);
  store.setItem(
    QUIET_STEWARD_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      entries: [
        {
          id: 'lindon-spa-1',
          house: 'lindon',
          trigger: 'spa_after_hours',
          tier: 'tier_1_courtesy',
          status: 'open',
          dateIso: DAY,
          notes: 'Not a Lindon amenity.',
        },
        {
          id: 'lindon-outdoor-1',
          house: 'lindon',
          trigger: 'outdoor_noise',
          tier: 'tier_1_courtesy',
          status: 'open',
          dateIso: DAY,
          notes: 'Porch quiet. Door code 4491.',
        },
      ],
    }),
  );
  const loaded = loadStewardLog(store);
  assert.equal(loaded.entries.length, 1);
  assert.equal(loaded.entries[0]?.id, 'lindon-outdoor-1');
  assert.match(loaded.entries[0]?.notes ?? '', /Porch quiet/);
  assert.equal(loaded.entries[0]?.notes.includes('4491'), false);

  const boom: Storage = {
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
  assert.deepEqual(loadStewardLog(boom).entries, []);
  assert.doesNotThrow(() => saveStewardLog(boom, emptyStewardLog()));
});

test('CSV is formula-safe and JSON matches the visible log', () => {
  const saved = mustOk(
    addStewardEntry(emptyStewardLog(), {
      house: 'river',
      trigger: 'outdoor_noise',
      tier: 'tier_1_courtesy',
      dateIso: DAY,
      notes: '=HYPERLINK("http://example.test")',
    }),
  );
  const withMore = mustOk(
    addStewardEntry(saved.log, draft({ house: 'ranch', trigger: 'parking_overflow', tier: 'tier_3_formal', notes: '+cmd, "quoted"' })),
  );
  const at = mustOk(addStewardEntry(withMore.log, draft({ house: 'ranch', trigger: 'neighbor_check_in', tier: 'tier_1_courtesy', notes: '@sum' })));
  const csv = exportStewardCsv(at.log);
  assert.match(csv, /id,house,houseLabel,trigger,triggerLabel,tier,tierLabel,status,dateIso,notes/);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'@sum/);
  assert.equal(
    csv.split('\n').every((line) => !/^[=+\-@]/.test(line)),
    true,
  );
  const round = JSON.parse(exportStewardJson(at.log)) as { version: number; entries: StewardLog['entries'] };
  assert.equal(round.version, STEWARD_VERSION);
  assert.equal(round.entries.length, 3);
  assert.equal(round.entries.some((entry) => entry.house === 'lindon'), false);
  const labels = round.entries.map((entry) => entry.house);
  assert.equal(labels.includes('river'), true);
  assert.equal(labels.includes('ranch'), true);
});

test('the log stops at one hundred entries and still edits the last open row', () => {
  let state: StewardLog = emptyStewardLog();
  for (let i = 0; i < 100; i += 1) {
    const result = addStewardEntry(state, {
      id: `river-cap-${i}`,
      house: 'river',
      trigger: 'outdoor_noise',
      tier: 'tier_1_courtesy',
      dateIso: DAY,
      notes: `Observed evening ${i}.`,
    });
    assert.equal(result.ok, true);
    if (result.ok) state = result.log;
  }
  assert.equal(state.entries.length, 100);
  const overflow = addStewardEntry(state, draft({ house: 'ranch', trigger: 'outdoor_noise', tier: 'tier_1_courtesy', notes: 'One more.' }));
  assert.equal(overflow.ok, false);
  if (!overflow.ok) assert.equal(overflow.reason, 'full');
  const edited = mustOk(
    addStewardEntry(state, {
      id: 'river-cap-0',
      house: 'river',
      trigger: 'outdoor_noise',
      tier: 'tier_2_reminder',
      dateIso: DAY,
      notes: 'Still the same evening.',
    }),
  );
  assert.equal(edited.log.entries.length, 100);
  assert.equal(edited.entry.tier, 'tier_2_reminder');
});

test('the desk source stays empty, partner-safe, and editorial', () => {
  assert.match(UI, /data-bot="quiet-steward-desk"/);
  assert.match(UI, /font-display/);
  assert.match(UI, /prefers-reduced-motion/);
  assert.match(UI, /--uml-/);
  assert.match(UI, /\.select\(\)/);
  assert.match(UI, /quiet-host-draft/);
  assert.match(UI, /quiet-steward-brief/);
  assert.match(UI, /quiet-steward-save/);
  assert.doesNotMatch(UI, /\$\s?\d/);
  assert.doesNotMatch(UI, /801-/);
  assert.doesNotMatch(UI, /door\s*code|password/i);
  assert.doesNotMatch(UI, /50\s*\/\s*50|management fee|contribution/i);
  assert.match(UI, /There is no hot tub and no sauna/);
  assert.match(UI, /data-hide-lindon=\{hideLindon \? 'yes' : 'no'\}/);
  assert.match(UI, /data-empty=\{entries\.length === 0 \? 'yes' : 'no'\}/);
  assert.match(UI, /visibleStewardHouses\(hideLindon\)/);
  assert.match(UI, /saveStewardLog\(window\.localStorage/);
  assert.match(UI, /The stewardship log is empty/);
  assert.doesNotMatch(UI, /sample guest|801555|door code is/i);
  assert.equal(UI.includes(`is ${SLEEPS.river} guests`), false);
});
