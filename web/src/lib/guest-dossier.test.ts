import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet as list } from '../../functions/api/surveys/index';
import { onRequestPost as send } from '../../functions/api/surveys/send';
import { onRequestGet as getPreferences, onRequestPost as submit } from '../../functions/api/stay-preferences/[token]';
import { onRequestPost as reply } from '../../functions/api/stay-guide/[token]/thread';
import { SESSION_COOKIE, signSession } from '../../functions/_lib/email-session';
import { dashboardHash, guestDossierHash, parseDashboardHash } from './bot-nav';
import { guestPartySize, QUICK_SURVEY_TEXT_FIELDS } from './quick-guest-survey';
import type { GuestSurveyRecord } from './api';

const TOKEN = 'a'.repeat(32);
const EMAIL = 'guest@example.test';
const PASSWORD = 'fixture-password';
const COOKIE = `wpm_auth=${btoa(`wpm:${PASSWORD}`).replace(/=+$/, '')}`;
const ORIGIN = 'https://stay.example.test';
const stay = {
  id: 'guest-dossier-1',
  guestName: 'Sample Guest',
  propertyId: 'river',
  checkIn: '2021-12-10', // A dossier is still readable from the calendar after checkout.
  checkOut: '2021-12-13',
  status: 'confirmed',
  payout: 1189.52,
  source: 'Airbnb',
  note: 'Overnight guests 4. Internal booking note.',
  guestEmail: EMAIL,
  guestPhone: '555-0101',
};
const survey = {
  token: TOKEN,
  reservationId: stay.id,
  propertyId: stay.propertyId,
  guestName: stay.guestName,
  checkIn: '2021-12-08',
  checkOut: stay.checkOut,
  createdAt: '2021-12-01',
  completedAt: '2021-12-02',
  answers: { houseTemp: '68', favoriteMovie: 'Classic response' },
};

function fixture(withSurvey = true, status = 'confirmed') {
  const store = new Map([
    ['reservations', JSON.stringify([{ ...stay, status }, { ...stay, id: 'guest-dossier-2', guestEmail: 'other@example.test' }])],
    ['guestSurveys', JSON.stringify(withSurvey ? [survey, { ...survey, reservationId: 'guest-dossier-2', token: 'b'.repeat(32) }] : [])],
  ]);
  let surveyWrites = 0;
  const env = () => ({
    DASHBOARD_PASSWORD: PASSWORD,
    SETTINGS: {
      async get(key: string) { return store.get(key) ?? null; },
      async put(key: string, value: string) {
        store.set(key, value);
        if (key === 'guestSurveys') surveyWrites++;
      },
    },
  });
  return { env, store, surveyWrites: () => surveyWrites };
}

