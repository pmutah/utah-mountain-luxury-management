import { corsJson } from '../../_lib/data';
import { isCleanToken, cleanJobView, cleanPageNote, cleanerDoorWindowOpen, sortCleanJobs, type CleanJobView } from '../../../src/lib/clean-link';
import { findCleanLink, stampCleanView } from '../../_lib/clean-link-store';
import { progressSince, putProgress } from '../../_lib/clean-progress-store';
import { keepDone, type CleanProgress } from '../../../src/lib/clean-progress';
import { buildTurnovers } from '../../../src/lib/today';
import { getAllReservations } from '../../_lib/reservations-store';
import { storageReadPaused } from '../../_lib/kv-json';
import { addDays, denverToday, isRealDay } from '../../../src/lib/market/dates';
import { doorCodesForStay } from '../../../src/lib/part-door-codes';
import { loadGuides, type GuideHouseId } from '../../_lib/guest-guide';
import type { HouseId } from '../../../src/lib/market/types';
import type { SettingsEnv } from '../../_lib/kv';
import { CLEAN_CALENDAR_DAYS, upcomingCheckouts, type CalendarCheckout } from '../../../src/lib/cleaner-calendar';
import { cleanerStatusLine, type CleanerPayReason, type CleanerPayState } from '../../../src/lib/cleaner-pay';
import { putConfirm } from '../../_lib/cleaner-pay-store';
import { settleCleanerTurns, type CleanerTurn, type PayEnv } from '../../_lib/cleaner-pay-run';

type Env = PayEnv & SettingsEnv;

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

function isHouse(id: string): id is HouseId {
  return HOUSES.includes(id as HouseId);
}

