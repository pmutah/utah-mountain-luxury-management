import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { houseFacts, houseProfile } from './house-catalog.ts';
import { houseStay } from './house-stay.ts';
import {
  REVIEW_REPUTATION_STORAGE_KEY,
  classifyFeedback,
  draftHostReply,
  emptyStudioState,
  guestCalledItFiveStars,
  mergeStudioWrite,
  parseStudioState,
  recoveryPlaybook,
  rememberTriage,
  replySafetyIssues,
  serializeStudioState,
  setActionDone,
  triageFeedback,
  triageQueue,
  visibleHouses,
  type FeedbackInput,
  type ReviewChannel,
  type ReviewHouseId,
} from './review-reputation.ts';

const RIVER_LOVE =
  'We loved the river, the sauna, and how clean everything was. Five stars. The group fit perfectly, the Wi-Fi was easy, and you replied the same day.';
const SECRET_NOTE =
  'Dirty towels, the hot tub was cold, and nobody responded. The door code 4821 failed. Call 801-555-0199. Wifi password is alpine123.';
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/;
const DEFENSIVE = /\b(?:unfortunately|your fault|as we stated|you should have|per our policy|but you|however you)\b/i;

function note(partial: Partial<FeedbackInput> & Pick<FeedbackInput, 'text'>): FeedbackInput {
  return {
    house: 'river',
    channel: 'direct',
    guestName: 'Sarah',
    ...partial,
  };
}

test('a delighted river note is tagged and thanked from the published listing', () => {
  const read = classifyFeedback(RIVER_LOVE);
  assert.equal(read.sentiment, 'delighted');
  assert.equal(read.friction, false);
  assert.equal(read.guestCalledItFiveStars, true);
  assert.deepEqual(read.themes, [
    'cleanliness',
    'smart_home',
    'hot_tub_sauna',
    'river_canyon',
    'communication',
    'group_fit',
  ]);
  assert.ok(read.delightSignals.some((signal) => signal.includes('love')));

  const water = houseProfile('river').highlights.find((item) => item.icon === 'water');
  const tub = houseProfile('river').highlights.find((item) => item.icon === 'tub');
  assert.ok(water && tub);
  const draft = draftHostReply(note({ text: RIVER_LOVE, channel: 'direct' }), { conciseness: 'full', warmth: 'warm' });
  assert.ok(draft);
  assert.equal(draft.sentiment, 'delighted');
  assert.equal(draft.invitesReturn, true);
  assert.equal(draft.recovery, false);
  assert.match(draft.body, /five-star note/i);
  assert.match(draft.body, /Utah Mountain Luxury/);
  assert.ok(draft.body.includes(water.detail));
  assert.ok(draft.body.includes(tub.title));
  assert.ok(draft.body.includes('Linens and towels'));
  assert.ok(draft.body.includes('Fast Wi-Fi'));
  assert.ok(draft.body.includes('Three EV chargers'));
  assert.ok(draft.body.includes(houseStay('river').checkIn));
  assert.equal(recoveryPlaybook(note({ text: RIVER_LOVE }), read).length, 0);
  const triage = triageFeedback(note({ text: RIVER_LOVE }));
  assert.ok(triage);
  assert.equal(triage.actions[0]?.priority, 'P2');
  assert.equal(triage.reply.body.includes(triage.actions[0]?.text ?? 'Internal P2'), false);
});

test('each theme stays quiet on an unrelated note', () => {
  const read = classifyFeedback('Thanks, the stay was wonderful.');
  assert.equal(read.sentiment, 'delighted');
  assert.deepEqual(read.themes, []);
  assert.equal(classifyFeedback('The towels were spotless.').themes.includes('cleanliness'), true);
  assert.equal(classifyFeedback('The thermostat and Wi-Fi were perfect.').themes.includes('smart_home'), true);
  assert.equal(classifyFeedback('The sauna was wonderful.').themes.includes('hot_tub_sauna'), true);
  assert.equal(classifyFeedback('Vivian Park and the canyon trail were beautiful.').themes.includes('river_canyon'), true);
  assert.equal(classifyFeedback('You replied before check-in. Thank you.').themes.includes('communication'), true);
  assert.equal(classifyFeedback('The whole family fit in the game room.').themes.includes('group_fit'), true);
});

