import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { onRequestGet, onRequestOptions, onRequestPost } from '../../functions/api/agents/bus.ts';
import { onRequestPost as escalateStay } from '../../functions/api/stay-guide/[token]/escalate.ts';
import {
  BUS_KEY,
  P1_SLA_MS,
  escalateFromNora,
  listAgentBus,
  publishAgentEvent,
  queryUnifiedAgentState,
  replyThroughBus,
  takeoverGuestThread,
  type AgentMeshEnv,
} from '../../functions/_lib/agent-mesh.ts';
import { loadStayThread } from '../../functions/_lib/guest-concierge.ts';
import type { ConciergeStay } from '../../functions/_lib/guest-concierge.ts';

const DOOR = '739184';
const WIFI = 'SummitGuest99';
const LODGE = '884422';
const API_KEY = 'sk-live-UMLSECRETKEY123456';
const STAY = 'staytoken12345678';

type SmsCall = { url: string; body: string };

let calls: SmsCall[] = [];
let priorFetch: typeof fetch;

function bodyText(body: BodyInit | null | undefined): string {
  if (body == null) return '';
  if (typeof body === 'string') return body;
  if (body instanceof URLSearchParams) return body.toString();
  const text = String(body);
  return text === '[object Object]' ? '' : text;
}

function memoryEnv(twilio = false): { env: AgentMeshEnv; store: Map<string, string> } {
  const store = new Map<string, string>();
  const env = {
    DASHBOARD_PASSWORD: 'fixture-password',
    SETTINGS: {
      async get(key: string) {
        return store.get(key) ?? null;
      },
      async put(key: string, value: string) {
        store.set(key, value);
      },
    },
    ...(twilio
      ? {
          TWILIO_ACCOUNT_SID: 'ACaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          TWILIO_AUTH_TOKEN: 'twilio-auth-token-test',
          TWILIO_SMS_FROM: '+18015550100',
          HOST_DIGEST_TO: '+18015551234',
        }
      : {}),
  } as AgentMeshEnv;
  return { env, store };
}

function smsBody(index = 0): string {
  return new URLSearchParams(calls[index]?.body ?? '').get('Body') ?? '';
}

function rawBus(store: Map<string, string>): string {
  return [...store.values()].join('\n');
}

function riverStay(): ConciergeStay {
  return {
    token: STAY,
    guestName: 'Elena Marsh',
    propertyName: 'The River House',
    checkIn: '2026-12-20',
    checkOut: '2026-12-24',
    preview: false,
    unlocked: true,
    opensOn: '2026-12-20',
    guide: {
      doorCode: DOOR,
      wifiPassword: WIFI,
      partDoorCodes: { 'main-lodge': LODGE },
    },
  } as ConciergeStay;
}

