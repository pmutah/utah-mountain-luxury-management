import { onRequestGet as stayGet, onRequestPost as stayPost } from '../stay-guide/[token]/stay-message';
import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import { ensureElite, insertRow, rowsOf } from '../../_lib/platform/elite-store';
import { allowedHouses, hostRole, mayReadHouse, resolveCaller } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';
import { findSurveyByToken } from '../../_lib/survey-store';
import { getAllReservations } from '../../_lib/reservations-store';
import { cleanHouse } from '../../../src/lib/elite-watch';
import {
  autoMessageDecision,
  cleanerDispatchLine,
  identityStatus,
  reviewAskLine,
  seamStatus,
  walletPass,
} from '../../../src/lib/elite-autopilot';
import type { HouseId } from '../../../src/lib/market/types';

type Trust = { house: string; enabled: number };

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

type Env = SettingsEnv & { SEAM_API_KEY?: string; MARKET_DB?: unknown };

/** What the desk can do on its own. Nothing on this read sends a message or opens a lock. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const role = hostRole(resolveCaller(request, env));
  if (!role) return hostDenied(request, env);
  const allowed = allowedHouses(role);
  const houses = allowed ? HOUSES.filter((house) => allowed.includes(house)) : HOUSES;
  let trust: Trust[] | null = null;
  if (await ensureElite(env)) {
    const read = await rowsOf<Trust>(env, `SELECT house, enabled FROM message_auto`);
    trust = read.ok ? read.rows : null;
  }
  const seamKey = typeof env.SEAM_API_KEY === 'string' && env.SEAM_API_KEY.length > 0;
  return corsJson(
    request,
    {
      houses: houses.map((house) => ({
        house,
        trusted: trust?.find((row) => row.house === house)?.enabled === 1,
        review: reviewAskLine(house),
      })),
      trustReadable: trust !== null,
      seam: seamStatus(seamKey),
      wallet: walletPass({ house: 'A stay', checkIn: '', checkOut: '' }),
      identity: identityStatus(),
      cleaner: cleanerDispatchLine(),
      scheduled: false,
      line: 'Nothing is scheduled. A trusted house can send one due message when you run it here. The morning run still never texts a guest.',
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const action = typeof read.body.action === 'string' ? read.body.action : '';
  if (action === 'trust') {
    const house = cleanHouse(read.body.house);
    if (!house) return corsJson(request, { error: 'Choose a house.' }, 400);
    const trustRole = hostRole(resolveCaller(request, env));
    if (!trustRole || !mayReadHouse(trustRole, house)) return corsJson(request, { error: 'That house is not on this account.' }, 403);
    if (!(await ensureElite(env))) return corsJson(request, { error: 'The trust flag could not be saved.' }, 503);
    const enabled = read.body.enabled === true ? 1 : 0;
    const wrote = await insertRow(
      env,
      `INSERT INTO message_auto (house, enabled) VALUES (?, ?) ON CONFLICT(house) DO UPDATE SET enabled = excluded.enabled`,
      house,
      enabled,
    );
    if (!wrote.ok) return corsJson(request, { error: 'The trust flag could not be saved.' }, 503);
    await audit(env, { actor: auditActorFor(request, env), action: 'message-trust', target: house, note: enabled ? 'on' : 'off' });
    return corsJson(request, { house, trusted: enabled === 1, scheduled: false }, 200);
  }
  if (action === 'run') {
    const token = typeof read.body.token === 'string' ? read.body.token : '';
    if (!/^[A-Za-z0-9_-]{6,80}$/.test(token)) return corsJson(request, { error: 'That stay link is not valid.' }, 400);
    let survey;
    try {
      survey = await findSurveyByToken(env, token);
    } catch {
      return corsJson(request, { error: 'The stay could not be read. Nothing was sent.' }, 503);
    }
    if (!survey) return corsJson(request, { error: 'That stay is not on file.' }, 404);
    const house = cleanHouse(survey.propertyId);
    const runRole = hostRole(resolveCaller(request, env));
    if (!house || !runRole || !mayReadHouse(runRole, house)) {
      return corsJson(request, { error: 'That house is not on this account.' }, 403);
    }
    if (!(await ensureElite(env))) return corsJson(request, { error: 'The trust flag could not be read. Nothing was sent.' }, 503);
    const trust = await rowsOf<Trust>(env, `SELECT house, enabled FROM message_auto WHERE house = ?`, house);
    if (!trust.ok) return corsJson(request, { error: 'The trust flag could not be read. Nothing was sent.' }, 503);
    const decision = autoMessageDecision({ trusted: trust.rows[0]?.enabled === 1, due: true });
    if (!decision.send) return corsJson(request, { send: false, reason: decision.reason, scheduled: false }, 200);
    const preview = await stayGet({ request, env, params: { token } } as unknown as Parameters<typeof stayGet>[0]);
    const listed = (await preview.json().catch(() => null)) as { ready?: { id: string }[]; error?: string } | null;
    const messageId = listed?.ready?.[0]?.id;
    if (!messageId) return corsJson(request, { send: false, reason: listed?.error ?? 'No message is due for this stay.' }, 200);
    let stays;
    try {
      stays = await getAllReservations(env);
    } catch {
      return corsJson(request, { error: 'The stay could not be read. Nothing was sent.' }, 503);
    }
    const stay = stays.find((row) => row.id === survey.reservationId);
    const address = typeof stay?.guestEmail === 'string' ? stay.guestEmail : '';
    if (!address.includes('@')) return corsJson(request, { error: 'This stay has no guest email, so nothing was sent.' }, 409);
    const sendRequest = new Request(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify({ id: messageId, to: address }),
    });
    const sent = await stayPost({ request: sendRequest, env, params: { token } } as unknown as Parameters<typeof stayPost>[0]);
    const body = (await sent.json().catch(() => null)) as { ok?: boolean; error?: string; id?: string } | null;
    await audit(env, { actor: auditActorFor(request, env), action: 'message-run', target: house, note: body?.ok ? 'sent' : 'refused' });
    return corsJson(request, { send: Boolean(body?.ok), id: body?.id ?? null, reason: body?.error ?? decision.reason, scheduled: false }, sent.ok ? 200 : sent.status);
  }
  return corsJson(request, { error: 'Choose trust or run.' }, 400);
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