test('a contrast note is mixed, and only the concern becomes a P1', () => {
  const text = 'We loved the game room and the kings, but we wish the check-in note had come a little sooner.';
  const read = classifyFeedback(text);
  assert.equal(read.sentiment, 'mixed');
  assert.equal(read.friction, true);
  assert.deepEqual(read.themes, ['communication', 'group_fit']);
  assert.deepEqual(read.frictionThemes, ['communication']);

  const games = houseProfile('ranch').highlights.find((item) => item.icon === 'games');
  const guests = houseFacts('ranch').find((fact) => fact.label === 'Guests')?.value;
  assert.ok(games && guests);
  const draft = draftHostReply(
    { house: 'ranch', channel: 'vrbo', guestName: 'Morgan', text },
    { conciseness: 'full', warmth: 'warm' },
  );
  assert.ok(draft);
  assert.match(draft.body, /careful note/i);
  assert.match(draft.body, /answer this thread today/i);
  assert.ok(draft.body.includes(games.detail));
  assert.ok(draft.body.includes(guests));
  assert.ok(draft.body.includes(houseStay('ranch').checkIn));
  assert.doesNotMatch(draft.body, /five-star/i);
  assert.equal(draft.invitesReturn, true);
  const actions = recoveryPlaybook({ house: 'ranch', channel: 'vrbo', text }, read);
  assert.equal(actions.length, 1);
  assert.equal(actions[0]?.priority, 'P1');
  assert.equal(actions[0]?.theme, 'communication');
  assert.equal(draft.body.includes(actions[0]?.text ?? ''), false);
  assert.doesNotMatch(draft.body, DEFENSIVE);
});

test('strong friction stays a recovery even when the note also praises the house', () => {
  const text = 'We loved the view, but the towels were dirty.';
  const read = classifyFeedback(text);
  assert.equal(read.sentiment, 'friction_recovery');
  assert.equal(read.friction, true);
  assert.ok(read.delightSignals.some((signal) => signal.includes('love')));
  assert.ok(read.frictionSignals.includes('dirty'));
  assert.deepEqual(read.frictionThemes, ['cleanliness']);
  const draft = draftHostReply(note({ text, channel: 'airbnb' }), { warmth: 'warm', conciseness: 'balanced' });
  assert.ok(draft);
  assert.equal(draft.recovery, true);
  assert.match(draft.body, /fell short/i);
  assert.match(draft.body, /Airbnb/);
  assert.match(draft.body, /walk The River House/i);
  assert.doesNotMatch(draft.body, /five-star/i);
  assert.doesNotMatch(draft.body, /Internal P1/);
  assert.doesNotMatch(draft.body, DEFENSIVE);
  assert.equal(draft.body.includes('/properties/'), false);
});

test('the stars on this one review change the read, and a negated five does not get a five-star thanks', () => {
  assert.equal(classifyFeedback('We loved every minute.', 2).sentiment, 'friction_recovery');
  assert.equal(classifyFeedback('Quiet stay.', 3).sentiment, 'mixed');
  assert.equal(classifyFeedback('Quiet stay.', 4).sentiment, 'delighted');
  assert.equal(guestCalledItFiveStars('This was not five stars.'), false);
  const denied = draftHostReply(note({ text: 'This was not five stars. The towels were dirty.' }));
  assert.ok(denied);
  assert.equal(denied.sentiment, 'friction_recovery');
  assert.doesNotMatch(denied.body, /five-star/i);
  const plain = draftHostReply(note({ text: 'We loved the fire pit and the yard. The whole group fit.' }));
  assert.ok(plain);
  assert.equal(plain.sentiment, 'delighted');
  assert.doesNotMatch(plain.body, /five-star|rated\s+\d|out of 5|star average/i);
});

