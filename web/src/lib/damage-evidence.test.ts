import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  DAMAGE_CATEGORIES,
  DAMAGE_CHANNELS,
  DAMAGE_EVIDENCE_STORAGE_KEY,
  DAMAGE_HOUSES,
  DAMAGE_STATUSES,
  EVIDENCE_STEPS,
  calmGuestNote,
  categoriesForHouse,
  categoryApplies,
  categoryGrounds,
  categoryLabel,
  damageDeskLead,
  damageEvidenceCsv,
  damageEvidenceJson,
  damageTotals,
  deleteDamageCase,
  emptyDamageLog,
  emptyEvidenceChecks,
  escapeDamageCsvCell,
  evidenceScore,
  factualEvidencePacket,
  filingGuidance,
  filingUrgency,
  loadDamageLog,
  parseEstimate,
  presentDamageDesk,
  publishesHotTub,
  publishesSauna,
  quoteLabel,
  saveDamageLog,
  scrubDamageText,
  selectDamageCases,
  setEvidenceCheck,
  upsertDamageCase,
  visibleDamageHouses,
  type DamageCase,
  type DamageDraft,
  type DamageHouseId,
  type DamageLog,
  type DamageWriteOptions,
  type EvidenceStepId,
} from './damage-evidence.ts';

const TODAY = '2026-12-12';

class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function publishedBlob(house: DamageHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
  ].join('\n');
}

function draft(partial: Partial<DamageDraft> & Pick<DamageDraft, 'house' | 'title'>): DamageDraft {
  return {
    category: 'interior_furnishings',
    channel: 'direct',
    openedOn: TODAY,
    estimatedRepairUsd: null,
    ...partial,
  };
}

function mustUpsert(log: DamageLog, input: DamageDraft, opts?: DamageWriteOptions): { log: DamageLog; item: DamageCase } {
  const result = upsertDamageCase(log, input, opts);
  if (!result.ok) assert.fail(result.reason);
  return result;
}

function packetText(log: DamageLog, id: string, opts?: { hideLindon?: boolean; todayIso?: string }): string {
  const result = factualEvidencePacket(log, id, { todayIso: TODAY, ...opts });
  if (!result.ok) assert.fail(result.reason);
  return result.text;
}

