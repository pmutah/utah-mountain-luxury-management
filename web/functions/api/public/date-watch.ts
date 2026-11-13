import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { ensureElite, insertRow, newToken, underCap } from '../../_lib/platform/elite-store';
import { readPublic } from '../../_lib/platform/public-read';
import { denverToday } from '../../../src/lib/market/dates';
import { cleanEmail, cleanStay, watchLine } from '../../../src/lib/elite-watch';
import { quoteStay } from '../../../src/lib/quote';

type Env = SettingsEnv & { MARKET_DB?: unknown };

/**
 * Remember that a guest wants these dates.
 * Nothing is emailed from this route. A host sends a note later, from the quote desk.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const email = cleanEmail(read.body.email);
  if (!email) return corsJson(request, { error: 'That email address cannot be used.' }, 400);
  const stay = cleanStay(read.body);
  if (!stay.ok) return corsJson(request, { error: stay.reason }, 400);
  const live = await readPublic(env);
  let quotable: boolean | null = null;
  if (live.calendar === 'ready') {
    const quote = quoteStay(stay.stay.house, stay.stay.checkIn, stay.stay.checkOut, live.taken[stay.stay.house] ?? [], {
      asOf: live.asOf,
      pace: 'unknown',
      closed: live.closed[stay.stay.house] ?? [],
      ...(stay.stay.guests ? { guests: stay.stay.guests } : {}),
    });
    quotable = quote.ok;
  }
  if (quotable === null) {
    return corsJson(request, { saved: false, line: watchLine(null) }, 503);
  }
  if (!(await ensureElite(env))) {
    return corsJson(request, { error: 'The watch could not be saved. Nothing was stored.' }, 503);
  }
  if (!(await underCap(env, 'date_watches', denverToday()))) {
    return corsJson(request, { error: 'Date watches are paused for today. Nothing was stored.' }, 429);
  }
  const wrote = await insertRow(
    env,
    `INSERT INTO date_watches (id, house, check_in, check_out, guests, email, quotable, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'saved', ?)`,
    newToken(8),
    stay.stay.house,
    stay.stay.checkIn,
    stay.stay.checkOut,
    stay.stay.guests,
    email,
    quotable ? 1 : 0,
    new Date().toISOString(),
  );
  if (!wrote.ok) return corsJson(request, { error: 'The watch could not be saved. Nothing was stored.' }, 503);
  return corsJson(request, { saved: true, mailed: false, line: watchLine(quotable) }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
