import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { ensureElite, insertRow, newToken, rowsOf, underCap } from '../../_lib/platform/elite-store';
import { denverToday } from '../../../src/lib/market/dates';
import { publicReview, reviewDraft } from '../../../src/lib/elite-reviews';
import type { HouseId } from '../../../src/lib/market/types';

type Env = SettingsEnv & { MARKET_DB?: unknown };

type ReviewRow = {
  house: string;
  who: string;
  stay_month: string;
  rating: number | null;
  body: string;
  source: string;
  status: string;
};

/** Approved reviews only. A pending review is not on this list, and neither is an email. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const house = new URL(request.url).searchParams.get('house');
  if (!(await ensureElite(env))) {
    return corsJson(request, { reviews: null, reason: 'Reviews could not be read.' }, 503);
  }
  const sql =
    house === 'river' || house === 'ranch' || house === 'lindon'
      ? `SELECT house, who, stay_month, rating, body, source, status FROM guest_reviews WHERE status = 'approved' AND house = ? ORDER BY created_at DESC LIMIT 24`
      : `SELECT house, who, stay_month, rating, body, source, status FROM guest_reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 24`;
  const read = await rowsOf<ReviewRow>(env, sql, ...(house === 'river' || house === 'ranch' || house === 'lindon' ? [house] : []));
  if (!read.ok) return corsJson(request, { reviews: null, reason: 'Reviews could not be read.' }, 503);
  const reviews = read.rows
    .map((row) =>
      publicReview({
        house: row.house as HouseId,
        who: row.who,
        stayMonth: row.stay_month,
        rating: row.rating,
        text: row.body,
        source: row.source,
        status: row.status,
      }),
    )
    .filter((row) => row !== null);
  return corsJson(request, { reviews, reason: null }, 200, { 'Cache-Control': 'public, max-age=60' });
};

/** A guest's own review. It stays pending until a host approves it. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const draft = reviewDraft({
    house: read.body.house,
    who: read.body.who,
    stayMonth: read.body.stayMonth,
    rating: read.body.rating,
    text: read.body.text,
  });
  if (!draft.ok) return corsJson(request, { error: draft.reason }, 400);
  if (!(await ensureElite(env))) return corsJson(request, { error: 'The review could not be saved.' }, 503);
  if (!(await underCap(env, 'guest_reviews', denverToday()))) {
    return corsJson(request, { error: 'Reviews are paused for today. Nothing was stored.' }, 429);
  }
  const wrote = await insertRow(
    env,
    `INSERT INTO guest_reviews (id, house, who, stay_month, rating, body, source, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'Direct', 'pending', ?)`,
    newToken(8),
    draft.review.house,
    draft.review.who,
    draft.review.stayMonth,
    draft.review.rating,
    draft.review.text,
    new Date().toISOString(),
  );
  if (!wrote.ok) return corsJson(request, { error: 'The review could not be saved.' }, 503);
  return corsJson(
    request,
    { saved: true, status: 'pending', line: 'Thank you. A host reads this before it appears on the house.' },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
