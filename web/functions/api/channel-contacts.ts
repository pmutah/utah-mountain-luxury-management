import { hostDenied, hostOnly } from '../_lib/auth';
import { importChannelContacts } from '../_lib/channel-contacts';
import { corsJson } from '../_lib/data';
import { readJsonBody } from '../_lib/json-body';
import { storageReadPaused } from '../_lib/kv-json';
import { refuseReadOnly } from '../_lib/roles';
import type { AgentEnv } from '../_lib/agent/types';

type Env = AgentEnv & { HOSPITABLE_PAT?: string; HOSPITABLE_WRITE_TOKEN?: string };

/** Read confirmed Airbnb and VRBO emails and phones from Hospitable onto stays that are missing them. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<{ reservationId?: string }>(request);
  if (!parsed.ok) return parsed.response;
  const reservationId = parsed.body.reservationId?.trim();
  try {
    const result = await importChannelContacts(env, reservationId || undefined);
    const status = result.reason === 'Reservation not found.' ? 404 : result.ok ? 200 : 503;
    return corsJson(
      request,
      result.ok ? result : { ...result, error: result.error ?? result.reason },
      status,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(
        request,
        { ok: false, updated: 0, error: 'Saved bookings could not be read. Nothing was written over them.' },
        503,
        { 'Cache-Control': 'no-store' },
      );
    }
    const message = err instanceof Error ? err.message : 'Airbnb and VRBO contacts could not be read.';
    return corsJson(request, { ok: false, updated: 0, error: message }, 500, { 'Cache-Control': 'no-store' });
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
