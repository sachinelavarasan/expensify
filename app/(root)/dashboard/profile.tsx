import { Link, useRouter, type Href } from 'expo-router';
import React from 'react';

import { View, Text, StyleSheet, TouchableOpacity, ScrollView, FlatList } from 'react-native';
import { deviceWidth } from '@/utils/functions';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';

import { ThemedView } from '@/components/ThemedView';
import ProfileHeaderCard from '@/components/ProfileHeaderCard';
import { MaterialIcons } from '@expo/vector-icons';
import { useBankAccounts } from '@/hooks/useBankAccountOperation';
import { useNetWorth } from '@/hooks/useNetWorth';
import { useGetUserData } from '@/hooks/useUserStore';
import { useThemeContext } from '@/contexts/ThemedContext';
import LogoutButton from '@/components/LogOutModal';
import AddAccount from '@/components/AddAccount';
import BankCard from '@/components/AccountCard';
import Spacer from '@/components/Spacer';
import ProfileAccountsSummaryCard from '@/components/ProfileAccountsSummaryCard';
import { FontSize } from '@/utils/Typography';
import { useGetSettingsFromStore } from '@/hooks/useGetSettingsValue';
import { useGetCategoryCache } from '@/hooks/useCategoryListOperation';
import { cardSurface } from '@/utils/cardSurface';

type MenuItem = {
  href: Href;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  // Not shown (the list stays calm) - read out as the row's accessibilityHint.
  subtitle: string;
};

const MENU_GROUPS: { label: string; items: MenuItem[] }[] = [
  {
    label: 'Organize',
    items: [
      {
        href: '/(root)/categories',
        icon: 'category',
        title: 'Categories',
        subtitle: 'Keep your spending neatly sorted',
      },
      {
        href: '/(root)/debts',
        icon: 'handshake',
        title: 'Debts & Loans',
        subtitle: 'Track money you’ve lent or borrowed',
      },
      {
        href: '/(root)/goals',
        icon: 'savings',
        title: 'Savings Goals',
        subtitle: 'Save up for a trip, gadget or anything else',
      },
    ],
  },
  {
    label: 'Transactions',
    items: [
      {
        href: '/(root)/starred',
        icon: 'star',
        title: 'Starred',
        subtitle: 'Access your favorite transactions quickly',
      },
      {
        href: '/(root)/recurring-transactions',
        icon: 'event-repeat',
        title: 'Recurring',
        subtitle: 'Get reminders for bills and income that repeat',
      },
      {
        href: '/(root)/payment-reminders',
        icon: 'notifications-active',
        title: 'Payment Reminders',
        subtitle: 'Get reminded to pay bills like EMIs, without auto-logging them',
      },
      {
        href: '/(root)/export-import-transactions',
        icon: 'import-export',
        title: 'Import / Export',
        subtitle: 'Download and share your transaction history',
      },
      {
        href: '/(root)/trash',
        icon: 'auto-delete',
        title: 'Trash',
        subtitle: 'Restore or permanently delete removed transactions',
      },
    ],
  },
  {
    label: 'App',
    items: [
      {
        href: '/(root)/settings',
        icon: 'settings',
        title: 'Settings',
        subtitle: 'Customize your app preferences and controls',
      },
    ],
  },
];

// Icon tile (30) + its gap (12) + row padding (16): dividers start under the title.
const ROW_PADDING = 16;
const ICON_TILE = 30;
const ICON_GAP = 12;
const DIVIDER_INSET = ROW_PADDING + ICON_TILE + ICON_GAP;