test('spa rows follow the published house and stay off Lindon', () => {
  for (const house of DAMAGE_HOUSES) {
    const blob = publishedBlob(house);
    assert.equal(publishesHotTub(house), /\bhot tub\b/i.test(blob));
    assert.equal(publishesSauna(house), /\bsauna\b/i.test(blob));
    assert.equal(categoryApplies(house, 'spa_sauna_hot_tub'), publishesHotTub(house) || publishesSauna(house));
    for (const category of DAMAGE_CATEGORIES) {
      if (category === 'spa_sauna_hot_tub') continue;
      assert.equal(categoryApplies(house, category), true);
    }
  }

  assert.equal(publishesHotTub('river') && publishesSauna('river'), true);
  assert.equal(publishesHotTub('ranch'), true);
  assert.equal(publishesSauna('ranch'), false);
  assert.equal(publishesHotTub('lindon') || publishesSauna('lindon'), false);
  assert.deepEqual(categoriesForHouse('lindon'), [
    'interior_furnishings',
    'appliance_utility',
    'exterior_grounds',
    'linens_missing',
    'excess_cleaning',
  ]);
  assert.equal(categoriesForHouse('river').includes('spa_sauna_hot_tub'), true);
  assert.equal(categoriesForHouse('ranch').includes('spa_sauna_hot_tub'), true);
  assert.equal(categoryLabel('river', 'spa_sauna_hot_tub'), 'Hot tub and barrel sauna');
  assert.equal(categoryLabel('ranch', 'spa_sauna_hot_tub'), 'Hot tub under a pergola');
  assert.equal(/sauna/i.test(categoryLabel('ranch', 'spa_sauna_hot_tub')), false);
  assert.equal(/sauna/i.test(categoryGrounds('ranch', 'spa_sauna_hot_tub')), false);
  assert.match(categoryGrounds('river', 'spa_sauna_hot_tub'), /sauna/i);
  assert.equal(categoryLabel('lindon', 'spa_sauna_hot_tub'), '');

  const lindonSpa = upsertDamageCase(emptyDamageLog(), draft({ house: 'lindon', category: 'spa_sauna_hot_tub', title: 'Cover ask' }));
  assert.equal(lindonSpa.ok, false);
  if (!lindonSpa.ok) assert.equal(lindonSpa.reason, 'amenity');
  const hiddenSpa = upsertDamageCase(
    emptyDamageLog(),
    draft({ house: 'lindon', category: 'interior_furnishings', title: 'Tile' }),
    { hideLindon: true },
  );
  assert.equal(hiddenSpa.ok, false);
  if (!hiddenSpa.ok) assert.equal(hiddenSpa.reason, 'hidden');

  const ranch = mustUpsert(emptyDamageLog(), draft({ house: 'ranch', category: 'spa_sauna_hot_tub', title: 'Sauna bench by the hot tub' }));
  assert.equal(/sauna/i.test(ranch.item.title), false);
  assert.match(ranch.item.title, /hot tub/i);
  const ranchPacket = packetText(ranch.log, ranch.item.id);
  assert.match(ranchPacket, /pergola/i);
  assert.match(ranchPacket, /hot tub/i);
  assert.equal(/sauna/i.test(ranchPacket), false);
  const ranchNote = calmGuestNote(ranch.log, ranch.item.id, { todayIso: TODAY });
  if (!ranchNote.ok) assert.fail(ranchNote.reason);
  else assert.equal(/sauna/i.test(ranchNote.text), false);

  const river = mustUpsert(emptyDamageLog(), draft({ house: 'river', category: 'spa_sauna_hot_tub', title: 'Barrel sauna door' }));
  const riverPacket = packetText(river.log, river.item.id);
  assert.match(riverPacket, /hot tub/i);
  assert.match(riverPacket, /sauna/i);

  const lindon = mustUpsert(
    emptyDamageLog(),
    draft({
      house: 'lindon',
      category: 'linens_missing',
      title: 'Hot tub towels and sauna robe',
      notes: 'Guest asked about the hot tub and the barrel sauna.',
    }),
  );
  assert.equal(/sauna|hot tub/i.test(lindon.item.title), false);
  assert.equal(/sauna|hot tub/i.test(lindon.item.notes), false);
  assert.match(lindon.item.title, /towels/i);
  const lindonPacket = packetText(lindon.log, lindon.item.id);
  assert.equal(/sauna|hot tub/i.test(lindonPacket), false);
  assert.match(lindonPacket, /towels/i);
});

test('a new log is an empty case list and invents no claims or prices', () => {
  const log = emptyDamageLog();
  assert.equal(log.version, 1);
  assert.deepEqual(log.cases, []);
  assert.deepEqual(emptyEvidenceChecks(), {
    before_turnover_baseline: false,
    after_wide_and_closeup: false,
    vendor_quote_or_invoice: false,
    guest_notice_logged: false,
  });
  assert.deepEqual(visibleDamageHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleDamageHouses(true), ['river', 'ranch']);
  assert.equal(/lindon/i.test(damageDeskLead(true)), false);
  assert.match(damageDeskLead(false), /Lindon House/);
  assert.match(damageDeskLead(false), /starts empty/i);

  const csv = damageEvidenceCsv(log, { todayIso: TODAY });
  const json = damageEvidenceJson(log, { todayIso: TODAY });
  const parsed = JSON.parse(json) as { cases: unknown[]; totals: { recordedUsd: number | null; cases: number } };
  assert.equal(csv.includes('$'), false);
  assert.equal(json.includes('$'), false);
  assert.deepEqual(parsed.cases, []);
  assert.equal(parsed.totals.recordedUsd, null);
  assert.equal(parsed.totals.cases, 0);
  assert.equal(/jane|john smith|guest name/i.test(`${csv}\n${json}`), false);
  assert.deepEqual(DAMAGE_CHANNELS, ['direct', 'airbnb', 'vrbo', 'owner_wear']);
  assert.deepEqual(DAMAGE_STATUSES, ['documenting', 'awaiting_quote', 'submitted', 'resolved']);
  assert.deepEqual(EVIDENCE_STEPS, [
    'before_turnover_baseline',
    'after_wide_and_closeup',
    'vendor_quote_or_invoice',
    'guest_notice_logged',
  ]);
});

