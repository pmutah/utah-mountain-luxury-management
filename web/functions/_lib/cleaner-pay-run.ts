/**
 * Decide, and when the gates pass, send one transfer for one house and checkout day.
 *
 * Opening the page is what runs this. The switch, the key, the account, and the balance are all
 * checked here. A miss stays owed. A test transfer is labeled a test and writes no expense. A live
 * transfer that Stripe accepts writes one Cleaning expense. A second pass uses the same idempotency
 * key, so it does not pay twice.
 */
import { turnState, type CleanProgress } from '../../src/lib/clean-progress';
import {
  accountIdOk,
  cleanerKeyMode,
  cleanerPayView,
  cleanerPayoutOn,
  decideCleanerPay,
  payIdempotencyKey,
  transferAuditNote,
  type CleanerPayRow,
} from '../../src/lib/cleaner-pay';
import type { HouseId } from '../../src/lib/market/types';
import { audit } from './platform/audit-store';
import type { SettingsEnv } from './kv';
import { dropUnsentPay, loadConfirms, loadConnect, loadPays, putPay, type ConfirmRow } from './cleaner-pay-store';
import { recordCleanerExpense } from './cleaner-ledger';
import { createTransfer, stripeBalanceCents } from './cleaner-stripe';

export type CleanerTurn = { house: HouseId; checkout: string; sameDay: boolean };

export type PayEnv = SettingsEnv & {
  STRIPE_SECRET_KEY?: string;
  CLEANER_PAYOUT?: string;
};

export type FacingPay = {
  house: HouseId;
  checkout: string;
  state: CleanerPayRow['state'];
  line: string;
};

export type SettleResult = {
  /** Null when the confirmation list or the pay list could not be read. */
  pays: FacingPay[] | null;
  rows: CleanerPayRow[] | null;
  confirms: ConfirmRow[] | null;
};

function replace(rows: CleanerPayRow[], next: CleanerPayRow): void {
  const index = rows.findIndex((row) => row.house === next.house && row.checkout === next.checkout);
  if (index >= 0) rows[index] = next;
  else rows.push(next);
}

/**
 * Walk the turns that are on the cleaner's work list. Future dates she has only confirmed are
 * left alone: a confirmation does not pay, and a clean that is not done does not pay.
 */
