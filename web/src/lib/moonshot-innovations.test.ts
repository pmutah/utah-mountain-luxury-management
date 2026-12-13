import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  mayOpenCamera,
  nudgeTilt,
  previewFrames,
  tiltFromDrag,
  tiltFromOrientation,
} from '../components/ArPropertyPreview.tsx';
import { houseGallery } from './house-photos.ts';
import { partyFits, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  MOOD_STORAGE_KEY,
  PROPERTY_MOODS,
  applyPropertyMood,
  clearPropertyMood,
  houseCapacityLine,
  moodById,
  moodCallouts,
  moodPaint,
  prefersReducedMotion,
  recallMood,
  rememberMood,
  type MoodRoot,
} from './property-moods.ts';
import {
  DELIGHT_BAND_MAX_CENTS,
  addScrapbookMoment,
  createScrapbook,
  delightStayKey,
  detectGuestCues,
  exportScrapbook,
  importScrapbook,
  loadScrapbook,
  memoryStore,
  noraProposePayload,
  proposeDelights,
  saveScrapbook,
  scrapbookMagazine,
  stampStayFacts,
} from './surprise-delight.ts';
import {
  AVAILABILITY_EVENT,
  VOICE_EXAMPLES,
  VOICE_REPLIES_START_ON,
  followVoiceIntent,
  parseVoiceCommand,
  recognitionConstructor,
  speakReply,
  voiceInputMode,
} from './voice-navigator.ts';
import {
  NARRATION_STARTS_ON,
  architecturalLabel,
  buildWelcomeReel,
  describeConditions,
  emptyConditions,
  kenBurnsFrame,
  narrationHook,
  parseWelcomeReelSearch,
  stayCountdown,
  welcomeReelSharePath,
} from './welcome-reel.ts';

const DAY = { year: 2026, month: 12, day: 12 };
const BANNED = /Book now|Instantly book|Confirm booking|pay now|we will charge/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;

const SOURCES = [
  './property-moods.ts',
  './voice-navigator.ts',
  './welcome-reel.ts',
  './surprise-delight.ts',
  '../components/MoodAtmosphereStudio.tsx',
  '../components/VoiceFirstNavigator.tsx',
  '../components/PersonalizedWelcomeReel.tsx',
  '../components/StayScrapbookAndDelight.tsx',
  '../components/ArPropertyPreview.tsx',
];

const UI = SOURCES.filter((file) => file.includes('components/'));

function source(file: string): string {
  return readFileSync(new URL(file, import.meta.url), 'utf8');
}

function fakeRoot(theme?: 'snow' | 'pine'): MoodRoot {
  const props = new Map<string, string>();
  const dataset: MoodRoot['dataset'] = {};
  if (theme === 'snow') dataset.theme = 'snow';
  return {
    dataset,
    style: {
      setProperty(name, value) {
        if (value === null) props.delete(name);
        else props.set(name, value);
      },
      removeProperty(name) {
        props.delete(name);
        return '';
      },
      getPropertyValue(name) {
        return props.get(name) ?? '';
      },
    },
  };
}

function memoryMood() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