test('notes and briefs drop secrets, Utah phones, and unpublished amenities', () => {
  const dirty = [
    'The sofa cushion is torn.',
    'SSN 123-45-6789',
    'card 4111 1111 1111 1111',
    'routing number 124000054',
    'door code is 445566',
    'Wi-Fi password is SnowPine',
    'guest@example.com',
    '801-555-0199',
    '(435) 555-0148',
    '8015550199',
  ].join(' ');
  const clean = scrubDamageText(dirty, 'river');
  assert.match(clean, /sofa cushion is torn/i);
  assert.equal(scrubDamageText(clean, 'river'), clean);
  for (const secret of ['123-45-6789', '4111', '124000054', '445566', 'SnowPine', 'guest@example.com', '801-555-0199', '435', '8015550199']) {
    assert.equal(clean.includes(secret), false, secret);
  }
  assert.match(clean, /\[removed\]/);

  const saved = mustUpsert(
    emptyDamageLog(),
    draft({
      house: 'river',
      title: 'Torn sofa cushion',
      guestLabel: 'guest@example.com',
      notes: 'Wi-Fi password is SnowPine. Call 801-555-0199. Door code is 445566.',
    }),
  );
  assert.equal(saved.item.guestLabel, '');
  assert.equal(saved.item.notes.includes('SnowPine'), false);
  assert.equal(saved.item.notes.includes('801-555-0199'), false);
  assert.equal(saved.item.notes.includes('445566'), false);
  const text = packetText(saved.log, saved.item.id);
  assert.equal(text.includes('SnowPine'), false);
  assert.equal(text.includes('801-555-0199'), false);
  assert.equal(text.includes('445566'), false);
  assert.equal(text.includes('guest@example.com'), false);
  assert.match(text, /Guest: not recorded/);
  assert.match(text, /Torn sofa cushion/);
  const onlySecret = upsertDamageCase(emptyDamageLog(), draft({ house: 'river', title: 'wifi password is Secret' }));
  assert.equal(onlySecret.ok, false);
  if (!onlySecret.ok) assert.equal(onlySecret.reason, 'invalid');
});

test('quotes stay blank until a whole-dollar amount is entered', () => {
  assert.equal(parseEstimate(null), null);
  assert.equal(parseEstimate(''), null);
  assert.equal(parseEstimate('Quote pending'), null);
  assert.equal(parseEstimate(0), 0);
  assert.equal(parseEstimate('40'), 40);
  assert.equal(parseEstimate('$1,240'), 1240);
  assert.equal(parseEstimate(12.5), 'invalid');
  assert.equal(parseEstimate('-1'), 'invalid');
  assert.equal(parseEstimate('12.50'), 'invalid');
  assert.equal(parseEstimate(10_000_001), 'invalid');
  assert.equal(quoteLabel(null), 'Quote pending');
  assert.equal(quoteLabel(0), '$0');
  assert.equal(quoteLabel(1240), '$1,240');

  const pending = mustUpsert(emptyDamageLog(), draft({ house: 'ranch', title: 'Scraped chair leg' }));
  assert.equal(pending.item.estimatedRepairUsd, null);
  assert.equal(evidenceScore(pending.item.checks), 0);
  assert.equal(pending.item.status, 'documenting');
  const pendingPacket = packetText(pending.log, pending.item.id);
  assert.match(pendingPacket, /Estimate: Quote pending/);
  assert.equal(/\$\d/.test(pendingPacket), false);
  assert.match(pendingPacket, /Evidence on file: 0 of 4/);
  assert.match(pendingPacket, /not on file/);
  assert.match(pendingPacket, /not a platform filing/);
  assert.equal(/guarantee|AirCover|14 days/i.test(pendingPacket), false);

  const priced = mustUpsert(pending.log, {
    id: pending.item.id,
    house: 'ranch',
    category: 'interior_furnishings',
    channel: 'direct',
    title: 'Scraped chair leg',
    openedOn: TODAY,
    estimatedRepairUsd: '$1,240',
  });
  assert.equal(priced.item.estimatedRepairUsd, 1240);
  assert.match(packetText(priced.log, priced.item.id), /Estimate: \$1,240/);
  const rejected = upsertDamageCase(priced.log, {
    id: priced.item.id,
    house: 'ranch',
    category: 'interior_furnishings',
    channel: 'direct',
    title: 'Scraped chair leg',
    openedOn: '2026-02-31',
    estimatedRepairUsd: 10,
  });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) assert.equal(rejected.reason, 'invalid');
  assert.equal(rejected.log.cases[0]?.estimatedRepairUsd, 1240);
});

