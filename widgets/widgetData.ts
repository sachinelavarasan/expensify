import AsyncStorage from '@react-native-async-storage/async-storage';
import { addMonths, format, startOfMonth } from 'date-fns';

import { apiClient } from '@/lib/apiClient';
import { getStoredTokens } from '@/lib/secureStorage';
import { getAccessToken, setTokens } from '@/lib/tokenStore';
import { loadCurrencySettings } from '@/utils/functions';
import { Itransaction } from '@/types';

const SNAPSHOT_KEY = 'EXPENSIFY_WIDGET_SNAPSHOT';

export type WidgetSnapshot =
  | { status: 'signed-out' }
  | {
      status: 'ok';
      // yyyy-MM / yyyy-MM-dd the totals were computed for, so a cached snapshot
      // read after midnight / month-end doesn't show yesterday's "today" figure.
      month: string;
      day: string;
      monthExpense: number;
      monthIncome: number;
      todayExpense: number;
      updatedAt: number;
      // true when the live fetch failed and this is the last cached copy
      stale: boolean;
    };

// Same rules as the dashboard: exp_tt_id 1 = expense, 2 = income, 3 = transfer
// (transfers are neither, so they're left out of both totals here).
function computeTotals(transactions: Itransaction[], today: string) {
  let monthExpense = 0;
  let monthIncome = 0;
  let todayExpense = 0;
  for (const t of transactions) {
    const amount = Number(t.exp_ts_amount) || 0;
    if (t.exp_tt_id === 1) {
      monthExpense += amount;
      if (t.exp_ts_date?.slice(0, 10) === today) todayExpense += amount;
    } else if (t.exp_tt_id === 2) {
      monthIncome += amount;
    }
  }
  return { monthExpense, monthIncome, todayExpense };
}

// The widget can be rendered from a headless task with no app UI running, so
// the in-memory token store may be empty - hydrate it from secure storage.
async function ensureTokens(): Promise<boolean> {
  if (getAccessToken()) return true;
  const stored = await getStoredTokens();
  if (!stored) return false;
  setTokens(stored);
  return true;
}

async function readCachedSnapshot(now: Date): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as WidgetSnapshot;
    if (cached.status !== 'ok') return cached;

    const month = format(now, 'yyyy-MM');
    const day = format(now, 'yyyy-MM-dd');
    // Roll stale totals forward instead of showing last period's numbers.
    if (cached.month !== month) {
      return { ...cached, month, day, monthExpense: 0, monthIncome: 0, todayExpense: 0, stale: true };
    }
    if (cached.day !== day) {
      return { ...cached, day, todayExpense: 0, stale: true };
    }
    return { ...cached, stale: true };
  } catch {
    return null;
  }
}

/**
 * Fetches this month's transactions (all accounts, no filters) and returns the
 * widget's totals. Falls back to the last cached snapshot when offline or the
 * request fails, so the widget never goes blank.
 */
export async function getWidgetSnapshot(): Promise<WidgetSnapshot> {
  await loadCurrencySettings();
  const now = new Date();

  if (!(await ensureTokens())) {
    return { status: 'signed-out' };
  }

  try {
    const start = startOfMonth(now);
    const response = await apiClient.get<Itransaction[]>('/expensify/transactions', {
      params: {
        startDate: format(start, 'yyyy-MM-dd'),
        endDate: format(addMonths(start, 1), 'yyyy-MM-dd'),
      },
      timeout: 15000,
    });
    const day = format(now, 'yyyy-MM-dd');
    const snapshot: WidgetSnapshot = {
      status: 'ok',
      month: format(now, 'yyyy-MM'),
      day,
      ...computeTotals(response.data ?? [], day),
      updatedAt: now.getTime(),
      stale: false,
    };
    await AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
    return snapshot;
  } catch {
    // A refresh that ended in sign-out clears the tokens - don't show cached
    // figures from the previous session in that case.
    if (!getAccessToken()) return { status: 'signed-out' };
    const cached = await readCachedSnapshot(now);
    return cached ?? { status: 'ok', month: '', day: '', monthExpense: 0, monthIncome: 0, todayExpense: 0, updatedAt: 0, stale: true };
  }
}

export async function clearWidgetSnapshot() {
  try {
    await AsyncStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // ignore
  }
}
