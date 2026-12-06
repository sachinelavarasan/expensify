import { RefObject, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';

/**
 * Bottom sheet modals are portalled above the navigator, so an open sheet
 * would stay on top of the next screen (tab switch, push, notification tap).
 * Dismiss it when the screen that renders it loses focus.
 *
 * Only use inside a component rendered by a screen - useFocusEffect needs a
 * navigation context.
 */
export default function useDismissOnBlur(ref: RefObject<BottomSheetModal | null>) {
  useFocusEffect(
    useCallback(() => {
      return () => ref.current?.dismiss();
    }, [ref]),
  );
}