test('evidence steps score from 0 to 4 and platform urgency stays factual', () => {
  let log = mustUpsert(
    emptyDamageLog(),
    draft({
      house: 'river',
      title: 'Broken lamp',
      channel: 'airbnb',
      nextCheckInOn: '2026-12-20',
      status: 'documenting',
    }),
  ).log;
  const created = log.cases[0];
  assert.ok(created);
  assert.equal(filingUrgency(created, TODAY), 'before_next_check_in');
  const guidance = filingGuidance(created, TODAY);
  assert.match(guidance, /Airbnb/);
  assert.match(guidance, /promptly before the next guest checks in/);
  assert.match(guidance, /2026-12-20/);
  assert.match(guidance, /does not promise a payment/);
  assert.equal(/guarantee|AirCover|14 days|will pay|eligible/i.test(guidance), false);

  for (const step of EVIDENCE_STEPS) {
    const marked = setEvidenceCheck(log, created.id, step, true);
    if (!marked.ok) assert.fail(marked.reason);
    log = marked.log;
  }
  const ready = log.cases.find((item) => item.id === created.id);
  assert.ok(ready);
  assert.equal(evidenceScore(ready.checks), 4);
  assert.equal(EVIDENCE_STEPS.every((step) => ready.checks[step]), true);
  const kept = mustUpsert(log, {
    id: ready.id,
    house: 'river',
    category: 'interior_furnishings',
    channel: 'airbnb',
    title: 'Broken lamp shade',
    openedOn: TODAY,
    nextCheckInOn: '2026-12-20',
  });
  assert.equal(evidenceScore(kept.item.checks), 4);
  assert.equal(kept.item.estimatedRepairUsd, null);

  const past = mustUpsert(emptyDamageLog(), draft({ house: 'ranch', title: 'Dented sill', channel: 'vrbo', nextCheckInOn: '2026-12-01' }));
  assert.equal(filingUrgency(past.item, TODAY), 'check_window');
  assert.match(filingGuidance(past.item, TODAY), /Vrbo/);
  const direct = mustUpsert(emptyDamageLog(), draft({ house: 'ranch', title: 'Loose knob', channel: 'direct', nextCheckInOn: '2026-12-20' }));
  assert.equal(filingUrgency(direct.item, TODAY), 'none');
  const wear = mustUpsert(emptyDamageLog(), draft({ house: 'river', title: 'Faded cushion', channel: 'owner_wear' }));
  assert.equal(filingUrgency(wear.item, TODAY), 'none');
  const wearNote = calmGuestNote(wear.log, wear.item.id, { todayIso: TODAY });
  if (!wearNote.ok) assert.fail(wearNote.reason);
  else {
    assert.match(wearNote.text, /Owner wear/);
    assert.equal(/jane|john/i.test(wearNote.text), false);
  }
  const resolved = mustUpsert(
    emptyDamageLog(),
    draft({ house: 'river', title: 'Replaced bulb', channel: 'airbnb', status: 'resolved', nextCheckInOn: '2026-12-20' }),
  );
  assert.equal(filingUrgency(resolved.item, TODAY), 'none');
  assert.match(filingGuidance(resolved.item, TODAY), /Marked resolved/);
});

