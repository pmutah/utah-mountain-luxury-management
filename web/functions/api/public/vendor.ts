import { corsJson } from '../../_lib/data';
import { ensureElite, rowsOf } from '../../_lib/platform/elite-store';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { MARKET_DB?: unknown };

/**
 * What a vendor sees from their link.
 * The token is the credential. The list has the ask, not a door code and not a guest's stay page.
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!/^[a-f0-9]{32}$/.test(token)) return corsJson(request, { error: 'This vendor link is not valid.' }, 404);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'Orders could not be read.' }, 503);
  const read = await rowsOf<{ id: string; house: string; item_id: string; note: string; price: number | null; status: string }>(
    env,
    `SELECT id, house, item_id, note, price, status FROM experience_orders WHERE vendor_token = ? ORDER BY created_at DESC LIMIT 50`,
    token,
  );
  if (!read.ok) return corsJson(request, { error: 'Orders could not be read.' }, 503);
  return corsJson(request, { orders: read.rows, charged: false }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
