import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  format,
  min as minDate,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

import { Itransaction } from '@/types';

export type RangeType = 'daily' | 'weekly' | 'monthly';

/** [start, end) - end is exclusive, matching the /expensify/transactions API (`lt endDate`). */
export interface DateWindow {
  start: Date;
  end: Date;
}

// Must stay in sync with hooks/useTransactionsList.ts so "current period" here
// is exactly the period the Stats screen is showing.
export function getPeriodWindow(date: Date, rangeType: RangeType): DateWindow {
  if (rangeType === 'daily') {
    const start = startOfDay(date);
    return { start, end: addDays(start, 1) };
  }
  if (rangeType === 'weekly') {
    const start = startOfWeek(date, { weekStartsOn: 1 });
    return { start, end: addWeeks(start, 1) };
  }
  const start = startOfMonth(date);
  return { start, end: addMonths(start, 1) };
}

function shiftPeriod(date: Date, rangeType: RangeType, by: number) {
  if (rangeType === 'daily') return addDays(date, by);
  if (rangeType === 'weekly') return addWeeks(date, by);
  return addMonths(date, by);
}

export interface ComparisonWindows {
  current: DateWindow;
  previous: DateWindow;
  /**
   * True when the period being viewed is still in progress. Both windows are
   * then cut to the same number of elapsed days ("1-6 Dec vs 1-6 Nov"), so a
   * half-finished month isn't compared against a whole one.
   */
  isPartial: boolean;
}

export function getComparisonWindows(
  viewedDate: Date,
  rangeType: RangeType,
  now: Date = new Date(),
): ComparisonWindows {
  const current = getPeriodWindow(viewedDate, rangeType);
  const previous = getPeriodWindow(shiftPeriod(current.start, rangeType, -1), rangeType);

  const today = startOfDay(now);
  // Daily has no meaningful "elapsed part of a day" (exp_ts_time is optional),
  // so a day is always compared whole.
  const isPartial = rangeType !== 'daily' && today >= current.start && today < current.end;
  if (!isPartial) {
    return { current, previous, isPartial };
  }

  const elapsedDays = differenceInCalendarDays(today, current.start) + 1;
  return {
    current: { start: current.start, end: addDays(today, 1) },
    // Clamped so e.g. 31 Mar compares against all of February, not into March.
    previous: {
      start: previous.start,
      end: minDate([addDays(previous.start, elapsedDays), previous.end]),
    },
    isPartial,
  };
}

export const toApiDate = (date: Date) => format(date, 'yyyy-MM-dd');

function inWindow(tx: Itransaction, window: DateWindow) {
  const day = tx.exp_ts_date?.slice(0, 10);
  return !!day && day >= toApiDate(window.start) && day < toApiDate(window.end);
}

export interface CategoryChange {
  key: string;
  name: string;
  icon?: string;
  color?: string;
  current: number;
  previous: number;
  delta: number;
  /** null when there was no spend last period (a brand-new category). */
  percent: number | null;
}

export interface PeriodComparison {
  currentTotal: number;
  previousTotal: number;
  delta: number;
  percent: number | null;
  categories: CategoryChange[];
}

function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

/**
 * Category-by-category comparison of one transaction type (1 = expense,
 * 2 = income) between two windows. Transfers (type 3) never count. Categories
 * are sorted by the size of their change, biggest mover first.
 */
export function compareByCategory(
  currentTx: Itransaction[],
  previousTx: Itransaction[],
  windows: Pick<ComparisonWindows, 'current' | 'previous'>,
  transactionType: 1 | 2 = 1,
): PeriodComparison {
  const byKey = new Map<string, CategoryChange>();

  const add = (tx: Itransaction, field: 'current' | 'previous') => {
    const key = tx.exp_tc_id || tx.exp_ts_category || 'uncategorized';
    let row = byKey.get(key);
    if (!row) {
      row = {
        key,
        name: tx.exp_ts_category || 'Uncategorized',
        icon: tx.exp_tc_icon,
        color: tx.exp_tc_icon_bg_color,
        current: 0,
        previous: 0,
        delta: 0,
        percent: 0,
      };
      byKey.set(key, row);
    }
    row[field] += Number(tx.exp_ts_amount) || 0;
  };

  for (const tx of currentTx) {
    if (tx.exp_tt_id === transactionType && inWindow(tx, windows.current)) add(tx, 'current');
  }
  for (const tx of previousTx) {
    if (tx.exp_tt_id === transactionType && inWindow(tx, windows.previous)) add(tx, 'previous');
  }

  let currentTotal = 0;
  let previousTotal = 0;
  const categories = Array.from(byKey.values())
    .map((row) => {
      currentTotal += row.current;
      previousTotal += row.previous;
      return {
        ...row,
        delta: row.current - row.previous,
        percent: percentChange(row.current, row.previous),
      };
    })
    .filter((row) => row.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    currentTotal,
    previousTotal,
    delta: currentTotal - previousTotal,
    percent: percentChange(currentTotal, previousTotal),
    categories,
  };
}
