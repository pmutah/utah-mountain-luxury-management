import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { ensureElite, insertRow, newToken, rowsOf, underCap } from '../../_lib/platform/elite-store';
import { denverToday } from '../../../src/lib/market/dates';
import { cleanEmail, referralCodeOk, referralCreditCents, referralLine } from '../../../src/lib/elite-watch';

type Env = SettingsEnv & { MARKET_DB?: unknown; CANYON_CLUB_CREDIT_CENTS?: string };

/** Record a referral. The public answer names a credit only when one is configured. It does not pay it. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<{ email?: unknown }>(request);
  if (!read.ok) return read.response;
  const email = cleanEmail(read.body.email);
  if (!email) return corsJson(request, { error: 'That email address cannot be used.' }, 400);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The referral could not be saved.' }, 503);
  if (!(await underCap(env, 'referrals', denverToday()))) {
    return corsJson(request, { error: 'Referrals are paused for today.' }, 429);
  }
  const code = newToken(4);
  const wrote = await insertRow(env, `INSERT INTO referrals (code, email, created_at) VALUES (?, ?, ?)`, code, email, new Date().toISOString());
  if (!wrote.ok) return corsJson(request, { error: 'The referral could not be saved.' }, 503);
  const cents = referralCreditCents(env.CANYON_CLUB_CREDIT_CENTS);
  return corsJson(
    request,
    { code, href: `/houses/?ref=${code}`, line: referralLine(cents), credited: false },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const code = new URL(request.url).searchParams.get('code');
  if (!referralCodeOk(code)) return corsJson(request, { error: 'That referral code is not valid.' }, 404);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'Referrals could not be read.' }, 503);
  const found = await rowsOf<{ code: string }>(env, `SELECT code FROM referrals WHERE code = ?`, code);
  if (!found.ok) return corsJson(request, { error: 'Referrals could not be read.' }, 503);
  if (found.rows.length === 0) return corsJson(request, { error: 'That referral code is not valid.' }, 404);
  return corsJson(
    request,
    { ok: true, line: referralLine(referralCreditCents(env.CANYON_CLUB_CREDIT_CENTS)), credited: false },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