const Profile = () => {
  const { colors } = useThemeContext();
  const router = useRouter();
  const { accounts, loading } = useBankAccounts();
  const { user: currentUser, refetch } = useGetUserData();
  const { value: showBalance } = useGetSettingsFromStore('balance');
  // Cache-only read (no fetch of its own) - Home already loads categories.
  const { categories } = useGetCategoryCache();

  const { netWorth: overAllAmount } = useNetWorth(accounts);
  const primaryAccount = accounts.find((item) => item.exp_ba_is_primary);

  // Right-hand meta, only where the number is already on hand.
  const metaFor = (href: Href): string | undefined => {
    if (href === '/(root)/categories' && categories.length > 0) return String(categories.length);
    return undefined;
  };

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={[styles.screenTitle, { color: colors.title }]} accessibilityRole="header">
          Profile
        </Text>
        <ProfileHeaderCard
          title={currentUser?.exp_us_name || ''}
          subtitle={currentUser?.exp_us_email || ''}
          verified={currentUser?.exp_us_email_verified}
          createdAt={currentUser?.exp_us_created_at}
          refetch={refetch}
        />
        {/* Accounts: the original summary card, Manage Accounts row and
            swipeable bank cards. */}
        <Animated.View
          style={styles.netWorth}
          entering={FadeInDown.duration(650).easing(Easing.out(Easing.quad))}>
          <ProfileAccountsSummaryCard
            totalBalance={overAllAmount}
            accountsCount={accounts.length}
            primaryAccountName={primaryAccount?.exp_ba_name}
            showBalance={showBalance}
          />
        </Animated.View>
        <View style={styles.accountsHeader}>
          <Text
            style={[styles.sectionLabel, styles.accountsLabel, { color: colors.description }]}
            accessibilityRole="header">
            Accounts
          </Text>
          <AddAccount
            renderTrigger={(open) => (
              <TouchableOpacity
                onPress={open}
                accessibilityRole="button"
                accessibilityLabel="Add account"
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                style={[styles.addLink, { backgroundColor: colors.primary }]}>
                <MaterialIcons name="add" size={16} color={colors.onPrimary} />
                <Text style={[styles.addLinkText, { color: colors.onPrimary }]}>Add</Text>
              </TouchableOpacity>
            )}
          />
        </View>
        <FlatList
          contentContainerStyle={styles.cardList}
          horizontal
          bounces={false}
          showsHorizontalScrollIndicator={false}
          data={accounts}
          keyExtractor={(item) => item.exp_ba_id}
          ListEmptyComponent={() =>
            loading ? (
              <Spacer height={60} />
            ) : (
              <View style={{ height: 60, justifyContent: 'center' }}>
                <Text style={[styles.subText, { color: colors.description }]}>
                  Add your first account to get started
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => (
            <BankCard
              bankName={item.exp_ba_name}
              holderName={currentUser?.exp_us_name || ''}
              icon={item.exp_ba_icon as React.ComponentProps<typeof MaterialIcons>['name']}
              balance={item.exp_ba_balance}
              showBalance={showBalance}
              isPrimary={item.exp_ba_is_primary}
              onPress={() => router.push(`/accounts/${item.exp_ba_id}`)}
              otherStyle={{ width: deviceWidth() - 60 }}
            />
          )}
        />

        {MENU_GROUPS.map((group) => (
          <View key={group.label}>
            <Text
              style={[styles.sectionLabel, { color: colors.description }]}
              accessibilityRole="header">
              {group.label}
            </Text>
            <View style={[styles.section, cardSurface(colors)]}>
              {group.items.map((item, index) => {
                const meta = metaFor(item.href);
                const isLast = index === group.items.length - 1;
                return (
                  <Link key={String(item.href)} href={item.href} asChild>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={meta ? `${item.title}, ${meta}` : item.title}
                      accessibilityHint={item.subtitle}
                      activeOpacity={0.7}
                      style={styles.row}>
                      <View style={[styles.iconTile, { backgroundColor: `${colors.primary}1A` }]}>
                        <MaterialIcons name={item.icon} size={18} color={colors.primary} />
                      </View>
                      <Text style={[styles.rowTitle, { color: colors.title }]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      {!!meta && (
                        <Text style={[styles.rowMeta, { color: colors.description }]}>{meta}</Text>
                      )}
                      <MaterialIcons name="chevron-right" size={20} color={colors.lighterTitle} />
                      {!isLast && (
                        <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />
                      )}
                    </TouchableOpacity>
                  </Link>
                );
              })}
            </View>
          </View>
        ))}

        <View style={styles.logout}>
          <LogoutButton />
        </View>
      </ScrollView>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 60,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: 'Inter-600',
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  netWorth: {
    marginTop: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingTop: 18,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  section: {
    borderRadius: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ICON_GAP,
    minHeight: 48,
    paddingVertical: 9,
    paddingHorizontal: ROW_PADDING,
  },
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    flex: 1,
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  rowMeta: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
  },
  divider: {
    position: 'absolute',
    left: DIVIDER_INSET,
    right: ROW_PADDING,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  logout: {
    marginTop: 24,
  },
  accountsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accountsLabel: {
    flex: 1,
  },
  addLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 16,
    marginTop: 10,
  },
  addLinkText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  cardList: {
    marginTop: 5,
    gap: 10,
    padding: 5,
  },
  subText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    flexShrink: 1,
  },
});

export default Profile;