test('channel drafts differ, and only direct and Google offer the house page', () => {
  const input = { house: 'river' as const, text: RIVER_LOVE, guestName: 'Sarah' };
  const tone = { warmth: 'warm' as const, conciseness: 'brief' as const };
  const drafts = (['direct', 'airbnb', 'vrbo', 'google'] as const).map((channel) => {
    const draft = draftHostReply({ ...input, channel }, tone);
    assert.ok(draft);
    return draft;
  });
  const [direct, airbnb, vrbo, google] = drafts;
  assert.ok(direct && airbnb && vrbo && google);
  assert.equal(new Set(drafts.map((draft) => draft.body)).size, 4);
  assert.match(direct.body, /directly/i);
  assert.ok(direct.body.includes('/properties/river/'));
  assert.match(airbnb.body, /Airbnb/);
  assert.match(airbnb.body, /welcome you back/i);
  assert.equal(airbnb.body.includes('/properties/'), false);
  assert.doesNotMatch(airbnb.body, /https?:\/\//);
  assert.match(vrbo.body, /Vrbo/);
  assert.equal(vrbo.body.includes('/properties/'), false);
  assert.match(google.body, /Google/);
  assert.match(google.body, /directly/i);
  assert.ok(google.body.includes('/properties/river/'));
  for (const draft of drafts) {
    assert.ok(draft.body.includes('The River House'));
    assert.match(draft.body, /Utah Mountain Luxury/);
    assert.equal(draft.invitesReturn, true);
    assert.deepEqual(replySafetyIssues(draft.body), []);
  }

  const recovery = draftHostReply(note({ text: 'Nobody responded and the towels were dirty.', channel: 'google' }));
  assert.ok(recovery);
  assert.match(recovery.body, /Google/);
  assert.match(recovery.body, /directly/i);
  assert.equal(recovery.body.includes('/properties/'), false);
});

test('house replies stay inside that house listing', () => {
  const river = draftHostReply({ house: 'river', channel: 'direct', text: 'The Wi-Fi and the sauna were wonderful. Five stars.' }, { conciseness: 'full' });
  const ranch = draftHostReply({ house: 'ranch', channel: 'direct', text: 'The hot tub under the lights was wonderful. Five stars.' }, { conciseness: 'full' });
  const lindon = draftHostReply(
    { house: 'lindon', channel: 'google', text: 'The Wi-Fi was wonderful and the mountain view was perfect. Five stars.' },
    { conciseness: 'full', warmth: 'warm' },
  );
  const aquaticsNote = draftHostReply(
    { house: 'lindon', channel: 'direct', text: 'The aquatics center across the street was wonderful. Five stars.' },
    { conciseness: 'full' },
  );
  assert.ok(river && ranch && lindon && aquaticsNote);
  assert.notEqual(river.body, ranch.body);
  assert.match(river.body, /Three EV chargers/);
  assert.doesNotMatch(ranch.body, /EV charger/i);
  const pergola = houseProfile('ranch').highlights.find((item) => item.icon === 'tub');
  assert.ok(pergola);
  assert.ok(ranch.body.includes(pergola.detail));
  const kings = houseProfile('ranch').highlights.find((item) => item.icon === 'group');
  const ranchGroup = draftHostReply(
    { house: 'ranch', channel: 'direct', text: 'Every king bed was perfect and the whole family fit. Five stars.' },
    { conciseness: 'balanced' },
  );
  assert.ok(kings && ranchGroup);
  assert.ok(ranchGroup.body.includes(kings.title));
  assert.ok(ranchGroup.body.includes(houseFacts('ranch').find((fact) => fact.label === 'Guests')?.value ?? ''));

  const aquatics = houseProfile('lindon').highlights.find((item) => item.icon === 'water');
  const timpanogos = houseProfile('lindon').highlights.find((item) => item.icon === 'mountain');
  assert.ok(aquatics && timpanogos);
  assert.ok(aquaticsNote.body.includes(aquatics.detail));
  assert.ok(lindon.body.includes(timpanogos.detail));
  assert.match(lindon.body, /Smart TVs/);
  assert.doesNotMatch(lindon.body, /Fast Wi-Fi|EV charger|pergola|barrel sauna/i);
  const missingTub = draftHostReply(
    { house: 'lindon', channel: 'direct', text: 'The sauna was wonderful. Five stars.' },
    { conciseness: 'balanced' },
  );
  assert.ok(missingTub);
  assert.match(missingTub.body, /does not list a hot tub or sauna/i);
  assert.doesNotMatch(missingTub.body, /pergola|barrel sauna/i);
});

test('a secret-laden complaint never reaches the reply, the actions, or the evidence', () => {
  const input = note({ text: SECRET_NOTE, channel: 'airbnb', guestName: 'Pat 801-555-0199' });
  const item = triageFeedback(input, { conciseness: 'full' });
  assert.ok(item);
  assert.equal(item.sentiment, 'friction_recovery');
  assert.equal(item.friction, true);
  assert.ok(item.themes.includes('cleanliness'));
  assert.ok(item.themes.includes('hot_tub_sauna'));
  assert.ok(item.themes.includes('smart_home'));
  assert.ok(item.themes.includes('communication'));
  const blob = JSON.stringify(item);
  assert.equal(blob.includes('4821'), false);
  assert.equal(blob.includes('555-0199'), false);
  assert.equal(blob.includes('alpine123'), false);
  assert.equal(PHONE.test(blob), false);
  assert.equal(item.guestLabel.includes('555'), false);
  assert.equal(item.evidence.smart_home, 'noted privately');
  assert.ok(item.actions.every((action) => action.priority === 'P1'));
  assert.ok(item.actions.length >= 1);
  for (const action of item.actions) assert.equal(item.reply.body.includes(action.text), false);
  assert.doesNotMatch(item.reply.body, /door\s*code|password|passcode/i);
  assert.doesNotMatch(item.reply.body, DEFENSIVE);
  assert.deepEqual(replySafetyIssues(item.reply.body), []);
  assert.equal(JSON.stringify(item).includes('aggregateRating'), false);
});

test('safety holds across houses and channels for both a thank-you and a recovery', () => {
  const houses: ReviewHouseId[] = ['river', 'ranch', 'lindon'];
  const channels: ReviewChannel[] = ['direct', 'airbnb', 'vrbo', 'google'];
  const samples = [RIVER_LOVE, SECRET_NOTE, 'We loved the game room, but we wish the note had come sooner.'];
  for (const house of houses) {
    for (const channel of channels) {
      for (const text of samples) {
        const item = triageFeedback({ house, channel, text, guestName: 'Alex' }, { conciseness: 'full', warmth: 'generous' });
        assert.ok(item);
        assert.deepEqual(replySafetyIssues(item.reply.body), []);
        assert.equal(PHONE.test(JSON.stringify(item)), false);
        assert.equal(JSON.stringify(item).includes('4821'), false);
        assert.equal(JSON.stringify(item).includes('alpine123'), false);
        assert.doesNotMatch(item.reply.body, DEFENSIVE);
        assert.doesNotMatch(item.reply.body, /!/);
        assert.equal(item.reply.body.includes('aggregateRating'), false);
      }
    }
  }
});

test('hideLindon removes Lindon notes from the queue, the draft, and the partner view', () => {
  assert.deepEqual(visibleHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleHouses(false), ['river', 'ranch', 'lindon']);
  const lindonText = 'Alex adored the aquatics center across the street and the stone fireplace. Five stars.';
  const queue = triageQueue(
    [
      { id: 'lindon-note', house: 'lindon', channel: 'airbnb', guestName: 'Alex', text: lindonText },
      { id: 'river-note', house: 'river', channel: 'direct', guestName: 'Blair', text: 'The river and the sauna were wonderful. Five stars.' },
    ],
    { conciseness: 'full' },
    { hideLindon: true },
  );
  assert.equal(queue.hiddenLindon, 1);
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0]?.house, 'river');
  const hidden = JSON.stringify(queue);
  assert.equal(hidden.includes('aquatics'), false);
  assert.equal(hidden.includes('Alex'), false);
  assert.equal(hidden.includes('fireplace'), false);
  assert.equal(hidden.includes('/properties/lindon/'), false);
  assert.equal(draftHostReply({ house: 'lindon', channel: 'direct', text: lindonText }, {}, { hideLindon: true }), null);
  assert.equal(triageFeedback({ house: 'lindon', channel: 'direct', text: lindonText }, {}, { hideLindon: true }), null);

  const shown = triageFeedback({ house: 'lindon', channel: 'direct', text: lindonText }, { conciseness: 'full' });
  assert.ok(shown);
  assert.ok(shown.reply.body.includes(houseProfile('lindon').highlights.find((item) => item.icon === 'water')?.detail ?? 'missing'));
});

