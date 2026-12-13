import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AgreementClausesDesk } from '../components/AgreementClausesDesk.tsx';
import { QUIET_HOURS_CLOCK, RIVER_EV_CATALOG_LINE, RIVER_ON_SITE_CHARGERS } from './carpool-coordinator.ts';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import { publishedQuietClock } from './quiet-steward.ts';
import {
  AGREEMENT_SCOPES,
  AGREEMENT_STORAGE_KEY,
  LEGAL_DISCLAIMER,
  MAX_CUSTOM_RIDERS,
  RIDER_IDS,
  SCOPE_TITLE,
  agreementQuietClock,
  assembleAgreementPacket,
  customRiderConflicts,
  deleteAgreementPreset,
  emptyAgreementStore,
  exportAgreementPresetsCsv,
  exportAgreementPresetsJson,
  formatAgreementBrief,
  formatAgreementDraft,
  isAgreementDate,
  loadAgreementPresets,
  riderEligible,
  riderRefusalReason,
  saveAgreementPresets,
  scopeSleeps,
  scrubAgreementText,
  upsertAgreementPreset,
  visibleAgreementScopes,
  type AgreementResult,
  type AgreementScope,
  type AgreementStorage,
  type RiderId,
} from './agreement-clauses.ts';

const DAY = '2026-08-14';
const NEXT = '2026-08-17';
const PHONE = ['801', '555', '0199'].join('-');
const LIB = readFileSync(join(process.cwd(), 'src', 'lib', 'agreement-clauses.ts'), 'utf8');
const UI = readFileSync(join(process.cwd(), 'src', 'components', 'AgreementClausesDesk.tsx'), 'utf8');

function memory(initial?: string): AgreementStorage & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(AGREEMENT_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.get(AGREEMENT_STORAGE_KEY) ?? null;
    },
  };
}

function packet(result: AgreementResult) {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected an agreement packet');
  return result;
}

function draftFor(scope: AgreementScope, riders: readonly RiderId[] = [], extra: { groupTitle?: string; customRiders?: { id?: string; text?: string }[] } = {}) {
  const result = packet(
    assembleAgreementPacket({
      scope,
      riders,
      groupTitle: extra.groupTitle ?? 'Canyon cousins',
      arriveIso: DAY,
      departIso: NEXT,
      todayIso: DAY,
      customRiders: extra.customRiders,
    }),
  );
  return { result, text: formatAgreementDraft(result) };
}

test('sleep caps and the quiet clock are read from the published house facts', () => {
  assert.equal(AGREEMENT_STORAGE_KEY, 'uml-agreement-clauses-v1');
  assert.equal(scopeSleeps('river'), SLEEPS.river);
  assert.equal(scopeSleeps('ranch'), SLEEPS.ranch);
  assert.equal(scopeSleeps('lindon'), SLEEPS.lindon);
  assert.equal(scopeSleeps('together'), SLEEPS_TOGETHER);
  assert.equal(scopeSleeps('together'), SLEEPS.river + SLEEPS.ranch);
  assert.equal(scopeSleeps('lindon', { hideLindon: true }), null);
  assert.match(LIB, /SLEEPS_TOGETHER/);
  assert.match(LIB, /from '\.\/house-stay'/);
  assert.match(LIB, /RIVER_ON_SITE_CHARGERS/);
  assert.match(LIB, /QUIET_HOURS_CLOCK/);
  assert.doesNotMatch(LIB, /sleeps\s+\d+/i);
  assert.equal(LIB.includes('801-'), false);
  assert.equal(LIB.includes('book now'), false);
  assert.equal(UI.includes('801-'), false);
  for (const scope of AGREEMENT_SCOPES) {
    assert.equal(agreementQuietClock(scope), QUIET_HOURS_CLOCK);
  }
  assert.equal(QUIET_HOURS_CLOCK, publishedQuietClock('river'));
  assert.equal(agreementQuietClock('lindon', { hideLindon: true }), '');
  assert.match(QUIET_HOURS_CLOCK, /10:00 PM\s+\u2013\s+6:00 AM/);
});

