import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/lib/apiClient';
import { getAppCurrency } from '@/utils/functions';

export interface AiMonthlySummary {
  month: string; // YYYY-MM
  summary: string | null;
  generatedAt: string | null;
  reason?: 'no-data' | 'unchanged' | 'generated';
}

const key = (month: string) => ['aiMonthlySummary', month] as const;

/**
 * Cached summary for a month. Reads the server cache only - no Gemini call.
 * Pass enabled: false to skip the request and only show what the Generate
 * mutation below has written into the query cache this session.
 */
export function useAiMonthlySummary(month: string, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<AiMonthlySummary>({
    queryKey: key(month),
    enabled,
    queryFn: async () => {
      const res = await apiClient.get('/expensify/ai/monthly-summary', { params: { month } });
      return res.data;
    },
    // The text only changes when the user taps Generate (handled below).
    staleTime: Infinity,
  });
}

/**
 * Explicit, user-tapped generation. The server skips Gemini and returns the
 * cached text when the month's numbers haven't changed.
 */
export function useGenerateAiMonthlySummary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (month: string) => {
      const res = await apiClient.post<AiMonthlySummary>('/expensify/ai/monthly-summary', {
        month,
        // The currency the app shows amounts in (the profile field can be stale).
        currency: getAppCurrency(),
      });
      return res.data;
    },
    onSuccess: (data, month) => {
      // 'no-data' keeps any earlier summary out of view for an empty month.
      queryClient.setQueryData(key(month), data);
    },
  });
}
