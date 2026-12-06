import AsyncStorage from '@react-native-async-storage/async-storage';

import { BankAccount, ICategory } from '@/types';

const KEY = 'last-transaction-defaults';

/**
 * What the user picked on their last *new* expense/income, so the next new
 * transaction starts there instead of the primary account / no category.
 * Category is per type - the last expense category is meaningless for income.
 */
export interface LastTransactionDefaults {
  accountId?: string;
  categoryByType?: { [type in '1' | '2']?: string };
}

export async function loadLastTransactionDefaults(): Promise<LastTransactionDefaults> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LastTransactionDefaults) : {};
  } catch {
    return {};
  }
}

/** Call after a new expense/income saves successfully. Transfers are ignored. */
export async function rememberTransactionDefaults(
  typeId: number,
  accountId?: string,
  categoryId?: string,
): Promise<LastTransactionDefaults | null> {
  if (typeId !== 1 && typeId !== 2) return null;
  try {
    const current = await loadLastTransactionDefaults();
    const next: LastTransactionDefaults = {
      accountId: accountId || current.accountId,
      categoryByType: {
        ...current.categoryByType,
        ...(categoryId ? { [String(typeId)]: categoryId } : {}),
      },
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export async function clearLastTransactionDefaults() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/**
 * Remembered account if it's still usable, else the primary account. Ids are
 * re-validated every time - the account may have been deleted/deactivated
 * since, or this may be a different user's leftover data.
 */
export function resolveDefaultAccountId(
  defaults: LastTransactionDefaults | null,
  accounts: BankAccount[],
): string | undefined {
  const usable = (a: BankAccount) => !a.exp_ba_is_deleted && a.exp_ba_is_active !== 0;
  const remembered = defaults?.accountId
    ? accounts.find((a) => a.exp_ba_id === defaults.accountId && usable(a))
    : undefined;
  return (remembered ?? accounts.find((a) => a.exp_ba_is_primary && usable(a)))?.exp_ba_id;
}

/** Remembered category for this type, only if it still exists and matches the type. */
export function resolveDefaultCategoryId(
  defaults: LastTransactionDefaults | null,
  categories: ICategory[],
  typeId: number,
): string | undefined {
  if (typeId !== 1 && typeId !== 2) return undefined;
  const id = defaults?.categoryByType?.[String(typeId) as '1' | '2'];
  if (!id) return undefined;
  return categories.find((c) => c.exp_tc_id === id && c.exp_tc_transaction_type === typeId)
    ?.exp_tc_id;
}
