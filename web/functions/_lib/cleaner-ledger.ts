/**
 * One Cleaning expense for a live transfer that succeeded.
 *
 * A test transfer and a refused transfer write nothing. If the booking sync already recorded this
 * checkout at the same published amount, that row is the one — a second row would count the clean twice.
 * The new row, when it is needed, is not under the `clean-` prefix, so the sync will not delete it.
 */
import { CLEANER_VENDOR, cleanerExpenseId, publishedCleanerCents, sameTurnCleaning } from '../../src/lib/cleaner-pay';
import type { HouseId } from '../../src/lib/market/types';
import type { SettingsEnv } from './kv';
import { loadCustomExpenses, saveCustomExpenses, type ExpenseRecord } from './expenses';
import { ledgerSafeToSave } from './ledger-guard';

export async function recordCleanerExpense(
  env: SettingsEnv,
  house: HouseId,
  checkout: string,
): Promise<{ id: string | null }> {
  const cents = publishedCleanerCents(house);
  if (cents === null) return { id: null };
  const usd = cents / 100;
  const custom = await loadCustomExpenses(env);
  const existing = custom.find((row) => sameTurnCleaning(row, house, checkout, usd));
  if (existing) {
    if (existing.vendor === CLEANER_VENDOR) return { id: existing.id };
    const renamed = custom.map((row) => (row.id === existing.id ? { ...row, vendor: CLEANER_VENDOR } : row));
    if (!ledgerSafeToSave(custom, renamed)) return { id: existing.id };
    await saveCustomExpenses(env, renamed);
    return { id: existing.id };
  }
  const id = cleanerExpenseId(house, checkout);
  const next: ExpenseRecord[] = [
    ...custom,
    {
      id,
      month: checkout.slice(0, 7),
      propertyId: house,
      category: 'Cleaning',
      amount: usd,
      vendor: CLEANER_VENDOR,
      note: `Checkout ${checkout}.`,
      paidDate: checkout,
      createdAt: new Date().toISOString(),
    },
  ];
  if (!ledgerSafeToSave(custom, next)) return { id: null };
  await saveCustomExpenses(env, next);
  return { id };
}
