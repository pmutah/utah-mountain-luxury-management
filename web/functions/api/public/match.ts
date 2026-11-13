import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { readPublic } from '../../_lib/platform/public-read';
import type { SettingsEnv } from '../../_lib/kv';
import { matchTrip } from '../../../src/lib/elite-match';

/** A public trip match. Reads the published guide and the live calendar. Writes nothing. */
export const onRequestPost: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  const read = await readJsonBody<{ question?: unknown }>(request);
  if (!read.ok) return read.response;
  const question = typeof read.body.question === 'string' ? read.body.question : '';
  if (!question.trim()) return corsJson(request, { error: 'Ask about the trip.' }, 400);
  const live = await readPublic(env);
  const match = matchTrip({
    question,
    asOf: live.asOf,
    calendar: live.calendar,
    taken: live.taken,
    closed: live.closed,
  });
  return corsJson(request, { ...match, writes: false }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
