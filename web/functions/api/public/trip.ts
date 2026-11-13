import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { ensureElite, insertRow, newToken, underCap } from '../../_lib/platform/elite-store';
import { readPublic } from '../../_lib/platform/public-read';
import { denverToday } from '../../../src/lib/market/dates';
import { cleanStay } from '../../../src/lib/elite-watch';
import { BOARD_HOLD_LINE } from '../../../src/lib/elite-board';
import { quoteStay } from '../../../src/lib/quote';
import { stripeKeyMode } from '../../../src/lib/elite-checkout';

type Env = SettingsEnv & { MARKET_DB?: unknown; STRIPE_SECRET_KEY?: string };

/**
 * Open a group board.
 * The total is quoted here, not taken from the browser. The board does not hold the dates.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const stay = cleanStay(read.body);
  if (!stay.ok) return corsJson(request, { error: stay.reason }, 400);
  const live = await readPublic(env);
  let total: number | null = null;
  if (live.calendar === 'ready') {
    const quote = quoteStay(stay.stay.house, stay.stay.checkIn, stay.stay.checkOut, live.taken[stay.stay.house] ?? [], {
      asOf: live.asOf,
      pace: 'unknown',
      closed: live.closed[stay.stay.house] ?? [],
      ...(stay.stay.guests ? { guests: stay.stay.guests } : {}),
    });
    total = quote.ok ? quote.stayTotal : null;
  }
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The board could not be opened.' }, 503);
  if (!(await underCap(env, 'trip_boards', denverToday()))) {
    return corsJson(request, { error: 'New boards are paused for today.' }, 429);
  }
  const token = newToken(16);
  const wrote = await insertRow(
    env,
    `INSERT INTO trip_boards (token, house, check_in, check_out, guests, total, votes_json, rooms_json, paid_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', '[]', ?)`,
    token,
    stay.stay.house,
    stay.stay.checkIn,
    stay.stay.checkOut,
    stay.stay.guests,
    total,
    new Date().toISOString(),
  );
  if (!wrote.ok) return corsJson(request, { error: 'The board could not be opened.' }, 503);
  return corsJson(
    request,
    {
      token,
      href: `/trip/${token}`,
      total,
      hold: BOARD_HOLD_LINE,
      pay: stripeKeyMode(env.STRIPE_SECRET_KEY) === 'test' ? 'armed' : 'request',
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
