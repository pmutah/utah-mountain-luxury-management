/**
 * Whether a finished clean can be paid, and what the page is allowed to say about it.
 *
 * The amount is the published cleaner fee only: $160 at Lindon, $350 at the Ranch. River has no
 * published amount, so it never becomes a transfer. The browser does not send an amount, and this
 * module does not accept one. A test transfer is not a bank deposit and does not write an expense.
 * A refused transfer stays owed and is not described as paid.
 */
import type { HouseId } from './market/types';
import { CLEANER_PAY } from './platform/guest-ops';

export type CleanerPayState = 'waiting' | 'owed' | 'test' | 'sent';

export type CleanerPayReason =
  | 'not-confirmed'
  | 'not-done'
  | 'unpublished'
  | 'switch-off'
  | 'no-key'
  | 'bad-key'
  | 'no-account'
  | 'balance-unread'
  | 'balance-short'
  | 'stripe-refused'
  | 'ready';

export type CleanerKeyMode = 'unset' | 'test' | 'live' | 'bad';

export type CleanerPayRow = {
  house: HouseId;
  checkout: string;
  state: CleanerPayState;
  reason: CleanerPayReason;
  transferId?: string;
  expenseId?: string;
  /** A short host note. Never a dollar amount, a bank account, or a guest. */
  detail?: string;
  updatedAt: string;
};

export type PayDecision = {
  state: CleanerPayState;
  reason: CleanerPayReason;
  /** True only when a transfer should be attempted. */
  send: boolean;
  mode: 'none' | 'test' | 'live';
  cents: number | null;
  /** True only for a live transfer that Stripe has not yet been asked to make. */
  writeExpense: boolean;
  key: string;
};

/** The published vendor. The expense row uses this name and no guest name. */
export const CLEANER_VENDOR = CLEANER_PAY.name;

const CENTS: Record<HouseId, number | null> = {
  lindon: CLEANER_PAY.lindon * 100,
  ranch: CLEANER_PAY.ranch * 100,
  river: null,
};

/** Published cents. Null means this house has no cleaner amount, so nothing is sent. */
export function publishedCleanerCents(house: HouseId): number | null {
  return CENTS[house];
}

/** One transfer per house and checkout day. A second tap uses the same key. */
export function payIdempotencyKey(house: HouseId, checkout: string): string {
  return `${house}:${checkout}`;
}

/**
 * The ledger id for a cleaner transfer.
 *
 * It must not start with `clean-`. That prefix belongs to the turnover rows the booking sync
 * rewrites, and a cleaner row under it would be deleted the next time those rows are rebuilt.
 */
export function cleanerExpenseId(house: HouseId, checkout: string): string {
  return `pay-cleaner-${house}-${checkout}`;
}

/** On only when the env var is the digit 1. Anything else, including unset, stays off. */
export function cleanerPayoutOn(value: string | undefined): boolean {
  return value === '1';
}

/**
 * How the cleaner transfer reads the Stripe secret.
 *
 * Guest checkout refuses a live key. This is a different door: a live key is allowed only when the
 * payout switch is also on, and the decision below still requires a connected account and a balance.
 */
export function cleanerKeyMode(secret: string | undefined): CleanerKeyMode {
  const key = secret?.trim() ?? '';
  if (!key) return 'unset';
  if (key.startsWith('sk_test_')) return 'test';
  if (key.startsWith('sk_live_')) return 'live';
  return 'bad';
}

export function accountIdOk(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^acct_[A-Za-z0-9]+$/.test(value);
}

