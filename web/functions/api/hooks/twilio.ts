import { onRequestPost as acceptPost } from '../book/accept';
import { onRequestPost as declinePost } from '../book/decline';
import { tokenFor } from '../../_lib/auth';
import { kvGet, storageReadPaused } from '../../_lib/kv-json';
import { audit } from '../../_lib/platform/audit-store';
import { parseHostText, samePhone } from '../../../src/lib/elite-autopilot';
import { suggestedPayoutFor } from '../../../src/lib/payout-suggest';
import type { BookingRequestRow } from '../../../src/lib/booking-inbox';
import type { HouseId } from '../../../src/lib/market/types';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string; MUSE_BOT_SECRET?: string; HOST_DIGEST_TO?: string };

/**
 * A text from the host's own phone.
 *
 * Twilio's signature has to match, and the sending number has to be HOST_DIGEST_TO. Anything else is refused
 * and books nothing. YES <id> accepts at the suggested payout. NO <id> declines and tells the guest.
 */
async function signatureOk(url: string, params: URLSearchParams, authToken: string, given: string): Promise<boolean> {
  if (!given || !authToken) return false;
  const keys = [...new Set([...params.keys()])].sort();
  let base = url;
  for (const key of keys) {
    for (const value of params.getAll(key)) base += key + value;
  }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(authToken), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(base));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  if (expected.length !== given.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) mismatch |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return mismatch === 0;
}

function reply(message: string): Response {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${message.replace(/[<>&]/g, '')}</Message></Response>`;
  return new Response(xml, { status: 200, headers: { 'Content-Type': 'text/xml' } });
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const token = env.TWILIO_AUTH_TOKEN?.trim() ?? '';
  if (!token) return new Response('Twilio is not configured, so this text was not accepted.', { status: 503 });
  const raw = await request.text();
  const params = new URLSearchParams(raw);
  const ok = await signatureOk(request.url, params, token, request.headers.get('X-Twilio-Signature') ?? '');
  if (!ok) return new Response('That signature is not Twilio.', { status: 401 });
  const from = params.get('From') ?? '';
  const allowed = (env.HOST_DIGEST_TO ?? '').trim();
  if (!allowed || !samePhone(from, allowed)) return new Response('That phone is not the host phone.', { status: 403 });
  const parsed = parseHostText(params.get('Body') ?? '');
  if (parsed.action === 'unknown') return reply(parsed.reason);
  const password = env.DASHBOARD_PASSWORD?.trim();
  const muse = env.MUSE_BOT_SECRET?.trim();
  if (!password && !muse) return reply('A person will confirm this. The desk is not signed in from here.');
  const headers = new Headers({ 'content-type': 'application/json' });
  if (password) headers.set('cookie', `wpm_auth=${tokenFor(password)}`);
  else headers.set('authorization', `Bearer ${muse}`);
  if (parsed.action === 'decline') {
    const declined = await declinePost({
      request: new Request(request.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: parsed.requestId, reason: 'other', notify: true }),
      }),
      env,
    } as Parameters<typeof declinePost>[0]);
    const result = (await declined.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    await audit(env, { actor: { role: 'admin' }, action: 'text-decline', target: parsed.requestId, note: result?.ok ? 'declined' : 'refused' });
    return reply(result?.ok ? 'Declined. The guest was told if we have their email.' : result?.error ?? 'That decline did not go through.');
  }
  let requests: BookingRequestRow[];
  try {
    requests = await kvGet<BookingRequestRow[]>(env, 'booking-requests', []);
  } catch (err) {
    if (storageReadPaused(err) || err instanceof Error) return reply('Saved requests could not be read. Nothing was booked.');
    return reply('Saved requests could not be read. Nothing was booked.');
  }
  const saved = requests.find((row) => row.id === parsed.requestId);
  if (!saved) return reply('That request is not on the list. Nothing was booked.');
  const house = saved.propertyId;
  if (saved.alsoPropertyId || (saved.units && saved.units.length > 0) || (house !== 'river' && house !== 'ranch' && house !== 'lindon')) {
    return reply('That stay needs a person. Nothing was booked.');
  }
  const payout = suggestedPayoutFor(house as HouseId, saved);
  if (!payout) return reply('That stay cannot be priced. Nothing was booked.');
  const accepted = await acceptPost({
    request: new Request(request.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ id: parsed.requestId, payout: payout.hostNet, source: 'Direct' }),
    }),
    env,
  } as Parameters<typeof acceptPost>[0]);
  const result = (await accepted.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (result?.ok) {
    await audit(env, { actor: { role: 'admin' }, action: 'text-accept', target: parsed.requestId, note: 'booked' });
    return reply('Accepted.');
  }
  return reply(result?.error ?? 'That accept did not go through. Nothing new was booked.');
};

export const onRequestOptions: PagesFunction = async () => new Response(null, { status: 204 });