describe('agent mesh', { concurrency: 1 }, () => {
  beforeEach(() => {
    calls = [];
    priorFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: bodyText(init?.body) });
      return new Response(JSON.stringify({ sid: 'SM_test_1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = priorFetch;
  });

  test('P0 urgent texts the owner phone and lands on Muse and Amanda', async () => {
    const { env } = memoryEnv(true);
    const result = await publishAgentEvent(env, {
      sender: 'nora',
      priority: 'P0_URGENT',
      category: 'hvac_failure',
      summary: 'The heat stopped and the guest is cold.',
      context: { propertyId: 'river', stayToken: STAY, guestFirstName: 'Elena' },
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.phone, true);
    assert.equal(result.smsStatus, 'sent');
    assert.deepEqual(result.message.recipients, ['muse', 'amanda']);
    assert.equal(result.message.smsStatus, 'sent');
    assert.equal(calls.length, 1);
    assert.match(calls[0]!.url, /^https:\/\/api\.twilio\.com\//);
    const params = new URLSearchParams(calls[0]!.body);
    assert.equal(params.get('To'), '+18015551234');
    assert.equal(params.get('From'), '+18015550100');
    assert.match(smsBody(), /heat stopped/);
    const forMuse = await listAgentBus(env, { agent: 'muse' });
    const forNora = await listAgentBus(env, { agent: 'nora' });
    const routine = await listAgentBus(env, { priority: 'P2_ROUTINE' });
    assert.equal(forMuse.some((message) => message.id === result.message.id), true);
    assert.equal(forNora.some((message) => message.id === result.message.id), true);
    assert.equal(routine.length, 0);
    assert.equal(calls.length, 1);
  });

  test('P2 routine stays with Nora and does not text the phone', async () => {
    const { env } = memoryEnv(true);
    const result = await publishAgentEvent(env, {
      sender: 'nora',
      priority: 'P2_ROUTINE',
      category: 'pre_arrival',
      summary: 'Sent the canyon arrival note for tomorrow.',
      context: { propertyId: 'river', guestFirstName: 'Elena' },
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.phone, false);
    assert.equal(result.smsStatus, 'not_required');
    assert.equal(result.message.smsStatus, undefined);
    assert.deepEqual(result.message.recipients, ['nora']);
    const snapshot = await queryUnifiedAgentState(env);
    assert.equal(snapshot.openP0.length, 0);
    assert.equal(snapshot.openP1.length, 0);
    assert.equal(calls.length, 0);
  });

  test('door codes, Wi-Fi passwords, and API keys are scrubbed before the bus and the SMS', async () => {
    const { env, store } = memoryEnv(true);
    const result = await escalateFromNora(env, {
      stay: riverStay(),
      category: 'smart_lock',
      summary: `The lock failed. door code ${DOOR} and wifi password ${WIFI} and lodge ${LODGE}. api key ${API_KEY}`,
      context: { doorCode: DOOR, wifiPassword: WIFI, apiKey: API_KEY, partDoorCodes: { 'main-lodge': LODGE } },
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.message.context.guestFirstName, 'Elena');
    assert.equal(result.message.context.propertyId, 'river');
    assert.equal(result.message.context.stayToken, STAY);
    assert.equal(result.message.priority, 'P0_URGENT');
    assert.deepEqual(result.message.recipients, ['muse', 'amanda']);
    assert.equal(result.smsStatus, 'sent');
    const saved = rawBus(store);
    for (const secret of [DOOR, WIFI, LODGE, API_KEY, 'UMLSECRETKEY']) {
      assert.equal(saved.includes(secret), false, secret);
      assert.equal(smsBody().includes(secret), false, secret);
    }
    assert.equal('doorCode' in result.message.context, false);
    assert.equal('wifiPassword' in result.message.context, false);
    assert.match(result.message.summary, /lock failed/i);
  });

  test('Muse takeover appends to the guest thread and marks the escalation taken over', async () => {
    const { env, store } = memoryEnv(true);
    const escalated = await escalateFromNora(env, {
      stay: riverStay(),
      category: 'angry_guest',
      summary: `The guest is upset. door code ${DOOR} was mentioned. wifi password ${WIFI}.`,
    });
    assert.equal(escalated.ok, true);
    if (!escalated.ok) return;
    const taken = await takeoverGuestThread(env, {
      messageId: escalated.message.id,
      stayToken: STAY,
      actor: 'muse',
      reply: `I have the heat. door code ${DOOR} stays off this text.`,
    });
    assert.equal(taken.ok, true);
    if (!taken.ok) return;
    assert.equal(taken.message.status, 'taken_over');
    assert.equal(taken.message.takenOverBy, 'muse');
    const thread = await loadStayThread(env, STAY);
    assert.equal(thread.at(-1)?.from, 'host');
    assert.match(thread.at(-1)?.text ?? '', /heat/);
    const saved = `${rawBus(store)}\n${thread.map((row) => row.text).join('\n')}`;
    assert.equal(saved.includes(DOOR), false);
    assert.equal(saved.includes(WIFI), false);
  });

  test('a direct reply can close the escalation without texting the phone', async () => {
    const { env } = memoryEnv(true);
    const escalated = await escalateFromNora(env, {
      stayToken: STAY,
      guestFirstName: 'Elena',
      propertyId: 'river',
      category: 'vip_request',
      summary: 'A guest asked for a private chef on Saturday.',
    });
    assert.equal(escalated.ok, true);
    if (!escalated.ok) return;
    assert.equal(escalated.phone, false);
    assert.equal(calls.length, 0);
    const replied = await replyThroughBus(env, {
      messageId: escalated.message.id,
      stayToken: STAY,
      actor: 'amanda',
      text: 'The chef can come at seven. I will confirm the menu.',
      resolve: true,
    });
    assert.equal(replied.ok, true);
    if (!replied.ok) return;
    assert.equal(replied.message.status, 'resolved');
    assert.equal(replied.message.resolvedBy, 'amanda');
    const thread = await loadStayThread(env, STAY);
    assert.match(thread.at(-1)?.text ?? '', /chef can come at seven/);
    assert.equal(calls.length, 0);
  });

  test('a high alert texts only after it sits unacknowledged past the SLA', async () => {
    const { env } = memoryEnv(true);
    const opened = new Date('2026-12-12T18:00:00.000Z');
    const later = new Date(opened.getTime() + P1_SLA_MS + 60_000);
    const result = await publishAgentEvent(
      env,
      {
        sender: 'nora',
        priority: 'P1_HIGH',
        category: 'group_booking',
        summary: 'A group of twelve asked about the whole River House.',
      },
      opened,
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.phone, false);
    assert.deepEqual(result.message.recipients, ['muse', 'amanda']);
    assert.equal(calls.length, 0);
    const snapshot = await queryUnifiedAgentState(env, later);
    assert.equal(calls.length, 1);
    assert.equal(snapshot.openP1[0]?.smsStatus, 'sent');
    assert.match(smsBody(), /twelve/);
  });

  test('unified snapshot and the daily briefing keep urgent items and the marketing note', async () => {
    const { env, store } = memoryEnv(true);
    await env.SETTINGS!.put('uml:conciergeBudget', JSON.stringify({ capUsd: 250, spentUsd: 40 }));
    const marketing = await publishAgentEvent(env, {
      sender: 'marketing_genius',
      priority: 'P3_DIGEST',
      category: 'marketing_briefing',
      summary: `Daily marketing briefing. Occupancy pacing is 64 percent over the next 14 nights. Campaign ROI is 3.4x on alpine-week. door code ${DOOR}.`,
      context: { campaignId: 'alpine-week' },
    });
    assert.equal(marketing.ok, true);
    const urgent = await publishAgentEvent(env, {
      sender: 'nora',
      priority: 'P0_URGENT',
      category: 'safety',
      summary: 'A guest smelled smoke in the hallway.',
      context: { propertyId: 'river', stayToken: STAY, guestFirstName: 'Elena' },
    });
    assert.equal(urgent.ok, true);
    const snapshot = await queryUnifiedAgentState(env, new Date('2026-12-12T19:00:00.000Z'));
    assert.equal(snapshot.openP0.length, 1);
    assert.equal(snapshot.openP0[0]?.summary.includes(DOOR) ?? false, false);
    assert.equal(snapshot.noraThreads[0]?.guestFirstName, 'Elena');
    assert.equal(snapshot.noraThreads[0]?.propertyId, 'river');
    assert.match(snapshot.smartHome.line, /No smart-home devices are registered/);
    assert.equal(snapshot.conciergeBudget.status, 'within_cap');
    assert.equal(snapshot.conciergeBudget.capUsd, 250);
    assert.equal(snapshot.conciergeBudget.spentUsd, 40);
    assert.equal(snapshot.conciergeBudget.remainingUsd, 210);
    const { digest, occupancyLine, roiLine, openP0, date } = snapshot.marketingBriefing;
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(openP0, 1);
    assert.match(digest, /64/);
    assert.match(digest, /3\.4x/);
    assert.match(digest, /urgent/);
    assert.match(occupancyLine, /64/);
    assert.match(roiLine, /3\.4x/);
    assert.equal(digest.includes(DOOR), false);
    assert.equal(rawBus(store).includes(DOOR), false);
    assert.equal(smsBody().includes(DOOR), false);
  });

  test('a missing phone setup is reported as not configured and still queues Muse and Amanda', async () => {
    const { env } = memoryEnv(false);
    const result = await publishAgentEvent(env, {
      sender: 'nora',
      priority: 'P0_URGENT',
      category: 'payment_fault',
      summary: 'The card on this stay was declined.',
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.smsStatus, 'not_configured');
    assert.equal(result.message.smsStatus, 'not_configured');
    assert.deepEqual(result.message.recipients, ['muse', 'amanda']);
    assert.equal(calls.length, 0);
  });

  test('a Twilio rejection is failed and the alert still reaches Muse and Amanda', async () => {
    const { env } = memoryEnv(true);
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: bodyText(init?.body) });
      return new Response(JSON.stringify({ message: 'Invalid To phone' }), { status: 400 });
    }) as typeof fetch;
    const result = await publishAgentEvent(env, {
      sender: 'amanda',
      priority: 'P0_URGENT',
      category: 'unauthorized_access',
      summary: 'Someone is at the door who is not the guest.',
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.smsStatus, 'failed');
    assert.equal(result.message.smsStatus, 'failed');
    assert.ok(result.message.recipients.includes('muse'));
    assert.ok(result.message.recipients.includes('amanda'));
  });

  test('the host bus refuses an anonymous caller and an unknown stay link is refused', async () => {
    const { env } = memoryEnv(false);
    const denied = await onRequestGet({
      request: new Request('https://wilhite-portfolio.pages.dev/api/agents/bus'),
      env,
      params: {},
    } as Parameters<typeof onRequestGet>[0]);
    assert.equal(denied.status, 401);
    const options = await onRequestOptions({
      request: new Request('https://wilhite-portfolio.pages.dev/api/agents/bus', { method: 'OPTIONS' }),
    } as Parameters<typeof onRequestOptions>[0]);
    assert.equal(options.status, 204);
    const posted = await onRequestPost({
      request: new Request('https://wilhite-portfolio.pages.dev/api/agents/bus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: 'Should not publish' }),
      }),
      env,
    } as Parameters<typeof onRequestPost>[0]);
    assert.equal(posted.status, 401);
    const missing = await escalateStay({
      request: new Request('https://wilhite-portfolio.pages.dev/api/stay-guide/not-a-real-token/escalate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: 'The heat is out', category: 'hvac_failure' }),
      }),
      env,
      params: { token: 'not-a-real-token' },
    } as Parameters<typeof escalateStay>[0]);
    assert.equal(missing.status, 404);
    assert.equal(calls.length, 0);
  });
});
