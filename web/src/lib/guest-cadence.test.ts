import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { SUNDAY_HOURS_REMINDER } from './canyon-provisions.ts';
import { propertyShareUrl } from '../content/properties.ts';
import { houseProfile } from './house-catalog.ts';
import { quietHoursSentence } from './house-rules.ts';
import { houseCheckout, houseStay, STAY_CHECKOUT } from './house-stay.ts';
import { PAGES_ORIGIN } from './domain-cutover.ts';
import {
  CADENCE_HOUSES,
  CADENCE_HOUSE_LABEL,
  CADENCE_SAMPLE_CHECK_IN,
  CADENCE_SAMPLE_CHECK_OUT,
  CADENCE_SAMPLE_GUEST,
  CADENCE_STAGES,
  CADENCE_STAGE_LABEL,
  CADENCE_STORAGE_KEY,
  GROUP_PREP_LINE,
  RETURNING_GUEST_LINE,
  STAY_APP_URL,
  cadenceCounts,
  cadenceSequenceBrief,
  cadenceTextIssues,
  cleanGuestFirstName,
  emptyCadence,
  escapeCadenceCsvCell,
  exportCadenceCsv,
  exportCadenceJson,
  loadCadence,
  morningComfortFacts,
  projectCadence,
  renderCadence,
  renderCadencePortfolio,
  resetStage,
  saveCadence,
  scrubCadenceNote,
  setCustomNote,
  setStageEnabled,
  visibleCadenceHouses,
  type CadenceHouseId,
  type CadenceMessage,
  type CadencePreviewInput,
  type GuestCadenceState,
} from './guest-cadence.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const libSource = readFileSync(join(dir, 'guest-cadence.ts'), 'utf8');
const deskSource = readFileSync(join(dir, '../components/GuestCadenceDesk.tsx'), 'utf8');

const CHECK_IN = CADENCE_SAMPLE_CHECK_IN;
const CHECK_OUT = CADENCE_SAMPLE_CHECK_OUT;

