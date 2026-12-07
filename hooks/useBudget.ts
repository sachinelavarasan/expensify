import { useEffect, useState } from 'react';
import { format, startOfMonth, addMonths } from 'date-fns';
import { IBudget } from '@/types';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';

export const queryKeys = {
  budget: ['budgets'] as const,
};

const useBudgetsForMonth = (initialDate?: Date) => {
  const [currentMonth, setCurrentMonth] = useState(initialDate || new Date());

  const {
    isLoading,
    isError,
    data: budgets,
    refetch,
  } = useQuery({
    queryKey: [...queryKeys.budget, currentMonth],
    queryFn: async ({ queryKey }): Promise<IBudget[]> => {
      const queryDate = queryKey[1] as Date;

      const start = startOfMonth(queryDate);
      const end = addMonths(start, 1);

      const startDate = format(start, 'yyyy-MM-dd');
      const endDate = format(end, 'yyyy-MM-dd');

      const response = await apiClient.get<IBudget[]>('/expensify/budgets', {
        params: { startDate, endDate },
      });

      return response.data;
    },
  });

  useEffect(() => {
    refetch();
  }, [currentMonth]);

  const goToPreviousMonth = () => {
    setCurrentMonth((prev) => addMonths(prev, -1));
  };

  const goToNextMonth = () => {
    setCurrentMonth((prev) => addMonths(prev, 1));
  };


  const refetchData = (customDate?: Date) => {
    if (customDate) {
      setCurrentMonth(customDate);
    } else {
      setCurrentMonth((prev) => new Date(prev));
    }
  };

  return {
    budgets: budgets || [],
    loading: isLoading,
    isError,
    currentMonth: format(currentMonth, 'MMMM yyyy'),
    currentDate: currentMonth,
    goToPreviousMonth,
    goToNextMonth,
    refetch: refetchData,
    refetchManual: refetch,
  };
};

/**
 * How many budgets the month before `month` had. Only fetched when `enabled`
 * (the Budget screen enables it when the shown month has none) so the
 * "Copy from last month" banner appears only when there's something to copy.
 * Lives under the ['budgets'] key so budget invalidations refresh it too.
 */
export const usePreviousMonthBudgetCount = (month: Date, enabled: boolean) => {
  const prev = startOfMonth(addMonths(month, -1));
  const { data, isLoading } = useQuery({
    queryKey: [...queryKeys.budget, 'previous-count', format(prev, 'yyyy-MM')],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<number> => {
      const response = await apiClient.get<IBudget[]>('/expensify/budgets', {
        params: {
          startDate: format(prev, 'yyyy-MM-dd'),
          endDate: format(addMonths(prev, 1), 'yyyy-MM-dd'),
        },
      });
      return response.data.filter((item) => item.exp_bg_id).length;
    },
  });
  return { previousCount: data ?? 0, checking: enabled && isLoading };
};

export default useBudgetsForMonth;