test('river clauses use published sleep, septic, river, sauna, chargers, and the game garage', () => {
  const { result, text } = draftFor('river');
  assert.equal(result.sleeps, SLEEPS.river);
  assert.equal(result.disclaimer, LEGAL_DISCLAIMER);
  assert.match(text, new RegExp(`\\b${SLEEPS.river}\\b`));
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS.ranch}\\b`));
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS.lindon}\\b`));
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS_TOGETHER}\\b`));
  assert.match(text, new RegExp(SCOPE_TITLE.river.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, /septic/i);
  assert.match(text, /Nothing is flushed except toilet paper/i);
  assert.match(text, /Provo River/);
  assert.match(text, /barrel sauna/i);
  assert.match(text, /hot tub/i);
  assert.match(text, new RegExp(RIVER_EV_CATALOG_LINE));
  assert.match(text, new RegExp(`${RIVER_ON_SITE_CHARGERS} on-site EV chargers`));
  assert.match(text, /heated game garage/i);
  assert.match(text, new RegExp(quietHoursSentence('river').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, new RegExp(QUIET_HOURS_CLOCK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, new RegExp(houseStay('river').checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, new RegExp(houseStay('river').checkOut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(text, /fenced\s+yard/i);
  assert.doesNotMatch(text, /\bcasita\b/i);
  assert.doesNotMatch(text, /\bpergola\b/i);
  assert.doesNotMatch(text, /Lindon House/);
  assert.equal(result.counts.total, result.clauses.length);
  assert.ok(result.counts.mandatory >= 4);
  assert.ok(result.counts.facility >= 5);
  assert.equal(text.split(LEGAL_DISCLAIMER).length - 1, 2);
});

test('ranch clauses stay on the pergola, casita, game room, and fenced foothill yard', () => {
  const { result, text } = draftFor('ranch', [...RIDER_IDS]);
  assert.equal(result.sleeps, SLEEPS.ranch);
  assert.deepEqual(
    result.warnings.map((warning) => warning.riderId),
    ['ev_charging_etiquette'],
  );
  assert.match(text, /Lindon foothills/);
  assert.match(text, /pergola/i);
  assert.match(text, /hot tub/i);
  assert.match(text, /\bcasita\b/i);
  assert.match(text, /game room/i);
  assert.match(text, /fenced yard/i);
  assert.match(text, /AWD or 4WD/);
  assert.doesNotMatch(text, /sauna/i);
  assert.doesNotMatch(text, /septic/i);
  assert.doesNotMatch(text, /\bEV\b|charger/i);
  assert.doesNotMatch(text, /riverfront|Provo River/i);
  assert.doesNotMatch(text, /game garage/i);
  assert.doesNotMatch(text, /Lindon House/);
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS.river}\\b`));
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS_TOGETHER}\\b`));
  assert.equal(text.includes('$'), false);
  assert.equal(text.includes(RIVER_EV_CATALOG_LINE), false);
});

test('lindon clauses stay on the fireplace, porch, yard, and grill', () => {
  const { result, text } = draftFor('lindon', [...RIDER_IDS]);
  assert.equal(result.sleeps, SLEEPS.lindon);
  assert.deepEqual(
    result.warnings.map((warning) => warning.riderId),
    ['spa_sauna_care', 'ev_charging_etiquette'],
  );
  assert.match(text, /stone fireplace/i);
  assert.match(text, /porch/i);
  assert.match(text, /balcony/i);
  assert.match(text, /fenced yard/i);
  assert.match(text, /barbecue grill/i);
  assert.match(text, new RegExp(`\\b${SLEEPS.lindon}\\b`));
  assert.doesNotMatch(text, /hot tub|sauna|septic|\bEV\b|charger|riverfront|Provo River|casita|pergola/i);
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS.river}\\b`));
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS.ranch}\\b`));
  assert.doesNotMatch(text, new RegExp(`\\b${SLEEPS_TOGETHER}\\b`));
  assert.equal(formatAgreementDraft(result).includes(riderRefusalReason('lindon', 'spa_sauna_care')), false);
});

test('together is the river and ranch addendum and never names Lindon', () => {
  const { result, text } = draftFor('together', [...RIDER_IDS]);
  assert.equal(result.sleeps, SLEEPS_TOGETHER);
  assert.equal(result.warnings.length, 0);
  assert.match(text, /River House \+ Utah Mountain Ranch/);
  assert.match(text, /Provo Canyon River House/);
  assert.match(text, /Utah Mountain Ranch/);
  assert.match(text, /dual-house reunion and wedding-block addendum/i);
  assert.match(text, /does not add a third house/i);
  assert.match(text, new RegExp(`\\b${SLEEPS_TOGETHER}\\b`));
  assert.match(text, new RegExp(`\\b${SLEEPS.river}\\b`));
  assert.match(text, new RegExp(`\\b${SLEEPS.ranch}\\b`));
  assert.match(text, /barrel sauna/i);
  assert.match(text, /septic/i);
  assert.match(text, new RegExp(`${RIVER_ON_SITE_CHARGERS} on-site EV chargers`));
  assert.match(text, /heated game garage/i);
  assert.match(text, /pergola/i);
  assert.match(text, /\bcasita\b/i);
  assert.match(text, /game room/i);
  assert.match(text, /fenced yard/i);
  assert.doesNotMatch(text, /lindon/i);
  assert.doesNotMatch(text, /stone fireplace|barbecue grill/i);
  assert.equal(result.clauses.some((item) => item.id === 'together-addendum'), true);
  assert.equal(draftFor('river').result.clauses.some((item) => item.id === 'together-addendum'), false);
});

test('rider eligibility refuses spa care on Lindon and EV care off the river houses', () => {
  for (const scope of AGREEMENT_SCOPES) {
    assert.equal(riderEligible(scope, 'reunion_event_day_guests'), true);
    assert.equal(riderEligible(scope, 'winter_canyon_awd'), true);
    assert.equal(riderEligible(scope, 'approved_pet_rider'), true);
    assert.equal(riderEligible(scope, 'early_late_window'), true);
    assert.equal(riderEligible(scope, 'photography_and_drone'), true);
    assert.equal(riderEligible(scope, 'spa_sauna_care'), scope !== 'lindon');
    assert.equal(riderEligible(scope, 'ev_charging_etiquette'), scope === 'river' || scope === 'together');
  }
  assert.match(riderRefusalReason('lindon', 'spa_sauna_care'), /no hot tub and no sauna/i);
  assert.match(riderRefusalReason('ranch', 'ev_charging_etiquette'), /no on-site EV chargers/i);
  assert.equal(riderRefusalReason('river', 'ev_charging_etiquette'), '');
  const ranchSpa = draftFor('ranch', ['spa_sauna_care']);
  assert.match(ranchSpa.text, /pergola hot tub/i);
  assert.doesNotMatch(ranchSpa.text, /sauna/i);
  const riverSpa = draftFor('river', ['spa_sauna_care']);
  assert.match(riverSpa.text, /barrel sauna/i);
  assert.match(riverSpa.text, /hot tub/i);
});

test('custom notes lose secrets, prices, phones, and booking language', () => {
  const bookNow = ['Book', 'now'].join(' ');
  const instantly = ['Instantly', 'book'].join(' ');
  const payNow = ['pay', 'now'].join(' ');
  const willCharge = ['we', 'will', 'charge'].join(' ');
  const messy = `Please ${bookNow} and ${instantly}. ${payNow}. ${willCharge} $40. Call ${PHONE}. guest@example.com. Door code 4491. Wi-Fi password AlpinePine. PIN 4412. SSN 123-45-6789. Card 4111 1111 1111 1111.`;
  const clean = scrubAgreementText(messy);
  assert.match(clean, /Please/i);
  assert.equal(clean.includes(bookNow), false);
  assert.equal(clean.includes(instantly), false);
  assert.equal(clean.includes(payNow), false);
  assert.equal(clean.includes(willCharge), false);
  assert.equal(clean.includes('$'), false);
  assert.equal(clean.includes('40'), false);
  assert.equal(clean.includes(PHONE), false);
  assert.equal(clean.includes('4491'), false);
  assert.equal(clean.includes('AlpinePine'), false);
  assert.equal(clean.includes('4412'), false);
  assert.equal(clean.includes('123-45-6789'), false);
  assert.equal(clean.includes('4111'), false);
  assert.equal(clean.includes('@'), false);
  assert.equal(scrubAgreementText(`Call ${PHONE}`), '');
  const kept = packet(
    assembleAgreementPacket({
      scope: 'river',
      customRiders: [
        { id: 'keep', text: 'Leave the garage tidy for the next guests.' },
        { id: 'secret', text: `Door code 4491. ${PHONE}. guest@example.com. $250.` },
        { id: 'yard', text: 'Use the fenced yard' },
        ...Array.from({ length: MAX_CUSTOM_RIDERS }, (_, index) => ({ text: `Towel note ${index} for the closet` })),
      ],
    }),
  );
  const custom = kept.clauses.filter((item) => item.kind === 'custom');
  assert.equal(custom.length, MAX_CUSTOM_RIDERS);
  assert.ok(kept.droppedCustom >= 2);
  const text = formatAgreementDraft(kept);
  assert.match(text, /garage tidy/);
  assert.equal(text.includes('4491'), false);
  assert.equal(text.includes(PHONE), false);
  assert.equal(text.includes('$'), false);
  assert.doesNotMatch(text, /fenced\s+yard/i);
  assert.equal(customRiderConflicts('ranch', 'Please use the sauna'), true);
  assert.equal(customRiderConflicts('lindon', 'The hot tub is warm'), true);
  assert.equal(customRiderConflicts('together', 'Meet at the Lindon House'), true);
  assert.equal(customRiderConflicts('ranch', 'Extra chairs for the Lindon foothills yard'), false);
});

test('every assembled draft carries the counsel disclaimer and no partner or price language', () => {
  const blobs: string[] = [];
  for (const scope of AGREEMENT_SCOPES) {
    const { result, text } = draftFor(scope, [...RIDER_IDS]);
    blobs.push(text, formatAgreementBrief(result));
    assert.equal(text.split(LEGAL_DISCLAIMER).length - 1, 2);
    assert.match(formatAgreementBrief(result), new RegExp(LEGAL_DISCLAIMER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.equal(result.counts.mandatory + result.counts.facility + result.counts.riders + result.counts.custom, result.counts.total);
  }
  const corpus = blobs.join('\n');
  assert.equal(corpus.includes('$'), false);
  assert.equal(corpus.includes(PHONE), false);
  assert.doesNotMatch(corpus, /book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(corpus, /partner\s+spend|construction|50\s*\/\s*50|management fee|security deposit/i);
  assert.equal(assembleAgreementPacket({ scope: 'cabin' }).ok, false);
  assert.equal(formatAgreementDraft(assembleAgreementPacket({ scope: 'cabin' })), '');
});

test('dates and group titles stay optional and scrubbed', () => {
  assert.equal(isAgreementDate(DAY), true);
  assert.equal(isAgreementDate('2026-02-29'), false);
  assert.equal(isAgreementDate('2024-02-29'), true);
  const inverted = packet(assembleAgreementPacket({ scope: 'river', arriveIso: NEXT, departIso: DAY }));
  assert.equal(inverted.dateNotice, 'Departure has to be after arrival.');
  assert.equal(inverted.arriveIso, NEXT);
  assert.equal(inverted.departIso, '');
  assert.match(formatAgreementDraft(inverted), new RegExp(NEXT));
  assert.equal(formatAgreementDraft(inverted).includes(DAY), false);
  const bad = packet(assembleAgreementPacket({ scope: 'ranch', arriveIso: '2026-02-31' }));
  assert.equal(bad.arriveIso, '');
  assert.equal(bad.dateNotice, 'Use a real calendar date.');
  const titled = packet(assembleAgreementPacket({ scope: 'river', groupTitle: `Call ${PHONE}` }));
  assert.equal(titled.groupTitle, 'Guest group');
  assert.equal(formatAgreementDraft(titled).includes(PHONE), false);
  const open = packet(assembleAgreementPacket({ scope: 'lindon' }));
  assert.equal(open.arriveIso, '');
  assert.equal(open.departIso, '');
  assert.equal(open.dateNotice, '');
});

test('hideLindon omits the Lindon House from scopes, drafts, and exports without erasing stored presets', () => {
  assert.deepEqual(visibleAgreementScopes(true), ['river', 'ranch', 'together']);
  assert.deepEqual(visibleAgreementScopes(false), ['river', 'ranch', 'lindon', 'together']);
  const hidden = assembleAgreementPacket({ scope: 'lindon', hideLindon: true, riders: [...RIDER_IDS] });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(formatAgreementDraft(hidden), '');
  assert.equal(formatAgreementBrief(hidden), '');
  const partnerRanch = packet(assembleAgreementPacket({ scope: 'ranch', hideLindon: true }));
  assert.match(formatAgreementDraft(partnerRanch), /Lindon foothills/);
  assert.doesNotMatch(formatAgreementDraft(partnerRanch), /Lindon House|stone fireplace/i);
  const phone = PHONE;
  const stored = {
    version: 1,
    presets: [
      {
        id: 'lindon-kept',
        name: 'Family week',
        scope: 'lindon',
        marker: 'KEEP-LINDON-PRESET',
        privatePhone: phone,
        groupTitle: `Family ${phone}`,
        arriveIso: '',
        departIso: '',
        riders: ['spa_sauna_care', 'approved_pet_rider'],
        customRiders: [{ id: 'c1', text: 'Stone fireplace note' }],
      },
      {
        id: 'river-old',
        name: 'Old river',
        scope: 'river',
        groupTitle: 'Cousins',
        arriveIso: DAY,
        departIso: NEXT,
        riders: [],
        customRiders: [],
      },
    ],
  };
  const store = memory(JSON.stringify(stored));
  const loaded = loadAgreementPresets(store, { hideLindon: true });
  assert.equal(loaded.presets.some((item) => item.scope === 'lindon'), false);
  assert.equal(JSON.stringify(loaded).includes('KEEP-LINDON-PRESET'), false);
  const saved = upsertAgreementPreset(
    loaded,
    {
      name: 'August cousins',
      scope: 'river',
      groupTitle: 'Canyon cousins',
      arriveIso: DAY,
      departIso: NEXT,
      riders: ['winter_canyon_awd'],
      customRiders: [{ text: 'Leave the garage tidy' }],
    },
    { hideLindon: true },
  );
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  saveAgreementPresets(store, saved.store, { hideLindon: true });
  const raw = store.raw() ?? '';
  const parsed = JSON.parse(raw) as { presets: Array<Record<string, unknown>> };
  const kept = parsed.presets.find((item) => item.scope === 'lindon');
  assert.ok(kept);
  assert.equal(kept?.marker, 'KEEP-LINDON-PRESET');
  assert.equal(kept?.privatePhone, phone);
  assert.equal(String(kept?.groupTitle).includes(phone), true);
  assert.equal(parsed.presets.some((item) => item.name === 'August cousins' && item.scope === 'river'), true);
  const poisoned = {
    version: 1 as const,
    presets: [
      {
        id: 'lindon-kept',
        name: 'Replaced',
        scope: 'lindon' as const,
        groupTitle: 'Guest group',
        arriveIso: '',
        departIso: '',
        riders: [],
        customRiders: [],
      },
    ],
  };
  saveAgreementPresets(store, poisoned, { hideLindon: true });
  const again = JSON.parse(store.raw() ?? '') as { presets: Array<Record<string, unknown>> };
  assert.equal(again.presets.find((item) => item.scope === 'lindon')?.marker, 'KEEP-LINDON-PRESET');
  const exported = exportAgreementPresetsJson(saved.store, { hideLindon: true });
  const csv = exportAgreementPresetsCsv(
    { version: 1, presets: [...saved.store.presets, poisoned.presets[0]!] },
    { hideLindon: true },
  );
  assert.equal(exported.toLowerCase().includes('lindon'), false);
  assert.equal(exported.includes(phone), false);
  assert.match(exported, /August cousins/);
  assert.match(exported, new RegExp(LEGAL_DISCLAIMER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(csv.toLowerCase().includes('lindon'), false);
  assert.match(csv, /August cousins/);
  assert.equal(loadAgreementPresets(store, { hideLindon: true }).presets.some((item) => item.scope === 'lindon'), false);
  const removed = deleteAgreementPreset(saved.store, 'river-old', { hideLindon: true });
  saveAgreementPresets(store, removed, { hideLindon: true });
  const afterDelete = JSON.parse(store.raw() ?? '') as { presets: Array<Record<string, unknown>> };
  assert.equal(afterDelete.presets.some((item) => item.scope === 'lindon'), true);
});

test('a partner save does not wipe unreadable storage', () => {
  const store = memory('{');
  let writes = 0;
  const guarded: AgreementStorage = {
    getItem() {
      return store.getItem(AGREEMENT_STORAGE_KEY);
    },
    setItem(key, value) {
      writes += 1;
      store.setItem(key, value);
    },
  };
  saveAgreementPresets(guarded, emptyAgreementStore(), { hideLindon: true });
  assert.equal(writes, 0);
  assert.equal(store.raw(), '{');
  assert.doesNotThrow(() =>
    saveAgreementPresets(
      {
        getItem() {
          throw new Error('blocked');
        },
        setItem() {
          throw new Error('full');
        },
      },
      emptyAgreementStore(),
      { hideLindon: true },
    ),
  );
  assert.deepEqual(loadAgreementPresets({ getItem() { throw new Error('blocked'); }, setItem() {} }).presets, []);
});

test('the desk renders for the owner and for a partner session', () => {
  const html = renderToStaticMarkup(createElement(AgreementClausesDesk, { hideLindon: false, todayIso: DAY }));
  assert.match(html, /data-bot="agreement-clauses-desk"/);
  assert.match(html, /data-hide-lindon="no"/);
  assert.match(html, new RegExp(`data-sleeps="${SLEEPS.river}"`));
  assert.match(html, new RegExp(`data-ev-chargers="${RIVER_ON_SITE_CHARGERS}"`));
  assert.match(html, /data-bot="agreement-scope-lindon"/);
  assert.match(html, /data-bot="agreement-scope-together"/);
  assert.match(html, /River \+ Ranch Together/);
  assert.match(html, /Lindon House/);
  assert.match(html, /Copy full agreement draft/);
  assert.match(html, /Download TXT/);
  assert.match(html, /Export JSON/);
  assert.match(html, /septic/i);
  assert.match(html, /barrel sauna/i);
  assert.match(html, new RegExp(`${RIVER_ON_SITE_CHARGERS} on-site EV chargers`));
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /--uml-/);
  assert.equal(html.includes(LEGAL_DISCLAIMER), true);
  assert.doesNotMatch(html, /fenced\s+yard/i);
  assert.doesNotMatch(html, /\$\d|801-|Book now|Instantly book|pay now|we will charge/i);
  const hidden = renderToStaticMarkup(createElement(AgreementClausesDesk, { hideLindon: true, todayIso: DAY }));
  assert.match(hidden, /data-hide-lindon="yes"/);
  assert.match(hidden, /data-bot="agreement-scope-river"/);
  assert.match(hidden, /data-bot="agreement-scope-ranch"/);
  assert.match(hidden, /data-bot="agreement-scope-together"/);
  assert.doesNotMatch(hidden, /data-bot="agreement-scope-lindon"/);
  assert.doesNotMatch(hidden.replace(/data-hide-lindon="yes"/g, ''), /lindon/i);
  assert.match(hidden, /pergola hot tub only/i);
  assert.equal(hidden.includes(LEGAL_DISCLAIMER), true);
  assert.match(UI, /export function AgreementClausesDesk/);
  assert.match(UI, /export type AgreementClausesDeskProps/);
  assert.match(UI, /hideLindon\?: boolean/);
  assert.match(UI, /todayIso\?: string/);
  assert.match(UI, /data-bot="agreement-clauses-desk"/);
  assert.match(UI, /navigator\.clipboard\?\.writeText/);
  assert.match(UI, /\.select\(\)/);
  assert.match(UI, /prefers-reduced-motion/);
  assert.match(UI, /:focus-visible/);
});
