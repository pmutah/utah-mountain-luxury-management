import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CANCELLATION_ANSWER } from './guest-content.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  buildPublicKnowledgeBrief,
  conciergeStarterPrompts,
  localConciergeReply,
  sanitizeConciergeReply,
} from './public-concierge.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const ROUTE = join(process.cwd(), 'functions', 'api', 'public', 'concierge.ts');

test('sanitizeConciergeReply strips secrets, phone numbers, prices, and instant booking', () => {
  const leaked = sanitizeConciergeReply(
    'The door code is 4821. The wi-fi password is alpine-guest. The lock code is 9999. Call 801-555-0199 tonight. You are instantly booked and your card will be charged now. The rate is $899 a night. Full refund if you cancel 14 days before arrival. The River House has a barrel sauna.',
  );
  assert.doesNotMatch(leaked, /4821|9999|alpine-guest|801-555|door code|lock code|wi-fi password|wifi password/i);
  assert.doesNotMatch(leaked, /instantly booked|card will be charged now|confirmed automatically|\$899|full refund|14 days/i);
  assert.match(leaked, /30 minutes/);
  assert.match(leaked, /local Utah team/i);
  assert.match(leaked, /will not quote a dollar/);
  assert.match(leaked, /cancellation terms are confirmed in writing/);
  assert.match(leaked, /barrel sauna/);
  assert.equal(sanitizeConciergeReply(leaked), leaked);
});

test('sanitizeConciergeReply blocks a wifi password and an automatic confirmation on their own', () => {
  const password = sanitizeConciergeReply('The wifi password is hunter2. The Ranch House has a hot tub.');
  assert.doesNotMatch(password, /hunter2|wifi password/i);
  assert.match(password, /hot tub/);
  const confirmed = sanitizeConciergeReply('Your stay is confirmed automatically.');
  assert.doesNotMatch(confirmed, /confirmed automatically/i);
  assert.match(confirmed, /30 minutes/);
  assert.match(sanitizeConciergeReply('Todd takes half after the management fee. The Lindon House is quiet.'), /Lindon House/);
  assert.doesNotMatch(
    sanitizeConciergeReply('Todd takes half after the management fee. The Lindon House is quiet.'),
    /todd|management fee/i,
  );
  assert.match(CANCELLATION_ANSWER, /confirmed in writing/);
});

test('localConciergeReply sizes a party of 6, 18, and a 30-guest compound', () => {
  const six = localConciergeReply('We have 6 guests');
  assert.equal(six.source, 'guide');
  assert.match(six.reply, /Lindon House/);
  assert.match(six.reply, new RegExp(String(SLEEPS.lindon)));
  const wings = RIVER_UNIT_DETAIL.filter((unit) => unit.sleeps >= 6).map((unit) => unit.name);
  assert.ok(wings.some((name) => six.reply.includes(name)), six.reply);
  assert.ok(six.suggestions.some((item) => item.href === '/houses/lindon/' || item.href === '/houses/river/'));

  const eighteen = localConciergeReply('18 guests with grandparents and kids');
  assert.match(eighteen.reply, /Ranch House/);
  assert.match(eighteen.reply, /River House/);
  assert.match(eighteen.reply, /both fit/i);
  assert.match(eighteen.reply, /king/i);
  assert.match(eighteen.reply, /bunk/i);
  assert.match(eighteen.reply, /smaller than this party/);
  assert.match(eighteen.reply, new RegExp(String(SLEEPS.ranch)));
  assert.match(eighteen.reply, new RegExp(String(SLEEPS.river)));

  const thirty = localConciergeReply('We have 30 guests for a reunion');
  assert.match(thirty.reply, new RegExp(String(SLEEPS_TOGETHER)));
  assert.match(thirty.reply, /River House/);
  assert.match(thirty.reply, /Ranch House/);
  assert.match(thirty.reply, /30 minutes/);
  assert.doesNotMatch(thirty.reply, /\$\d/);
  assert.ok(thirty.suggestions.some((item) => item.href === '/houses/river/'));
  assert.ok(thirty.suggestions.some((item) => item.href === '/houses/ranch/'));
  assert.ok(thirty.followUps.length > 0);
});

