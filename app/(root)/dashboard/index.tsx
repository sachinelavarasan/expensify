import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  BackHandler,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';

import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import {
  TransactionDayHeader,
  TransactionListItem,
  TransactionListRow,
  TransactionRowActions,
  flattenDayGroups,
} from '@/components/TransactionDayGroup';
import HomeHeader from '@/components/HomeHeader';
import OverlayLoader from '@/components/Overlay';
import { ThemedView } from '@/components/ThemedView';
import useMonthlyTransactions from '@/hooks/useTransactionsList';
import { FontAwesome6, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { format, parse } from 'date-fns';
import { useRouter } from 'expo-router';
import HomeSummaryCard from '@/components/HomeSummaryCard';
import HomeNudges from '@/components/HomeNudges';
import CalendarGrid from '@/components/CalendarGrid';
import CategorySelector from '@/components/CategorySelector';
import ModalCard from '@/components/ModalCard';
import TransactionFilters from '@/components/TransactionsFilters';
import Spacer from '@/components/Spacer';
import { useNetWorth } from '@/hooks/useNetWorth';
import { Itransaction } from '@/types';
import { useCategoryList } from '@/hooks/useCategoryListOperation';
import FilterChip from '@/components/FilterChip';
import { useGetUserData } from '@/hooks/useUserStore';
import { useGetSettingsFromStore } from '@/hooks/useGetSettingsValue';
import { useBankAccounts } from '@/hooks/useBankAccountOperation';
import { useThemeContext } from '@/contexts/ThemedContext';
import { showToast } from '@/components/ToastMessage';
import {
  useBulkDeleteTransactions,
  useBulkStarTransactions,
  useBulkUpdateTransactions,
  useDeleteTransaction,
} from '@/hooks/useTransaction';
import { getApiErrorMessage } from '@/lib/apiClient';
import { FontSize } from '@/utils/Typography';
import { useConfirm } from '@/hooks/useConfirm';
import { transactionExportType } from '@/utils/common-data';
import { useUndoDelete } from '@/hooks/useUndoDelete';

export default function Index() {
  const { colors } = useThemeContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { confirm, confirmModal } = useConfirm();
  const offerUndo = useUndoDelete();
  const { accounts, loading: accountsLoading } = useBankAccounts();
  const { netWorth } = useNetWorth(accounts);
  const [defaultAccountResolved, setDefaultAccountResolved] = useState(false);
  const {
    transactions,
    formattedTitle,
    loading,
    isError,
    goToPrevious,
    goToNext,
    refetch,
    refetchManual,
    updateSearch,
    updateTransactionType,
    search,
    transactionType,
    dateRangeType,
    bankAccount,
    updateBankAccount,
    updateDateRangeType,
    currentDate,
    customDateRange,
    minAmount,
    maxAmount,
    categoryIds,
    tags,
    updateCustomDateRange,
    clearCustomDateRange,
    updateMinAmount,
    updateMaxAmount,
    updateCategoryIds,
    updateTags,
  } = useMonthlyTransactions(undefined, 'monthly', defaultAccountResolved);
  const { mutateAsync: deleteTransaction } = useDeleteTransaction();
  const { mutateAsync: bulkDeleteTransactions } = useBulkDeleteTransactions();
  const { mutateAsync: bulkUpdateTransactions } = useBulkUpdateTransactions();
  const { mutateAsync: bulkStarTransactions } = useBulkStarTransactions();
  const { categories } = useCategoryList();
  useGetUserData();
  const { value: showBalance } = useGetSettingsFromStore('balance');
  const { value: carryBalance } = useGetSettingsFromStore('over-balance');
  const { value: showNetWorth } = useGetSettingsFromStore('net-worth');

  const [refreshing, setRefreshing] = useState(false);
  const { value } = useGetSettingsFromStore('tt-time');

  // Bulk edit/delete selection state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [bulkCategoryId, setBulkCategoryId] = useState<string>('');

  // Calendar view state
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const hasAppliedDefaultAccount = useRef(false);
  useEffect(() => {
    if (hasAppliedDefaultAccount.current || accountsLoading) {
      return;
    }
    hasAppliedDefaultAccount.current = true;
    const primary = accounts.find((acc) => acc.exp_ba_is_primary);
    if (primary) {
      updateBankAccount([primary.exp_ba_id]);
    }
    setDefaultAccountResolved(true);
  }, [accounts, accountsLoading, updateBankAccount]);

  const headerOpacity = useSharedValue(0);
  const headerTranslateY = useSharedValue(12);

  useEffect(() => {
    headerOpacity.value = withTiming(1, { duration: 350 });
    headerTranslateY.value = withTiming(0, { duration: 350 });
  }, [headerOpacity, headerTranslateY]);

  const headerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{ translateY: headerTranslateY.value }],
  }));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['spend-trend'] });
      setRefreshing(false);
    }, 2000);
  }, [refetch, queryClient]);

  const handlePress = () => {
    router.push('/(root)/transaction');
  };

  const handleDelete = async (exp_ts_id: string) => {
    try {
      // No "are you sure?" - it goes to Trash and the snackbar offers UNDO.
      if (exp_ts_id)
        deleteTransaction(exp_ts_id)
          .then(() => {
            const deleted = transactions.find((t) => t.exp_ts_id === exp_ts_id);
            offerUndo(
              [{ exp_ts_id, exp_ts_transfer_group_id: deleted?.exp_ts_transfer_group_id }],
              'Transaction moved to Trash',
            );
          })
          .catch((err) => {
            showToast({
              text1: getApiErrorMessage(err, 'Server Error'),
              type: 'error',
              position: 'bottom',
            });
          });
    } catch (error) {
      showToast({
        text1: getApiErrorMessage(error, 'Couldn’t delete the transaction'),
        type: 'error',
        position: 'bottom',
      });
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const enterSelectionMode = (id: string) => {
    setSelectionMode(true);
    setSelectedIds((prev) => new Set(prev).add(id));
  };

  // Android back button leaves selection mode instead of leaving the screen.
  useEffect(() => {
    if (!selectionMode) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectionMode(false);
      setSelectedIds(new Set());
      return true;
    });
    return () => sub.remove();
  }, [selectionMode]);

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleBulkDelete = async () => {
    const count = selectedIds.size;
    const confirmed = await confirm({
      title: `Delete ${count} transaction${count > 1 ? 's' : ''}?`,
      message: 'These will be moved to Trash.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (!confirmed) return;

    try {
      const ids = Array.from(selectedIds);
      await bulkDeleteTransactions(ids);
      offerUndo(
        ids.map((id) => ({
          exp_ts_id: id,
          exp_ts_transfer_group_id: transactions.find((t) => t.exp_ts_id === id)
            ?.exp_ts_transfer_group_id,
        })),
        `${ids.length} transaction${ids.length > 1 ? 's' : ''} moved to Trash`,
      );
    } catch (err) {
      showToast({ text1: getApiErrorMessage(err, 'Server Error'), type: 'error', position: 'bottom' });
    } finally {
      exitSelectionMode();
    }
  };

  const handleBulkStar = async () => {
    try {
      await bulkStarTransactions(Array.from(selectedIds));
      showToast({ text1: 'Transactions starred', type: 'success', position: 'bottom' });
    } catch (err) {
      showToast({ text1: getApiErrorMessage(err, 'Server Error'), type: 'error', position: 'bottom' });
    } finally {
      exitSelectionMode();
    }
  };

  const handleBulkCategoryChange = async () => {
    if (!bulkCategoryId) return;
    try {
      await bulkUpdateTransactions({
        ids: Array.from(selectedIds),
        patch: { exp_tc_id: bulkCategoryId },
      });
      showToast({ text1: 'Category updated', type: 'success', position: 'bottom' });
    } catch (err) {
      showToast({ text1: getApiErrorMessage(err, 'Server Error'), type: 'error', position: 'bottom' });
    } finally {
      setCategoryModalVisible(false);
      setBulkCategoryId('');
      exitSelectionMode();
    }
  };

  const handleSelectDay = (dateStr: string) => {
    setSelectedDay(dateStr);
    setViewMode('list');
  };

  const applyFilters = (
    search: string,
    transactionType: string,
    selectedIds: (number | string)[],
    extras: {
      tags: string[];
      customDateRange: { start: string; end: string } | null;
      minAmount: string;
      maxAmount: string;
      categoryIds: string[];
    },
  ) => {
    updateSearch(search);
    updateTransactionType(transactionType);
    updateBankAccount(selectedIds);
    updateTags(extras.tags);
    if (extras.customDateRange) {
      updateCustomDateRange(extras.customDateRange);
    } else {
      clearCustomDateRange();
    }
    updateMinAmount(extras.minAmount);
    updateMaxAmount(extras.maxAmount);
    updateCategoryIds(extras.categoryIds);
  };
  const removeFilter = (type: string) => {
    switch (type) {
      case 'search':
        updateSearch('');
        break;
      case 't_type':
        updateTransactionType('');
        break;
      case 'account':
        updateBankAccount([]);
        break;
      case 'dateRange':
        clearCustomDateRange();
        break;
      case 'amount':
        updateMinAmount('');
        updateMaxAmount('');
        break;
      case 'categories':
        updateCategoryIds([]);
        break;
      case 'tags':
        updateTags([]);
        break;
      case 'default':
        updateTransactionType('');
        updateSearch('');
        updateBankAccount([]);
        clearCustomDateRange();
        updateMinAmount('');
        updateMaxAmount('');
        updateCategoryIds([]);
        updateTags([]);
        break;
      default:
        break;
    }
  };

  const hasActiveFilters =
    !!search ||
    !!transactionType ||
    bankAccount.length > 0 ||
    !!customDateRange ||
    !!minAmount ||
    !!maxAmount ||
    categoryIds.length > 0 ||
    tags.length > 0;
  // Transaction type has its own chip row in the Transactions card, so it
  // doesn't also need a removable filter chip.
  const hasActiveChipFilters =
    !!search ||
    bankAccount.length > 0 ||
    !!customDateRange ||
    !!minAmount ||
    !!maxAmount ||
    categoryIds.length > 0 ||
    tags.length > 0;
  const activeType = transactionType || 'all';

  // Memoized on the query data so day-group objects keep their identity
  // between renders - TransactionListRow's memo depends on that.
  const groupedDataArray = useMemo(() => {
  const groupedData: { [index: string]: Itransaction[] } = transactions.reduce(
    (acc: { [index: string]: Itransaction[] }, item: Itransaction) => {
      const date = item.exp_ts_date;
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(item);
      return acc;
    },
    {},
  );

  return Object.keys(groupedData).map((date) => ({
    date,
    data: groupedData[date],
    credit: groupedData[date]
      .filter((item) => item.exp_tt_id === 2)
      .reduce((sum, item) => sum + Number(item.exp_ts_amount), 0),
    debit: groupedData[date]
      .filter((item) => item.exp_tt_id === 1)
      .reduce((sum, item) => sum + Number(item.exp_ts_amount), 0),
    transferNet: groupedData[date]
      .filter((item) => item.exp_tt_id === 3)
      .reduce(
        (sum, item) =>
          sum + (item.exp_ts_transfer_direction === 'out' ? -1 : 1) * Number(item.exp_ts_amount),
        0,
      ),
  }));
  }, [transactions]);
  const income = groupedDataArray.reduce((acc, item) => acc + item.credit, 0);
  const expense = groupedDataArray.reduce((acc, item) => acc + item.debit, 0);
  const transferNet = groupedDataArray.reduce((acc, item) => acc + item.transferNet, 0);

  const selectedTransactionTypes = useMemo(() => {
    const types = new Set<number>();
    transactions.forEach((item: Itransaction) => {
      if (selectedIds.has(item.exp_ts_id)) types.add(item.exp_tt_id);
    });
    return types;
  }, [transactions, selectedIds]);

  const bulkCategoryOptions = useMemo(() => {
    if (selectedTransactionTypes.size !== 1) return [];
    const [type] = selectedTransactionTypes;
    return categories.filter((category) => category.exp_tc_transaction_type === type);
  }, [categories, selectedTransactionTypes]);

  const displayedGroups = useMemo(
    () => (selectedDay ? groupedDataArray.filter((g) => g.date === selectedDay) : groupedDataArray),
    [groupedDataArray, selectedDay],
  );
  const listItems = useMemo(() => flattenDayGroups(displayedGroups), [displayedGroups]);

  // Stable callbacks for list rows; always call the latest handlers.
  const rowHandlersRef = useRef({ handleDelete, toggleSelect, enterSelectionMode });
  useEffect(() => {
    rowHandlersRef.current = { handleDelete, toggleSelect, enterSelectionMode };
  });
  const rowActions = useMemo<TransactionRowActions>(
    () => ({
      onDelete: (id) => rowHandlersRef.current.handleDelete(id),
      onToggleSelect: (id) => rowHandlersRef.current.toggleSelect(id),
      onLongPress: (id) => rowHandlersRef.current.enterSelectionMode(id),
    }),
    [],
  );
  const listExtraData = useMemo(() => [selectionMode, selectedIds], [selectionMode, selectedIds]);

  // The real value is always computed here - hiding it is purely a display
  // concern handled inside HomeSummaryCard (mask + peek toggle), not something
  // that should zero out the underlying number.
  const balance = useMemo(() => {
    if (!accounts || accounts.length === 0) return 0;
    if (carryBalance) return netWorth;
    return income - expense + transferNet;
  }, [accounts, carryBalance, income, expense, transferNet, netWorth]);

  return (
    <ThemedView style={{ flex: 1 }}>
      {(loading || !defaultAccountResolved) && <OverlayLoader />}
      {!selectionMode && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add transaction"
          style={[
            styles.floatingButton,
            { backgroundColor: colors.primary, shadowColor: colors.shadow },
          ]}
          onPress={handlePress}>
          <FontAwesome6 name="plus" size={22} color={colors.onPrimary} />
        </TouchableOpacity>
      )}
      <View style={{ backgroundColor: 'transparent', paddingBottom: 10 }}>
        <HomeHeader
          accounts={accounts}
          selectedAccountIds={bankAccount}
          onSelectAccount={updateBankAccount}
          grouping={dateRangeType}
          updateGrouping={updateDateRangeType}
          nextPeriod={goToNext}
          prevPeriod={goToPrevious}
          currentPeriod={formattedTitle}
          currentDate={currentDate}
          onSelectDate={refetch}
          switcherDisabled={!!customDateRange}
        />
        <Animated.View style={[{ paddingHorizontal: 15, marginTop: 10 }, headerAnimatedStyle]}>
          <HomeSummaryCard
            income={income}
            expense={expense}
            carryBalance={carryBalance}
            showBalance={showBalance}
            balance={balance}
            transactions={transactions}
            netWorth={netWorth}
            showNetWorth={showNetWorth}
          />
        </Animated.View>
        {(hasActiveChipFilters || !!selectedDay) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingHorizontal: 15 }}
            style={{ marginVertical: 6 }}>
            <FilterChip
              label="Clear All"
              variant="solid"
              tone="danger"
              onRemove={() => {
                removeFilter('default');
                setSelectedDay(null);
              }}
            />
            {!!selectedDay && (
              <FilterChip
                label="Day"
                value={format(parse(selectedDay, 'yyyy-MM-dd', new Date()), 'MMM d, yyyy')}
                variant="solid"
                onRemove={() => setSelectedDay(null)}
              />
            )}
            {!!search && (
              <FilterChip
                label="Search"
                value={search}
                variant="solid"
                onRemove={() => removeFilter('search')}
              />
            )}
            {bankAccount.length > 0 && (
              <FilterChip
                label="Account"
                value={(() => {
                  const names = bankAccount
                    .map((id) => accounts?.find((item) => item.exp_ba_id == id)?.exp_ba_name)
                    .filter(Boolean) as string[];
                  if (names.length <= 2) return names.join(', ');
                  return `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
                })()}
                variant="solid"
                onRemove={() => removeFilter('account')}
              />
            )}
            {!!customDateRange && (
              <FilterChip
                label="Date range"
                value={`${format(parse(customDateRange.start, 'yyyy-MM-dd', new Date()), 'MMM d, yyyy')} - ${format(parse(customDateRange.end, 'yyyy-MM-dd', new Date()), 'MMM d, yyyy')}`}
                variant="solid"
                onRemove={() => removeFilter('dateRange')}
              />
            )}
            {(!!minAmount || !!maxAmount) && (
              <FilterChip
                label="Amount"
                value={`${minAmount || '0'}-${maxAmount || '∞'}`}
                variant="solid"
                onRemove={() => removeFilter('amount')}
              />
            )}
            {categoryIds.length > 0 && (
              <FilterChip
                label="Categories"
                value={`${categoryIds.length}`}
                variant="solid"
                onRemove={() => removeFilter('categories')}
              />
            )}
            {tags.length > 0 && (
              <FilterChip
                label="Tags"
                value={`${tags.length}`}
                variant="solid"
                onRemove={() => removeFilter('tags')}
              />
            )}
          </ScrollView>
        )}
      </View>
      <ModalCard
        visible={viewMode === 'calendar'}
        onClose={() => setViewMode('list')}
        title="Calendar"
        presentation="sheet">
        <CalendarGrid
          groupedDataArray={groupedDataArray}
          currentDate={currentDate}
          onSelectDay={handleSelectDay}
          selectedDate={selectedDay ?? undefined}
        />
      </ModalCard>
      <View style={styles.listSection}>
        {!selectionMode && (
          <View style={styles.listCardHeader}>
            <View style={styles.titleRow}>
              <Text style={[styles.cardTitle, { color: colors.title }]}>Transactions</Text>
              {transactions.length > 0 && (
                <View
                  accessibilityLabel={`${transactions.length} transactions`}
                  style={[styles.countBadge, { backgroundColor: `${colors.primary}1A` }]}>
                  <Text style={[styles.countBadgeText, { color: colors.primary }]}>
                    {transactions.length}
                  </Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <HomeNudges transactions={transactions} />
              {!customDateRange && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Calendar view"
                  onPress={() => setViewMode('calendar')}
                  style={[styles.iconTrigger, { backgroundColor: `${colors.primary}1A` }]}>
                  <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                </TouchableOpacity>
              )}
              <TransactionFilters
                applyFilters={applyFilters}
                searchText={search}
                selectedTransaction={transactionType}
                selectedAccount={bankAccount}
                accounts={accounts}
                categories={categories}
                selectedTags={tags}
                selectedDateRange={customDateRange}
                selectedMinAmount={minAmount}
                selectedMaxAmount={maxAmount}
                selectedCategoryIds={categoryIds}
                hasActiveFilters={hasActiveFilters}
              />
            </View>
          </View>
        )}
        {!selectionMode && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={styles.typeChipRow}>
            {transactionExportType.map((option) => {
              const active = activeType === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => updateTransactionType(option.id === 'all' ? '' : option.id)}
                  style={[
                    styles.typeChip,
                    active
                      ? { backgroundColor: `${colors.primary}26`, borderColor: colors.primary }
                      : { backgroundColor: colors.inputColor, borderColor: colors.borderColor },
                  ]}>
                  <Text
                    style={[
                      styles.typeChipText,
                      {
                        color: active ? colors.primary : colors.title,
                        fontFamily: active ? 'Inter-600' : 'Inter-500',
                      },
                    ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
        <FlatList<TransactionListItem>
          bounces
          showsVerticalScrollIndicator={false}
          data={listItems}
          extraData={listExtraData}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 250, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            isError ? (
              <LoadErrorState what="your transactions" onRetry={refetchManual} />
            ) : (
              <Emptystate
                title="No transactions yet"
                description="Start by adding your income or expenses to see them here."
              />
            )
          }
          renderItem={({ item, index }) =>
            item.type === 'header' ? (
              <TransactionDayHeader
                date={item.date}
                credit={item.credit}
                debit={item.debit}
                index={index}
              />
            ) : (
              <TransactionListRow
                transaction={item.transaction}
                isLastInDay={item.isLastInDay}
                index={index}
                selectionMode={selectionMode}
                isSelected={selectedIds.has(item.transaction.exp_ts_id)}
                showTsTime={!!value}
                actions={rowActions}
              />
            )
          }
          initialNumToRender={15}
          maxToRenderPerBatch={15}
          windowSize={11}
          keyExtractor={(item) => item.key}
        />
      </View>

      {selectionMode && (
        <View
          style={[
            styles.bulkActionBar,
            { backgroundColor: colors.bottomBarBackground, borderColor: colors.inputBorder },
          ]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cancel selection"
              hitSlop={8}
              style={[styles.bulkCancelButton, { borderColor: colors.inputBorder }]}
              onPress={exitSelectionMode}>
              <Ionicons name="close" size={16} color={colors.title} />
              <Text style={{ color: colors.title, fontFamily: 'Inter-600' }}>Cancel</Text>
            </TouchableOpacity>
            <Text style={{ color: colors.description, fontFamily: 'Inter-500' }}>
              {selectedIds.size} selected
            </Text>
          </View>
          <View
            pointerEvents={selectedIds.size > 0 ? 'auto' : 'none'}
            style={{ flexDirection: 'row', gap: 10, opacity: selectedIds.size > 0 ? 1 : 0.4 }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Star selected"
              style={[styles.bulkActionButton, { backgroundColor: `${colors.favorite}1A` }]}
              onPress={handleBulkStar}>
              <MaterialIcons name="star-outline" size={19} color={colors.favorite} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Change category of selected"
              style={[styles.bulkActionButton, { backgroundColor: `${colors.primary}1A` }]}
              onPress={() => {
                setBulkCategoryId('');
                setCategoryModalVisible(true);
              }}>
              <MaterialIcons name="label-outline" size={19} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Delete selected"
              style={[styles.bulkActionButton, { backgroundColor: `${colors.expense}1A` }]}
              onPress={handleBulkDelete}>
              <MaterialIcons name="delete-outline" size={19} color={colors.expense} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ModalCard
        visible={categoryModalVisible}
        onClose={() => setCategoryModalVisible(false)}
        title="Change Category">
        {selectedTransactionTypes.size > 1 ? (
          <Text style={{ color: colors.description, fontFamily: 'Inter-500' }}>
            Select transactions of the same type (all income or all expense) to change their
            category.
          </Text>
        ) : (
          <>
            <CategorySelector
              categories={bulkCategoryOptions}
              selected={bulkCategoryId}
              onSelect={setBulkCategoryId}
            />
            <Spacer height={20} />
            <TouchableOpacity
              style={[styles.applyButton, { backgroundColor: colors.primary }]}
              onPress={handleBulkCategoryChange}>
              <Text style={{ color: colors.onPrimary, fontFamily: 'Inter-600' }}>Apply</Text>
            </TouchableOpacity>
          </>
        )}
      </ModalCard>

      {confirmModal}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  monthSwitch: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalAmount: {
    // color intentionally omitted: always overridden inline with a theme color (colors.title)
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  dateHeader: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    // color intentionally omitted: always overridden inline with a theme color (colors.lighterTitle)
  },
  floatingButton: {
    width: 45,
    height: 45,
    // Original rounded-square shape - keep below half the size (22.5), or it becomes a circle.
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    bottom: 20,
    right: 10,
    elevation: 2,
    shadowOffset: { width: 1, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3.84,
    zIndex: 2,
  },
  iconTrigger: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-700',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    minWidth: 22,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: 'center',
  },
  countBadgeText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  typeChipRow: {
    gap: 8,
    paddingHorizontal: 15,
    paddingTop: 4,
    // Gap above the list's top edge, so scrolled rows don't butt against the chips.
    paddingBottom: 10,
  },
  typeChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 3,
  },
  typeChipText: {
    fontSize: FontSize.sm,
  },
  listSection: {
    flex: 1,
    marginTop: 14,
  },
  listCardHeader: {
    paddingHorizontal: 15,
    paddingBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bulkActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  bulkCancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 24,
    borderWidth: 1,
  },
  bulkActionButton: {
    width: 34,
    height: 34,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 50,
    paddingVertical: 10,
  },
});