function memory(initial?: string): Storage {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(CADENCE_STORAGE_KEY, initial);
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

function preview(house: CadenceHouseId, extra: Partial<CadencePreviewInput> = {}): CadencePreviewInput {
  return {
    house,
    guestFirstName: CADENCE_SAMPLE_GUEST,
    checkIn: CHECK_IN,
    checkOut: CHECK_OUT,
    winter: false,
    ...extra,
  };
}

function stage(house: CadenceHouseId, id: CadenceMessage['stage'], extra: Partial<CadencePreviewInput> = {}): CadenceMessage {
  const message = renderCadence(emptyCadence(), preview(house, extra)).find((item) => item.stage === id);
  assert.ok(message, id);
  return message;
}

function bundle(house: CadenceHouseId, winter: boolean): string {
  return renderCadence(emptyCadence(), preview(house, { winter }))
    .map((message) => [message.timing, message.subject, message.email, message.sms, message.customNote].join('\n'))
    .join('\n');
}

function extras(house: CadenceHouseId): string[] {
  const shared = new Set(STAY_CHECKOUT.map((step) => step.toLowerCase()));
  return houseCheckout(house).filter((step) => !shared.has(step.toLowerCase()));
}

test('storage key, stage order, and labels are the owner blueprint', () => {
  assert.equal(CADENCE_STORAGE_KEY, 'uml-guest-cadence-v1');
  assert.deepEqual(CADENCE_STAGES, ['confirmed', 'fourteen_days', 'three_days', 'morning_after', 'departure_thankyou']);
  assert.equal(CADENCE_STAGE_LABEL.confirmed, 'Direct Stay Confirmation & Trip-Planning Links');
  assert.equal(CADENCE_STAGE_LABEL.fourteen_days, '14-Day Pre-Arrival Check-In & Group Prep');
  assert.equal(CADENCE_STAGE_LABEL.three_days, '3-Day Arrival Timing & Authenticated Stay-App Handoff');
  assert.equal(CADENCE_STAGE_LABEL.morning_after, 'Morning-After Arrival Check-In');
  assert.equal(CADENCE_STAGE_LABEL.departure_thankyou, 'Checkout Eve & Post-Stay Gratitude Note');
  assert.deepEqual(visibleCadenceHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleCadenceHouses(true), ['river', 'ranch']);
  assert.equal(STAY_APP_URL, `${PAGES_ORIGIN}/stay/`);
});

test('a new cadence enables every stage and keeps notes empty', () => {
  const state = emptyCadence();
  assert.equal(state.version, 1);
  assert.equal(state.stages.length, 5);
  for (const row of state.stages) {
    assert.equal(row.enabled, true);
    assert.deepEqual(row.notes, {});
  }
});

test('confirmation uses stay clocks, the gallery link, and no stay-app path', () => {
  for (const house of CADENCE_HOUSES) {
    const message = stage(house, 'confirmed');
    const stay = houseStay(house);
    const gallery = propertyShareUrl(house);
    assert.equal(message.subject, `Your stay at ${CADENCE_HOUSE_LABEL[house]} is confirmed`);
    assert.equal(message.guestFirstName, 'Alex');
    assert.equal(message.sendOn, null);
    assert.equal(message.timing, 'Immediate');
    assert.ok(gallery);
    assert.ok(message.email.includes(stay.checkIn));
    assert.ok(message.email.includes(stay.checkOut));
    assert.ok(message.email.includes('December 18, 2026'));
    assert.ok(message.email.includes('December 21, 2026'));
    assert.ok(message.email.includes(gallery!));
    assert.ok(message.email.includes(stay.arrival));
    assert.ok(message.sms.includes(gallery!));
    assert.equal(message.email.includes(STAY_APP_URL), false);
    assert.equal(message.email.includes('/stay/'), false);
  }
});

test('the 14-day note carries quiet hours, Sunday hours, and group prep', () => {
  for (const house of CADENCE_HOUSES) {
    const message = stage(house, 'fourteen_days');
    assert.ok(message.email.includes(quietHoursSentence(house)));
    assert.ok(message.email.includes(SUNDAY_HOURS_REMINDER));
    assert.ok(message.email.includes(GROUP_PREP_LINE));
    assert.equal(message.sendOn, '2026-12-04');
    assert.equal(message.sms.includes(SUNDAY_HOURS_REMINDER), true);
  }
});

test('winter adds the published canyon driving note and UDOT only on the 14-day stage', () => {
  const note = houseStay('river').nearby.find((place) => place.name === 'Winter driving')?.note ?? '';
  assert.ok(note.includes('AWD'));
  for (const house of CADENCE_HOUSES) {
    const off = stage(house, 'fourteen_days', { winter: false });
    const on = stage(house, 'fourteen_days', { winter: true });
    assert.equal(off.email.includes('UDOT'), false);
    assert.equal(off.email.includes(note), false);
    assert.match(on.email, /UDOT/);
    assert.ok(on.email.includes(note));
    const confirmed = stage(house, 'confirmed', { winter: true });
    assert.equal(confirmed.email.includes('UDOT'), false);
  }
  const river = stage('river', 'fourteen_days', { winter: true });
  assert.match(river.email, /Provo Canyon/);
  const ranch = stage('ranch', 'fourteen_days', { winter: true });
  assert.match(ranch.email, /If Provo Canyon is on your plan/);
});

test('River wing clarity stays on the River 14-day note', () => {
  const river = stage('river', 'fourteen_days');
  assert.match(river.email, /Main Lodge/);
  assert.match(river.email, /Recreation Wing/);
  assert.match(river.email, /Garage Suite/);
  assert.match(river.email, /Shared grounds stay shared/);
  assert.match(river.sms, /Recreation Wing/);
  for (const house of ['ranch', 'lindon'] as const) {
    const message = stage(house, 'fourteen_days');
    assert.doesNotMatch(message.email, /Main Lodge|Recreation Wing|Garage Suite/);
    assert.doesNotMatch(bundle(house, true), /Main Lodge|Recreation Wing|Garage Suite/);
  }
  const otherRiver = stage('river', 'morning_after');
  assert.doesNotMatch(otherRiver.email, /Recreation Wing/);
});

test('the 3-day note hands arrival access to the stay app and keeps the check-in clock', () => {
  for (const house of CADENCE_HOUSES) {
    const message = stage(house, 'three_days');
    const stay = houseStay(house);
    assert.equal(message.sendOn, '2026-12-15');
    assert.ok(message.email.includes(`Check-in is ${stay.checkIn}`));
    assert.ok(!message.email.includes(STAY_APP_URL));
    assert.ok(!message.sms.includes(STAY_APP_URL));
    assert.ok(message.email.includes(stay.arrival));
    assert.ok(message.email.includes(stay.parking));
    assert.equal(message.email.includes('/properties/'), false);
    assert.equal(message.email.includes(propertyShareUrl(house) ?? 'missing-gallery'), false);
  }
});

test('only the matching individual three-day note carries the issued guest link', () => {
  const surveyToken = 'b'.repeat(32);
  const reservation = {
    id: 'stay-1', guestName: 'Alex Reed', propertyId: 'river', checkIn: CHECK_IN,
    checkOut: CHECK_OUT, payout: 0, source: 'direct', status: 'confirmed', surveyToken,
  };
  const input = preview('river', { reservation, guestFirstName: 'Alex' });
  const state = setCustomNote(emptyCadence(), 'three_days', 'river', `Stale ${STAY_APP_URL}${surveyToken}`);
  const messages = renderCadence(state, input);
  assert.deepEqual(messages.filter((m) => m.email.includes(surveyToken)).map((m) => m.stage), ['three_days']);
  const arrival = messages.find((m) => m.stage === 'three_days')!;
  for (const text of [arrival.sms, arrival.email]) assert.ok(text.includes(`${STAY_APP_URL}${surveyToken}`));
  for (const change of [
    { house: 'ranch' as const }, { hideLindon: true }, { checkIn: '2026-12-17' }, { guestFirstName: 'Other' },
    { reservation: { ...reservation, status: 'cancelled' } }, { reservation: { ...reservation, surveyToken: 'bad/path' } },
  ]) assert.ok(!JSON.stringify(renderCadence(state, { ...input, ...change })).includes(STAY_APP_URL));
  for (const output of [JSON.stringify(state), exportCadenceCsv(state, input), exportCadenceJson(state, input), cadenceSequenceBrief(state, input)]) {
    assert.ok(!output.includes(surveyToken));
  }
});

test('morning comfort quotes published house features and does not leak amenities', () => {
  for (const house of CADENCE_HOUSES) {
    const items = houseProfile(house).amenityGroups.flatMap((group) => group.items);
    const facts = morningComfortFacts(house);
    assert.ok(facts.length > 0, house);
    for (const fact of facts) assert.ok(items.includes(fact), fact);
    const message = stage(house, 'morning_after');
    for (const fact of facts) {
      assert.ok(message.email.includes(fact), `${house} ${fact}`);
      assert.ok(message.sms.includes(fact), `${house} sms ${fact}`);
    }
  }
  assert.deepEqual(morningComfortFacts('river'), ['Hot tub', 'Barrel sauna']);
  assert.deepEqual(morningComfortFacts('ranch'), ['Hot tub under a pergola']);
  assert.deepEqual(morningComfortFacts('lindon'), ['Stone fireplace', 'Covered front porch', 'Fenced yard']);

  const river = bundle('river', true);
  const ranch = bundle('ranch', true);
  const lindon = bundle('lindon', true);
  assert.match(river, /Barrel sauna/);
  assert.doesNotMatch(river, /pergola/i);
  assert.doesNotMatch(river, /stone fireplace/i);
  assert.doesNotMatch(river, /fenced yard/i);
  assert.doesNotMatch(river, /aquatics/i);
  assert.match(ranch, /Hot tub under a pergola/);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|stone fireplace|recreation wing|garage suite|septic|vivian park|provo river/i);
  assert.match(lindon, /Stone fireplace/);
  assert.match(lindon, /Covered front porch/);
  assert.match(lindon, /Fenced yard/);
  assert.doesNotMatch(lindon, /hot tub|\bsauna\b|pergola|barrel|septic|recreation wing|provo river|vivian park/i);
});

