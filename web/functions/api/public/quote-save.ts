import { corsJson } from '../../_lib/data';
import { gmailSend } from '../../_lib/gmail-store';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { ensureElite, insertRow, newToken, underCap } from '../../_lib/platform/elite-store';
import { denverToday } from '../../../src/lib/market/dates';
import { housePageHref } from '../../../src/lib/house-page';
import { cleanEmail, cleanStay, memberLine, quoteMail } from '../../../src/lib/elite-watch';

type Env = SettingsEnv & { MARKET_DB?: unknown };

/** Email the guest a link back to their quote. The mail has no dollar amount. The row is kept either way. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const email = cleanEmail(read.body.email);
  if (!email) return corsJson(request, { error: 'That email address cannot be used.' }, 400);
  const stay = cleanStay(read.body);
  if (!stay.ok) return corsJson(request, { error: stay.reason }, 400);
  if (!(await ensureElite(env))) {
    return corsJson(request, { error: 'Quotes cannot be saved right now. Nothing was stored.' }, 503);
  }
  if (!(await underCap(env, 'saved_quotes', denverToday()))) {
    return corsJson(request, { error: 'Quote saves are paused for today. Nothing was stored.' }, 429);
  }
  const href = housePageHref(
    stay.stay.house,
    stay.stay.checkIn,
    stay.stay.checkOut,
    stay.stay.guests ? String(stay.stay.guests) : '',
  );
  const mail = quoteMail({ house: stay.stay.house, href });
  const sent = await gmailSend(env, email, mail.subject, mail.body);
  const wrote = await insertRow(
    env,
    `INSERT INTO saved_quotes (id, house, check_in, check_out, guests, email, href, mailed, followup, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'none', ?)`,
    newToken(8),
    stay.stay.house,
    stay.stay.checkIn,
    stay.stay.checkOut,
    stay.stay.guests,
    email,
    href,
    sent.id ? 1 : 0,
    new Date().toISOString(),
  );
  if (!wrote.ok) return corsJson(request, { error: 'The quote was not saved. Nothing was stored.' }, 503);
  return corsJson(
    request,
    { saved: true, mailed: Boolean(sent.id), member: memberLine(), href },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
