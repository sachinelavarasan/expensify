import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';

// Several sheets on one screen each run this hook; one dismissAll per blur is
// enough, and a second call would hit a sheet that is already closing.
let dismissScheduled = false;

/**
 * Bottom sheet modals are portalled above the navigator, so an open sheet
 * would stay on top of the next screen (tab switch, push, notification tap).
 * Close any open sheet when the screen that renders this loses focus.
 *
 * Goes through the provider's dismissAll, which only touches sheets that are
 * actually open. Calling a closed sheet's own dismiss() leaves it stuck
 * "dismissing", so its next present() closes again immediately.
 *
 * Only use inside a component rendered by a screen - useFocusEffect needs a
 * navigation context.
 */
export default function useDismissOnBlur() {
  const { dismissAll } = useBottomSheetModal();

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (dismissScheduled) return;
        dismissScheduled = true;
        dismissAll();
        setTimeout(() => {
          dismissScheduled = false;
        }, 0);
      };
    }, [dismissAll]),
  );
}
