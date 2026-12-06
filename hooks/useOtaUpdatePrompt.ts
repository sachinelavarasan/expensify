import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

import { showActionToast } from '@/components/ToastMessage';
import { hardRestart } from '@/modules/app-restart';

// expo-updates already checks once at cold start and applies what it finds on
// the *next* cold start. Android keeps apps alive for days, so many users
// never cold-start and sit on an old bundle. This hook also checks when the
// app returns to the foreground (throttled), downloads in the background, and
// offers a "Restart" snackbar. It never reloads by itself, so nobody loses a
// half-filled form.
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function useOtaUpdatePrompt() {
  const { isUpdatePending } = Updates.useUpdates();
  const lastCheckRef = useRef(0);
  const busyRef = useRef(false);

  // Covers both a download started by this hook and one the native
  // on-launch check finished after the JS had already started.
  useEffect(() => {
    if (!isUpdatePending) return;
    showActionToast({
      text1: 'A new version of the app is ready',
      actionLabel: 'Restart',
      actionA11yLabel: 'Restart to update',
      onAction: () => {
        // A JS-only reload leaves native libraries (Reanimated, bottom sheets,
        // modals) in a broken state, so prefer a real cold restart. Builds
        // without the native module fall back to the old reload.
        if (!hardRestart()) Updates.reloadAsync().catch(() => {});
      },
    });
  }, [isUpdatePending]);

  useEffect(() => {
    // Disabled in dev clients / Expo Go; nothing to check there.
    if (!Updates.isEnabled || __DEV__) return;

    const check = async () => {
      const now = Date.now();
      if (busyRef.current || now - lastCheckRef.current < CHECK_INTERVAL_MS) return;
      busyRef.current = true;
      lastCheckRef.current = now;
      try {
        const result = await Updates.checkForUpdateAsync();
        // fetchUpdateAsync flips useUpdates().isUpdatePending, which shows the
        // snackbar via the effect above.
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Offline or update server unreachable: try again next foreground.
      } finally {
        busyRef.current = false;
      }
    };

    // Skip the cold-start check (the native on-launch check already ran);
    // only start checking from the first foreground event onwards.
    lastCheckRef.current = Date.now();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, []);
}