test('hideLindon omits Lindon from counts, packets, and exports while partner saves keep it', () => {
  const river = mustUpsert(emptyDamageLog(), draft({ house: 'river', title: 'Rug stain', estimatedRepairUsd: 100, status: 'documenting' }));
  const both = mustUpsert(river.log, draft({ house: 'lindon', title: 'Cracked lindon tile', estimatedRepairUsd: 40, status: 'awaiting_quote' }));
  const full = mustUpsert(both.log, draft({ house: 'ranch', title: 'Open quote', estimatedRepairUsd: null, status: 'submitted' }));
  const shown = damageTotals(selectDamageCases(full.log, { hideLindon: false, todayIso: TODAY }), TODAY);
  const hidden = damageTotals(selectDamageCases(full.log, { hideLindon: true, todayIso: TODAY }), TODAY);
  assert.equal(shown.cases, 3);
  assert.equal(shown.recordedUsd, 140);
  assert.equal(shown.recordedCount, 2);
  assert.equal(shown.pendingQuotes, 1);
  assert.equal(hidden.cases, 2);
  assert.equal(hidden.recordedUsd, 100);
  assert.equal(hidden.recordedCount, 1);
  assert.equal(hidden.pendingQuotes, 1);
  assert.equal(selectDamageCases(full.log, { hideLindon: true, house: 'lindon', todayIso: TODAY }).length, 0);
  assert.equal(presentDamageDesk(full.log, { hideLindon: true, status: 'awaiting_quote', todayIso: TODAY }).cases.length, 0);
  assert.equal(presentDamageDesk(full.log, { hideLindon: false, status: 'submitted', todayIso: TODAY }).cases.length, 1);

  const lindon = full.log.cases.find((item) => item.house === 'lindon');
  assert.ok(lindon);
  const hiddenPacket = factualEvidencePacket(full.log, lindon.id, { hideLindon: true, todayIso: TODAY });
  assert.equal(hiddenPacket.ok, false);
  if (!hiddenPacket.ok) {
    assert.equal(hiddenPacket.reason, 'hidden');
    assert.equal(hiddenPacket.text, '');
  }
  const csv = damageEvidenceCsv(full.log, { hideLindon: true, todayIso: TODAY });
  const json = JSON.parse(damageEvidenceJson(full.log, { hideLindon: true, todayIso: TODAY })) as {
    partnerView: boolean;
    totals: { recordedUsd: number | null };
    cases: { house: string; title: string }[];
  };
  assert.equal(csv.includes('Cracked lindon tile'), false);
  assert.equal(json.partnerView, true);
  assert.equal(json.totals.recordedUsd, 100);
  assert.equal(json.cases.some((item) => item.house === 'lindon'), false);

  const store = new MemoryStorage();
  saveDamageLog(store, full.log);
  const partnerView = loadDamageLog(store, { hideLindon: true });
  const partner = mustUpsert(partnerView, draft({ house: 'river', title: 'Second rug note' }), { hideLindon: true });
  saveDamageLog(store, partner.log, { hideLindon: true });
  const raw = JSON.parse(store.getItem(DAMAGE_EVIDENCE_STORAGE_KEY) ?? 'null') as { cases: { house: string; title: string }[] };
  assert.equal(raw.cases.some((item) => item.house === 'lindon' && item.title === 'Cracked lindon tile'), true);
  assert.equal(raw.cases.filter((item) => item.house === 'lindon').length, 1);
  saveDamageLog(store, loadDamageLog(store, { hideLindon: true }), { hideLindon: true });
  const again = JSON.parse(store.getItem(DAMAGE_EVIDENCE_STORAGE_KEY) ?? 'null') as { cases: { house: string }[] };
  assert.equal(again.cases.filter((item) => item.house === 'lindon').length, 1);

  const blocked = deleteDamageCase(loadDamageLog(store), lindon.id, { hideLindon: true });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'hidden');
  saveDamageLog(store, blocked.log, { hideLindon: true });
  assert.equal(loadDamageLog(store).cases.some((item) => item.id === lindon.id), true);

  const removed = deleteDamageCase(loadDamageLog(store), lindon.id);
  if (!removed.ok) assert.fail(removed.reason);
  saveDamageLog(store, removed.log);
  assert.equal(loadDamageLog(store).cases.some((item) => item.house === 'lindon'), false);
  assert.equal(loadDamageLog(store).cases.some((item) => item.title === 'Second rug note'), true);
});