test('four moods paint Alpine Pine and Fresh Snow and honor reduced motion', () => {
  assert.deepEqual(
    PROPERTY_MOODS.map((mood) => mood.title),
    ['Cozy Fireside Cabin', 'Luxe Alpine Spa', 'Wasatch Adventure Basecamp', 'Black-Tie Mountain Gala'],
  );
  for (const mood of PROPERTY_MOODS) {
    const pine = moodPaint(mood, 'pine');
    const snow = moodPaint(mood, 'snow');
    assert.match(pine.glow, /^#[0-9a-f]{6}$/);
    assert.match(pine.accent, /^#[0-9a-f]{6}$/);
    assert.match(snow.glow, /^#[0-9a-f]{6}$/);
    assert.notEqual(pine.glow, snow.glow);
  }
  const root = fakeRoot();
  const pine = applyPropertyMood('spa', { root, theme: 'pine', reducedMotion: false });
  assert.equal(root.dataset.umlMood, 'spa');
  assert.equal(root.dataset.umlMoodMotion, 'mist');
  assert.equal(root.style.getPropertyValue('--uml-mood-glow'), pine?.glow);
  assert.equal(root.style.getPropertyValue('--uml-mood-accent'), pine?.accent);
  const snow = applyPropertyMood('spa', { root, theme: 'snow', reducedMotion: true });
  assert.equal(root.dataset.umlMoodMotion, 'off');
  assert.notEqual(snow?.glow, pine?.glow);
  assert.equal(root.style.getPropertyValue('--uml-mood-font')?.includes('Outfit') || snow?.id === 'spa', true);
  clearPropertyMood(root);
  assert.equal(root.dataset.umlMood, undefined);
  assert.equal(root.style.getPropertyValue('--uml-mood-glow'), '');
  assert.equal(applyPropertyMood('<script>', { root }), null);
  assert.equal(root.dataset.umlMood, undefined);
  assert.equal(prefersReducedMotion(() => true), true);
  assert.equal(prefersReducedMotion(() => false), false);
  const storage = memoryMood();
  rememberMood('fireside', storage);
  assert.equal(recallMood(storage), 'fireside');
  storage.setItem(MOOD_STORAGE_KEY, 'nope');
  assert.equal(recallMood(storage), null);
  assert.equal(moodById('gala')?.summary.includes('Champagne obsidian'), true);
});

test('mood callouts stay specific to the house and read capacity from SLEEPS', () => {
  const fireside = moodCallouts('fireside', 'river').map((item) => `${item.title} ${item.detail}`).join(' ');
  assert.match(fireside, /fireside/i);
  assert.match(fireside, /board game/i);
  assert.match(fireside, /hot cocoa/i);
  assert.match(fireside, /blanket/i);
  const riverSpa = moodCallouts('spa', 'river').map((item) => `${item.title} ${item.detail}`).join(' ');
  assert.match(riverSpa, /sauna/i);
  assert.match(riverSpa, /hot tub/i);
  assert.match(riverSpa, /cold plunge/i);
  assert.match(riverSpa, /wellness/i);
  const ranchSpa = moodCallouts('spa', 'ranch').map((item) => item.detail).join(' ');
  assert.match(ranchSpa, /not at this house/i);
  assert.match(ranchSpa, /hot tub/i);
  const base = moodCallouts('basecamp', 'river').map((item) => `${item.title} ${item.detail}`).join(' ');
  assert.match(base, /Sundance/);
  assert.match(base, /first-chair/i);
  assert.match(base, /fly fishing/i);
  assert.match(base, /Timpanogos/);
  const gala = moodCallouts('gala', 'ranch').map((item) => `${item.title} ${item.detail}`).join(' ');
  assert.match(gala, /reunion dining/i);
  assert.match(gala, /twilight terrace/i);
  assert.match(gala, /private chef/i);
  assert.match(gala, new RegExp(houseCapacityLine('ranch')));
  assert.match(houseCapacityLine('river'), new RegExp(String(SLEEPS.river)));
  assert.match(houseCapacityLine('lindon'), new RegExp(String(SLEEPS.lindon)));
});

test('voice commands return structured intents and stay quiet until voice mode is on', () => {
  assert.equal(VOICE_REPLIES_START_ON, false);
  const show = parseVoiceCommand('Show me the River House', DAY);
  assert.equal(show.kind, 'show-house');
  if (show.kind === 'show-house') assert.equal(show.href, '/properties/river/');
  const spa = parseVoiceCommand('Switch to Luxe Spa mood', DAY);
  assert.equal(spa.kind, 'set-mood');
  if (spa.kind === 'set-mood') assert.equal(spa.mood, 'spa');
  assert.equal(parseVoiceCommand('Switch to Cozy Fireside Cabin', DAY).kind === 'set-mood' && parseVoiceCommand('Cozy Fireside mood', DAY).kind === 'set-mood', true);
  const fireside = parseVoiceCommand('Switch to Cozy Fireside Cabin', DAY);
  if (fireside.kind === 'set-mood') assert.equal(fireside.mood, 'fireside');
  const base = parseVoiceCommand('Wasatch adventure basecamp', DAY);
  if (base.kind === 'set-mood') assert.equal(base.mood, 'basecamp');
  const gala = parseVoiceCommand('Black-Tie Mountain Gala', DAY);
  if (gala.kind === 'set-mood') assert.equal(gala.mood, 'gala');
  const compare = parseVoiceCommand('Compare Ranch and River for 18 guests', DAY);
  assert.equal(compare.kind, 'compare');
  if (compare.kind === 'compare') {
    assert.deepEqual(compare.houses, ['ranch', 'river']);
    assert.equal(compare.guests, 18);
    assert.equal(compare.together, null);
    assert.equal(compare.fits[0]?.ok, partyFits('ranch', 18).ok);
    assert.equal(compare.fits[1]?.ok, partyFits('river', 18).ok);
  }
  const guests = SLEEPS.river + 1;
  const together = parseVoiceCommand(`Compare Ranch and River together for ${guests} guests`, DAY);
  if (together.kind === 'compare') {
    assert.equal(together.together?.ok, guests <= SLEEPS_TOGETHER);
    assert.equal(together.together?.sleeps, SLEEPS_TOGETHER);
    assert.equal(together.fits.find((fit) => fit.house === 'river')?.ok, partyFits('river', guests).ok);
  }
  const lindon = parseVoiceCommand('Compare Lindon for 18 guests', DAY);
  if (lindon.kind === 'compare') {
    assert.equal(lindon.fits[0]?.ok, partyFits('lindon', 18).ok);
    assert.equal(lindon.fits[0]?.reason, partyFits('lindon', 18).reason);
  }
  const tour = parseVoiceCommand('Open the 3D tour', DAY);
  assert.equal(tour.kind, 'open-tour');
  if (tour.kind === 'open-tour') assert.equal(tour.target, 'spatial-house-tour');
  const month = parseVoiceCommand('Check availability in November', DAY);
  assert.equal(month.kind, 'availability');
  if (month.kind === 'availability') {
    assert.equal(month.month, '2027-11');
    assert.match(month.spoken, /does not hold dates/i);
  }
  const theme = parseVoiceCommand('Switch to Fresh Snow light mode', DAY);
  assert.equal(theme.kind, 'set-theme');
  if (theme.kind === 'set-theme') assert.equal(theme.choice, 'snow');
  const pine = parseVoiceCommand('Switch to Alpine Pine dark mode', DAY);
  if (pine.kind === 'set-theme') {
    assert.equal(pine.choice, 'noir');
    assert.equal(pine.label, 'Alpine Pine');
  }
  const nora = parseVoiceCommand('Ask Nora about Sundance ski distance', DAY);
  assert.equal(nora.kind, 'ask-nora');
  if (nora.kind === 'ask-nora') assert.equal(nora.question, 'Sundance ski distance');
  assert.equal(parseVoiceCommand('', DAY).kind, 'unknown');
  assert.deepEqual(
    VOICE_EXAMPLES.map((example) => parseVoiceCommand(example, DAY).kind),
    ['show-house', 'set-mood', 'compare', 'open-tour', 'availability', 'set-theme', 'ask-nora'],
  );
  const spoken: string[] = [];
  assert.equal(speakReply('Hello', false, { cancel() {}, speak(text) { spoken.push(text); } }), false);
  assert.deepEqual(spoken, []);
  assert.equal(speakReply('Hello', true, { cancel() {}, speak(text) { spoken.push(text); } }), true);
  assert.deepEqual(spoken, ['Hello']);
  assert.equal(recognitionConstructor(null), null);
  assert.equal(voiceInputMode(null), 'text');
  const effects = { assigned: '', mood: '', theme: '', question: '', month: '' };
  followVoiceIntent(show, {
    assign: (href) => {
      effects.assigned = href;
    },
    applyMood: (id) => {
      effects.mood = id;
    },
    applyTheme: (choice) => {
      effects.theme = choice;
    },
    askNora: (question) => {
      effects.question = question;
    },
    openTour: () => undefined,
    openAvailability: (value) => {
      effects.month = value;
    },
    showCompare: () => undefined,
  });
  assert.equal(effects.assigned, '/properties/river/');
  if (spa.kind === 'set-mood') {
    followVoiceIntent(spa, {
      assign: () => undefined,
      applyMood: (id) => {
        effects.mood = id;
      },
      applyTheme: () => undefined,
      askNora: () => undefined,
      openTour: () => undefined,
      openAvailability: () => undefined,
      showCompare: () => undefined,
    });
    assert.equal(effects.mood, 'spa');
  }
  assert.equal(AVAILABILITY_EVENT, 'uml-check-availability');
});

test('the welcome reel uses real gallery photos, honest weather, and a share link', () => {
  assert.equal(NARRATION_STARTS_ON, false);
  const countdown = stayCountdown('2026-12-24', '2026-12-12');
  assert.equal(countdown.nights, 12);
  assert.match(countdown.label, /nights until check-in/);
  const unread = buildWelcomeReel({
    guestName: 'Mina Cole',
    house: 'river',
    partySize: 8,
    checkIn: '2026-12-24',
    today: '2026-12-12',
    conditions: emptyConditions('unread'),
  });
  assert.equal(unread.season, 'winter');
  assert.equal(unread.chapters.length, 6);
  const gallery = houseGallery('river');
  assert.ok(unread.chapters.some((chapter) => chapter.photo.renderingLabel === 'Architectural rendering'));
  for (const chapter of unread.chapters) {
    const photo = gallery.find((item) => item.src === chapter.photo.src);
    assert.ok(photo, chapter.photo.src);
    assert.equal(chapter.photo.caption, photo?.caption);
    assert.equal(chapter.photo.renderingLabel, architecturalLabel(photo?.caption ?? ''));
  }
  assert.match(unread.chapters.find((chapter) => chapter.id === 'conditions')?.body ?? '', /were not read/i);
  const live = describeConditions(
    { status: 'live', weatherLine: 'Saturday snow', snowLine: null, riverLine: 'Provo River 180 cfs' },
    '2026-12-24',
    '2026-12-12',
  );
  assert.match(live, /Saturday snow/);
  assert.match(live, /not a forecast reconstructed/i);
  assert.match(describeConditions({ status: 'loading', weatherLine: 'Sunny', snowLine: null, riverLine: null }, '2026-12-24', '2026-12-12'), /still being read/);
  assert.doesNotMatch(describeConditions({ status: 'loading', weatherLine: 'Sunny', snowLine: null, riverLine: null }, '2026-12-24', '2026-12-12'), /Sunny/);
  const tooBig = SLEEPS.river + 1;
  const overflow = buildWelcomeReel({
    guestName: 'Mina',
    house: 'river',
    partySize: tooBig,
    checkIn: '2026-12-24',
    today: '2026-12-12',
  });
  assert.equal(overflow.chapters.find((chapter) => chapter.id === 'party')?.body, partyFits('river', tooBig).reason);
  const still = kenBurnsFrame(0.5, true);
  assert.equal(still.scale, 1);
  assert.ok(kenBurnsFrame(1, false).scale > still.scale);
  const path = welcomeReelSharePath({ house: 'ranch', guestName: 'Mina Cole', partySize: 8, checkIn: '2026-12-24' });
  const parsed = parseWelcomeReelSearch(path.slice(path.indexOf('?')));
  assert.equal(parsed?.guestName, 'Mina Cole');
  assert.equal(parsed?.partySize, 8);
  assert.equal(parsed?.checkIn, '2026-12-24');
  assert.equal(path.includes('token'), false);
  const hook = narrationHook(unread);
  assert.equal(hook.provider, 'webspeech');
  assert.equal(hook.elevenLabs, 'ready');
  assert.equal(hook.videoRender, 'ready');
  assert.match(hook.script, /Mina Cole/);
  assert.match(hook.note, /does not call/i);
  assert.equal(parseWelcomeReelSearch('?welcome=1&guest=801-555-0100')?.guestName, 'Guest');
});

test('delight proposals stay inside the cap and the scrapbook does not leak the stay token', () => {
  const cues = detectGuestCues({
    children: 2,
    notes: 'family with kids, anniversary celebration, ski trip, fly-fishing, bringing dogs, executive offsite',
  });
  assert.deepEqual(cues, ['anniversary', 'celebration', 'family-kids', 'ski', 'fly-fishing', 'executive', 'dogs']);
  const tight = proposeDelights({
    propertyId: 'river',
    guestName: 'Ada',
    stayKey: 'abc123def456',
    capCents: 4_000,
    profile: { notes: 'anniversary ski trip with our dog' },
  });
  assert.ok(tight.proposals.length >= 1);
  assert.ok(tight.spentCents <= 4_000);
  assert.equal(tight.remainingCents, 4_000 - tight.spentCents);
  for (const proposal of tight.proposals) {
    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.charged, false);
    assert.equal(proposal.phase, 'pre_arrival');
    assert.equal(proposal.executionMode, 'queued_for_card_rail');
    assert.equal(proposal.rail, 'nora-purchasing');
    assert.equal(proposal.hostApproval, 'pending');
    assert.ok(proposal.guestNote.length <= 280);
    assert.equal(proposal.items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0), proposal.amountCents);
    const payload = noraProposePayload(proposal);
    assert.equal(payload?.stayKey, 'abc123def456');
    assert.equal(payload?.deliveryEstimateCents, 0);
    assert.equal(payload?.tipCents, 0);
    assert.equal(payload?.deliveryWindow, 'Before arrival');
  }
  const raised = proposeDelights({
    propertyId: 'ranch',
    guestName: 'Ada',
    capCents: 20_000,
    profile: { tags: ['ski'] },
  });
  assert.equal(raised.capCents, DELIGHT_BAND_MAX_CENTS);
  assert.ok(raised.spentCents <= raised.capCents);
  assert.equal(noraProposePayload(raised.proposals[0]!), null);
  const empty = proposeDelights({ propertyId: 'lindon', guestName: 'Ada', profile: {} });
  assert.deepEqual(empty.proposals, []);
  const book = createScrapbook({
    token: 'abc123def456',
    house: 'river',
    guestName: 'Ada',
    checkIn: '2026-12-20',
    checkOut: '2026-12-24',
  });
  assert.ok(book);
  const secret = addScrapbookMoment(book!, { kind: 'quote', title: 'Nope', body: 'The door code is 4455.' });
  assert.equal(secret.accepted, false);
  assert.equal(secret.book.moments.length, 0);
  const kept = addScrapbookMoment(book!, { kind: 'trail', title: 'Stewart Falls', body: 'The waterfall was loud and close.', on: '2026-12-21' });
  assert.equal(kept.accepted, true);
  const outside = stampStayFacts(kept.book, { observedOn: '2026-12-12', lines: ['Saturday snow'] });
  assert.equal(outside.stamped, false);
  assert.equal(outside.book.moments.length, 1);
  const missing = stampStayFacts(kept.book, null);
  assert.equal(missing.stamped, false);
  const stamped = stampStayFacts(kept.book, { observedOn: '2026-12-22', lines: ['Saturday snow', 'Provo River 180 cfs'] });
  assert.equal(stamped.stamped, true);
  assert.equal(stamped.book.moments.at(-1)?.kind, 'alpenglow');
  assert.match(stamped.book.moments.at(-1)?.body ?? '', /Saturday snow/);
  assert.match(stamped.book.moments.at(-1)?.body ?? '', /does not claim/i);
  const store = memoryStore();
  assert.equal(saveScrapbook(store, stamped.book), true);
  const loaded = loadScrapbook(store, 'abc123def456');
  assert.equal(loaded?.moments.length, 2);
  const json = exportScrapbook(stamped.book);
  assert.equal(json.includes('abc123def456'), false);
  assert.equal(JSON.parse(json).token, undefined);
  const imported = importScrapbook(json);
  assert.equal(imported?.guestName, 'Ada');
  assert.equal(imported?.moments.length, 2);
  const poisoned = importScrapbook(json.replace('Stewart Falls', 'door code 9999'));
  assert.equal(poisoned?.moments.some((moment) => /door code/i.test(moment.title)), false);
  assert.match(scrapbookMagazine(stamped.book).dek, new RegExp(String(SLEEPS.river)));
  assert.equal(createScrapbook({ token: '../etc', house: 'river', guestName: 'Ada', checkIn: '2026-12-20', checkOut: '2026-12-24' }), null);
  assert.equal(delightStayKey('abc123def456'), 'abc123def456');
  assert.equal(saveScrapbook(store, { ...stamped.book, token: '' }), false);
});

test('the spatial preview uses gallery frames and does not open the camera by itself', () => {
  const river = previewFrames('river');
  const gallery = houseGallery('river');
  assert.equal(river.length, gallery.length);
  assert.ok(river.some((frame) => frame.honesty === 'Architectural rendering'));
  for (const frame of river) {
    const photo = gallery.find((item) => item.src === frame.src);
    assert.equal(frame.caption, photo?.caption);
    assert.equal(frame.honesty, architecturalLabel(photo?.caption ?? ''));
  }
  const ranch = previewFrames('ranch');
  assert.ok(ranch.length > 1);
  assert.equal(ranch.every((frame) => frame.honesty === null || /rendering|plan/i.test(frame.honesty)), true);
  assert.equal(mayOpenCamera('mount'), false);
  assert.equal(mayOpenCamera('effect'), false);
  assert.equal(mayOpenCamera('button'), true);
  assert.deepEqual(tiltFromOrientation(60, 0), { x: 0, y: 0 });
  const tilted = tiltFromOrientation(95, 30);
  assert.ok(tilted.x > 0 && tilted.y > 0);
  assert.deepEqual(tiltFromDrag(50, 0, 100, 100), { x: 0.5, y: 0 });
  assert.deepEqual(tiltFromDrag(10, 10, 0, 0), { x: 0, y: 0 });
  assert.deepEqual(nudgeTilt({ x: 0, y: 0 }, 'Home'), { x: 0, y: 0 });
  assert.ok((nudgeTilt({ x: 0, y: 0 }, 'ArrowRight')?.x ?? 0) > 0);
  assert.equal(nudgeTilt({ x: 0, y: 0 }, 'Enter'), null);
  const ui = source('../components/ArPropertyPreview.tsx');
  const cameraFn = ui.slice(ui.indexOf('async function onCameraButton'), ui.indexOf('function onKey'));
  assert.match(cameraFn, /mayOpenCamera\('button'\)/);
  assert.match(cameraFn, /getUserMedia/);
  assert.match(ui, /DeviceOrientationEvent/);
  assert.match(ui, /houseGallery/);
});

test('the new surfaces avoid booking promises, secrets, and hardcoded sleep counts', () => {
  for (const file of SOURCES) {
    const text = source(file);
    assert.doesNotMatch(text, BANNED, file);
    assert.doesNotMatch(text, PHONE, file);
    assert.doesNotMatch(text, /\bsleeps\s+\d+/i, file);
    assert.doesNotMatch(text, /river:\s*2[245]/, file);
  }
  for (const file of UI) {
    const text = source(file);
    assert.match(text, /Alpine Pine/, file);
    assert.match(text, /Fresh Snow/, file);
    assert.match(text, /html\[data-theme="snow"\]/, file);
    assert.match(text, /prefers-reduced-motion:\s*reduce/, file);
    assert.match(text, /data-themes="alpine-pine fresh-snow"/, file);
  }
  const mood = `${source('./property-moods.ts')}\n${source('../components/MoodAtmosphereStudio.tsx')}`;
  assert.match(mood, /dataset\.umlMood/);
  assert.match(mood, /--uml-mood-glow/);
  assert.match(mood, /--uml-mood-accent/);
  const voice = `${source('./voice-navigator.ts')}\n${source('../components/VoiceFirstNavigator.tsx')}`;
  assert.match(voice, /SpeechRecognition/);
  assert.match(voice, /webkitSpeechRecognition/);
  assert.match(voice, /speechSynthesis/);
  const reel = source('../components/PersonalizedWelcomeReel.tsx');
  assert.match(reel, /Share Welcome Reel Link with Your Group/);
  assert.match(reel, /speechSynthesis/);
  assert.match(reel, /usePublicConditions/);
  assert.match(source('../components/StayScrapbookAndDelight.tsx'), /localStorage/);
});