/**
 * What a cleaner sees. The link is the whole credential, so this route returns the house, the day,
 * the steps, and how to get in. Guest names, payouts, and the door code stay off it.
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const token = String(params.token ?? '');
  if (!isCleanToken(token)) return corsJson(request, { error: 'This clean link is not valid.' }, 404);
  let link;
  try {
    link = await findCleanLink(env, token);
  } catch (err) {
    /*
     * A failed read is **not** an invalid link.
     *
     * This used to be `.catch(() => null)`, so any storage hiccup became "This clean link is not valid." Measured on
     * production on a token minted seconds earlier: `404, 404, 404, 200, 404, 200, 404, 404` across eight identical
     * reads. A cleaner standing in a driveway was told their link was bad most of the time, when the link was fine and
     * the read had failed.
     *
     * The two cases are now separate: 503 says "try again", 404 says "this link does not exist". Telling a person
     * their credential is invalid when the store was merely slow is the kind of error that makes them stop trusting
     * the whole page.
     */
    if (storageReadPaused(err)) {
      return corsJson(
        request,
        { error: 'The clean links could not be read just now. This is not a bad link — try again in a moment.', storageReads: 'paused' },
        503,
      );
    }
    return corsJson(
      request,
      { error: 'The clean links could not be read just now. This is not a bad link — try again in a moment.' },
      503,
    );
  }
  if (!link) return corsJson(request, { error: 'This clean link is not valid.' }, 404);

  const lang = new URL(request.url).searchParams.get('lang') === 'es' ? 'es' : 'en';
  let jobs: CleanJobView[] = [];
  let unread = false;
  let work: CleanerTurn[] = [];
  let calendar: { from: string; until: string; checkouts: CalendarCheckout[] } | null = null;
  const today = denverToday();
  /*
   * The door codes, read once for the houses this link covers.
   *
   * The owner decided on 2026-11-10 that the cleaner gets the real code — Hospitable puts it in the task note, and she is the
   * person who has to get inside. The window is the guard that remains: a code is only included from the day before the
   * checkout, the same rule the guest phone uses, so a link read weeks early shows the job and no code.
   */
  const guides = await loadGuides(env).catch(() => null);
  const codeForTurn = (house: HouseId, checkout: string, units: readonly string[] | undefined) => {
    if (!guides) return null;
    /*
     * `cleanerDoorWindowOpen` is the day rule: the day before the checkout and the turn day itself, whatever the hour. The
     * guest phone's `accessWindow` closes at noon, which would strip the code mid-turn.
     */
    if (!cleanerDoorWindowOpen(denverToday(), checkout)) return null;
    const guide = guides[house as GuideHouseId];
    if (!guide) return null;
    const plan = doorCodesForStay({
      house,
      units,
      houseCode: guide.doorCode,
      partCodes: guide.partDoorCodes,
    });
    return plan.codes.length > 0 ? plan.codes : null;
  };
  try {
    const stays = await getAllReservations(env);
    const horizon = addDays(today, 14);
    const ahead = buildTurnovers(stays as never, today, CLEAN_CALENDAR_DAYS);
    const turnovers = ahead.filter((turn) => turn.checkout <= horizon);
    work = turnovers.flatMap((turn) =>
      isHouse(String(turn.house))
        ? [{ house: turn.house as HouseId, checkout: turn.checkout, sameDay: turn.gapNights === 0 }]
        : [],
    );
    jobs = sortCleanJobs(
      turnovers.flatMap((turn) => {
        if (!isHouse(String(turn.house))) return [];
        const view = cleanJobView({
          house: turn.house as HouseId,
          checkout: turn.checkout,
          gapNights: turn.gapNights,
          /*
           * The parts this turn occupies. Without it the cleaner — the person doing the work — is told to strip every bed
           * in a house where two were used.
           */
          ...(turn.checkoutUnits ? { units: turn.checkoutUnits } : {}),
          door: codeForTurn(turn.house as HouseId, turn.checkout, turn.checkoutUnits),
          lang,
        });
        return view ? [view] : [];
      }),
    );
    calendar = {
      from: today,
      until: addDays(today, CLEAN_CALENDAR_DAYS),
      checkouts: upcomingCheckouts(ahead, today, CLEAN_CALENDAR_DAYS),
    };
  } catch (err) {
    if (!storageReadPaused(err)) {
      const message = err instanceof Error ? err.message : 'Clean jobs failed';
      return corsJson(request, { error: message }, 500);
    }
    unread = true;
  }

  void stampCleanView(env, token).catch(() => undefined);
  // The ticks ride with the job list so the page can show what is already done.
  let progress: CleanProgress[];
  try {
    progress = await progressSince(env, today);
  } catch {
    progress = [];
  }
  /*
   * Pay status sits beside the jobs, not inside them. A job still has no dollar amount and no guest.
   * When the bookings could not be read, this stays null so an empty list is not read as "nothing owed".
   */
  let pays: Array<{ house: HouseId; checkout: string; state: CleanerPayState; reason: CleanerPayReason }> | null = null;
  let confirmed: Array<{ house: HouseId; checkout: string }> | null = null;
  if (!unread) {
    const settled = await settleCleanerTurns(env, work, progress, lang);
    confirmed = settled.confirms?.map((row) => ({ house: row.house, checkout: row.checkout })) ?? null;
    pays =
      settled.rows === null
        ? null
        : settled.rows.flatMap((row) =>
            cleanerStatusLine(row.state, row.reason, lang)
              ? [{ house: row.house, checkout: row.checkout, state: row.state, reason: row.reason }]
              : [],
          );
  }
  return corsJson(
    request,
    {
      jobs,
      progress,
      calendar,
      confirmed,
      pays,
      note: cleanPageNote(jobs, unread, lang),
      lang,
      storageReads: unread ? 'paused' : 'ok',
      // The label is the host's note to themselves, so it stays off the cleaner's page.
      since: link.createdAt,
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

async function findTurn(
  env: Env,
  house: HouseId,
  checkout: string,
  days: number,
): Promise<{ sameDay: boolean } | 'missing' | 'unread'> {
  try {
    const stays = await getAllReservations(env);
    const turn = buildTurnovers(stays as never, denverToday(), days).find(
      (row) => row.house === house && row.checkout === checkout,
    );
    if (!turn) return 'missing';
    return { sameDay: turn.gapNights === 0 };
  } catch (err) {
    if (storageReadPaused(err)) return 'unread';
    throw err;
  }
}

type PublicPay = { house: HouseId; checkout: string; state: CleanerPayState; reason: CleanerPayReason };

async function payFor(
  env: Env,
  house: HouseId,
  checkout: string,
  sameDay: boolean,
  progress: CleanProgress[],
  lang: 'en' | 'es',
): Promise<PublicPay | null> {
  const settled = await settleCleanerTurns(env, [{ house, checkout, sameDay }], progress, lang);
  const row = settled.rows?.find((item) => item.house === house && item.checkout === checkout);
  if (!row || !cleanerStatusLine(row.state, row.reason, lang)) return null;
  return { house, checkout, state: row.state, reason: row.reason };
}

/**
 * Tick a step, or confirm a checkout day.
 *
 * A confirmation stores the house and the day. It does not tick a step and it does not pay by itself.
 * A tick still only accepts a turn on the 14-day list. Paying, when it happens, is decided on the server.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const token = String(params.token ?? '');
  if (!isCleanToken(token)) return corsJson(request, { error: 'This clean link is not valid.' }, 404);
  let link;
  try {
    link = await findCleanLink(env, token);
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'The clean links could not be read. Nothing was written.', storageReads: 'paused' }, 503);
    }
    throw err;
  }
  if (!link) return corsJson(request, { error: 'This clean link is not valid.' }, 404);

  let body: { house?: unknown; checkout?: unknown; done?: unknown; action?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  const house = typeof body.house === 'string' ? body.house : '';
  const checkout = typeof body.checkout === 'string' ? body.checkout : '';
  const lang = new URL(request.url).searchParams.get('lang') === 'es' ? 'es' : 'en';
  if (!isHouse(house)) return corsJson(request, { error: 'A house is required.' }, 400);

  if (body.action === 'confirm') {
    if (!isRealDay(checkout)) return corsJson(request, { error: 'A checkout day is required.' }, 400);
    const found = await findTurn(env, house, checkout, CLEAN_CALENDAR_DAYS);
    if (found === 'unread') {
      return corsJson(request, { error: 'Saved bookings could not be read. Nothing was written.' }, 503);
    }
    if (found === 'missing') {
      return corsJson(request, { error: 'That checkout is not on the calendar for this link.' }, 404);
    }
    try {
      await putConfirm(env, { house, checkout, at: new Date().toISOString() });
    } catch (err) {
      if (storageReadPaused(err)) {
        return corsJson(request, { error: 'The confirmation could not be saved. Nothing was sent.', storageReads: 'paused' }, 503);
      }
      return corsJson(request, { error: 'The confirmation could not be saved. Nothing was sent.' }, 503);
    }
    let pay: PublicPay | null = null;
    try {
      const progress = await progressSince(env, denverToday());
      pay = await payFor(env, house, checkout, found.sameDay, progress, lang);
    } catch {
      pay = null;
    }
    return corsJson(request, { ok: true, confirmed: true, pay }, 200, { 'Cache-Control': 'no-store' });
  }

  if (!Array.isArray(body.done)) return corsJson(request, { error: 'A list of done steps is required.' }, 400);

  // The tick only counts for a turn that is actually on the cleaner's 14-day list.
  const found = await findTurn(env, house, checkout, 14);
  if (found === 'unread') {
    return corsJson(request, { error: 'Saved bookings could not be read. Nothing was written.' }, 503);
  }
  if (found === 'missing') {
    return corsJson(request, { error: 'That turnover is not on the list for this link.' }, 404);
  }

  const next = keepDone(house, checkout, found.sameDay, body.done);
  if (!next) return corsJson(request, { error: 'That turnover is not on the list for this link.' }, 404);
  const rows = await putProgress(env, next);
  const pay = await payFor(env, house, checkout, found.sameDay, rows, lang);
  return corsJson(request, { ok: true, progress: rows, pay }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
