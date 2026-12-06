import { addDays, format, startOfDay, subDays } from 'date-fns';

import { IRecurringTransaction, Itransaction } from '@/types';
import { ADVANCE_BY, getNextOccurrenceDate } from './recurringAlerts';

export const UPCOMING_WINDOW_DAYS = 7;

/** `prefill` route param for app/(root)/transaction.tsx (JSON-encoded). */
export interface PrefillTransaction {
  typeId: number;
  title?: string;
  amount?: string;
  note?: string | null;
  categoryId?: string;
  accountId?: string | null;
  /** yyyy-MM-dd; omitted = the form's default (today). Used by AI quick-add. */
  date?: string;
}

export function toPrefill(item: IRecurringTransaction): PrefillTransaction {
  return {
    typeId: item.exp_rt_transaction_type_id,
    title: item.exp_rt_title,
    amount: item.exp_rt_amount,
    note: item.exp_rt_note,
    categoryId: item.exp_rt_category_id,
    accountId: item.exp_rt_bank_account_id,
  };
}

export interface UpcomingPayment {
  item: IRecurringTransaction;
  /** First due date inside the window. */
  date: Date;
  /** How many times it falls due inside the window (e.g. 7 for a daily item). */
  occurrences: number;
}

export interface UpcomingSummary {
  payments: UpcomingPayment[];
  /** Sum of every expense occurrence in the window. */
  outTotal: number;
  /** Sum of every income occurrence in the window. */
  inTotal: number;
}

// How far before a due date a matching transaction still counts as "this
// occurrence was logged" (people pay bills a few days early). Daily items
// only match the same day, or one log would hide the whole week.
const LOGGED_LOOKBACK_DAYS: Record<IRecurringTransaction['exp_rt_frequency'], number> = {
  daily: 0,
  weekly: 6,
  monthly: 7,
  yearly: 7,
};

const normalizeTitle = (title: string | null | undefined) => (title ?? '').trim().toLowerCase();

/**
 * Builds an "is this occurrence already logged?" check from transactions the
 * app already has loaded. Transactions don't reference the recurring item
 * they came from, so this matches on title (case-insensitive) + type, dated
 * within the lookback window before the due date.
 */
export function makeLoggedMatcher(transactions: Itransaction[]) {
  const byKey = new Map<string, string[]>();
  for (const t of transactions) {
    const key = `${t.exp_tt_id}|${normalizeTitle(t.exp_ts_title)}`;
    const dates = byKey.get(key);
    if (dates) dates.push(t.exp_ts_date);
    else byKey.set(key, [t.exp_ts_date]);
  }
  return (item: IRecurringTransaction, due: Date) => {
    const dates = byKey.get(`${item.exp_rt_transaction_type_id}|${normalizeTitle(item.exp_rt_title)}`);
    if (!dates) return false;
    const to = format(due, 'yyyy-MM-dd');
    const from = format(subDays(due, LOGGED_LOOKBACK_DAYS[item.exp_rt_frequency]), 'yyyy-MM-dd');
    return dates.some((d) => d >= from && d <= to);
  };
}

/**
 * Active recurring items and payment reminders due from today through the
 * next `days - 1` days, soonest first. Occurrences are stepped locally from
 * start date + frequency (same as the local reminders), not from the server's
 * exp_rt_next_due_date, which only advances when the backend cron runs.
 */
export function getUpcomingPayments(
  items: IRecurringTransaction[],
  now: Date = new Date(),
  days: number = UPCOMING_WINDOW_DAYS,
  // Occurrences already logged are skipped (the item then shows its next
  // occurrence, or drops off if that's outside the window).
  isLogged?: (item: IRecurringTransaction, due: Date) => boolean,
): UpcomingSummary {
  const windowEnd = addDays(startOfDay(now), days); // exclusive
  const payments: UpcomingPayment[] = [];
  let outTotal = 0;
  let inTotal = 0;

  for (const item of items) {
    if (!item.exp_rt_is_active) continue;
    const firstDue = getNextOccurrenceDate(
      item.exp_rt_start_date,
      item.exp_rt_frequency,
      item.exp_rt_end_date,
      now,
    );
    if (!firstDue || firstDue >= windowEnd) continue;

    const end = item.exp_rt_end_date ? new Date(`${item.exp_rt_end_date}T23:59:59`) : null;
    let first: Date | null = null;
    let occurrences = 0;
    for (
      let d = firstDue;
      d < windowEnd && (!end || d <= end);
      d = ADVANCE_BY[item.exp_rt_frequency](d)
    ) {
      if (isLogged?.(item, d)) continue;
      if (!first) first = d;
      occurrences += 1;
    }
    if (!first) continue;

    const amount = (Number(item.exp_rt_amount) || 0) * occurrences;
    if (item.exp_rt_transaction_type_id === 2) inTotal += amount;
    else outTotal += amount;

    payments.push({ item, date: first, occurrences });
  }

  payments.sort((a, b) => a.date.getTime() - b.date.getTime());
  return { payments, outTotal, inTotal };
}
