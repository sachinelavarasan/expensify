import { useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';

import { apiClient } from '@/lib/apiClient';

export interface ParsedQuickAdd {
  typeId: 1 | 2;
  title: string | null;
  amount: string;
  date: string; // yyyy-MM-dd
  categoryId: string | null;
  accountId: string | null;
  note: string | null;
}

/** One Gemini call per explicit submit (see QuickAddCard for client gating). */
export function useParseQuickAdd() {
  return useMutation({
    mutationFn: async (text: string) => {
      const res = await apiClient.post<ParsedQuickAdd>('/expensify/ai/parse-transaction', {
        text,
        // The phone's date, so "yesterday" is the user's yesterday.
        today: format(new Date(), 'yyyy-MM-dd'),
      });
      return res.data;
    },
  });
}