test('storage heals bad rows and survives a blocked store', () => {
  assert.equal(DAMAGE_EVIDENCE_STORAGE_KEY, 'uml-damage-evidence-v1');
  const store = new MemoryStorage();
  store.setItem(DAMAGE_EVIDENCE_STORAGE_KEY, '[]');
  assert.deepEqual(loadDamageLog(store).cases, []);
  store.setItem(DAMAGE_EVIDENCE_STORAGE_KEY, '{');
  assert.deepEqual(loadDamageLog(store).cases, []);
  store.setItem(
    DAMAGE_EVIDENCE_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      cases: [
        {
          id: 'lindon-spa',
          house: 'lindon',
          category: 'spa_sauna_hot_tub',
          channel: 'direct',
          status: 'documenting',
          title: 'Hot tub cover',
          openedOn: TODAY,
          estimatedRepairUsd: 500,
        },
        {
          id: 'river-sofa',
          house: 'river',
          category: 'interior_furnishings',
          channel: 'direct',
          status: 'documenting',
          title: 'Torn sofa cushion',
          openedOn: TODAY,
          notes: 'SSN 123-45-6789 and 435-555-0100',
          estimatedRepairUsd: 'nope',
        },
      ],
    }),
  );
  const loaded = loadDamageLog(store);
  assert.equal(loaded.cases.length, 1);
  assert.equal(loaded.cases[0]?.title, 'Torn sofa cushion');
  assert.equal(loaded.cases[0]?.estimatedRepairUsd, null);
  assert.equal(loaded.cases[0]?.notes.includes('123-45-6789'), false);
  assert.equal(loaded.cases[0]?.notes.includes('435-555-0100'), false);

  const blocked: Storage = {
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
  assert.deepEqual(loadDamageLog(blocked).cases, []);
  assert.doesNotThrow(() => saveDamageLog(blocked, emptyDamageLog()));
});

test('csv cells escape formulas, quotes, and line breaks', () => {
  assert.equal(escapeDamageCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeDamageCsvCell('=1,2'), `"'=1,2"`);
  assert.equal(escapeDamageCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeDamageCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeDamageCsvCell('+plus'), "'+plus");
  assert.equal(escapeDamageCsvCell('@at'), "'@at");
  assert.equal(escapeDamageCsvCell('\tcmd'), "'\tcmd");
  const saved = mustUpsert(emptyDamageLog(), draft({ house: 'river', title: '=1,2', notes: 'say "hi"', guestLabel: '@at' }));
  const csv = damageEvidenceCsv(saved.log, { todayIso: TODAY });
  assert.match(csv, /id,house,category,category_label,/);
  assert.match(csv, /"'=1,2"/);
  assert.match(csv, /"say ""hi"""/);
  assert.match(csv, /'@at/);
  const priced = mustUpsert(emptyDamageLog(), draft({ house: 'ranch', title: 'Plain chair', estimatedRepairUsd: 80 }));
  assert.match(damageEvidenceCsv(priced.log, { todayIso: TODAY }), /,80,/);
  assert.equal(damageEvidenceCsv(mustUpsert(emptyDamageLog(), draft({ house: 'ranch', title: 'Plain stool' })).log, { todayIso: TODAY }).includes('$'), false);
});

test('the desk source stays on uml tokens and does not seed claims', () => {
  const lib = readFileSync(new URL('./damage-evidence.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/DamageEvidenceDesk.tsx', import.meta.url), 'utf8');
  assert.equal(/\blocalStorage\b|document\.|window\.localStorage|window\.document/.test(lib), false);
  assert.equal(/jane doe|john smith|\$\d{2,}/.test(lib), false);
  assert.match(ui, /data-bot="damage-evidence-desk"/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(ui, /todayIso\?: string/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /Copy Factual Evidence Packet/);
  assert.match(ui, /Copy Calm Guest Note/);
  assert.match(ui, /visibleDamageHouses\(hideLindon\)/);
  assert.match(ui, /categoryLabel\(deskHouse, category\)/);
  assert.match(ui, /data-bot="damage-packet"/);
  assert.match(ui, /data-bot="damage-guest-note"/);
  assert.equal(ui.includes('Lindon House'), false);
  assert.equal(/jane doe|john smith|\$\d{2,}/.test(ui), false);
});
