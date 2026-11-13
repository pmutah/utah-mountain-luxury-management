import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import { ensureElite, insertRow, rowsOf } from '../../_lib/platform/elite-store';
import type { SettingsEnv } from '../../_lib/kv';
import { allowedHouses, hostRole, resolveCaller } from '../../_lib/roles';

type Row = { id: string; house: string; who: string; stay_month: string; rating: number | null; body: string; status: string };

/** Pending reviews, for a host. An owner does not see Lindon. Approving one publishes it. */
export const onRequestGet: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  if (!(await ensureElite(env))) return corsJson(request, { reviews: null, reason: 'Reviews could not be read.' }, 503);
  const read = await rowsOf<Row>(
    env,
    `SELECT id, house, who, stay_month, rating, body, status FROM guest_reviews WHERE status = 'pending' ORDER BY created_at DESC LIMIT 50`,
  );
  if (!read.ok) return corsJson(request, { reviews: null, reason: 'Reviews could not be read.' }, 503);
  const role = hostRole(resolveCaller(request, env));
  if (!role) return hostDenied(request, env);
  const allowed = allowedHouses(role);
  const reviews = allowed ? read.rows.filter((row) => allowed.includes(row.house as 'ranch' | 'river' | 'lindon')) : read.rows;
  return corsJson(request, { reviews, reason: null }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestPost: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const read = await readJsonBody<{ id?: unknown; status?: unknown }>(request);
  if (!read.ok) return read.response;
  const id = typeof read.body.id === 'string' ? read.body.id : '';
  const status = read.body.status === 'approved' || read.body.status === 'declined' ? read.body.status : '';
  if (!/^[a-f0-9]{16}$/.test(id) || !status) return corsJson(request, { error: 'Choose a review and approve or decline it.' }, 400);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The review could not be updated.' }, 503);
  const existing = await rowsOf<{ house: string }>(env, `SELECT house FROM guest_reviews WHERE id = ?`, id);
  if (!existing.ok) return corsJson(request, { error: 'The review could not be read.' }, 503);
  const house = existing.rows[0]?.house;
  if (!house) return corsJson(request, { error: 'That review is not on the list.' }, 404);
  const role = hostRole(resolveCaller(request, env));
  if (!role) return hostDenied(request, env);
  const allowed = allowedHouses(role);
  if (allowed && !allowed.includes(house as 'ranch' | 'river')) {
    return corsJson(request, { error: 'That house is not on this account.' }, 403);
  }
  const wrote = await insertRow(env, `UPDATE guest_reviews SET status = ? WHERE id = ?`, status, id);
  if (!wrote.ok) return corsJson(request, { error: 'The review could not be updated.' }, 503);
  await audit(env, { actor: auditActorFor(request, env), action: 'review-decision', target: id, note: status });
  return corsJson(request, { ok: true, status }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