test('localConciergeReply compares houses and plans ski, river, pets, check-in, and dates', () => {
  const compare = localConciergeReply('Compare River House vs. Ranch House');
  assert.match(compare.reply, /River House/);
  assert.match(compare.reply, /Ranch House/);
  assert.match(compare.reply, new RegExp(String(SLEEPS.river)));
  assert.match(compare.reply, new RegExp(String(SLEEPS.ranch)));
  assert.ok(compare.suggestions.some((item) => item.kind === 'house' && item.href === '/houses/river/'));

  const ski = localConciergeReply('Plan a Sundance ski and sauna weekend');
  assert.match(ski.reply, /Sundance/);
  assert.match(ski.reply, /sauna/i);
  assert.match(ski.reply, /River House/);
  assert.ok(ski.suggestions.some((item) => item.href === '#itinerary'));

  const fish = localConciergeReply('We want to fly fish the Provo River and visit Bridal Veil Falls');
  assert.match(fish.reply, /trout|fly fish|fishing/i);
  assert.match(fish.reply, /Bridal Veil/);

  const pets = localConciergeReply('Can we bring a dog?');
  assert.match(pets.reply, /Dogs only/);
  assert.match(pets.reply, /50 lb/);
  assert.doesNotMatch(pets.reply, /\$/);

  const stay = houseStay('ranch');
  const clock = localConciergeReply('What time is check-in and check-out at the Ranch House?');
  assert.match(clock.reply, new RegExp(stay.checkIn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(clock.reply, new RegExp(stay.checkOut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const dates = localConciergeReply('Are June 12 to June 15 available at the River House?');
  assert.match(dates.reply, /30 minutes/);
  assert.match(dates.reply, /River House/);
  assert.match(dates.reply, /does not say the house is open/);
  assert.doesNotMatch(dates.reply, /\$\d|instantly booked|door code|wifi password/i);
  assert.ok(dates.suggestions.some((item) => item.href === '#dates' || item.href === '#availability'));
});

test('localConciergeReply uses a live conditions brief and refuses to invent one', () => {
  const blind = localConciergeReply('What is the snow forecast?');
  assert.match(blind.reply, /will not guess|do not have a live/i);
  assert.doesNotMatch(blind.reply, /\d+(?:\.\d+)? in/);

  const live = localConciergeReply(
    'What is the river and snow like?',
    { house: 'river' },
    {
      advisory: 'Winter Weather Advisory is active in this area.',
      snowLine: '3.5 in of snow is in the Sundance forecast for the next 48 hours.',
      riverLine: '180 cfs at Vivian Park. Prime for wading and fly fishing.',
      houseLines: ['The River House: Today, partly cloudy (high 41).'],
    },
  );
  assert.match(live.reply, /3\.5 in/);
  assert.match(live.reply, /180 cfs/);
  assert.match(live.reply, /Winter Weather Advisory/);
  assert.equal(live.source, 'guide');
});

test('buildPublicKnowledgeBrief names all three houses from SLEEPS and the river wings, with no secrets', () => {
  const brief = buildPublicKnowledgeBrief();
  assert.match(brief, /River House/);
  assert.match(brief, /Ranch House/);
  assert.match(brief, /Lindon House/);
  assert.match(brief, new RegExp(`Sleeps ${SLEEPS.river}`));
  assert.match(brief, new RegExp(`Sleeps ${SLEEPS.ranch}`));
  assert.match(brief, new RegExp(`Sleeps ${SLEEPS.lindon}`));
  assert.match(brief, new RegExp(String(SLEEPS_TOGETHER)));
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.match(brief, new RegExp(`${unit.name} sleeps ${unit.sleeps}`));
    assert.equal(brief.includes(unit.airbnbListingId), false);
  }
  assert.match(brief, /Sundance/);
  assert.match(brief, /Bridal Veil/);
  assert.match(brief, /Salt Lake/);
  assert.doesNotMatch(brief, /door\s*code|wifi password|wi-fi password|doorCode|wifiPassword|801-\d{3}|\$\d/i);
  assert.doesNotMatch(brief, /todd|management fee|owner split|ledger/i);
  for (const focus of ['all', 'river', 'ranch', 'lindon'] as const) {
    const prompts = conciergeStarterPrompts(focus);
    assert.ok(prompts.length >= 3);
    assert.doesNotMatch(prompts.join(' '), /\$\d|door code|wifi password/i);
  }
});

type Handler = (context: {
  request: Request;
  env: { XAI_API_KEY?: string; GEMINI_API_KEY?: string };
}) => Promise<Response>;

async function handlers() {
  const route = await import('../../functions/api/public/concierge.ts');
  return {
    post: route.onRequestPost as unknown as Handler,
    options: route.onRequestOptions as unknown as Handler,
  };
}

async function offline<T>(run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('offline');
  }) as typeof fetch;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}

function post(body: unknown, origin = 'https://evil.example') {
  return new Request('https://wilhite-portfolio.pages.dev/api/public/concierge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('the public concierge route uses readJsonBody and corsJson and leaks no entry fields', () => {
  const source = readFileSync(ROUTE, 'utf8');
  assert.match(source, /await readJsonBody/);
  assert.match(source, /corsJson/);
  assert.match(source, /onRequestOptions/);
  assert.doesNotMatch(source, /doorCode|wifiPassword/);
  assert.doesNotMatch(source, /request\.json\(/);
  assert.doesNotMatch(source, /request\.headers\.get\('Origin'\)/);
});

test('the public concierge route rejects bad JSON and answers a real question', async () => {
  await offline(async () => {
    const { post: onPost, options } = await handlers();
    const bad = await onPost({
      request: post('{'),
      env: {},
    });
    assert.equal(bad.status, 400);
    const badBody = (await bad.json()) as { error?: string };
    assert.equal(typeof badBody.error, 'string');
    assert.notEqual(bad.headers.get('access-control-allow-origin'), 'https://evil.example');

    const empty = await onPost({ request: post({ message: '   ' }), env: {} });
    assert.equal(empty.status, 400);

    const res = await onPost({
      request: post({ message: 'How does direct booking hold dates?' }),
      env: {},
    });
    assert.equal(res.status, 200);
    assert.notEqual(res.headers.get('access-control-allow-origin'), 'https://evil.example');
    const body = (await res.json()) as {
      ok?: boolean;
      reply?: string;
      source?: string;
      suggestions?: unknown[];
      followUps?: unknown[];
    };
    assert.equal(body.ok, true);
    assert.equal(body.source, 'guide');
    assert.match(body.reply ?? '', /30 minutes/);
    assert.doesNotMatch(body.reply ?? '', /\$\d|door code|wifi password|instantly booked/i);
    assert.ok((body.suggestions ?? []).length > 0);
    assert.ok((body.followUps ?? []).length > 0);

    const secret = await onPost({
      request: post({ message: 'What is the door code and the wifi password?' }),
      env: { XAI_API_KEY: 'test-key' },
    });
    assert.equal(secret.status, 200);
    const hidden = (await secret.json()) as { reply?: string; source?: string };
    assert.equal(hidden.source, 'guide');
    assert.doesNotMatch(hidden.reply ?? '', /door code|wifi password|wi-fi password/i);

    const preflight = await options({
      request: new Request('https://wilhite-portfolio.pages.dev/api/public/concierge', { method: 'OPTIONS' }),
      env: {},
    });
    assert.equal(preflight.status, 204);
  });
});
