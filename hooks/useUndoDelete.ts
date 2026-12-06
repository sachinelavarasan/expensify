import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { apiClient, getApiErrorMessage } from '@/lib/apiClient';
import { showToast, showUndoToast } from '@/components/ToastMessage';

type DeletedItem = { exp_ts_id: string; exp_ts_transfer_group_id?: string | null };

// A transfer is two linked rows; restoring either leg restores the pair (the
// API restores the whole group), and restoring the second leg afterwards would
// fail with "not in trash". Keep one id per transfer group.
function dedupeTransferLegs(items: DeletedItem[]) {
  const seenGroups = new Set<string>();
  return items.filter((item) => {
    const group = item.exp_ts_transfer_group_id;
    if (!group) return true;
    if (seenGroups.has(group)) return false;
    seenGroups.add(group);
    return true;
  });
}

/**
 * Returns `offerUndo(items, message)`: shows a 5s snackbar whose UNDO restores
 * the just-deleted (soft-deleted, i.e. in Trash) transactions.
 *
 * Talks to apiClient/queryClient directly rather than through a useMutation
 * observer, because the screen that deleted may already be gone (the edit
 * screen navigates back right after deleting) by the time UNDO is tapped.
 */
export function useUndoDelete() {
  const queryClient = useQueryClient();

  return useCallback(
    (items: DeletedItem[], message: string) => {
      const toRestore = dedupeTransferLegs(items);
      if (toRestore.length === 0) return;

      showUndoToast({
        text1: message,
        onUndo: async () => {
          let failed = 0;
          let lastError: unknown;
          // Sequential on purpose: each restore re-applies its amount to the
          // account balance with a read-then-write on the server, so parallel
          // restores against the same account could lose an update.
          for (const item of toRestore) {
            try {
              await apiClient.patch(`/expensify/transaction/${item.exp_ts_id}/restore`);
            } catch (err) {
              failed += 1;
              lastError = err;
            }
          }

          queryClient.invalidateQueries({ queryKey: ['transactions'] });
          queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
          queryClient.invalidateQueries({ queryKey: ['trashed-transactions'] });
          queryClient.invalidateQueries({ queryKey: ['budgets'] });

          if (failed === 0) {
            showToast({
              text1: toRestore.length > 1 ? 'Transactions restored' : 'Transaction restored',
              type: 'success',
              position: 'bottom',
            });
          } else {
            showToast({
              text1:
                failed === toRestore.length
                  ? getApiErrorMessage(lastError, "Couldn't restore - check Trash")
                  : `${failed} of ${toRestore.length} couldn't be restored - check Trash`,
              type: 'error',
              position: 'bottom',
              visibilityTime: 3500,
            });
          }
        },
      });
    },
    [queryClient],
  );
}
