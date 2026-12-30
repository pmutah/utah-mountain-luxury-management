import { corsJson } from '../../../_lib/data';
import { hostDenied, hostOnly } from '../../../_lib/auth';
import { onRequestPost as discardPost } from '../discard';
import type { SettingsEnv } from '../../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

/**
 * Silent delete of a direct booking request. Same rules as POST /api/book/discard:
 * no guest notification, refused if it became a booking or a live hold is running.
 */
export const onRequestDelete: PagesFunction<Env> = async (context) => {
  if (!hostOnly(context.request, context.env)) return hostDenied(context.request, context.env);
  const id = String(context.params.id ?? '').trim();
  if (!id) return corsJson(context.request, { error: 'A request id is required.' }, 400);
  const forwarded = new Request(context.request.url, {
    method: 'POST',
    headers: context.request.headers,
    body: JSON.stringify({ id }),
  });
  return discardPost({ ...context, request: forwarded } as typeof context);
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