test('a partner save keeps Lindon follow-ups in storage without showing them', () => {
  const lindon = triageFeedback({
    id: 'stay-lindon',
    house: 'lindon',
    channel: 'google',
    guestName: 'Alex',
    text: 'The aquatics center was wonderful. Five stars.',
  });
  const river = triageFeedback({
    id: 'stay-river',
    house: 'river',
    channel: 'direct',
    text: 'The river was wonderful. Five stars.',
  });
  assert.ok(lindon && river);
  const stored = rememberTriage(rememberTriage(emptyStudioState(), lindon, '2026-12-12T12:00:00.000Z'), river, '2026-12-12T12:05:00.000Z');
  const raw = serializeStudioState(stored);
  const partner = parseStudioState(raw, true);
  assert.equal(partner.entries.length, 1);
  assert.equal(partner.entries[0]?.house, 'river');
  assert.equal(JSON.stringify(partner).includes('aquatics'), false);
  assert.equal(JSON.stringify(partner).includes('Alex'), false);

  const toggled = setActionDone(partner, river.id, river.actions[0]?.id ?? '', true);
  const written = mergeStudioWrite(raw, toggled.entries, true);
  const admin = parseStudioState(written, false);
  const again = parseStudioState(written, true);
  assert.equal(admin.entries.some((entry) => entry.house === 'lindon'), true);
  assert.equal(again.entries.some((entry) => entry.house === 'lindon'), false);
  assert.equal(again.entries[0]?.actions[0]?.done, true);
  assert.equal(JSON.stringify(again).includes('aquatics'), false);
  assert.equal(parseStudioState('{', true).entries.length, 0);
  assert.equal(rememberTriage(emptyStudioState(), lindon, '2026-12-12T12:00:00.000Z', { hideLindon: true }).entries.length, 0);
});

