import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useQueryClient } from '@tanstack/react-query';

import { getStoredTokens, setStoredTokens, clearStoredTokens } from '@/lib/secureStorage';
import { clearTokens, getAccessToken, onUnauthorized, setTokens as setStoreTokens } from '@/lib/tokenStore';
import { useNotification } from '@/contexts/NotificationContext';
import { useEnableNotificationToken, useDisableNotificationToken } from '@/hooks/useSettings';
import { showToast } from '@/components/ToastMessage';
import { syncPlannedPaymentReminders } from '@/utils/plannedPaymentReminders';
import { syncDebtReminders } from '@/utils/debtReminders';
import { refreshHomeWidget, resetHomeWidget } from '@/widgets/refreshWidget';
import { clearQuickActions, enableQuickActions } from '@/utils/quickActions';
import { clearLastTransactionDefaults } from '@/utils/lastTransactionDefaults';
import { THEME_STORAGE_KEY } from '@/contexts/ThemedContext';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface AuthContextType {
  isBootstrapping: boolean;
  isSignedIn: boolean;
  signIn: (tokens: AuthTokens) => Promise<void>;
  signOut: () => Promise<void>;
}

// Everything a signed-in person leaves on the phone, removed on every kind of
// sign-out (Logout button, "Forgot PIN?", or the server ending the session),
// so the next person - or nobody - sees none of it and gets none of their
// reminders. Only the light/dark theme is kept: it's a device preference.
async function clearLocalUserData() {
  await Promise.allSettled([
    // Daily, payment and debt reminders all live in the OS schedule.
    Notifications.cancelAllScheduledNotificationsAsync(),
    (async () => {
      const keys = await AsyncStorage.getAllKeys();
      await AsyncStorage.removeMany(keys.filter((key) => key !== THEME_STORAGE_KEY));
    })(),
  ]);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const queryClient = useQueryClient();
  const { expoPushToken } = useNotification();
  const { mutate: enableNotificationToken } = useEnableNotificationToken();
  const { mutateAsync: disableNotificationToken } = useDisableNotificationToken();
  const isSigningOutRef = useRef(false);

  const signOut = async () => {
    if (isSigningOutRef.current) return;
    isSigningOutRef.current = true;
    try {
      if (expoPushToken && getAccessToken()) {
        try {
          await disableNotificationToken(expoPushToken);
        } catch (error) {
          // Sign-out continues regardless; the server drops stale tokens itself.
          console.warn('Failed to disable notification token on sign out:', error);
        }
      }
      clearTokens();
      await clearStoredTokens();
      queryClient.clear();
      setIsSignedIn(false);
      resetHomeWidget();
      clearQuickActions();
      clearLastTransactionDefaults();
      await clearLocalUserData();
    } finally {
      isSigningOutRef.current = false;
    }
  };

  useEffect(() => {
    if (isSignedIn && expoPushToken) {
      enableNotificationToken({ token: expoPushToken });
    }
  }, [isSignedIn, expoPushToken, enableNotificationToken]);

  // Local reminders don't need a remote push token, so this resyncs independently
  // of the effect above - on login, on session-restore, and again whenever the app
  // returns to the foreground (catches reminders that fired/expired while backgrounded).
  useEffect(() => {
    if (isSignedIn) {
      syncPlannedPaymentReminders();
      syncDebtReminders();
      // Covers both fresh sign-in and session restore on launch.
      enableQuickActions();
    }
  }, [isSignedIn]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && isSignedIn) {
        syncPlannedPaymentReminders();
        syncDebtReminders();
      }
      // One widget refresh per visit, when the user leaves the app - picks up
      // everything they added/edited without an API call per mutation.
      if (nextState === 'background' && isSignedIn) {
        refreshHomeWidget();
      }
    });
    return () => subscription.remove();
  }, [isSignedIn]);

  const signOutRef = useRef(signOut);
  useEffect(() => {
    signOutRef.current = signOut;
  });

  useEffect(() => {
    onUnauthorized(() => {
      showToast({
        text1: 'Your session expired — please sign in again',
        type: 'info',
        position: 'bottom',
        visibilityTime: 4000,
      });
      signOutRef.current();
    });

    (async () => {
      const tokens = await getStoredTokens();
      if (tokens) {
        setStoreTokens(tokens);
        setIsSignedIn(true);
      }
      setIsBootstrapping(false);
    })();
  }, []);

  const signIn = async (tokens: AuthTokens) => {
    setStoreTokens(tokens);
    await setStoredTokens(tokens);
    setIsSignedIn(true);
    refreshHomeWidget();
  };

  return (
    <AuthContext.Provider value={{ isBootstrapping, isSignedIn, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