export function decideCleanerPay(input: {
  house: HouseId;
  checkout: string;
  confirmed: boolean;
  done: boolean;
  payoutOn: boolean;
  keyMode: CleanerKeyMode;
  accountId: string | null;
  /** Null means the balance was not read. A number is available cents. */
  balanceCents: number | null;
  prior: { state: 'test' | 'sent'; transferId: string } | null;
}): PayDecision {
  const cents = publishedCleanerCents(input.house);
  const key = payIdempotencyKey(input.house, input.checkout);
  const held = {
    cents,
    key,
    send: false,
    writeExpense: false,
    mode: 'none' as const,
  };
  if (input.prior?.transferId && (input.prior.state === 'sent' || input.prior.state === 'test')) {
    return {
      ...held,
      state: input.prior.state,
      reason: 'ready',
      mode: input.prior.state === 'sent' ? 'live' : 'test',
    };
  }
  if (!input.confirmed) return { ...held, state: 'waiting', reason: 'not-confirmed' };
  if (!input.done) return { ...held, state: 'waiting', reason: 'not-done' };
  if (cents === null) return { ...held, state: 'owed', reason: 'unpublished' };
  if (!input.payoutOn) return { ...held, state: 'owed', reason: 'switch-off' };
  if (input.keyMode === 'unset') return { ...held, state: 'owed', reason: 'no-key' };
  if (input.keyMode === 'bad') return { ...held, state: 'owed', reason: 'bad-key' };
  if (!accountIdOk(input.accountId)) return { ...held, state: 'owed', reason: 'no-account' };
  if (input.balanceCents === null) return { ...held, state: 'owed', reason: 'balance-unread' };
  if (input.balanceCents < cents) return { ...held, state: 'owed', reason: 'balance-short' };
  if (input.keyMode === 'test') {
    return { ...held, state: 'test', reason: 'ready', send: true, mode: 'test' };
  }
  return { ...held, state: 'sent', reason: 'ready', send: true, mode: 'live', writeExpense: true };
}

/** A turnover cleaning row that already covers this house and checkout at the published amount. */
export function sameTurnCleaning(
  expense: { id: string; propertyId: string; category: string; amount: number; note?: string },
  house: HouseId,
  checkout: string,
  usd: number,
): boolean {
  if (expense.propertyId !== house || expense.category !== 'Cleaning' || expense.amount !== usd) return false;
  if (expense.id === cleanerExpenseId(house, checkout)) return true;
  return expense.id.startsWith('clean-') && (expense.note ?? '').includes(`to ${checkout}`);
}

const HOUSE_WORD: Record<HouseId, string> = {
  ranch: 'Ranch',
  lindon: 'Lindon',
  river: 'River',
};

/** Audit note. House and day only — no amount, no bank, no guest. */
export function transferAuditNote(house: HouseId, checkout: string, state: 'sent' | 'test' | 'owed'): string {
  const place = HOUSE_WORD[house];
  if (state === 'test') return `${place} checkout ${checkout}. Stripe test. Not a bank deposit.`;
  if (state === 'sent') return `${place} checkout ${checkout}. Transfer sent.`;
  return `${place} checkout ${checkout}. Nothing was sent.`;
}

type Lang = 'en' | 'es';

const OWED: Record<Lang, Record<Exclude<CleanerPayReason, 'not-confirmed' | 'not-done' | 'ready'>, string>> = {
  en: {
    unpublished: 'No cleaner amount is published for this house. Nothing was sent.',
    'switch-off': 'Sending to the bank is off. This clean is owed. Nothing was sent.',
    'no-key': 'No Stripe secret is set. This clean is owed. Nothing was sent.',
    'bad-key': 'The Stripe secret cannot be used. This clean is owed. Nothing was sent.',
    'no-account': 'No bank account is connected. This clean is owed. Nothing was sent.',
    'balance-unread': 'The Stripe balance could not be read. This clean is owed. Nothing was sent.',
    'balance-short': 'The Stripe balance does not cover this clean. Nothing was sent.',
    'stripe-refused': 'Stripe refused the transfer. This clean is owed. Nothing was sent.',
  },
  es: {
    unpublished: 'No hay un monto publicado para esta casa. No se envió nada.',
    'switch-off': 'El envío al banco está apagado. Esta limpieza está pendiente. No se envió nada.',
    'no-key': 'No hay una clave de Stripe. Esta limpieza está pendiente. No se envió nada.',
    'bad-key': 'La clave de Stripe no se puede usar. Esta limpieza está pendiente. No se envió nada.',
    'no-account': 'No hay una cuenta bancaria conectada. Esta limpieza está pendiente. No se envió nada.',
    'balance-unread': 'No se pudo leer el saldo de Stripe. Esta limpieza está pendiente. No se envió nada.',
    'balance-short': 'El saldo de Stripe no cubre esta limpieza. No se envió nada.',
    'stripe-refused': 'Stripe rechazó la transferencia. Esta limpieza está pendiente. No se envió nada.',
  },
};

/**
 * What her page may say. Null means there is nothing to say yet — she has not confirmed, or the
 * clean is not done. The words never include a dollar amount or say she was paid.
 */