test('a blank box does not invent a review, a score, or a house story', () => {
  const draft = draftHostReply({ house: 'river', channel: 'airbnb', text: '   ' });
  assert.ok(draft);
  assert.match(draft.body, /own words/i);
  assert.match(draft.body, /Airbnb/);
  assert.equal(draft.invitesReturn, false);
  assert.equal(draft.grounding.length, 0);
  assert.doesNotMatch(draft.body, /five-star|Vivian|Provo River|Sleeps|hot tub|sauna/i);
  assert.equal(triageFeedback({ house: 'river', channel: 'direct', text: '' })?.actions.length, 0);
  const starsOnly = draftHostReply({ house: 'ranch', channel: 'direct', text: '', guestStars: 5 });
  assert.ok(starsOnly);
  assert.match(starsOnly.body, /five-star/i);
  assert.equal(starsOnly.grounding.length, 0);
  assert.doesNotMatch(starsOnly.body, /pergola|game room|Sleeps/i);
});

test('warmth and length change the draft without a property score or an exclamation', () => {
  const input = note({ text: RIVER_LOVE });
  const brief = draftHostReply(input, { warmth: 'understated', conciseness: 'brief' });
  const full = draftHostReply(input, { warmth: 'generous', conciseness: 'full' });
  assert.ok(brief && full);
  assert.notEqual(brief.body, full.body);
  assert.ok(full.body.length > brief.body.length);
  assert.doesNotMatch(brief.body, /grateful|great deal|public card/i);
  assert.match(full.body, /grateful/i);
  assert.match(full.body, /public card/i);
  assert.doesNotMatch(brief.body, /!/);
  assert.doesNotMatch(full.body, /!/);
  assert.doesNotMatch(full.body, /rated\s+\d|out of 5|star average/i);
  assert.equal(full.body.includes(houseProfile('river').setting), true);
});

test('stored notes are scrubbed, and the studio wires the partner filter', () => {
  const leaked = JSON.stringify({
    entries: [
      {
        id: 'leaked',
        house: 'river',
        channel: 'direct',
        guestLabel: 'Pat',
        sentiment: 'friction_recovery',
        themes: ['smart_home'],
        frictionThemes: ['smart_home'],
        friction: true,
        text: 'Call 801-555-0199 about door code 4821.',
        reply: 'Please use door code 4821 or call 801-555-0199.',
        actions: [{ id: 'leaked:stay', priority: 'P1', theme: 'stay', text: 'Internal P1: Call 801-555-0199.', done: false }],
        savedAt: '2026-12-12T00:00:00.000Z',
      },
    ],
  });
  const cleaned = parseStudioState(leaked, false);
  const blob = JSON.stringify(cleaned);
  assert.equal(blob.includes('4821'), false);
  assert.equal(blob.includes('555-0199'), false);
  assert.equal(PHONE.test(blob), false);

  const lib = readFileSync(join(process.cwd(), 'src', 'lib', 'review-reputation.ts'), 'utf8');
  const ui = readFileSync(join(process.cwd(), 'src', 'components', 'ReviewReputationStudio.tsx'), 'utf8');
  assert.equal(lib.includes(['aggregate', 'Rating'].join('')), false);
  assert.equal(ui.includes(['aggregate', 'Rating'].join('')), false);
  assert.equal(PHONE.test(lib), false);
  assert.equal(PHONE.test(ui), false);
  assert.match(ui, /data-bot="review-reputation-studio"/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(ui, /REVIEW_REPUTATION_STORAGE_KEY/);
  assert.equal(ui.includes(REVIEW_REPUTATION_STORAGE_KEY) || ui.includes('REVIEW_REPUTATION_STORAGE_KEY'), true);
  assert.match(ui, /--uml-/);
  assert.doesNotMatch(ui, /#[0-9a-fA-F]{3,8}\b/);
  assert.match(ui, /review-copy-reply/);
  assert.match(ui, /review-save-followup/);
  assert.match(ui, /mergeStudioWrite/);
  assert.match(ui, /localStorage/);
});