test('checkout eve uses the stay-guide clock, the house-only step, and a direct welcome', () => {
  for (const house of CADENCE_HOUSES) {
    const message = stage(house, 'departure_thankyou');
    const stay = houseStay(house);
    assert.equal(message.sendOn, '2026-12-20');
    assert.ok(message.email.includes(`Checkout is ${stay.checkOut}`));
    assert.ok(message.sms.includes(stay.checkOut));
    assert.ok(message.email.includes(RETURNING_GUEST_LINE));
    assert.equal(message.email.includes('Start the dishwasher.'), false);
    for (const step of extras(house)) assert.ok(message.email.includes(step), step);
    assert.doesNotMatch(message.email, /\breviews?\b|discount|gift card|5[- ]star|five star/i);
    assert.doesNotMatch(message.sms, /\breviews?\b|book now|pay now|instantly book/i);
  }
  const ranch = stage('ranch', 'departure_thankyou').email;
  const lindon = stage('lindon', 'departure_thankyou').email;
  assert.ok(ranch.includes('Put the hot tub cover back on.'));
  assert.equal(lindon.includes('Put the hot tub cover back on.'), false);
  assert.equal(lindon.includes('toilet paper'), false);
  assert.match(stage('river', 'departure_thankyou').email, /toilet paper/i);
});