export function cleanerStatusLine(state: CleanerPayState, reason: CleanerPayReason, lang: Lang): string | null {
  if (state === 'sent') return lang === 'es' ? 'La transferencia se envió.' : 'The transfer was sent.';
  if (state === 'test') {
    return lang === 'es' ? 'Prueba de Stripe. No es un depósito bancario.' : 'Stripe test. This is not a bank deposit.';
  }
  if (state !== 'owed') return null;
  if (reason === 'not-confirmed' || reason === 'not-done' || reason === 'ready') return null;
  return OWED[lang][reason];
}

export function confirmButtonLabel(confirmed: boolean, lang: Lang): string {
  if (confirmed) return lang === 'es' ? 'Confirmada' : 'Confirmed';
  return lang === 'es' ? 'Limpiaré esta fecha' : "I'll clean this date";
}

export type DeskPayWord = 'unconfirmed' | 'confirmed' | 'in-progress' | 'done' | 'owed' | 'paid' | 'test' | 'unread';

/** One word for the host desk. `paid` is only a succeeded live transfer. */
export function deskPayWord(input: {
  confirmsKnown: boolean;
  confirmed: boolean;
  turn: 'none' | 'started' | 'done';
  pay: CleanerPayState | null;
}): DeskPayWord {
  if (input.pay === 'sent') return 'paid';
  if (input.pay === 'test') return 'test';
  if (input.pay === 'owed') return 'owed';
  if (!input.confirmsKnown) return 'unread';
  if (input.turn === 'done') return 'done';
  if (input.turn === 'started') return 'in-progress';
  return input.confirmed ? 'confirmed' : 'unconfirmed';
}

export function deskPayLine(word: DeskPayWord, lang: Lang, reason?: CleanerPayReason): string {
  const es = lang === 'es';
  if (word === 'unread') {
    return es
      ? 'No se pudo leer si confirmó esta salida. Esta línea no es un no.'
      : 'Whether she confirmed this checkout could not be read. This line is not a no.';
  }
  if (word === 'paid') return es ? 'La transferencia se envió.' : 'The transfer was sent.';
  if (word === 'test') {
    return es ? 'Prueba de Stripe. No es un depósito bancario.' : 'Stripe test. This is not a bank deposit.';
  }
  if (word === 'owed') {
    return cleanerStatusLine('owed', reason ?? 'switch-off', lang) ?? (es ? 'Esta limpieza está pendiente. No se envió nada.' : 'This clean is owed. Nothing was sent.');
  }
  if (word === 'done') {
    return es
      ? 'La limpieza está marcada hecha. No ha confirmado esta fecha, así que no se envía nada.'
      : 'The clean is marked done. She has not confirmed this date, so nothing is sent.';
  }
  if (word === 'in-progress') {
    return es ? 'La limpieza está en curso.' : 'The clean is in progress.';
  }
  if (word === 'confirmed') return es ? 'Confirmó esta salida.' : 'She confirmed this checkout.';
  return es ? 'No ha confirmado esta salida.' : 'She has not confirmed this checkout.';
}

export function connectDeskLine(input: { payoutOn: boolean; keyMode: CleanerKeyMode; accountId: string | null }): string {
  const connected = accountIdOk(input.accountId);
  if (!connected && (input.keyMode === 'unset' || input.keyMode === 'bad')) {
    return 'No Stripe secret is set, so her bank cannot be connected. Nothing is sent.';
  }
  if (!connected) return 'Her bank is not connected. A finished clean stays owed. Nothing is sent.';
  if (!input.payoutOn) return 'Her bank is connected. Sending is off, so a finished clean stays owed.';
  if (input.keyMode === 'test') return 'A test key is set. A transfer from it is not a bank deposit.';
  if (input.keyMode === 'live') return 'Sending is on. A transfer runs when the Stripe balance covers the published amount.';
  return 'No Stripe secret is set, so nothing is sent.';
}

/** Her page sees the sentence, not the cents, the transfer id, or a bank account. */
export function cleanerPayView(
  row: Pick<CleanerPayRow, 'house' | 'checkout' | 'state' | 'reason'>,
  lang: Lang,
): { house: HouseId; checkout: string; state: CleanerPayState; line: string } | null {
  const line = cleanerStatusLine(row.state, row.reason, lang);
  if (!line) return null;
  return { house: row.house, checkout: row.checkout, state: row.state, line };
}
