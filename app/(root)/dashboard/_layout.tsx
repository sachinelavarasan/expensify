import React, { useEffect, useRef } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useQuickActionRouting } from 'expo-quick-actions/router';

import Ionicons from '@expo/vector-icons/Ionicons';

import BottomTab from '@/components/BottomTabBar';
import ProfileTabIcon from '@/components/ProfileTabIcon';
import SafeAreaViewComponent from '@/components/SafeAreaView';
import { useThemeContext } from '@/contexts/ThemedContext';
import { skipReplayedInitialAction } from '@/utils/quickActions';
import { useBankAccounts } from '@/hooks/useBankAccountOperation';
import { useGetUserData } from '@/hooks/useUserStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ONBOARDING_DISMISSED_KEY } from '@/utils/onboarding';

export default function TabLayout() {
  const { colors } = useThemeContext();
  // App-icon shortcuts navigate from here rather than the root layout: this
  // layout only mounts once signed in, and the root layout must not navigate.
  useQuickActionRouting(skipReplayedInitialAction);

  // First-run onboarding. Signup creates a default "Main Account", so "has no
  // accounts" alone never catches new users: the server's exp_us_onboarded
  // flag does (false only for users who signed up after it existed; missing
  // on older APIs, which counts as onboarded). A user with no accounts at all
  // still goes through setup too, since every transaction needs one. Gated on
  // settled, successful fetches - never on placeholder data, or while
  // offline/errored - so existing users can't be bounced there.
  const router = useRouter();
  const { accounts, isSuccess, isFetching } = useBankAccounts();
  const { user } = useGetUserData();
  const sentToOnboardingRef = useRef(false);
  const accountsSettled = isSuccess && !isFetching;
  const needsOnboarding =
    user?.exp_us_onboarded === false || (accountsSettled && accounts.length === 0);
  useEffect(() => {
    if (sentToOnboardingRef.current || !accountsSettled || !needsOnboarding) return;
    sentToOnboardingRef.current = true;
    // Respect "Skip for now" - never force anyone through setup.
    AsyncStorage.getItem(ONBOARDING_DISMISSED_KEY).then((dismissed) => {
      if (!dismissed) router.replace('/onboarding');
    });
  }, [accountsSettled, needsOnboarding, router]);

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
      icon: <Ionicons name="home-outline" size={22} color={colors.tabBarInactive} />,
      activeIcon: <Ionicons name="home" size={22} color={colors.tabBarActive} />,
    },
    {
      name: 'budget',
      title: 'Budget',
      icon: <Ionicons name="pie-chart-outline" size={22} color={colors.tabBarInactive} />,
      activeIcon: <Ionicons name="pie-chart" size={22} color={colors.tabBarActive} />,
    },
    {
      name: 'stats',
      title: 'Stats',
      icon: <Ionicons name="stats-chart-outline" size={22} color={colors.tabBarInactive} />,
      activeIcon: <Ionicons name="stats-chart" size={22} color={colors.tabBarActive} />,
    },
    {
      name: 'insights',
      title: 'Insights',
      icon: <Ionicons name="sparkles-outline" size={22} color={colors.tabBarInactive} />,
      activeIcon: <Ionicons name="sparkles" size={22} color={colors.tabBarActive} />,
    },
    {
      name: 'profile',
      title: 'Profile',
      // The user's photo, or the first letter of their name.
      icon: <ProfileTabIcon focused={false} />,
      activeIcon: <ProfileTabIcon focused />,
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
