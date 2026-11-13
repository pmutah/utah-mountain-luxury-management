import { corsJson } from '../../../_lib/data';
import { readJsonBody } from '../../../_lib/json-body';
import type { SettingsEnv } from '../../../_lib/kv';
import { ensureElite, insertRow, parseJson, rowsOf } from '../../../_lib/platform/elite-store';
import {
  BOARD_HOLD_LINE,
  boardShares,
  castVote,
  claimRoom,
  claimableRooms,
  releaseRoom,
  tallyVotes,
  type BoardVote,
  type RoomClaim,
} from '../../../../src/lib/elite-board';
import { checkoutCents, checkoutForm, paymentMatchesQuote, stripeKeyMode } from '../../../../src/lib/elite-checkout';
import type { HouseId } from '../../../../src/lib/market/types';

type Env = SettingsEnv & { MARKET_DB?: unknown; STRIPE_SECRET_KEY?: string };

type BoardRow = {
  token: string;
  house: string;
  check_in: string;
  check_out: string;
  guests: number | null;
  total: number | null;
  votes_json: string;
  rooms_json: string;
  paid_json: string;
};

type PaidShare = { guest: string; cents: number; sessionId: string };

const TOKEN = /^[a-f0-9]{32}$/;

async function loadBoard(env: unknown, token: string): Promise<BoardRow | null | 'unread'> {
  const read = await rowsOf<BoardRow>(
    env,
    `SELECT token, house, check_in, check_out, guests, total, votes_json, rooms_json, paid_json FROM trip_boards WHERE token = ?`,
    token,
  );
  if (!read.ok) return 'unread';
  return read.rows[0] ?? null;
}