test('send dates follow the stage offsets and bad ranges stay undated', () => {
  const messages = renderCadence(emptyCadence(), preview('ranch'));
  assert.equal(messages.find((message) => message.stage === 'confirmed')?.sendOn, null);
  assert.equal(messages.find((message) => message.stage === 'fourteen_days')?.sendOn, '2026-12-04');
  assert.equal(messages.find((message) => message.stage === 'three_days')?.sendOn, '2026-12-15');
  assert.equal(messages.find((message) => message.stage === 'morning_after')?.sendOn, '2026-12-19');
  assert.equal(messages.find((message) => message.stage === 'departure_thankyou')?.sendOn, '2026-12-20');

  const broken = renderCadence(emptyCadence(), preview('river', { checkIn: '2026-02-31', checkOut: '2026-03-02' }));
  assert.equal(broken[0]?.sendOn, null);
  assert.equal(broken[0]?.email.includes('February'), false);
  assert.ok(broken[0]?.email.includes(houseStay('river').checkIn));
  const reversed = renderCadence(emptyCadence(), preview('river', { checkIn: CHECK_OUT, checkOut: CHECK_IN }));
  assert.equal(reversed.every((message) => message.sendOn === null), true);
});

test('guest names that are not a first name become Guest', () => {
  assert.equal(cleanGuestFirstName('  Alex  '), 'Alex');
  assert.equal(cleanGuestFirstName("Mary-Jane"), 'Mary-Jane');
  assert.equal(cleanGuestFirstName("O'Neil"), "O'Neil");
  assert.equal(cleanGuestFirstName(''), 'Guest');
  assert.equal(cleanGuestFirstName('801'), 'Guest');
  assert.equal(cleanGuestFirstName('Alex 2'), 'Guest');
  const message = renderCadence(emptyCadence(), preview('river', { guestFirstName: '801-555-0199' }))[0];
  assert.equal(message?.guestFirstName, 'Guest');
  assert.equal(message?.email.includes('801-555-0199'), false);
});

test('custom notes lose door codes, PINs, Wi-Fi passwords, SSNs, phones, prices, and instant-book lines', () => {
  const raw =
    'Meet at noon. Door code 4491. Wi-Fi password SnowPine. PIN 1234. SSN 123-45-6789. Call 801-555-0199 or (435) 555-0100. Book now for $50. Instantly book. Pay now.';
  const note = scrubCadenceNote(raw);
  assert.match(note, /Meet at noon/);
  assert.equal(note.includes('4491'), false);
  assert.equal(note.includes('SnowPine'), false);
  assert.equal(note.includes('1234'), false);
  assert.equal(note.includes('123-45-6789'), false);
  assert.equal(note.includes('801-555-0199'), false);
  assert.equal(note.includes('435'), false);
  assert.equal(note.includes('$'), false);
  assert.equal(cadenceTextIssues(note).length, 0);
  assert.equal(scrubCadenceNote('wifi password: river-secret'), '');
  assert.equal(scrubCadenceNote('lock code AB-12'), '');
  assert.equal(scrubCadenceNote(42 as unknown as string), '');

  const state = setCustomNote(emptyCadence(), 'confirmed', 'river', raw);
  const stored = state.stages.find((row) => row.stage === 'confirmed')?.notes.river ?? '';
  assert.equal(stored.includes('SnowPine'), false);
  const message = renderCadence(state, preview('river')).find((item) => item.stage === 'confirmed');
  assert.ok(message?.email.includes('Meet at noon'));
  assert.ok(message?.sms.includes('Meet at noon'));
  assert.equal(message?.email.includes('4491'), false);
  assert.equal(message?.sms.includes('801-555-0199'), false);
  const csv = exportCadenceCsv(state, preview('river'));
  const json = exportCadenceJson(state, preview('river'));
  for (const body of [csv, json, message?.email ?? '', message?.sms ?? '']) {
    assert.equal(body.includes('4491'), false);
    assert.equal(body.includes('SnowPine'), false);
    assert.equal(body.includes('801-555-0199'), false);
    assert.equal(body.includes('435-555-0100'), false);
    assert.equal(body.includes('$50'), false);
    assert.equal(cadenceTextIssues(body).length, 0);
  }
});

