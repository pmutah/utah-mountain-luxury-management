/**
 * Confirmations and transfer rows for the cleaner.
 *
 * A confirmation is a house and a checkout day. It does not tick a step and it does not pay.
 * A transfer row is the result of trying to pay that same house and day. The amount is not stored
 * here — it is always the published figure, read again at send time.
 */
import { kvGet, kvPut } from './kv-json';
import type { SettingsEnv } from './kv';
import { accountIdOk, payIdempotencyKey, type CleanerPayRow } from '../../src/lib/cleaner-pay';
import type { HouseId } from '../../src/lib/market/types';

const CONFIRM_KEY = 'cleanerConfirms';
const PAY_KEY = 'cleanerPays';
const CONNECT_KEY = 'cleanerConnect';
const KEEP = 200;

export type ConfirmRow = {
  house: HouseId;
  checkout: string;
  at: string;
};

type ConnectRow = { accountId: string };

export async function loadConfirms(env: SettingsEnv): Promise<ConfirmRow[]> {
  const rows = await kvGet<ConfirmRow[]>(env, CONFIRM_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export async function putConfirm(env: SettingsEnv, next: ConfirmRow): Promise<ConfirmRow[]> {
  const rows = await loadConfirms(env);
  const key = payIdempotencyKey(next.house, next.checkout);
  const kept = rows.filter((row) => payIdempotencyKey(row.house, row.checkout) !== key);
  return kvPut(env, CONFIRM_KEY, [...kept, next].slice(-KEEP));
}

export async function loadPays(env: SettingsEnv): Promise<CleanerPayRow[]> {
  const rows = await kvGet<CleanerPayRow[]>(env, PAY_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export async function putPay(env: SettingsEnv, next: CleanerPayRow): Promise<CleanerPayRow[]> {
  const rows = await loadPays(env);
  const key = payIdempotencyKey(next.house, next.checkout);
  const kept = rows.filter((row) => payIdempotencyKey(row.house, row.checkout) !== key);
  return kvPut(env, PAY_KEY, [...kept, next].slice(-KEEP));
}

/** Drop an owed row when the clean is no longer done and nothing was sent. */
export async function dropUnsentPay(env: SettingsEnv, house: HouseId, checkout: string): Promise<void> {
  const rows = await loadPays(env);
  const key = payIdempotencyKey(house, checkout);
  const next = rows.filter((row) => payIdempotencyKey(row.house, row.checkout) !== key || Boolean(row.transferId));
  if (next.length === rows.length) return;
  await kvPut(env, PAY_KEY, next);
}

export async function loadConnect(env: SettingsEnv): Promise<string | null> {
  const row = await kvGet<ConnectRow | null>(env, CONNECT_KEY, null);
  return row && accountIdOk(row.accountId) ? row.accountId : null;
}

/** Saves only an id Stripe returned. A typed guess never reaches this key. */
export async function saveConnect(env: SettingsEnv, accountId: string): Promise<void> {
  if (!accountIdOk(accountId)) throw new Error('Refusing to save a cleaner account that Stripe did not return.');
  await kvPut(env, CONNECT_KEY, { accountId } satisfies ConnectRow);
}