function view(row: BoardRow) {
  const house = row.house as HouseId;
  const votes = parseJson<BoardVote[]>(row.votes_json, []);
  const rooms = parseJson<RoomClaim[]>(row.rooms_json, []);
  const paid = parseJson<PaidShare[]>(row.paid_json, []);
  const names = [...new Set([...rooms.map((room) => room.guest), ...votes.map((vote) => vote.voter)])];
  return {
    house,
    checkIn: row.check_in,
    checkOut: row.check_out,
    guests: row.guests,
    total: typeof row.total === 'number' ? row.total : null,
    votes: tallyVotes(votes),
    rooms,
    roomChoices: claimableRooms(house),
    shares: boardShares(typeof row.total === 'number' ? row.total : null, names),
    paid: paid.map((share) => ({ guest: share.guest, cents: share.cents })),
    hold: BOARD_HOLD_LINE,
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const token = typeof params.token === 'string' ? params.token : '';
  if (!TOKEN.test(token)) return corsJson(request, { error: 'This board link is not valid.' }, 404);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The board could not be read.' }, 503);
  const row = await loadBoard(env, token);
  if (row === 'unread') return corsJson(request, { error: 'The board could not be read.' }, 503);
  if (!row) return corsJson(request, { error: 'This board link is not valid.' }, 404);
  return corsJson(request, view(row), 200, { 'Cache-Control': 'no-store' });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const token = typeof params.token === 'string' ? params.token : '';
  if (!TOKEN.test(token)) return corsJson(request, { error: 'This board link is not valid.' }, 404);
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The board could not be read.' }, 503);
  const row = await loadBoard(env, token);
  if (row === 'unread') return corsJson(request, { error: 'The board could not be read.' }, 503);
  if (!row) return corsJson(request, { error: 'This board link is not valid.' }, 404);

  const action = typeof read.body.action === 'string' ? read.body.action : '';
  if (action === 'vote') {
    const next = castVote(parseJson<BoardVote[]>(row.votes_json, []), String(read.body.voter ?? ''), String(read.body.choice ?? ''));
    if (!next) return corsJson(request, { error: 'Add a name and a choice.' }, 400);
    const wrote = await insertRow(env, `UPDATE trip_boards SET votes_json = ? WHERE token = ?`, JSON.stringify(next), token);
    if (!wrote.ok) return corsJson(request, { error: 'The vote was not saved.' }, 503);
    return corsJson(request, { saved: true, hold: BOARD_HOLD_LINE }, 200, { 'Cache-Control': 'no-store' });
  }
  if (action === 'claim' || action === 'release') {
    const current = parseJson<RoomClaim[]>(row.rooms_json, []);
    const next =
      action === 'release'
        ? releaseRoom(current, String(read.body.room ?? ''))
        : claimRoom(current, String(read.body.room ?? ''), String(read.body.guest ?? ''));
    if (!Array.isArray(next) && !next.ok) return corsJson(request, { error: next.reason }, 400);
    const rooms = Array.isArray(next) ? next : next.claims;
    const wrote = await insertRow(env, `UPDATE trip_boards SET rooms_json = ? WHERE token = ?`, JSON.stringify(rooms), token);
    if (!wrote.ok) return corsJson(request, { error: 'The room was not saved.' }, 503);
    return corsJson(request, { saved: true, hold: BOARD_HOLD_LINE }, 200, { 'Cache-Control': 'no-store' });
  }
  if (action === 'pay') {
    if (stripeKeyMode(env.STRIPE_SECRET_KEY) !== 'test') {
      return corsJson(request, { armed: false, reason: 'Card checkout is not set up. The organizer still sends a request.' }, 200);
    }
    const guest = String(read.body.guest ?? '');
    const shown = view(row);
    const share = shown.shares?.find((item) => item.name.toLowerCase() === guest.trim().toLowerCase());
    const cents = share ? checkoutCents(share.amount) : null;
    if (!share || cents === null) return corsJson(request, { error: 'That share is not on the board.' }, 400);
    const origin = new URL(request.url).origin;
    const form = checkoutForm({
      amountCents: cents,
      name: `Share of the stay`,
      successUrl: `${origin}/trip/${token}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/trip/${token}`,
      requestId: token,
      nowSeconds: Math.floor(Date.now() / 1000),
    });
    form.set('metadata[guest]', share.name.slice(0, 40));
    const stripe = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
    const session = (await stripe.json().catch(() => null)) as { url?: string; id?: string } | null;
    if (!stripe.ok || !session?.url) return corsJson(request, { error: 'Checkout could not be opened. Nothing was charged.' }, 502);
    return corsJson(request, { url: session.url, booked: false, hold: BOARD_HOLD_LINE }, 200, { 'Cache-Control': 'no-store' });
  }
  if (action === 'confirm') {
    const sessionId = typeof read.body.sessionId === 'string' ? read.body.sessionId : '';
    if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId) || stripeKeyMode(env.STRIPE_SECRET_KEY) !== 'test') {
      return corsJson(request, { error: 'That payment cannot be confirmed from here.' }, 400);
    }
    const stripe = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` },
    });
    const session = (await stripe.json().catch(() => null)) as {
      payment_status?: string;
      amount_total?: number;
      metadata?: { requestId?: string; guest?: string };
    } | null;
    const paid = parseJson<PaidShare[]>(row.paid_json, []);
    if (paid.some((share) => share.sessionId === sessionId)) {
      return corsJson(request, { paid: true, booked: false, hold: BOARD_HOLD_LINE }, 200);
    }
    const guest = session?.metadata?.guest ?? '';
    const share = view(row).shares?.find((item) => item.name === guest);
    const expected = share ? checkoutCents(share.amount) : null;
    const match = paymentMatchesQuote({
      paymentStatus: session?.payment_status,
      amountTotal: session?.amount_total,
      requestId: session?.metadata?.requestId,
      expectedRequestId: token,
      expectedCents: expected ?? -1,
    });
    if (!match.ok || !share) return corsJson(request, { error: 'That payment is not this share.' }, 409);
    paid.push({ guest: share.name, cents: expected!, sessionId });
    const wrote = await insertRow(env, `UPDATE trip_boards SET paid_json = ? WHERE token = ?`, JSON.stringify(paid), token);
    if (!wrote.ok) return corsJson(request, { error: 'The payment was taken and the board could not record it. A person will sort it out.' }, 503);
    return corsJson(
      request,
      { paid: true, booked: false, hold: BOARD_HOLD_LINE, line: 'Your share is recorded. Paying it does not book the house.' },
      200,
      { 'Cache-Control': 'no-store' },
    );
  }
  return corsJson(request, { error: 'Choose vote, claim, release, pay, or confirm.' }, 400);
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