test('every default channel stays free of secrets, prices, and instant-book phrases', () => {
  for (const winter of [false, true]) {
    for (const house of CADENCE_HOUSES) {
      const messages = renderCadence(emptyCadence(), preview(house, { winter }));
      for (const message of messages) {
        for (const text of [message.subject, message.email, message.sms, message.timing, message.customNote]) {
          assert.deepEqual(cadenceTextIssues(text), [], `${house} ${message.stage} ${winter}`);
        }
      }
      const input = { ...preview(house, { winter }) };
      assert.deepEqual(cadenceTextIssues(cadenceSequenceBrief(emptyCadence(), input)), []);
      assert.deepEqual(cadenceTextIssues(exportCadenceCsv(emptyCadence(), input)), []);
      assert.deepEqual(cadenceTextIssues(exportCadenceJson(emptyCadence(), input)), []);
    }
  }
});

test('hideLindon drops the Lindon house from render, counts, briefs, and exports', () => {
  const marked = setCustomNote(emptyCadence(), 'morning_after', 'lindon', 'Lindon stone hearth note');
  assert.equal(renderCadence(marked, preview('lindon', { hideLindon: true })).length, 0);
  const hiddenBrief = cadenceSequenceBrief(marked, preview('lindon', { hideLindon: true }));
  assert.match(hiddenBrief, /No house is in this view/);
  assert.equal(hiddenBrief.includes('Lindon'), false);
  assert.equal(hiddenBrief.includes('hearth'), false);

  const riverBrief = cadenceSequenceBrief(marked, preview('river', { hideLindon: true }));
  assert.equal(riverBrief.includes('Lindon House'), false);
  assert.equal(riverBrief.includes('hearth'), false);
  assert.match(riverBrief, /Ready: 5/);

  const csv = exportCadenceCsv(marked, { hideLindon: true, guestFirstName: 'Alex', checkIn: CHECK_IN, checkOut: CHECK_OUT });
  const json = exportCadenceJson(marked, { hideLindon: true, guestFirstName: 'Alex', checkIn: CHECK_IN, checkOut: CHECK_OUT, winter: true });
  assert.equal((csv.match(/^lindon,/gm) ?? []).length, 0);
  assert.equal((csv.match(/^river,/gm) ?? []).length, 5);
  assert.equal((csv.match(/^ranch,/gm) ?? []).length, 5);
  assert.equal(csv.includes('/properties/lindon/'), false);
  assert.equal(csv.includes('hearth'), false);
  const parsed = JSON.parse(json) as { partnerView: boolean; counts: { houses: number; messages: number }; messages: { house: string }[] };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.counts.houses, 2);
  assert.equal(parsed.counts.messages, 10);
  assert.equal(parsed.messages.some((message) => message.house === 'lindon'), false);
  assert.equal(json.includes('/properties/lindon/'), false);
  assert.equal(json.includes('hearth'), false);

  const open = exportCadenceJson(marked, { guestFirstName: 'Alex', checkIn: CHECK_IN, checkOut: CHECK_OUT });
  assert.equal(JSON.parse(open).counts.messages, 15);
  assert.equal(open.includes('hearth'), true);
});

