import React, { useEffect, useRef } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useQuickActionRouting } from 'expo-quick-actions/router';

import Ionicons from '@expo/vector-icons/Ionicons';

import BottomTab from '@/components/BottomTabBar';
import SafeAreaViewComponent from '@/components/SafeAreaView';
import { useThemeContext } from '@/contexts/ThemedContext';
import { skipReplayedInitialAction } from '@/utils/quickActions';
import { useBankAccounts } from '@/hooks/useBankAccountOperation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ONBOARDING_DISMISSED_KEY } from '@/utils/onboarding';

export default function TabLayout() {
  const { colors } = useThemeContext();
  // App-icon shortcuts navigate from here rather than the root layout: this
  // layout only mounts once signed in, and the root layout must not navigate.
  useQuickActionRouting(skipReplayedInitialAction);

  // First-run onboarding: a signed-in user with no accounts can't log anything
  // (every transaction needs one), so send them through setup. Gated on a
  // settled, successful fetch - never on the [] shown before data arrives, or
  // while offline/errored - so existing users can't be bounced there.
  const router = useRouter();
  const { accounts, isSuccess, isFetching } = useBankAccounts();
  const sentToOnboardingRef = useRef(false);
  useEffect(() => {
    if (sentToOnboardingRef.current) return;
    if (isSuccess && !isFetching && accounts.length === 0) {
      sentToOnboardingRef.current = true;
      // Respect "Skip for now" - never force anyone through setup.
      AsyncStorage.getItem(ONBOARDING_DISMISSED_KEY).then((dismissed) => {
        if (!dismissed) router.replace('/onboarding');
      });
    }
  }, [isSuccess, isFetching, accounts.length, router]);

  // Inactive icons sit directly on the bottom bar background, so they use a theme
  // token; active icons render on a solid brand-colored pill (see BottomTabBar.tsx)
  // so they use colors.onPrimary to stay high-contrast in both themes.
  const ROUTES: {
    name: string;
    title: string;
    icon: React.ReactNode;
    activeIcon: React.ReactNode;
  }[] = [
    {
      name: 'index',
      title: 'Home',
      icon: <Ionicons name="home-outline" size={24} color={colors.lighterTitle} />,
      activeIcon: <Ionicons name="home" size={24} color={colors.onPrimary} />,
    },
    {
      name: 'budget',
      title: 'Budget',
      icon: <Ionicons name="wallet-outline" size={24} color={colors.lighterTitle} />,
      activeIcon: <Ionicons name="wallet" size={24} color={colors.onPrimary} />,
    },
    {
      name: 'stats',
      title: 'Stats',
      icon: <Ionicons name="bar-chart-outline" size={24} color={colors.lighterTitle} />,
      activeIcon: <Ionicons name="bar-chart" size={24} color={colors.onPrimary} />,
    },
    {
      name: 'insights',
      title: 'Insights',
      icon: <Ionicons name="sparkles-outline" size={24} color={colors.lighterTitle} />,
      activeIcon: <Ionicons name="sparkles" size={24} color={colors.onPrimary} />,
    },
    {
      name: 'profile',
      title: 'Profile',
      icon: <Ionicons name="person-outline" size={24} color={colors.lighterTitle} />,
      activeIcon: <Ionicons name="person" size={24} color={colors.onPrimary} />,
    },
    // {
    //   name: 'profile',
    //   title: 'Profile',
    //   icon: require('@/assets/icons/user.png'),
    //   activeIcon: require('@/assets/icons/user-active.png'),
    // },
  ];

  return (
    <SafeAreaViewComponent>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
        }}
        tabBar={(props) => <BottomTab {...props} />}>
        {ROUTES.map((item) => (
          <Tabs.Screen
            key={item.name}
            name={item.name}
            options={{
              title: item.title,
              tabBarIcon: ({ focused }) => (focused ? item.activeIcon : item.icon),
            }}
          />
        ))}
      </Tabs>
    </SafeAreaViewComponent>
  );
}
