import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { ensureElite, insertRow, newToken, rowsOf, underCap } from '../../_lib/platform/elite-store';
import { denverToday } from '../../../src/lib/market/dates';
import { cleanEmail, cleanHouse } from '../../../src/lib/elite-watch';
import { EXPERIENCE_ORDER_LINE, experienceById, experienceMenu } from '../../../src/lib/elite-experiences';

type Env = SettingsEnv & { MARKET_DB?: unknown };

/** The menu for one house. Prices are only the ones already published. */
export const onRequestGet: PagesFunction = async ({ request }) => {
  const house = cleanHouse(new URL(request.url).searchParams.get('house'));
  if (!house) return corsJson(request, { error: 'Choose a house.' }, 400);
  return corsJson(request, { items: experienceMenu(house), line: EXPERIENCE_ORDER_LINE }, 200, {
    'Cache-Control': 'public, max-age=300',
  });
};

/** Ask for an add-on. Nothing is charged. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const house = cleanHouse(read.body.house);
  const email = cleanEmail(read.body.email);
  const id = typeof read.body.item === 'string' ? read.body.item : '';
  if (!house || !email) return corsJson(request, { error: 'Choose a house and an email address.' }, 400);
  const item = experienceById(house, id);
  if (!item) return corsJson(request, { error: 'That add-on is not on the menu.' }, 400);
  const note = typeof read.body.note === 'string' ? read.body.note.trim().slice(0, 240) : '';
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The request could not be saved.' }, 503);
  if (!(await underCap(env, 'experience_orders', denverToday()))) {
    return corsJson(request, { error: 'Add-on requests are paused for today.' }, 429);
  }
  const vendor = await rowsOf<{ token: string }>(env, `SELECT token FROM vendor_links WHERE house = ?`, house);
  const wrote = await insertRow(
    env,
    `INSERT INTO experience_orders (id, house, item_id, email, note, price, status, vendor_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'asked', ?, ?)`,
    newToken(8),
    house,
    item.id,
    email,
    note,
    item.price,
    vendor.ok ? (vendor.rows[0]?.token ?? null) : null,
    new Date().toISOString(),
  );
  if (!wrote.ok) return corsJson(request, { error: 'The request could not be saved.' }, 503);
  return corsJson(
    request,
    { saved: true, charged: false, price: item.price, line: EXPERIENCE_ORDER_LINE },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
