import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import { ensureElite, insertRow, newToken, rowsOf } from '../../_lib/platform/elite-store';
import { allowedHouses, hostRole, mayReadHouse, resolveCaller } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';
import { cleanHouse } from '../../../src/lib/elite-watch';

type Row = { id: string; house: string; item_id: string; email: string; note: string; price: number | null; status: string };

/** Add-on asks, and a vendor link for one house. An owner does not see Lindon. Nothing here charges a card. */
export const onRequestGet: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  if (!(await ensureElite(env))) return corsJson(request, { orders: null, reason: 'Add-on requests could not be read.' }, 503);
  const read = await rowsOf<Row>(
    env,
    `SELECT id, house, item_id, email, note, price, status FROM experience_orders ORDER BY created_at DESC LIMIT 50`,
  );
  if (!read.ok) return corsJson(request, { orders: null, reason: 'Add-on requests could not be read.' }, 503);
  const role = hostRole(resolveCaller(request, env));
  if (!role) return hostDenied(request, env);
  const allowed = allowedHouses(role);
  const orders = allowed ? read.rows.filter((row) => allowed.includes(row.house as 'ranch' | 'river' | 'lindon')) : read.rows;
  return corsJson(request, { orders, charged: false, reason: null }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestPost: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const read = await readJsonBody<{ house?: unknown; action?: unknown }>(request);
  if (!read.ok) return read.response;
  const house = cleanHouse(read.body.house);
  if (!house || read.body.action !== 'vendor-link') return corsJson(request, { error: 'Choose a house.' }, 400);
  const role = hostRole(resolveCaller(request, env));
  if (!role || !mayReadHouse(role, house)) return corsJson(request, { error: 'That house is not on this account.' }, 403);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The vendor link could not be saved.' }, 503);
  const token = newToken(16);
  const wrote = await insertRow(env, `INSERT INTO vendor_links (house, token) VALUES (?, ?) ON CONFLICT(house) DO UPDATE SET token = excluded.token`, house, token);
  if (!wrote.ok) return corsJson(request, { error: 'The vendor link could not be saved.' }, 503);
  await audit(env, { actor: auditActorFor(request, env), action: 'vendor-link', target: house });
  return corsJson(request, { house, href: `/api/public/vendor?token=${token}`, charged: false }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
