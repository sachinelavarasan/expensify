import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/lib/apiClient';
import { Itransaction } from '@/types';
import {
  compareByCategory,
  getComparisonWindows,
  RangeType,
  toApiDate,
} from '@/utils/periodComparison';

/**
 * Compares the period the Stats screen is showing against the one before it.
 * `currentTransactions` is the list Stats already loaded, so only the previous
 * period costs a request. The key starts with 'transactions' so every existing
 * transaction mutation (which invalidates ['transactions']) refreshes it too.
 */
export function usePeriodComparison(
  currentTransactions: Itransaction[],
  viewedDate: Date,
  rangeType: RangeType,
  transactionType: 1 | 2 = 1,
) {
  // Recomputed per render on purpose: `now` matters for the in-progress cut-off,
  // and the windows are cheap. Query key uses the date strings, so it's stable.
  const windows = getComparisonWindows(viewedDate, rangeType);
  const prevStart = toApiDate(windows.previous.start);
  const prevEnd = toApiDate(windows.previous.end);

  const { data: previousTransactions, isLoading } = useQuery({
    queryKey: ['transactions', 'period-compare', prevStart, prevEnd],
    queryFn: async (): Promise<Itransaction[]> => {
      const response = await apiClient.get<Itransaction[]>('/expensify/transactions', {
        params: { startDate: prevStart, endDate: prevEnd },
      });
      return response.data;
    },
  });

  const curStart = toApiDate(windows.current.start);
  const curEnd = toApiDate(windows.current.end);
  const comparison = useMemo(
    () =>
      compareByCategory(
        currentTransactions,
        previousTransactions ?? [],
        {
          current: { start: windows.current.start, end: windows.current.end },
          previous: { start: windows.previous.start, end: windows.previous.end },
        },
        transactionType,
      ),
    // Windows are compared by their date strings, not Date identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      currentTransactions,
      previousTransactions,
      curStart,
      curEnd,
      prevStart,
      prevEnd,
      transactionType,
    ],
  );

  return {
    comparison,
    windows,
    isPartial: windows.isPartial,
    loading: isLoading,
  };
}
