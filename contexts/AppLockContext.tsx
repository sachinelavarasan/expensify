import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuthContext } from '@/contexts/AuthContext';
import {
  AttemptState,
  clearPin,
  getAttempts,
  getLockTimeout,
  getPin,
  recordFailure,
  resetAttempts,
  setLockTimeout,
  setPin,
} from '@/lib/appLock';

interface AppLockContextValue {
  /** True once the stored PIN/timeout have been read; render nothing sensitive before. */
  ready: boolean;
  enabled: boolean;
  locked: boolean;
  timeoutMs: number;
  /** Resolves with the result; on failure includes the attempt state for the UI. */
  unlock: (pin: string) => Promise<{ ok: boolean; attempts: AttemptState }>;
  verifyPin: (pin: string) => Promise<boolean>;
  enable: (pin: string) => Promise<void>;
  disable: () => Promise<void>;
  changeTimeout: (ms: number) => Promise<void>;
  getAttemptState: () => Promise<AttemptState>;
}

const AppLockContext = createContext<AppLockContextValue | null>(null);

export const useAppLock = () => {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used inside AppLockProvider');
  return ctx;
};

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isBootstrapping } = useAuthContext();
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [timeoutMs, setTimeoutMs] = useState(0);

  const backgroundedAt = useRef<number | null>(null);
  const wasSignedIn = useRef(false);

  // Cold start: if a PIN exists, start locked.
  useEffect(() => {
    (async () => {
      const [pin, timeout] = await Promise.all([getPin(), getLockTimeout()]);
      setEnabled(!!pin);
      setLocked(!!pin);
      setTimeoutMs(timeout);
      setReady(true);
    })();
  }, []);

  // Signing out removes the PIN: "Forgot PIN?" is sign out + sign back in with
  // the account password, and the next person to sign in shouldn't inherit it.
  useEffect(() => {
    if (isBootstrapping) return;
    if (wasSignedIn.current && !isSignedIn) {
      clearPin().catch(() => {});
      setEnabled(false);
      setLocked(false);
    }
    wasSignedIn.current = isSignedIn;
  }, [isSignedIn, isBootstrapping]);

  // Re-lock after the app has been in the background for at least `timeoutMs`.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active') {
        const since = backgroundedAt.current;
        backgroundedAt.current = null;
        if (enabled && since != null && Date.now() - since >= timeoutMs) {
          setLocked(true);
        }
      }
    });
    return () => sub.remove();
  }, [enabled, timeoutMs]);

  const verifyPin = useCallback(async (pin: string) => (await getPin()) === pin, []);

  const unlock = useCallback(async (pin: string) => {
    const attempts = await getAttempts();
    if (attempts.lockedUntil > Date.now()) return { ok: false, attempts };

    if ((await getPin()) === pin) {
      await resetAttempts();
      setLocked(false);
      return { ok: true, attempts: { failures: 0, lockedUntil: 0 } };
    }
    return { ok: false, attempts: await recordFailure() };
  }, []);

  const enable = useCallback(async (pin: string) => {
    await setPin(pin);
    setEnabled(true);
  }, []);

  const disable = useCallback(async () => {
    await clearPin();
    setEnabled(false);
    setLocked(false);
  }, []);

  const changeTimeout = useCallback(async (ms: number) => {
    await setLockTimeout(ms);
    setTimeoutMs(ms);
  }, []);

  return (
    <AppLockContext.Provider
      value={{
        ready,
        enabled,
        // Only meaningful for a signed-in session.
        locked: locked && isSignedIn,
        timeoutMs,
        unlock,
        verifyPin,
        enable,
        disable,
        changeTimeout,
        getAttemptState: getAttempts,
      }}>
      {children}
    </AppLockContext.Provider>
  );
}
