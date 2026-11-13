import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { gmailSend } from '../../_lib/gmail-store';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import { ensureElite, insertRow, rowsOf } from '../../_lib/platform/elite-store';
import { allowedHouses, hostRole, resolveCaller } from '../../_lib/roles';
import { followupDraft, quoteMail } from '../../../src/lib/elite-watch';
import type { HouseId } from '../../../src/lib/market/types';

type Env = SettingsEnv;

type QuoteRow = {
  id: string;
  house: string;
  check_in: string;
  check_out: string;
  email: string;
  href: string;
  followup: string;
};

type WatchRow = QuoteRow & { status: string };

function keep<T extends { house: string }>(rows: T[], allowed: readonly string[] | null): T[] {
  if (!allowed) return rows;
  return rows.filter((row) => allowed.includes(row.house));
}

/** Saved quotes and date watches. Sending a follow-up happens only when a host asks. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  if (!(await ensureElite(env))) return corsJson(request, { quotes: null, watches: null, reason: 'The desk could not be read.' }, 503);
  const role = hostRole(resolveCaller(request, env));
  if (!role) return hostDenied(request, env);
  const allowed = allowedHouses(role);
  const quotes = await rowsOf<QuoteRow>(
    env,
    `SELECT id, house, check_in, check_out, email, href, followup FROM saved_quotes ORDER BY created_at DESC LIMIT 50`,
  );
  const watches = await rowsOf<WatchRow>(
    env,
    `SELECT id, house, check_in, check_out, email, '' AS href, status AS followup, status FROM date_watches ORDER BY created_at DESC LIMIT 50`,
  );
  if (!quotes.ok || !watches.ok) return corsJson(request, { quotes: null, watches: null, reason: 'The desk could not be read.' }, 503);
  return corsJson(
    request,
    { quotes: keep(quotes.rows, allowed), watches: keep(watches.rows, allowed), reason: null },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const read = await readJsonBody<{ id?: unknown; kind?: unknown }>(request);
  if (!read.ok) return read.response;
  const id = typeof read.body.id === 'string' ? read.body.id : '';
  const kind = read.body.kind === 'quote' || read.body.kind === 'watch' ? read.body.kind : '';
  if (!/^[a-f0-9]{16}$/.test(id) || !kind) return corsJson(request, { error: 'Choose a saved quote or a date watch.' }, 400);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The desk could not be read. Nothing was sent.' }, 503);
  const found = await rowsOf<{ house: string; email: string; href: string; followup?: string; status?: string }>(
    env,
    kind === 'quote'
      ? `SELECT house, email, href, followup FROM saved_quotes WHERE id = ?`
      : `SELECT house, email, '' AS href, status FROM date_watches WHERE id = ?`,
    id,
  );
  if (!found.ok) return corsJson(request, { error: 'The row could not be read. Nothing was sent.' }, 503);
  const row = found.rows[0];
  if (!row) return corsJson(request, { error: 'That row is not on the desk.' }, 404);
  const role = hostRole(resolveCaller(request, env));
  if (!role) return hostDenied(request, env);
  const allowed = allowedHouses(role);
  if (allowed && !allowed.includes(row.house as HouseId)) return corsJson(request, { error: 'That house is not on this account.' }, 403);
  if (kind === 'quote' && row.followup === 'sent') return corsJson(request, { error: 'That follow-up was already sent.' }, 409);
  if (kind === 'watch' && row.status === 'sent') return corsJson(request, { error: 'That note was already sent.' }, 409);
  const href = row.href.startsWith('/') ? row.href : `/houses/${row.house}/`;
  const mail = kind === 'quote' ? followupDraft(href) : quoteMail({ house: row.house as HouseId, href });
  const sent = await gmailSend(env, row.email, mail.subject, mail.body);
  if (!sent.id) return corsJson(request, { error: 'The note was not sent.', mailed: false }, 502);
  const wrote =
    kind === 'quote'
      ? await insertRow(env, `UPDATE saved_quotes SET followup = 'sent' WHERE id = ?`, id)
      : await insertRow(env, `UPDATE date_watches SET status = 'sent' WHERE id = ?`, id);
  if (!wrote.ok) return corsJson(request, { error: 'The note went out and the desk could not record it.' }, 503);
  await audit(env, { actor: auditActorFor(request, env), action: 'quote-followup', target: id, note: kind });
  return corsJson(request, { ok: true, mailed: true }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