test('a partner save keeps Lindon notes that are already on disk', () => {
  const marker = 'Lindon porch line 801-555-0148';
  const seeded = {
    version: 1,
    stages: CADENCE_STAGES.map((id) => ({
      stage: id,
      enabled: true,
      notes: id === 'confirmed' ? { lindon: marker, river: 'old river' } : {},
    })),
  };
  const store = memory(JSON.stringify(seeded));
  const loaded = loadCadence(store, { hideLindon: true });
  assert.equal(JSON.stringify(loaded).includes(marker), false);
  assert.equal(JSON.stringify(loaded).includes('Lindon'), false);
  const edited = setStageEnabled(setCustomNote(loaded, 'confirmed', 'river', 'River towels are stacked.', { hideLindon: true }), 'confirmed', false);
  assert.equal(setCustomNote(loaded, 'confirmed', 'lindon', 'should not stick', { hideLindon: true }), loaded);
  saveCadence(store, edited, { hideLindon: true });
  const disk = JSON.parse(store.getItem(CADENCE_STORAGE_KEY) ?? '{}') as GuestCadenceState;
  const confirmed = disk.stages.find((row) => row.stage === 'confirmed');
  assert.equal(confirmed?.notes.lindon, marker);
  assert.equal(confirmed?.notes.river, 'River towels are stacked.');
  assert.equal(confirmed?.enabled, false);
  const csv = exportCadenceCsv(edited, { hideLindon: true, guestFirstName: 'Alex', checkIn: CHECK_IN, checkOut: CHECK_OUT });
  assert.equal(csv.includes(marker), false);
  assert.equal(csv.includes('801-555-0148'), false);
});

test('reset clears the visible house and an owner save can clear Lindon', () => {
  let state = setCustomNote(emptyCadence(), 'confirmed', 'river', 'Bring board games.');
  state = setCustomNote(state, 'confirmed', 'lindon', 'Lindon porch line');
  state = setCustomNote(state, 'morning_after', 'lindon', 'Keep the other note');
  state = setStageEnabled(state, 'confirmed', false);
  const reset = resetStage(state, 'confirmed');
  assert.equal(reset.stages.find((row) => row.stage === 'confirmed')?.notes.river, undefined);
  assert.equal(reset.stages.find((row) => row.stage === 'confirmed')?.notes.lindon, undefined);
  assert.equal(reset.stages.find((row) => row.stage === 'confirmed')?.enabled, true);
  assert.equal(reset.stages.find((row) => row.stage === 'morning_after')?.notes.lindon, 'Keep the other note');

  const hidden = projectCadence(state, { hideLindon: true });
  const partnerReset = resetStage(hidden, 'confirmed', { hideLindon: true });
  assert.equal(partnerReset.stages.find((row) => row.stage === 'confirmed')?.notes.river, undefined);
  const store = memory();
  saveCadence(store, state);
  saveCadence(store, partnerReset, { hideLindon: true });
  const disk = JSON.parse(store.getItem(CADENCE_STORAGE_KEY) ?? '{}') as GuestCadenceState;
  assert.equal(disk.stages.find((row) => row.stage === 'confirmed')?.notes.lindon, 'Lindon porch line');
  assert.equal(disk.stages.find((row) => row.stage === 'morning_after')?.notes.lindon, 'Keep the other note');
});

test('a paused stage stays in the five-stage sequence and is marked paused', () => {
  const state = setStageEnabled(emptyCadence(), 'morning_after', false);
  const messages = renderCadence(state, preview('river'));
  assert.equal(messages.length, 5);
  assert.equal(messages.find((message) => message.stage === 'morning_after')?.enabled, false);
  const counts = cadenceCounts(messages);
  assert.equal(counts.ready, 4);
  assert.equal(counts.paused, 1);
  const brief = cadenceSequenceBrief(state, preview('river'));
  assert.match(brief, /Status: paused/);
  assert.match(brief, /Morning-After Arrival Check-In/);
  assert.match(brief, /Status: ready/);
  assert.match(brief, /Ready: 4/);
  assert.match(brief, /Paused: 1/);
  for (const label of Object.values(CADENCE_STAGE_LABEL)) assert.ok(brief.includes(label));
});

