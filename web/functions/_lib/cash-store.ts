/**
 * Display-only cash snapshots. Torque's Plaid sync is the writer. UML never holds bank
 * credentials, and these balances never enter profit math.
 */
import { kvGet, kvPut } from './kv-json';
import type { SettingsEnv } from './kv';

export const CASH_KEY = 'portfolio-cash';

export type CashAccountSnapshot = {
  bank: string;
  accountName: string;
  mask: string;
  current: number;
  available: number;
  asOf: string;
  source: string;
  recordedAt: string;
};

export type CashStore = {
  accounts: CashAccountSnapshot[];
};

function accountKey(row: { bank: string; mask: string; accountName: string }): string {
  return `${row.bank.trim().toLowerCase()}|${row.mask.trim()}|${row.accountName.trim().toLowerCase()}`;
}

function asMoney(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function parseCashSnapshot(body: Record<string, unknown>): CashAccountSnapshot | { error: string } {
  const bank = typeof body.bank === 'string' ? body.bank.trim() : '';
  const accountName = typeof body.accountName === 'string' ? body.accountName.trim() : '';
  const mask = typeof body.mask === 'string' ? body.mask.trim() : '';
  const current = asMoney(body.current);
  const available = asMoney(body.available);
  const asOf = typeof body.asOf === 'string' ? body.asOf.trim() : '';
  if (!bank) return { error: 'bank is required' };
  if (!accountName) return { error: 'accountName is required' };
  if (!mask) return { error: 'mask is required' };
  if (current === null) return { error: 'current must be a dollar amount' };
  if (available === null) return { error: 'available must be a dollar amount' };
  if (!asOf) return { error: 'asOf is required so a stale balance is never shown as current' };
  const source = typeof body.source === 'string' && body.source.trim() ? body.source.trim() : 'torque-plaid';
  return {
    bank,
    accountName,
    mask,
    current,
    available,
    asOf,
    source,
    recordedAt: new Date().toISOString(),
  };
}

export async function loadCashStore(env: SettingsEnv): Promise<CashStore> {
  return kvGet<CashStore>(env, CASH_KEY, { accounts: [] });
}

export async function recordCashSnapshot(
  env: SettingsEnv,
  snapshot: CashAccountSnapshot,
): Promise<CashAccountSnapshot> {
  const store = await loadCashStore(env);
  const key = accountKey(snapshot);
  const next = store.accounts.filter((row) => accountKey(row) !== key);
  next.push(snapshot);
  next.sort((a, b) => a.mask.localeCompare(b.mask) || a.accountName.localeCompare(b.accountName));
  await kvPut(env, CASH_KEY, { accounts: next });
  return snapshot;
}

export async function latestCashAccounts(env: SettingsEnv): Promise<CashAccountSnapshot[]> {
  const store = await loadCashStore(env);
  return store.accounts;
}