function context(
  f: ReturnType<typeof fixture>,
  path: string,
  { cookie = '', body, token = TOKEN }: { cookie?: string; body?: unknown; token?: string } = {},
) {
  return {
    env: f.env(),
    request: new Request(`${ORIGIN}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    params: { token },
  } as unknown as Parameters<typeof list>[0];
}

test('a dossier link round-trips the reservation ID, not a guest name', () => {
  const hash = guestDossierHash('imported/booking #2');
  const location = parseDashboardHash(hash);
  assert.equal(location.tab, 'guests');
  assert.equal(location.guestId, 'imported/booking #2');
  assert.equal(dashboardHash(location), hash);
  assert.equal(parseDashboardHash('#/guests/stay/%ZZ').guestId, undefined);
  assert.equal(parseDashboardHash('#/guests').guestId, undefined);
});

test('the dossier read requires a host and returns exactly the selected reservation and survey', async () => {
  const f = fixture();
  const path = `/api/surveys?reservationId=${stay.id}`;
  assert.equal((await list(context(f, path))).status, 401);
  const res = await list(context(f, path, { cookie: COOKIE }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  const result = await res.json() as { reservations: typeof stay[]; surveys: GuestSurveyRecord[] };
  assert.deepEqual(result.reservations.map((row) => row.id), [stay.id]);
  assert.deepEqual(result.surveys.map((row) => row.token), [TOKEN]);
  assert.equal(result.reservations[0]?.guestEmail, EMAIL);
});

test('a read-only owner can open their house dossier but cannot send, reply, or read another house', async () => {
  const f = fixture();
  f.store.set('reservations', JSON.stringify([stay, { ...stay, id: 'guest-dossier-2', propertyId: 'lindon' }]));
  const email = 'owner@example.test';
  const secret = 'fixture-session-secret';
  function asOwner(path: string, body?: unknown) {
    const ctx = context(f, path, { cookie: `${SESSION_COOKIE}=${signSession(email, secret)}`, body });
    return {
      ...ctx,
      env: { ...ctx.env, SESSION_SECRET: secret, ALLOWED_EMAILS: email, ROLE_EMAILS: `owner=${email}` },
    };
  }
  assert.equal((await list(asOwner(`/api/surveys?reservationId=${stay.id}`))).status, 200);
  assert.equal((await list(asOwner('/api/surveys?reservationId=guest-dossier-2'))).status, 404);
  assert.equal((await send(asOwner('/api/surveys/send', { reservationId: stay.id, channel: 'none', form: 'quick' }))).status, 403);
  const deniedReply = await reply(asOwner(`/api/stay-guide/${TOKEN}/thread?preview=1`, { text: 'Host reply fixture' }));
  assert.equal(deniedReply.status, 403);
  assert.equal((await deniedReply.json() as { code: string }).code, 'read-only');
  assert.equal(f.store.has(`stayThread:${TOKEN}`), false);
  assert.equal(f.surveyWrites(), 0);
});

test('copying a quick survey link mints one stable token and does not send anything', async (t) => {
  const f = fixture(false);
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unwanted external request'); });
  const body = { reservationId: stay.id, channel: 'none', form: 'quick' };
  const mint = () => send(context(f, '/api/surveys/send', { cookie: COOKIE, body }));
  const first = await mint();
  assert.equal(first.status, 200);
  const result = await first.json() as { channel: string; link: string; token: string };
  assert.equal(result.channel, 'none');
  assert.equal(result.link, `${ORIGIN}/stay/${result.token}/survey`);
  assert.equal((await (await mint()).json() as typeof result).link, result.link);
  assert.equal(f.surveyWrites(), 1);
  assert.equal(fetch.mock.callCount(), 0);
});

test('quick survey email uses the saved guest address and returns the link if Gmail fails', async (t) => {
  const f = fixture();
  f.store.set('reservations', JSON.stringify([{ ...stay, guestName: 'Zoë 芳' }]));
  f.store.set('gmailTokens', JSON.stringify({ email: 'host@example.test', accessToken: 'fake', refreshToken: 'fake', expiry: Date.now() + 180_000 }));
  let rejected = false;
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    const raw = JSON.parse(String(options.body)) as { raw: string };
    const message = Buffer.from(raw.raw, 'base64url').toString('utf8');
    assert.match(message, /^To: guest@example\.test/);
    assert.match(message, /Hi Zoë,/);
    assert.ok(message.includes(`${ORIGIN}/stay/${TOKEN}/survey`));
    assert.doesNotMatch(message, /other@example\.test/);
    return rejected ? new Response('provider refused', { status: 503 }) : Response.json({ id: 'sent-fixture' });
  });
  const body = { reservationId: stay.id, channel: 'email', form: 'quick', guestEmail: 'other@example.test' };
  const deliver = () => send(context(f, '/api/surveys/send', { cookie: COOKIE, body }));
  assert.equal((await deliver()).status, 200);
  rejected = true;
  const failure = await deliver();
  assert.equal(failure.status, 502);
  assert.equal((await failure.json() as { link: string }).link, `${ORIGIN}/stay/${TOKEN}/survey`);
  assert.equal(fetch.mock.callCount(), 2);
});

test('quick survey text uses the saved phone and returns the link if Twilio fails', async (t) => {
  const f = fixture();
  f.store.set('reservations', JSON.stringify([{ ...stay, guestPhone: '8015550101' }]));
  let rejected = false;
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.match(String(url), /api\.twilio\.com\/2010-04-01\/Accounts\/ACFIXTURE\/Messages\.json$/);
    const params = new URLSearchParams(String(options.body));
    assert.equal(params.get('To'), '+18015550101');
    assert.equal(params.get('From'), '+18015550199');
    assert.match(params.get('Body') ?? '', /short form before your stay at The River House/);
    assert.ok((params.get('Body') ?? '').includes(`${ORIGIN}/stay/${TOKEN}/survey`));
    return rejected
      ? Response.json({ message: 'provider refused' }, { status: 503 })
      : Response.json({ sid: 'SMFIXTURE' });
  });
  const body = { reservationId: stay.id, channel: 'sms', form: 'quick', guestPhone: '8015550198' };
  const deliver = () => {
    const ctx = context(f, '/api/surveys/send', { cookie: COOKIE, body });
    ctx.env = {
      ...ctx.env,
      TWILIO_ACCOUNT_SID: 'ACFIXTURE',
      TWILIO_AUTH_TOKEN: 'token-fixture',
      TWILIO_SMS_FROM: '+18015550199',
    };
    return send(ctx);
  };
  assert.equal((await deliver()).status, 200);
  rejected = true;
  const failure = await deliver();
  assert.equal(failure.status, 502);
  assert.equal((await failure.json() as { link: string }).link, `${ORIGIN}/stay/${TOKEN}/survey`);
  assert.equal(fetch.mock.callCount(), 2);
});

test('the public form uses the current stay and does not expose contact, notes, or financial details', async () => {
  const f = fixture();
  const res = await getPreferences(context(f, `/api/stay-preferences/${TOKEN}?form=quick`));
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body, {
    guestName: 'Sample Guest',
    propertyName: 'The River House',
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    partySize: 4,
    completed: false,
  });
  assert.equal(guestPartySize(undefined, { adults: '4', children: '2' }, stay.note), 6);
  assert.equal(guestPartySize(undefined, undefined, 'No count available.'), null);
});

test('the six-question form handles bad counts, optional answers, retries, and legacy answers', async () => {
  const f = fixture();
  const path = `/api/stay-preferences/${TOKEN}?form=quick`;
  assert.equal(QUICK_SURVEY_TEXT_FIELDS.length + 1, 6);
  for (const partySize of [undefined, '5', 0, -1, 1.5]) {
    assert.equal((await submit(context(f, path, { body: { partySize } }))).status, 400);
  }
  assert.equal(f.surveyWrites(), 0);
  const answers = { partySize: 5, party: '  4 adults, 1 child ', arrivalLeave: 'Arrive at 5, leave at 11', food: 'No nuts', plans: 'The river', anythingElse: 'A ground-floor room' };
  assert.equal((await submit(context(f, path, { body: { ...answers, confirmationCode: 'not-an-answer' } }))).status, 200);
  assert.equal((await submit(context(f, path, { body: { partySize: 1 } }))).status, 200);
  assert.equal(f.surveyWrites(), 1);
  const get = await getPreferences(context(f, path));
  assert.equal((await get.json() as { completed: boolean }).completed, true);
  const dossier = await list(context(f, `/api/surveys?reservationId=${stay.id}`, { cookie: COOKIE }));
  const saved = (await dossier.json() as { surveys: GuestSurveyRecord[] }).surveys[0]!;
  assert.deepEqual(saved.quickSurvey?.answers, { ...answers, party: '4 adults, 1 child' });
  assert.deepEqual(saved.answers, survey.answers);
  assert.equal(saved.completedAt, survey.completedAt);
});

test('a wrong token or cancelled stay cannot open or submit the short survey', async () => {
  const active = fixture();
  const cancelled = fixture(true, 'cancelled');
  const path = `/api/stay-preferences/${TOKEN}?form=quick`;
  assert.equal((await getPreferences(context(active, path, { token: 'bogus' }))).status, 404);
  assert.equal((await getPreferences(context(cancelled, path))).status, 410);
  assert.equal((await submit(context(cancelled, path, { body: { partySize: 2 } }))).status, 410);
  assert.equal(cancelled.surveyWrites(), 0);
});