test('csv cells escape formulas, commas, quotes, and newlines', () => {
  assert.equal(escapeCadenceCsvCell('plain'), 'plain');
  assert.equal(escapeCadenceCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCadenceCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCadenceCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeCadenceCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeCadenceCsvCell('+1'), "'+1");
  assert.equal(escapeCadenceCsvCell('-1'), "'-1");
  assert.equal(escapeCadenceCsvCell('@sum'), "'@sum");
  assert.equal(escapeCadenceCsvCell('=a,b'), `"'=a,b"`);

  let state = setCustomNote(emptyCadence(), 'confirmed', 'river', '=cmd');
  state = setCustomNote(state, 'fourteen_days', 'ranch', 'Meet, then rest');
  state = setCustomNote(state, 'three_days', 'lindon', 'Say "hello"');
  const csv = exportCadenceCsv(state, { guestFirstName: 'Alex', checkIn: CHECK_IN, checkOut: CHECK_OUT });
  assert.match(csv, /'=cmd/);
  assert.match(csv, /"Meet, then rest"/);
  assert.match(csv, /"Say ""hello"""/);
  assert.match(csv, /"Alex, your stay at River House is confirmed\./);
  assert.equal(csv.endsWith('\n'), true);
  assert.match(csv.split('\n')[0] ?? '', /^house,stage,enabled,send_on,subject,sms,email,custom_note$/);
});

test('json export is pretty, dated, and portfolio-wide', () => {
  const json = exportCadenceJson(emptyCadence(), {
    guestFirstName: 'Alex',
    checkIn: CHECK_IN,
    checkOut: CHECK_OUT,
    winter: false,
  });
  assert.equal(json.endsWith('\n'), true);
  const parsed = JSON.parse(json) as { version: number; winter: boolean; checkIn: string; messages: unknown[] };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.winter, false);
  assert.equal(parsed.checkIn, CHECK_IN);
  assert.equal(parsed.messages.length, 15);
  assert.equal(renderCadencePortfolio(emptyCadence(), { hideLindon: true }).length, 10);
});

test('load and save round-trip, and bad storage fails soft', () => {
  const store = memory();
  let state = setCustomNote(emptyCadence(), 'three_days', 'ranch', 'The driveway is clear.');
  state = setStageEnabled(state, 'departure_thankyou', false);
  saveCadence(store, state);
  const loaded = loadCadence(store);
  assert.equal(loaded.stages.find((row) => row.stage === 'three_days')?.notes.ranch, 'The driveway is clear.');
  assert.equal(loaded.stages.find((row) => row.stage === 'departure_thankyou')?.enabled, false);
  assert.equal(loaded.stages.length, 5);

  assert.deepEqual(loadCadence(memory('{')), emptyCadence());
  assert.deepEqual(loadCadence(memory('{"version":2,"stages":[]}')), emptyCadence());
  const broken: Storage = {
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
  assert.deepEqual(loadCadence(broken), emptyCadence());
  assert.doesNotThrow(() => saveCadence(broken, emptyCadence()));
});

test('projectCadence hides Lindon notes while the owner copy keeps them', () => {
  const state = setCustomNote(setCustomNote(emptyCadence(), 'confirmed', 'river', 'River note'), 'confirmed', 'lindon', 'Lindon note');
  const hidden = projectCadence(state, { hideLindon: true });
  assert.equal(hidden.stages[0]?.notes.river, 'River note');
  assert.equal(hidden.stages[0]?.notes.lindon, undefined);
  assert.equal(projectCadence(state).stages[0]?.notes.lindon, 'Lindon note');
});

test('the engine stays free of DOM globals and the desk is the Alpine studio', () => {
  assert.doesNotMatch(libSource, /from 'react'|from "react"/);
  assert.doesNotMatch(libSource, /\bwindow\b|\bdocument\b/);
  assert.doesNotMatch(libSource, /4:00 PM|11:00 AM/);
  assert.match(deskSource, /data-bot="guest-cadence-desk"/);
  assert.match(deskSource, /visibleCadenceHouses\(hideLindon\)/);
  assert.match(deskSource, /data-hide-lindon=\{hideLindon \? 'yes' : 'no'\}/);
  assert.match(deskSource, /font-display/);
  assert.match(deskSource, /--uml-/);
  assert.match(deskSource, /focus-visible/);
  assert.match(deskSource, /prefers-reduced-motion/);
  assert.match(deskSource, /\.select\(\)/);
  assert.match(deskSource, /data-bot="guest-cadence-copy-stage"/);
  assert.match(deskSource, /data-bot="guest-cadence-copy-sequence"/);
  assert.match(deskSource, /data-bot="guest-cadence-export-csv"/);
  assert.match(deskSource, /data-bot="guest-cadence-export-json"/);
  assert.match(deskSource, /data-bot="guest-cadence-winter"/);
  assert.match(deskSource, /export type GuestCadenceDeskProps/);
  assert.doesNotMatch(deskSource, /door\s*codes?/i);
  assert.doesNotMatch(deskSource, /\bpasswords?\b/i);
  assert.doesNotMatch(deskSource, /\b(?:801|435)-\d{3}-\d{4}\b/);
  assert.doesNotMatch(deskSource, /\b(?:book\s+now|instantly\s+book|pay\s+now)\b/i);
  assert.doesNotMatch(deskSource, /\$\d/);
});
