import BankCard from '@/components/AccountCard';
import AddAccount from '@/components/AddAccount';
import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import ModalCard from '@/components/ModalCard';
import ProfileHeader from '@/components/ProfileHeader';
import SafeAreaViewComponent from '@/components/SafeAreaView';
import Spacer from '@/components/Spacer';
import { ThemedView } from '@/components/ThemedView';
import { showToast } from '@/components/ToastMessage';
import TransactionCard from '@/components/TransactionCard';
import { LEDGER_DIVIDER_INSET } from '@/components/TransactionDayGroup';
import { Itransaction } from '@/types';
import { useThemeContext } from '@/contexts/ThemedContext';
import {
  useAccountSummary,
  useAccountTransactions,
  useDeleteBankAccount,
} from '@/hooks/useBankAccountOperation';
import { useGetSettingsFromStore } from '@/hooks/useGetSettingsValue';
import { useGetUserData } from '@/hooks/useUserStore';
import { getApiErrorMessage } from '@/lib/apiClient';
import { FontSize } from '@/utils/Typography';
import { Spacing } from '@/utils/Spacing';
import { formatToCurrency } from '@/utils/formatter';
import { deviceWidth } from '@/utils/functions';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlashList } from '@shopify/flash-list';
import {
  Text,
  StyleSheet,
  View,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';

const width = deviceWidth();

const cardWidth = width - 30;

export default function AccountScreen() {
  const { colors } = useThemeContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account, refetch: refetchSummary } = useAccountSummary(id);
  const {
    groups,
    loading: transactionsLoading,
    error: transactionsError,
    refetch: refetchTransactions,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useAccountTransactions(id);
  const { value } = useGetSettingsFromStore('tt-time');
  const { value: showBalance } = useGetSettingsFromStore('balance');
  const { user: currentUser } = useGetUserData();
  const { mutateAsync: deleteAccount, isPending: isDeleting } = useDeleteBankAccount();

  const [refreshing, setRefreshing] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  const router = useRouter();

  // Flatten sections into header + row items so FlashList can recycle rows.
  type ListItem =
    | { type: 'header'; key: string; title: string; income: number; expense: number }
    | { type: 'row'; key: string; transaction: Itransaction; isLastInDay: boolean };
  const listItems = useMemo<ListItem[]>(() => {
    const items: ListItem[] = [];
    for (const g of groups) {
      items.push({
        type: 'header',
        key: `h-${g.title}`,
        title: g.title,
        income: g.income,
        expense: g.expense,
      });
      g.data.forEach((t, i) =>
        items.push({
          type: 'row',
          key: `t-${t.exp_ts_id}`,
          transaction: t,
          isLastInDay: i === g.data.length - 1,
        }),
      );
    }
    return items;
  }, [groups]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([refetchSummary(), refetchTransactions()]).finally(() => setRefreshing(false));
  }, [refetchSummary, refetchTransactions]);

  const confirmDelete = () => {
    if (!account?.exp_ba_id) return;
    deleteAccount(account.exp_ba_id)
      .then(() => {
        showToast({
          text1: 'The account has been removed.',
          type: 'success',
          position: 'bottom',
        });
        router.back();
      })
      .catch((err) => {
        showToast({
          text1: getApiErrorMessage(err, 'Server Error'),
          type: 'error',
          position: 'bottom',
        });
      })
      .finally(() => {
        setDeleteConfirmVisible(false);
      });
  };

  return (
    <SafeAreaViewComponent edges={['top']}>
      <ThemedView style={styles.container}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
          <ProfileHeader title="Account Details" paddingHorizontal={false}>
            <View>
              {!!account?.exp_ba_id && (
                <View style={{ gap: 20, flexDirection: 'row', alignItems: 'center' }}>
                  <AddAccount
                    account={{
                      ...account,
                    }}
                    exp_ba_id={account.exp_ba_id}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Delete account"
                    style={[styles.iconButton, { backgroundColor: `${colors.expense}1A` }]}
                    onPress={() => setDeleteConfirmVisible(true)}
                    disabled={isDeleting}>
                    <MaterialIcons name="delete-forever" size={20} color={colors.expense} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </ProfileHeader>
        </View>
        {!account || isDeleting ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <>
            <Spacer height={10} />
            <View style={{ paddingHorizontal: 15, marginBottom: 5 }}>
              <BankCard
                bankName={account.exp_ba_name}
                holderName={currentUser?.exp_us_name || ''}
                icon={account.exp_ba_icon as React.ComponentProps<typeof MaterialIcons>['name']}
                balance={account.exp_ba_balance}
                showBalance={showBalance}
                isPrimary={account.exp_ba_is_primary}
                income={account.totalIncome}
                expense={account.totalExpense}
                transactionCount={account.totalTransactionCount}
                variant="ratio"
                otherStyle={{
                  width: cardWidth,
                }}
              />
            </View>
            <FlashList<ListItem>
              ListEmptyComponent={
                transactionsLoading ? (
                  <View style={{ paddingVertical: 40 }}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : transactionsError ? (
                  <LoadErrorState
                    what="this account's transactions"
                    onRetry={refetchTransactions}
                  />
                ) : (
                  <Emptystate
                    title="No transactions found"
                    description="In this account there is no transaction be made."
                  />
                )
              }
              data={listItems}
              bounces={false}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 80, paddingHorizontal: 15 }}
              keyExtractor={(item) => item.key}
              getItemType={(item) => item.type}
              onEndReached={() => {
                if (hasNextPage && !isFetchingNextPage) {
                  fetchNextPage();
                }
              }}
              onEndReachedThreshold={0.4}
              ListFooterComponent={
                isFetchingNextPage ? (
                  <View style={{ paddingVertical: 20 }}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : null
              }
              renderItem={({ item }) =>
                item.type === 'header' ? (
                  <View style={styles.sectionHeader}>
                    <Text style={[styles.dateHeader, { color: colors.lighterTitle }]}>
                      {item.title}
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {!!item.expense && (
                        <Text style={[styles.totalAmount, { color: colors.expense }]}>
                          <Feather name="arrow-up-right" size={14} color={colors.expense} />
                          {formatToCurrency(item.expense)}
                        </Text>
                      )}
                      {!!item.income && (
                        <Text style={[styles.totalAmount, { color: colors.income }]}>
                          <Feather name="arrow-down-left" size={14} color={colors.income} />
                          {formatToCurrency(item.income)}
                        </Text>
                      )}
                    </View>
                  </View>
                ) : (
                  <View style={styles.row}>
                    <TransactionCard {...item.transaction} showTsTime={value} />
                    {!item.isLastInDay && (
                      <View
                        pointerEvents="none"
                        style={[styles.divider, { backgroundColor: colors.borderColor }]}
                      />
                    )}
                  </View>
                )
              }
            />
          </>
        )}

        <ModalCard
          visible={deleteConfirmVisible}
          onClose={() => setDeleteConfirmVisible(false)}
          title="Delete this account?"
          closeDisabled={isDeleting}>
          <Text
            style={{ color: colors.description, fontFamily: 'Inter-500', fontSize: FontSize.sm }}>
            This will permanently remove {account?.exp_ba_name || 'this account'} and cannot be
            undone.
          </Text>
          <Spacer height={24} />
          <View style={{ flexDirection: 'row', gap: Spacing.xl, justifyContent: 'center' }}>
            <TouchableOpacity
              style={[styles.modalButton, { borderColor: colors.inputBorder, borderWidth: 1 }]}
              onPress={() => setDeleteConfirmVisible(false)}
              disabled={isDeleting}>
              <Text style={[styles.modalButtonText, { color: colors.description }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modalButton,
                { backgroundColor: colors.expense },
                isDeleting ? styles.disable : {},
              ]}
              onPress={confirmDelete}
              disabled={isDeleting}>
              {isDeleting ? (
                <ActivityIndicator animating color={colors.onPrimary} style={styles.loader} />
              ) : null}
              <Text
                style={[
                  styles.modalButtonText,
                  { color: colors.onPrimary },
                  isDeleting ? styles.textDisable : {},
                ]}>
                Delete
              </Text>
            </TouchableOpacity>
          </View>
        </ModalCard>
      </ThemedView>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: 60,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    marginHorizontal: 5,
    paddingVertical: 6,
  },
  divider: {
    position: 'absolute',
    left: LEDGER_DIVIDER_INSET,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginTop: 6,
    marginBottom: 4,
  },
  dateHeader: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  totalAmount: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  modalButton: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 9,
  },
  modalButtonText: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
  loader: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  disable: {
    opacity: 0.7,
  },
  textDisable: { opacity: 0 },
});