export async function settleCleanerTurns(
  env: PayEnv,
  turns: readonly CleanerTurn[],
  progress: readonly CleanProgress[],
  lang: 'en' | 'es' = 'en',
): Promise<SettleResult> {
  let confirms: ConfirmRow[];
  let pays: CleanerPayRow[];
  let accountId: string | null;
  try {
    [confirms, pays, accountId] = await Promise.all([loadConfirms(env), loadPays(env), loadConnect(env)]);
  } catch {
    return { pays: null, rows: null, confirms: null };
  }

  const payoutOn = cleanerPayoutOn(env.CLEANER_PAYOUT);
  const keyMode = cleanerKeyMode(env.STRIPE_SECRET_KEY);
  const secret = env.STRIPE_SECRET_KEY?.trim() ?? '';
  let balance: number | null | undefined;

  for (const turn of turns) {
    const done = turnState(turn.house, turn.checkout, turn.sameDay, progress) === 'done';
    const confirmed = confirms.some((row) => row.house === turn.house && row.checkout === turn.checkout);
    const prior = pays.find((row) => row.house === turn.house && row.checkout === turn.checkout) ?? null;

    if (prior?.transferId && (prior.state === 'sent' || prior.state === 'test')) {
      if (prior.state === 'sent') {
        try {
          const expense = await recordCleanerExpense(env, turn.house, turn.checkout);
          if (expense.id && expense.id !== prior.expenseId) {
            const next = { ...prior, expenseId: expense.id, updatedAt: new Date().toISOString() };
            await putPay(env, next);
            replace(pays, next);
          }
        } catch {
          // The transfer already happened. The next open tries the books again.
        }
      }
      continue;
    }

    if (!done || !confirmed) {
      if (prior && !prior.transferId) {
        try {
          await dropUnsentPay(env, turn.house, turn.checkout);
          const index = pays.findIndex((row) => row.house === turn.house && row.checkout === turn.checkout);
          if (index >= 0) pays.splice(index, 1);
        } catch {
          // A stale owed row is worse than a throw, but a throw would hide the job list.
        }
      }
      continue;
    }

    const input = {
      house: turn.house,
      checkout: turn.checkout,
      confirmed: true,
      done: true,
      payoutOn,
      keyMode,
      accountId,
      prior: null,
    };
    // A huge balance only answers "would we send if the money were there?" It is not a transfer.
    const preview = decideCleanerPay({ ...input, balanceCents: Number.MAX_SAFE_INTEGER });
    if (!preview.send) {
      if (prior && prior.state === preview.state && prior.reason === preview.reason) continue;
      const owed: CleanerPayRow = {
        house: turn.house,
        checkout: turn.checkout,
        state: preview.state,
        reason: preview.reason,
        updatedAt: new Date().toISOString(),
      };
      try {
        await putPay(env, owed);
      } catch {
        // The page can still say owed for this request. The next open tries to store it.
      }
      replace(pays, owed);
      continue;
    }

    if (balance === undefined) balance = secret ? await stripeBalanceCents(secret) : null;
    const decision = decideCleanerPay({ ...input, balanceCents: balance });
    if (!decision.send || decision.cents === null || !accountIdOk(accountId)) {
      if (prior && prior.state === 'owed' && prior.reason === decision.reason) continue;
      const owed: CleanerPayRow = {
        house: turn.house,
        checkout: turn.checkout,
        state: 'owed',
        reason: decision.reason,
        updatedAt: new Date().toISOString(),
      };
      try {
        await putPay(env, owed);
      } catch {
        // Same as above: say owed, try to store it next time.
      }
      replace(pays, owed);
      continue;
    }

    const transfer = await createTransfer(secret, {
      cents: decision.cents,
      destination: accountId,
      house: turn.house,
      checkout: turn.checkout,
      idempotencyKey: decision.key,
    });
    if (!transfer.id) {
      if (prior?.reason === 'stripe-refused') continue;
      const owed: CleanerPayRow = {
        house: turn.house,
        checkout: turn.checkout,
        state: 'owed',
        reason: 'stripe-refused',
        detail: transfer.reason,
        updatedAt: new Date().toISOString(),
      };
      try {
        await putPay(env, owed);
      } catch {
        // The refusal is still what this response says.
      }
      replace(pays, owed);
      await audit(env, {
        actor: { role: 'cleaner' },
        action: 'cleaner.transfer',
        target: payIdempotencyKey(turn.house, turn.checkout),
        note: transferAuditNote(turn.house, turn.checkout, 'owed'),
      });
      continue;
    }

    const sent: CleanerPayRow = {
      house: turn.house,
      checkout: turn.checkout,
      state: decision.mode === 'live' ? 'sent' : 'test',
      reason: 'ready',
      transferId: transfer.id,
      updatedAt: new Date().toISOString(),
    };
    if (decision.writeExpense && sent.state === 'sent') {
      try {
        const expense = await recordCleanerExpense(env, turn.house, turn.checkout);
        if (expense.id) sent.expenseId = expense.id;
        else sent.detail = 'The transfer was sent. The books could not record it.';
      } catch {
        sent.detail = 'The transfer was sent. The books could not record it.';
      }
    }
    try {
      await putPay(env, sent);
    } catch {
      // Stripe already accepted it. The same key returns that transfer on the next open.
    }
    replace(pays, sent);
    await audit(env, {
      actor: { role: 'cleaner' },
      action: 'cleaner.transfer',
      target: payIdempotencyKey(turn.house, turn.checkout),
      note: transferAuditNote(turn.house, turn.checkout, sent.state === 'sent' ? 'sent' : 'test'),
    });
  }

  const facing = pays
    .map((row) => cleanerPayView(row, lang))
    .filter((row): row is FacingPay => row !== null);
  return { pays: facing, rows: pays, confirms };
}
